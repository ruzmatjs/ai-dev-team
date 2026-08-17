import Anthropic from "@anthropic-ai/sdk";
import { CompletionInput, LLMProvider } from "../types/agent.types";

/**
 * Anthropic Claude provayderi (Developer agent uchun ishlatiladi).
 */
export class AnthropicService implements LLMProvider {
  readonly name = "Anthropic";
  private client: Anthropic;

  constructor(apiKey: string, private model: string) {
    this.client = new Anthropic({ apiKey });
  }

  async complete({ system, prompt, json }: CompletionInput): Promise<string> {
    const systemPrompt = json
      ? system +
        "\n\nJavobingiz FAQAT yaroqli JSON obyekti bo'lsin. " +
        "Hech qanday izoh, tushuntirish yoki markdown code fence ishlatmang."
      : system;

    try {
      const res = await this.client.messages.create({
        model: this.model,
        max_tokens: 8000,
        system: systemPrompt,
        messages: [{ role: "user", content: prompt }],
      });

      return res.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("\n")
        .trim();
    } catch (err) {
      throw mapAnthropicError(err);
    }
  }
}

function mapAnthropicError(err: unknown): Error {
  const e = err as { status?: number; message?: string };
  if (e?.status === 401) return new Error("Anthropic: API key noto'g'ri (401).");
  if (e?.status === 429) return new Error("Anthropic: rate limit (429).");
  if (e?.status && e.status >= 500) return new Error(`Anthropic: server xatosi (${e.status}).`);
  return new Error(`Anthropic so'rovi muvaffaqiyatsiz: ${e?.message ?? String(err)}`);
}
