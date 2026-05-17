# Hint Template Design (T019)

## Overview
OCR で抽出した問題テキストから、子供向けの「解き方ヒント」を生成する機能。
完全オフライン動作 (外部 API 呼び出しなし) なので、ローカルのテンプレートエンジンで対応する。

## 設計方針
- ルールベース + テンプレートマッチング
- 正解は教えない (答えそのものは出さない)
- 「どこに注目すると解けるか」「次に何を考えるか」のヒントだけ
- 不登校児・発達特性児を配慮し、優しい言葉遣い、短文
- 日英両対応 (`_locales` の messages.json に格納)

## 適用順序
1. **問題種別検出** (`detectProblemType`): OCR テキストから問題のタイプを推定
   - `arithmetic` (足し算/引き算/掛け算/割り算)
   - `kanji` (漢字読み書き)
   - `english_word` (英単語)
   - `reading` (文章読解)
   - `unknown` (フォールバック)
2. **テンプレート選択** (`selectTemplate`): 種別ごとに `hint_template_*` メッセージを選択
3. **プレースホルダ展開** (`fillTemplate`): `{number}`, `{kanji}` などを抽出値で埋める

## インタフェース
```typescript
export type ProblemType =
  | 'arithmetic_add'
  | 'arithmetic_sub'
  | 'arithmetic_mul'
  | 'arithmetic_div'
  | 'kanji'
  | 'english_word'
  | 'reading'
  | 'unknown';

export interface HintInput {
  ocrText: string;
  language: 'ja' | 'en';
}

export interface HintOutput {
  problemType: ProblemType;
  hint: string;
  confidence: number; // 0..1
}

export interface HintEngine {
  generate(input: HintInput): HintOutput;
}
```

## 問題種別検出ルール (簡易)
- 正規表現で文字列パターンを判定する
- `\d+\s*[\+\-\×\*\÷\/]\s*\d+` → arithmetic 系
- ひらがな + 漢字混在 + 「読み」「書き」 → kanji
- ASCII の単語のみ + ja UI → english_word
- 句点 (`。`) を 2 つ以上含む長文 → reading
- それ以外 → unknown

## テンプレート例 (ja)
- `hint_arithmetic_add`: 「足し算だね。まず大きい数を覚えて、小さい数を足してみよう。」
- `hint_arithmetic_sub`: 「引き算だね。引かれる数から引く数を取ったらいくつ残るか考えてみよう。」
- `hint_kanji`: 「漢字の問題だね。よく見て、知ってる読みから順に考えよう。」
- `hint_english_word`: 「英単語だね。最初の音と最後の音から思い出してみよう。」
- `hint_reading`: 「長い文章は、まず一文ずつゆっくり読もう。何を聞かれているか線を引いてみて。」
- `hint_unknown`: 「ゆっくりでいいよ。読み飛ばさず、聞かれていることを探してみよう。」

## データフロー
```
[OCR result text]
      ↓
[detectProblemType (regex)]
      ↓
[selectTemplate (messages.json)]
      ↓
[fillTemplate (placeholder replace)]
      ↓
[HintOutput]
```

## ストレージ
- ヒント自体は永続化しない (再生成可能)
- HomeworkItem に `hint?: string` を保存し、後から表示できるようにする (既に storage.ts 側で用意済み)

## Premium との関係
- 無料: テンプレート 1 種類/問題タイプ
- Premium: テンプレートを 3 種類からランダム選択 + 子供の習熟度に合わせた追加ヒント
  (T031 以降の Premium ゲートで実装、T020 では基本テンプレートのみ)

## 実装ステップ (T020)
1. `src/hint.ts` を新規作成し、`HintEngine` の実装クラスを書く
2. `_locales/ja/messages.json` / `_locales/en/messages.json` に `hint_*` 系メッセージを追加
3. `popup.ts` で OCR 完了後にヒント生成を呼ぶ
4. `popup.html` にヒント表示エリアを追加

## テスト方針 (T021)
- ユニット相当: 文字列 → ProblemType の検出を console で確認
- 結合: popup を開いて画像 OCR → ヒント表示が出ることを目視確認
