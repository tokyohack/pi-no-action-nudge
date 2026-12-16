// 宣言だけで終わるターン（ツールを0回呼び、短文で「〜します」と書いて終わる）を1回だけ自動で促す。
// 実測: 一部のモデル群で全ターンの 1〜2% がこれになり、effort を変えても率は変わらない。
// 人間の発言ごとに最大1回だけ促す（無限ループ防止）。促しは custom_message なので human input hook は走らない。
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent"

const CUSTOM_TYPE = "no-action-nudge"
const MAX_TEXT = 300
const PROMISE = /ます/
const NOT_PROMISE = /(ございます|しています|ています|でいます)/
const QUESTION_END = /[?？]|か\s*$/
// ツール呼び出し markup が本文テキストとして漏れた形（一部モデルで実測）。
// 本文が閉じタグで終わる場合だけ拾い、会話中の引用には反応させない。
const LEAKED_MARKUP_END = /<\/(atem:)?function_calls>\s*$/

function textOf(content: unknown): string {
  const parts = Array.isArray(content) ? content : []
  return parts
    .filter((p): p is { type: string; text?: string } => !!p && typeof p === "object")
    .filter((p) => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("\n")
    .trim()
}

/** 本文にツール呼び出し markup が残り、構造化 toolCall が無い＝実行されずに終わったターン。 */
export function isLeakedToolCallMarkup(content: unknown): boolean {
  const parts = Array.isArray(content) ? content : []
  const hasToolCall = parts.some((p) => !!p && typeof p === "object" && (p as { type?: string }).type === "toolCall")
  if (hasToolCall) return false
  return LEAKED_MARKUP_END.test(textOf(content))
}

export function isPromiseOnly(content: unknown): boolean {
  const text = textOf(content)
  if (!text || text.length > MAX_TEXT) return false
  // 最後の文だけで判定する: 「完了しました。次は item を作ります」は宣言止まりとして促す対象
  const sentences = text.split(/[。．！!\n]/).map((s) => s.trim()).filter(Boolean)
  const last = sentences[sentences.length - 1] ?? text
  if (QUESTION_END.test(last)) return false
  if (NOT_PROMISE.test(last)) return false
  return PROMISE.test(last)
}

export default function (pi: ExtensionAPI) {
  let nudged = false

  pi.on("input", async (event) => {
    if (event.source !== "extension") nudged = false
    return { action: "continue" as const }
  })

  pi.on("turn_end", async (event) => {
    const e = event as unknown as { outcome?: string; toolResults?: unknown[]; message?: unknown; entries?: unknown[] }
    if (nudged || e.outcome !== "completed") return
    const message = (e.message ?? {}) as { content?: unknown }
    // markup 漏れはツールが1回でも走ったターンでも起きる（同じターン内で片方だけ実行される）ので先に判定する
    const leaked = isLeakedToolCallMarkup(message.content)
    if (!leaked) {
      if (e.toolResults && e.toolResults.length > 0) return
      if (!isPromiseOnly(message.content)) return
    }

    nudged = true
    return {
      entries: [
        ...(e.entries ?? []),
        {
          type: "custom_message",
          customType: CUSTOM_TYPE,
          display: false,
          content: leaked
            ? "直前の応答はツール呼び出しを本文のテキストとして書いただけで、実行されていません。構造化されたツール呼び出し（function call）として今すぐ呼び出し、結果を報告してください。markup を本文に書くのは不可。"
            : "直前の応答は宣言だけで、ツールを1つも呼んでいません。今すぐ必要なツールを呼んで実行し、結果を報告してください。説明だけの応答は不可。",
        },
      ],
      continue: true,
    }
  })
}
