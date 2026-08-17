import { z } from "zod";

/**
 * LLM provider abstraksiyasi.
 * Har bir AI provayder (OpenAI, Anthropic, Gemini) shu interfeysni implement qiladi,
 * shuning uchun agentlar aniq provayderga qattiq bog'lanib qolmaydi.
 */
export interface CompletionInput {
  /** Tizim (system) ko'rsatmasi — agentning roli va qoidalari. */
  system: string;
  /** Foydalanuvchi (user) so'rovi — asosiy kontekst va vazifa. */
  prompt: string;
  /** true bo'lsa, provayderdan faqat JSON qaytarish so'raladi. */
  json?: boolean;
}

export interface LLMProvider {
  /** Insonga tushunarli provayder nomi (log uchun). */
  readonly name: string;
  /** Modelga so'rov yuborib, matn javob qaytaradi. */
  complete(input: CompletionInput): Promise<string>;
}

/* ----------------------- Architect (OpenAI GPT) ----------------------- */

export const ArchitectOutputSchema = z.object({
  problem: z.string(),
  rootCause: z.string(),
  filesToInspect: z.array(z.string()).default([]),
  plan: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
  testCases: z.array(z.string()).default([]),
});
export type ArchitectOutput = z.infer<typeof ArchitectOutputSchema>;

/* ----------------------- Developer (Claude) --------------------------- */

export const DeveloperFileChangeSchema = z.object({
  /** Loyiha ildiziga nisbatan yo'l, masalan: src/app/polygon/polygon.component.ts */
  path: z.string().min(1),
  /** Faylning to'liq yangi mazmuni (butun fayl qayta yoziladi). */
  content: z.string(),
});
export type DeveloperFileChange = z.infer<typeof DeveloperFileChangeSchema>;

export const DeveloperOutputSchema = z.object({
  status: z.literal("IMPLEMENTED"),
  changedFiles: z.array(DeveloperFileChangeSchema).default([]),
  summary: z.string(),
  testsAdded: z.array(z.string()).default([]),
});
export type DeveloperOutput = z.infer<typeof DeveloperOutputSchema>;

/* ----------------------- QA (Gemini) ---------------------------------- */

export const QABugSchema = z.object({
  description: z.string(),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  file: z.string().default(""),
  suggestedFix: z.string().default(""),
});
export type QABug = z.infer<typeof QABugSchema>;

export const QAOutputSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  bugs: z.array(QABugSchema).default([]),
  requiredFixes: z.array(z.string()).default([]),
  additionalTests: z.array(z.string()).default([]),
});
export type QAOutput = z.infer<typeof QAOutputSchema>;

/* ----------------------- Umumiy kontekst ------------------------------ */

export interface ProjectFile {
  path: string;
  content: string;
}

export interface TestResult {
  /** Qaysi buyruq ishlatildi, masalan: "npm run build". */
  command: string;
  success: boolean;
  /** Bajarilmadi (script yo'q) bo'lsa true. */
  skipped: boolean;
  output: string;
}

export interface AgentLogEntry {
  agent: string;
  iteration: number;
  status: string;
  durationMs: number;
  input: string;
  output: string;
  timestamp: string;
}
