import { GoogleGenAI } from "@google/genai";
import { CompletionInput, LLMProvider } from "../types/agent.types";

/**
 * Google Gemini provayderi (QA agent uchun ishlatiladi).
 */
export class GeminiService implements LLMProvider {
  readonly name = "Gemini";
  private client: GoogleGenAI;

  constructor(apiKey: string, private model: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async complete({ system, prompt, json }: CompletionInput): Promise<string> {
    try {
      const res = await this.client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          systemInstruction: system,
          temperature: 0.2,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
      });
      return res.text ?? "";
    } catch (err) {
      throw mapGeminiError(err);
    }
  }
}

function mapGeminiError(err: unknown): Error {
  const e = err as { status?: number; message?: string };
  const msg = e?.message ?? String(err);
  if (/api key|permission|401|403/i.test(msg)) return new Error("Gemini: API key noto'g'ri yoki ruxsat yo'q.");
  if (/429|quota|rate/i.test(msg)) return new Error("Gemini: rate limit yoki kvota tugadi (429).");
  return new Error(`Gemini so'rovi muvaffaqiyatsiz: ${msg}`);
}
