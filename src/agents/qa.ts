import {
  ArchitectOutput,
  DeveloperOutput,
  LLMProvider,
  ProjectFile,
  QAOutput,
  QAOutputSchema,
  TestResult,
} from "../types/agent.types";
import { runStructured, truncate } from "../utils/json";
import { Logger } from "../utils/logger";

const SYSTEM = `Siz mustaqil QA Engineer'siz (Google Gemini).
Developer xulosasiga KO'R-KO'RONA ISHONMAYSIZ — kodni o'zingiz mustaqil tekshirasiz.

Tekshirasiz:
- original requirement va acceptance criteria bajarilganmi;
- implementation to'g'rimi (edge case'lar, regression);
- TypeScript xatolari, Angular lifecycle muammolari;
- performance va UX;
- testlar yetarlimi;
- build/test natijalari muvaffaqiyatli o'tganmi.

Agar hammasi joyida bo'lsa: status = "APPROVED".
Agar biror muammo bo'lsa: status = "REJECTED" va aniq bugs/requiredFixes bering.

Javob QAT'IY quyidagi JSON sxemada bo'lsin:
{
  "status": "APPROVED" | "REJECTED",
  "bugs": [{ "description": "string", "severity": "low|medium|high|critical", "file": "string", "suggestedFix": "string" }],
  "requiredFixes": ["string"],
  "additionalTests": ["string"]
}`;

/**
 * QA Agent — Google Gemini. Mustaqil ravishda review qiladi.
 */
export class QAAgent {
  constructor(private provider: LLMProvider, private logger: Logger) {}

  async review(
    task: string,
    spec: ArchitectOutput,
    dev: DeveloperOutput,
    changedFiles: ProjectFile[],
    tests: TestResult[]
  ): Promise<QAOutput> {
    const filesBlock = changedFiles
      .map((f) => `### ${f.path}\n\`\`\`\n${truncate(f.content, 6000)}\n\`\`\``)
      .join("\n\n");

    const testsBlock = tests
      .map(
        (t) =>
          `- ${t.command}: ${t.skipped ? "SKIPPED" : t.success ? "PASSED" : "FAILED"}\n${truncate(t.output, 2000)}`
      )
      .join("\n\n");

    const prompt = `# ORIGINAL TASK\n${task}

# ACCEPTANCE CRITERIA
${spec.acceptanceCriteria.map((c) => `- ${c}`).join("\n")}

# ARCHITECT TEST CASES
${spec.testCases.map((c) => `- ${c}`).join("\n")}

# DEVELOPER XULOSASI (ishonmang, tekshiring)
${dev.summary}
Testlar qo'shildi: ${dev.testsAdded.join(", ") || "(yo'q)"}

# O'ZGARTIRILGAN FAYLLAR (haqiqiy mazmun)
${filesBlock || "(o'zgarish yo'q)"}

# BUILD/TEST NATIJALARI
${testsBlock || "(natija yo'q)"}

Mustaqil review qiling va JSON sxemada javob bering.`;

    return runStructured(
      this.provider,
      { system: SYSTEM, prompt },
      QAOutputSchema,
      this.logger
    );
  }
}
