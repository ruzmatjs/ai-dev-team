import OpenAI from "openai";
import { CompletionInput, LLMProvider } from "../types/agent.types";

/**
 * OpenAI GPT provayderi (Architect agent uchun ishlatiladi).
 */
export class OpenAIService implements LLMProvider {
  readonly name = "OpenAI";
  private client: OpenAI;

  constructor(apiKey: string, private model: string) {
    this.client = new OpenAI({ apiKey });
  }

  async complete({ system, prompt, json }: CompletionInput): Promise<string> {
    try {
      const res = await this.client.chat.completions.create({
        model: this.model,
        temperature: 0.2,
        response_format: json ? { type: "json_object" } : undefined,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      });
      return res.choices[0]?.message?.content ?? "";
    } catch (err) {
      throw mapOpenAIError(err);
    }
  }
}

function mapOpenAIError(err: unknown): Error {
  const e = err as { status?: number; message?: string };
  if (e?.status === 401) return new Error("OpenAI: API key noto'g'ri (401).");
  if (e?.status === 429) return new Error("OpenAI: rate limit yoki kvota tugadi (429).");
  if (e?.status && e.status >= 500) return new Error(`OpenAI: server xatosi (${e.status}).`);
  return new Error(`OpenAI so'rovi muvaffaqiyatsiz: ${e?.message ?? String(err)}`);
}
