# pi-no-action-nudge

Pi coding agent 用の拡張。**ツールを1つも呼ばず、短文の「〜します」宣言だけで終わったターン**を1回だけ自動で促す。

## 動作

ターン終了時に次のどちらかを検出したら、非表示の `custom_message`（`customType: "no-action-nudge"`）を差し込み、同じターン内で1回だけ実行を促す。

1. **宣言止まり**: ツール呼び出し 0 回、本文 300 字以内、最後の文が「〜ます」で終わる疑問文・状態表現（〜しています/ございます/ています/でいます）でない
2. **markup 漏れ**: 本文のテキストとして `<atem:function_calls>` / `<function_calls>` の閉じタグが出力され、構造化された `toolCall` が無い（実行されずに終わったターン）

人間の発言ごとに最大1回だけ促すので、無限ループしない。`custom_message` なので human input hook は再発火しない。

## 導入

`no-action-nudge.ts` を Pi の拡張フォルダにコピーする。

```sh
cp no-action-nudge.ts ~/.pi/agent/extensions/no-action-nudge.ts
```

Pi を再起動すると読み込まれる。`@earendil-works/pi-coding-agent` は型 import のみで実行時依存なし。

## 判定関数

- `isPromiseOnly(content)` — 宣言止まりか
- `isLeakedToolCallMarkup(content)` — markup 漏れか

単体でテストしたい場合はこの2つを直接 import できる。

## License

MIT
