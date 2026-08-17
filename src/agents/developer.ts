import {
  ArchitectOutput,
  DeveloperOutput,
  DeveloperOutputSchema,
  LLMProvider,
  ProjectFile,
  QAOutput,
} from "../types/agent.types";
import { runStructured, truncate } from "../utils/json";
import { Logger } from "../utils/logger";

const SYSTEM = `Siz tajribali Senior Developer'siz (Anthropic Claude).
Architect spetsifikatsiyasi asosida MINIMAL, production-ready fix yozasiz.

Qoidalar:
- mavjud arxitekturani buzmang;
- faqat kerakli fayllarni o'zgartiring;
- har bir o'zgartirilgan fayl uchun faylning TO'LIQ yangi mazmunini qaytaring (butun fayl qayta yoziladi);
- kerak bo'lsa test yozing;
- QA feedback bo'lsa, aynan shu muammolarni tuzating.

Javob QAT'IY quyidagi JSON sxemada bo'lsin:
{
  "status": "IMPLEMENTED",
  "changedFiles": [{ "path": "src/...", "content": "<faylning to'liq yangi mazmuni>" }],
  "summary": "string",
  "testsAdded": ["string"]
}

MUHIM: "content" maydonida faylning butun, to'liq mazmuni bo'lishi shart (diff emas).`;

/**
 * Developer Agent — Anthropic Claude. Fayllarga o'zgartirish (to'liq mazmun) qaytaradi.
 */
export class DeveloperAgent {
  constructor(private provider: LLMProvider, private logger: Logger) {}

  async implement(
    task: string,
    spec: ArchitectOutput,
    files: ProjectFile[],
    feedback?: { qa: QAOutput; testOutput: string }
  ): Promise<DeveloperOutput> {
    const filesBlock = files
      .map((f) => `### ${f.path}\n\`\`\`\n${truncate(f.content, 6000)}\n\`\`\``)
      .join("\n\n");

    const feedbackBlock = feedback
      ? `\n# QA FEEDBACK (bularni tuzating)
Bugs:
${feedback.qa.bugs.map((b) => `- [${b.severity}] ${b.file}: ${b.description} — Fix: ${b.suggestedFix}`).join("\n") || "(yo'q)"}
Required fixes:
${feedback.qa.requiredFixes.map((r) => `- ${r}`).join("\n") || "(yo'q)"}
Test natijasi:
${truncate(feedback.testOutput, 3000)}`
      : "";

    const prompt = `# TASK\n${task}

# ARCHITECT SPEC
Problem: ${spec.problem}
Root cause: ${spec.rootCause}
Plan:
${spec.plan.map((p) => `- ${p}`).join("\n")}
Acceptance criteria:
${spec.acceptanceCriteria.map((c) => `- ${c}`).join("\n")}

# TEGISHLI FAYLLAR (joriy mazmun)
${filesBlock || "(fayllar yuborilmadi — kerakli fayllarni o'zingiz aniqlab yozing)"}
${feedbackBlock}

Kodni tuzating va JSON sxemada javob bering.`;

    return runStructured(
      this.provider,
      { system: SYSTEM, prompt },
      DeveloperOutputSchema,
      this.logger
    );
  }
}
