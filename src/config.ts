import * as dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const ConfigSchema = z.object({
  openaiApiKey: z.string().min(1, "OPENAI_API_KEY .env faylida ko'rsatilishi shart"),
  anthropicApiKey: z.string().min(1, "ANTHROPIC_API_KEY .env faylida ko'rsatilishi shart"),
  geminiApiKey: z.string().min(1, "GEMINI_API_KEY .env faylida ko'rsatilishi shart"),
  openaiModel: z.string().min(1).default("gpt-4o"),
  claudeModel: z.string().min(1).default("claude-opus-4-8"),
  geminiModel: z.string().min(1).default("gemini-2.5-pro"),
  maxIterations: z.coerce.number().int().positive().default(5),
  targetProjectPath: z.string().min(1, "TARGET_PROJECT_PATH .env faylida ko'rsatilishi shart"),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const parsed = ConfigSchema.safeParse({
    openaiApiKey: process.env.OPENAI_API_KEY,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    geminiApiKey: process.env.GEMINI_API_KEY,
    openaiModel: process.env.OPENAI_MODEL || undefined,
    claudeModel: process.env.CLAUDE_MODEL || undefined,
    geminiModel: process.env.GEMINI_MODEL || undefined,
    maxIterations: process.env.MAX_ITERATIONS || undefined,
    targetProjectPath: process.env.TARGET_PROJECT_PATH,
  });

  if (!parsed.success) {
    const envNames: Record<string, string> = {
      openaiApiKey: "OPENAI_API_KEY",
      anthropicApiKey: "ANTHROPIC_API_KEY",
      geminiApiKey: "GEMINI_API_KEY",
      targetProjectPath: "TARGET_PROJECT_PATH",
      maxIterations: "MAX_ITERATIONS",
    };
    const issues = parsed.error.issues
      .map((i) => {
        const field = String(i.path[0] ?? "");
        return `  - ${envNames[field] ?? field}: ${i.message}`;
      })
      .join("\n");
    throw new Error(`Konfiguratsiya xatosi (.env faylini tekshiring):\n${issues}`);
  }
  return parsed.data;
}
