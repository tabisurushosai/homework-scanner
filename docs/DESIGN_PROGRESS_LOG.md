# Progress Log Design (T025)

## Overview
スキャンした宿題 (`HomeworkItem`) を時系列で保存・集計し、子供本人と保護者が
「いつ・どの教科を・何問やったか」を把握できる **学習進捗ログ** 機能。

完全オフライン (`chrome.storage.local` のみ)、個人情報は外部送信しない。

## 既存資産
- `storage.ts` の `HomeworkItem` (id, timestamp, imageUri?, ocrText?, hint?, topic?) と
  `addHomeworkItem` は既に存在
- `popup.ts` が OCR 完了時に `addHomeworkItem` を呼んで永続化済み
- T023 で `topic` フィールドも保存される
- `imageUri` は保存していない (ローカル DataURL が肥大化するため、本タスクでも保存しない方針を継続)

本タスクでは **集計 (aggregate) と表示 (UI)** の層を追加する。

## スコープ
- (a) `src/progress-log.ts` — 集計ロジック (純関数, chrome 依存なし)
- (b) `popup.html` / `popup.ts` — 「今日の進捗」セクション (件数・教科別バー)
- (c) `options.html` / `options.ts` — 直近 30 日のログ一覧、CSV ダウンロード (parent-export と被るので
  本タスクでは「一覧表示まで」。CSV は T028-T030 で対応)
- (d) `_locales/{ja,en}/messages.json` に `progress_*` を追加

## データモデル
既存 `HomeworkItem` をそのまま使用。集計に使う派生型のみ定義:

```typescript
export interface DailyStats {
  date: string;           // YYYY-MM-DD (ローカル TZ)
  total: number;          // 件数
  byTopic: Record<string, number>;  // { math: 3, japanese: 1, ... }
}

export interface ProgressSummary {
  today: DailyStats;
  last7Days: DailyStats[];     // 古い → 新しい順
  totalAllTime: number;
  topTopic: string | null;     // 件数最大の topic (タイの場合は最初のもの)
}
```

## API
```typescript
// 集計
export function summarize(items: HomeworkItem[], now?: Date): ProgressSummary;
export function groupByDay(items: HomeworkItem[], now?: Date, days?: number): DailyStats[];

// ユーティリティ
export function toLocalDateString(ts: number): string;  // YYYY-MM-DD
```

`now` は引数で渡せるようにしてテストで時刻を固定可能にする。

## ロジック詳細
### `toLocalDateString(ts)`
- `new Date(ts)` → `yyyy-mm-dd` (ローカル TZ、ゼロ詰め)
- 日付境界はローカル TZ で扱う (子供の生活サイクルに合わせるため UTC は使わない)

### `groupByDay(items, now, days = 7)`
- `now` から `days-1` 日前までを **必ず** 含むよう、件数 0 の日も `DailyStats` を生成
  (棒グラフで歯抜けが起きないように)
- 各日の `items.filter(i => sameDay(i.timestamp))` を集計
- `byTopic` は `item.topic ?? 'unknown'` で集約

### `summarize(items, now)`
- `today` = `groupByDay(items, now, 1)[0]`
- `last7Days` = `groupByDay(items, now, 7)`
- `totalAllTime` = `items.length`
- `topTopic` = 全 items の topic で最頻 (空なら null)

## UI: popup の進捗セクション
`popup.html` のヒント表示の **下** に追加:

```html
<section id="progress-section" hidden>
  <h2 data-i18n="progress_today_title"></h2>
  <p>
    <span data-i18n="progress_today_count_label"></span>
    <strong id="progress-today-count">0</strong>
  </p>
  <ul id="progress-today-topics"></ul>
</section>
```

- ポップアップ起動時 (`DOMContentLoaded`) に `getStorage('homework_items')` → `summarize` →
  件数が 1 以上なら `hidden` を外して描画
- 描画は `progress-today-count` テキストと、`progress-today-topics` に `<li>{topic_label}: {count}</li>` を
  教科ラベルは `chrome.i18n.getMessage('topic_' + topic)` で多言語化

## UI: options の直近 7 日
`options.html` に「学習ログ」セクションを追加し、`summarize().last7Days` を `<table>` で表示:

| 日付 | 合計 | 内訳 |
|------|------|------|
| 05-18 | 3 | 算数 2 / 国語 1 |

CSV エクスポートのボタン枠は **置くだけ** (handler は T029 で実装、`disabled` 状態で配置)。

## i18n キー (T026 で追加)
```
progress_today_title:       今日の学習 / Today's Activity
progress_today_count_label: 今日やった問題数: / Problems today:
progress_topics_label:      教科別: / By topic:
progress_no_data:           まだ記録がありません / No records yet
progress_options_title:     学習ログ (直近7日) / Learning Log (last 7 days)
progress_th_date:           日付 / Date
progress_th_total:          合計 / Total
progress_th_topics:         内訳 / Breakdown
progress_export_button:     CSV をエクスポート / Export CSV
```

## 削除/プライバシー
- options に「全ログを消去」ボタンは既に検討余地あり。Phase 4 (Premium) と被るので本タスクでは触らない
- すべて `chrome.storage.local`、外部送信なし — SPEC.md 制約を満たす

## テスト方針 (T027)
- 純関数 `summarize`, `groupByDay`, `toLocalDateString` を `tests/progress.test.mjs` で検証
- ケース:
  - 空配列 → `today.total === 0`, `last7Days.length === 7`, `totalAllTime === 0`, `topTopic === null`
  - 同日 3 件 (math 2, japanese 1) → `today.total === 3`, `byTopic.math === 2`, `topTopic === 'math'`
  - 8 日前のアイテムは `last7Days` に含まれない (件数 0 の枠は埋まる)
  - `topic` 未設定の item は `unknown` に集計

## 実装ステップ (T026)
1. `src/progress-log.ts` を新規作成
2. `_locales/{ja,en}/messages.json` に `progress_*` を追加
3. `popup.html` に `#progress-section` を追加 + `popup.ts` で描画
4. `options.html` に学習ログ表セクションを追加 + `options.ts` で描画
5. CSV ボタンは disabled で配置 (handler は T029)

## 非ゴール (本タスクでは対応しない)
- CSV / PDF エクスポート (T028-T030 parent-export)
- 月次/年次集計 (Premium 機能候補)
- グラフ描画ライブラリ導入 (依存追加せず、件数バーは CSS のみ)
