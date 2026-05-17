# Parent Export Design (T028)

## Overview
保護者・教育支援者・療育担当者と **学習ログを共有** するためのエクスポート機能。
完全オフライン (`chrome.storage.local` のみ)、外部送信なし。
生成したファイルはユーザが明示的にダウンロードした時点で初めてローカルファイルとして書き出される。

## 既存資産
- `storage.ts` の `HomeworkItem[]` (id, timestamp, ocrText?, hint?, topic?)
- `progress-log.ts` の `summarize` / `groupByDay` / `toLocalDateString`
- `options.html` に `#progress-export-csv` ボタンが **disabled で配置済み** (T026 で枠だけ作った)

本タスクでは:
1. 既存ボタンを enable して CSV を `chrome.downloads` 経由で保存
2. 「過去 N 日」プリセット (7 / 30 / all) のセレクタを options に追加
3. Premium ゲートは Phase 4 (T031-T033) で噛ませる — 本タスクでは無料で全期間
   エクスポート可能なまま実装し、後で `premium.ts` から制限フックを差し込めるよう関数化する

## スコープ
- (a) `src/parent-export.ts` — CSV 生成・ダウンロードトリガ (純関数 + chrome.downloads ラッパ)
- (b) `options.html` / `options.ts` — 既存 export ボタンを enable + 期間プリセット
- (c) `_locales/{ja,en}/messages.json` に `export_*` を追加
- (d) `manifest.json` に `"downloads"` パーミッションを追加 (SPEC.md「機能要件最小限」の枠内)

## API
```typescript
export interface ExportRow {
  date: string;       // YYYY-MM-DD (ローカル TZ)
  time: string;       // HH:MM (ローカル TZ)
  topic: string;      // i18n 適用後の表示名 (例: '算数' / 'Math' / 'unknown')
  ocrText: string;    // 改行は ' ' に置換、500 文字で切り捨て
  hint: string;       // 同上、300 文字で切り捨て
}

export type ExportRange = '7d' | '30d' | 'all';

// 純関数
export function toRows(items: HomeworkItem[], range: ExportRange, now?: Date): ExportRow[];
export function rowsToCsv(rows: ExportRow[]): string;

// chrome.downloads 呼び出し (ラッパ)
export async function downloadCsv(csv: string, filename: string): Promise<void>;
```

## ロジック詳細

### `toRows(items, range, now)`
- `range === '7d'` → `now` 含む過去 7 日 (= `now - 6day` 00:00 以降)
- `range === '30d'` → 同上で 30 日
- `range === 'all'` → 全件
- `timestamp` で昇順ソート (古い → 新しい、時系列で読みやすく)
- `topic` は元の英語キー (`math` / `japanese` / `unknown`) のまま保持し、
  options から呼ぶ際は `i18n.t('topic_' + topic)` で表示名に変換した行を渡す

### `rowsToCsv(rows)`
- ヘッダ行: `date,time,topic,ocr_text,hint`
- RFC 4180 準拠の最小実装:
  - フィールドに `"` `,` `\n` `\r` が含まれる場合は `"` で囲み、内部の `"` は `""` にエスケープ
  - 行区切りは `\r\n`
  - 末尾に空行は付けない
- BOM (`﻿`) を **先頭に付与** (Excel の Shift_JIS 自動判定で文字化けするのを避けるため)

### `downloadCsv(csv, filename)`
- `Blob` で `text/csv;charset=utf-8` を作成
- `URL.createObjectURL` で URL を作り `chrome.downloads.download({ url, filename, saveAs: true })`
- `saveAs: true` でユーザが保存先を選べる (子供のローカル端末でも安全)
- 完了後 `URL.revokeObjectURL` で解放

## UI: options 画面

既存セクションを差し替え:

```html
<section id="progress-log-section" class="settings-group">
  <h2 data-i18n="progress_options_title"></h2>
  <table id="progress-log-table">...</table>
  <p id="progress-log-empty" data-i18n="progress_no_data" hidden></p>
  <div class="actions">
    <label data-i18n="export_range_label"></label>
    <select id="export-range">
      <option value="7d" data-i18n="export_range_7d"></option>
      <option value="30d" data-i18n="export_range_30d"></option>
      <option value="all" data-i18n="export_range_all"></option>
    </select>
    <button id="progress-export-csv" data-i18n="progress_export_button"></button>
  </div>
</section>
```

`options.ts` 変更点:
- `progress-export-csv` の `disabled` 属性を外す
- `click` ハンドラで:
  1. `getStorage('homework_items')` で全件取得
  2. 選択中 range で `toRows(items, range)`
  3. `topic` を `i18n.t('topic_' + row.topic)` に置換 (未定義キーは元の文字列を返す)
  4. `rowsToCsv` で文字列化
  5. ファイル名 = `homework-log-{YYYY-MM-DD}.csv` (今日の日付)
  6. `downloadCsv` 呼び出し
- 0 件の場合はボタンを `disabled` のままにし、`progress-log-empty` を表示

## i18n キー (T029 で追加)
```
export_range_label:  期間: / Range:
export_range_7d:     直近7日 / Last 7 days
export_range_30d:    直近30日 / Last 30 days
export_range_all:    全期間 / All time
export_started:      ダウンロードを開始しました / Download started
export_failed:       エクスポートに失敗しました / Export failed
```

## manifest 変更
`permissions` に `"downloads"` を追加。`host_permissions` には触らない (絶対禁止ルール)。

## プライバシー / セキュリティ
- 生成 CSV はメモリ → Blob URL → `saveAs: true` でユーザ操作ありのダウンロード。
  ネットワーク送信は **発生しない**
- 子供向け配慮: `saveAs` でダイアログを出し、誤クリックで勝手にファイルが出ないようにする
- `ocrText` / `hint` を切り捨てるのは個人情報まる出しを避けるため (写真の本文に名前等が映る可能性がゼロではない。
  ただしユーザ自身が見られる範囲なのでマスクはしない — UX 重視で切り捨てのみ)
- PRIVACY.md は「ローカル保存のみ・ユーザが任意でローカルにダウンロード可能」と既に書かれている前提で、
  必要なら本タスクで一行追記する

## テスト方針 (T030)
- 純関数 `toRows` / `rowsToCsv` を `tests/parent-export.test.mjs` で検証 (Node 環境、chrome 依存ゼロ)
- ケース:
  - 空配列 → ヘッダのみ + BOM
  - `range='7d'` で 8 日前の item は除外、7 日前は含む
  - `range='all'` で全件、昇順
  - `topic` 未設定 → `'unknown'` のまま CSV に出る
  - `ocrText` にカンマ・改行・ダブルクォートが含まれる → 正しく `""` でエスケープされる
  - `ocrText` 600 文字 → 500 文字 + `…` 切り捨て (実装次第、テストで仕様確定)
  - BOM (`﻿`) が先頭に付く
  - `\r\n` 行区切り

`chrome.downloads.download` ラッパは Node 側でテストせず、手動確認 (拡張をロードしてオプション画面でクリック)。

## 実装ステップ (T029)
1. `src/parent-export.ts` 新規作成 (`toRows` / `rowsToCsv` / `downloadCsv`)
2. `manifest.json` の `permissions` に `"downloads"` 追加
3. `_locales/{ja,en}/messages.json` に `export_*` 追加
4. `options.html` に range セレクタ追加
5. `options.ts` でハンドラ実装、`disabled` 外す、0 件時の振る舞い
6. `npm run build` で型エラーなしを確認

## 非ゴール (本タスクでは対応しない)
- PDF エクスポート (将来 Premium 機能候補)
- メール/Slack 直接送信 (SPEC.md「外部送信なし」)
- 印刷レイアウト調整 (CSV を Excel/Numbers で開いて使う想定)
- Premium ゲート (T031-T033 で `is_premium()` を呼ぶフックは差し込み可能にしておく)
- 月次/年次サマリ集計 (`progress-log.ts` の責務、本タスクは行ベース出力)
