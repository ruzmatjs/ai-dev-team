import { z } from "zod";
import { LLMProvider } from "../types/agent.types";
import { Logger } from "./logger";

/**
 * LLM javobidan JSON matnini ajratib oladi:
 *  - ```json ... ``` kabi kod fence'larini olib tashlaydi,
 *  - birinchi "{" dan oxirgi "}" gacha bo'lgan qismni kesib oladi.
 */
export function extractJsonString(raw: string): string {
  let s = raw.trim();

  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1]) {
    s = fence[1].trim();
  }

  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    s = s.slice(start, end + 1);
  }
  return s;
}

/**
 * Provayderdan strukturaviy (JSON) javob oladi va Zod sxemasi bilan tekshiradi.
 * JSON noto'g'ri bo'lsa — controlled retry (2 urinish) qiladi.
 */
export async function runStructured<T>(
  provider: LLMProvider,
  input: { system: string; prompt: string },
  schema: z.ZodType<T>,
  logger?: Logger
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const prompt =
      attempt === 1
        ? input.prompt
        : input.prompt +
          "\n\nMUHIM: oldingi javobingiz sxemaga mos yaroqli JSON emas edi. " +
          "Faqat sxemaga mos, yagona JSON obyektini qaytaring — hech qanday izoh yoki markdown yo'q.";

    const raw = await provider.complete({ system: input.system, prompt, json: true });

    try {
      const parsed = JSON.parse(extractJsonString(raw));
      return schema.parse(parsed);
    } catch (err) {
      lastError = err;
      logger?.warn(
        `${provider.name}: JSON parse muvaffaqiyatsiz (urinish ${attempt}/2), qayta so'ralmoqda...`
      );
    }
  }

  throw new Error(
    `${provider.name} provayderdan yaroqli strukturaviy javob olinmadi: ${String(lastError)}`
  );
}

/** Uzun matnni token tejash uchun qisqartiradi. */
export function truncate(text: string, max = 8000): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "\n/* ... (qisqartirildi) ... */";
}
