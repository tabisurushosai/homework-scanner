# Topic Detect Design (T022)

## Overview
OCR で抽出した問題テキストから「教科 (Topic)」を推定する機能。
`hint-detector` が「問題タイプ」(arithmetic_add / kanji / english_word など) を返すのに対し、
`topic-detect` は **学習進捗 (progress-log)** や **保護者レポート (parent-export)** で集計しやすい
**粗い教科分類** を返す。

完全オフライン、外部 API 呼び出しなし。ルールベース + キーワード判定で実装する。

## hint-detector との違い
| 観点              | hint-detector (ProblemType)         | topic-detect (Topic)            |
|-------------------|-------------------------------------|---------------------------------|
| 粒度              | 細かい (足し算/引き算/...)           | 粗い (算数 / 国語 / 英語 ...)   |
| 用途              | ヒント文の選択                       | 進捗ログの集計キー               |
| 例                | `arithmetic_add`                     | `math`                          |
| 重複              | 1テキスト = 1タイプ                  | 1テキスト = 1トピック (主要)    |

ProblemType → Topic への単純マッピングで第一近似は得られる:
- `arithmetic_*` → `math`
- `kanji` / `reading` → `japanese`
- `english_word` → `english`
- `unknown` → `unknown`

しかし、ProblemType が `unknown` でも教科判定はキーワードで可能なケース
(例: 「理科」「実験」「植物」など) を別ルートで救う。

## トピック定義
```typescript
export type Topic =
  | 'math'        // 算数・数学
  | 'japanese'    // 国語 (漢字・読解)
  | 'english'     // 英語
  | 'science'     // 理科
  | 'social'      // 社会
  | 'other'       // 分類不能
  | 'unknown';    // 入力が空など
```

英語圏 (homeschool) も想定し、Topic 名は内部キーとして英語表記で固定する。
表示文字列は `_locales/{ja,en}/messages.json` の `topic_*` で多言語化する。

## インタフェース
```typescript
export interface TopicDetectionResult {
  topic: Topic;
  confidence: number;     // 0..1
  source: 'problem-type' | 'keyword' | 'fallback';
}

export function detectTopic(text: string, problemType?: ProblemType): TopicDetectionResult;
```

`problemType` は省略可。渡された場合は **先に** problem-type マッピングを試し、
`unknown` の場合のみキーワード判定にフォールバックする。

## 検出ロジック
1. **空文字チェック** → `{ topic: 'unknown', confidence: 0, source: 'fallback' }`
2. **problemType 引数があれば** マッピング表で変換。`unknown` 以外なら即返す
   (confidence は元の confidence を引き継ぎ、source は `'problem-type'`)
3. **キーワード判定** (順序が優先順位):
   - `math`: 「算数」「数学」「計算」「math」「addition」「subtraction」/ 数字 + 演算子
   - `japanese`: 「国語」「漢字」「文章」「読解」/ 句点 (`。`) を含む長文
   - `english`: 「英語」「english」/ ASCII 単語のみ + ja UI
   - `science`: 「理科」「実験」「観察」「植物」「動物」「science」「experiment」
   - `social`: 「社会」「歴史」「地理」「縄文」「明治」「social studies」「history」「geography」
4. **どれにも該当しない** → `{ topic: 'other', confidence: 0.2, source: 'fallback' }`

## confidence 設計
- `problem-type` 経由: 0.85 (problemType の判定が高精度なので少し下げる)
- キーワード強一致 (教科名そのもの): 0.8
- キーワード弱一致 (関連語のみ): 0.5
- `other`: 0.2
- `unknown`: 0.0

## データフロー
```
[OCR text] ── (optional) ──→ [ProblemType from hint-detector]
     │                              │
     └───────────┬──────────────────┘
                 ▼
         [detectTopic]
                 │
                 ▼
     [TopicDetectionResult]
                 │
                 ▼
   HomeworkItem.topic ← (T026 progress-log で保存)
```

## ストレージ統合
- `HomeworkItem.topic: string` は既に storage.ts で定義済み
- T023 (実装) で `popup.ts` の OCR → hint 生成フローに `detectTopic` を挿入し、
  `HomeworkItem` 保存時に topic も含める
- 集計は T025-T027 (progress-log) でやる

## i18n
`_locales/ja/messages.json` / `_locales/en/messages.json` に以下を追加 (T023):
```
topic_math:      算数・数学 / Math
topic_japanese:  国語 / Japanese
topic_english:   英語 / English
topic_science:   理科 / Science
topic_social:    社会 / Social Studies
topic_other:     その他 / Other
topic_unknown:   未判定 / Not detected
```

## テスト方針 (T024)
- 純関数なので Node の `tsx` か `vite-node` で直接呼べる
- ケース表 (期待値):
  - `"3 + 5 = ?"` → `math` (problem-type 経由)
  - `"漢字の読み方を答えよ"` → `japanese` (キーワード)
  - `"apple"` → `english` (problem-type 経由)
  - `"植物の観察をしました"` → `science` (キーワード)
  - `"江戸時代の歴史"` → `social` (キーワード)
  - `""` → `unknown`
  - `"よくわからない文章"` → `other` (キーワード弱一致なし)

## Premium との関係
- 無料: 主要 5 教科 + other / unknown
- Premium (T031 以降): サブカテゴリ ("分数", "比", "文字式" など) と教科横断集計
  → 本タスクでは触らない

## 実装ステップ (T023)
1. `src/topic-detector.ts` を新規作成 (純関数, chrome 依存なし)
2. `_locales/{ja,en}/messages.json` に `topic_*` を追加
3. `popup.ts` で OCR → hint 生成と同じ箇所で `detectTopic` を呼び、`HomeworkItem.topic` に保存
4. (UI 表示は progress-log T026 でやる、ここでは保存だけ)
