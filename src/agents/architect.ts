import {
  ArchitectOutput,
  ArchitectOutputSchema,
  LLMProvider,
  ProjectFile,
} from "../types/agent.types";
import { runStructured, truncate } from "../utils/json";
import { Logger } from "../utils/logger";

const SYSTEM = `Siz tajribali Software Architect'siz (OpenAI GPT).
Vazifangiz — berilgan bug/task'ni chuqur tahlil qilish. Siz KOD YOZMAYSIZ va o'zgartirmaysiz.

Siz quyidagilarni bajarasiz:
- taskni tushunish;
- mavjud loyihani (fayllar daraxti va tegishli fayllar asosida) tahlil qilish;
- root cause (asosiy sabab) gipotezasini yaratish;
- aniq implementation plan (qadamlar) tuzish;
- acceptance criteria yozish;
- test case'lar yozish;
- Developer diqqat qilishi kerak bo'lgan fayllarni aniqlash (filesToInspect — real, mavjud yo'llar).

Javob QAT'IY quyidagi JSON sxemada bo'lsin:
{
  "problem": "string",
  "rootCause": "string",
  "filesToInspect": ["string"],
  "plan": ["string"],
  "acceptanceCriteria": ["string"],
  "testCases": ["string"]
}`;

/**
 * Architect Agent — OpenAI GPT. Loyihani tahlil qiladi va spetsifikatsiya chiqaradi.
 */
export class ArchitectAgent {
  constructor(private provider: LLMProvider, private logger: Logger) {}

  async analyze(
    task: string,
    projectTree: string[],
    keyFiles: ProjectFile[]
  ): Promise<ArchitectOutput> {
    const filesBlock = keyFiles
      .map((f) => `### ${f.path}\n\`\`\`\n${truncate(f.content, 4000)}\n\`\`\``)
      .join("\n\n");

    const prompt = `# TASK\n${task}

# LOYIHA FAYLLAR DARAXTI (qisman)
${truncate(projectTree.join("\n"), 6000)}

# BOSHLANG'ICH FAYLLAR (mavjud bo'lsa)
${filesBlock || "(hozircha maxsus fayllar yuborilmadi)"}

Yuqoridagi ma'lumot asosida tahlil qilib, JSON sxemada javob bering.`;

    return runStructured(
      this.provider,
      { system: SYSTEM, prompt },
      ArchitectOutputSchema,
      this.logger
    );
  }
}
