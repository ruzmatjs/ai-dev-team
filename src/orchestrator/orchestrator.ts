import * as fs from "fs";
import * as path from "path";

import { Config } from "../config";
import { Logger } from "../utils/logger";
import { listProjectFiles, readProjectFile, writeProjectFile } from "../utils/fs";

import { OpenAIService } from "../services/openai.service";
import { AnthropicService } from "../services/anthropic.service";
import { GeminiService } from "../services/gemini.service";
import { GitService } from "../services/git.service";
import { TestRunnerService } from "../services/test-runner.service";

import { ArchitectAgent } from "../agents/architect";
import { DeveloperAgent } from "../agents/developer";
import { QAAgent } from "../agents/qa";

import {
  DeveloperOutput,
  ProjectFile,
  QAOutput,
  TestResult,
} from "../types/agent.types";

export type OrchestratorResult = "COMPLETED" | "FAILED";

/**
 * Orchestrator — TASK dan Git commit'gacha bo'lgan butun pipeline'ni boshqaradi:
 * Architect -> Developer -> Tests -> QA -> (REJECTED bo'lsa loop) -> APPROVED -> Git commit.
 */
export class Orchestrator {
  private logger = new Logger();
  private architect: ArchitectAgent;
  private developer: DeveloperAgent;
  private qa: QAAgent;
  private git: GitService;
  private testRunner: TestRunnerService;

  constructor(private config: Config) {
    this.architect = new ArchitectAgent(
      new OpenAIService(config.openaiApiKey, config.openaiModel),
      this.logger
    );
    this.developer = new DeveloperAgent(
      new AnthropicService(config.anthropicApiKey, config.claudeModel),
      this.logger
    );
    this.qa = new QAAgent(
      new GeminiService(config.geminiApiKey, config.geminiModel),
      this.logger
    );
    this.git = new GitService(config.targetProjectPath);
    this.testRunner = new TestRunnerService(config.targetProjectPath);
  }

  async run(task: string): Promise<OrchestratorResult> {
    const root = this.config.targetProjectPath;
    let result: OrchestratorResult = "FAILED";

    try {
      await this.preflight(root);

      // ---- Git: original branchni saqlab, AI branch yaratamiz ----
      const originalBranch = await this.git.currentBranch();
      const branch = `ai-agent/task-${Date.now()}`;
      await this.git.createBranch(branch);
      this.logger.step("🌿", "Git", `branch yaratildi: ${branch}`);
      this.logger.info(`original branch: ${originalBranch} (o'zgartirilmaydi)`);
      this.logger.blank();

      // ---- Architect (OpenAI) ----
      this.logger.step("🧠", "Architect", "ANALYZING");
      const tree = listProjectFiles(root);
      const spec = await this.timed("Architect", 0, () =>
        this.architect.analyze(task, tree, this.collectFiles(root, tree, task))
      );
      this.logger.step("🧠", "Architect", "DONE");
      this.logger.info(`root cause: ${spec.rootCause}`);
      this.logger.info(`filesToInspect: ${spec.filesToInspect.join(", ") || "(yo'q)"}`);
      this.logger.blank();

      // Developer/QA uchun boshlang'ich fayllar konteksti
      let contextFiles = this.readFiles(root, spec.filesToInspect);

      // ---- Iteratsiya loop: Developer -> Tests -> QA ----
      let qaOut: QAOutput | null = null;
      let devOut: DeveloperOutput | null = null;
      let changedFiles: ProjectFile[] = [];
      let tests: TestResult[] = [];

      for (let iteration = 1; iteration <= this.config.maxIterations; iteration++) {
        const isFirst = iteration === 1;
        this.logger.step("👨‍💻", "Claude", isFirst ? "IMPLEMENTING" : "FIXING");

        const feedback =
          !isFirst && qaOut
            ? { qa: qaOut, testOutput: tests.map((t) => t.output).join("\n") }
            : undefined;

        devOut = await this.timed("Developer", iteration, () =>
          this.developer.implement(task, spec, contextFiles, feedback)
        );

        // O'zgarishlarni target loyihaga yozamiz (faqat loyiha ichida)
        changedFiles = this.applyChanges(root, devOut);
        this.logger.step("👨‍💻", "Claude", "DONE");
        this.logger.info(`summary: ${devOut.summary}`);
        this.logger.info(
          `changedFiles: ${changedFiles.map((f) => f.path).join(", ") || "(yo'q)"}`
        );
        this.logger.blank();

        // ---- Tests ----
        this.logger.step("🧪", "Tests", "RUNNING");
        tests = [await this.testRunner.runBuild(), await this.testRunner.runTests()];
        const testsOk = tests.every((t) => t.success);
        this.logger.step("🧪", "Tests", testsOk ? "PASSED" : "FAILED");
        for (const t of tests) {
          this.logger.info(`${t.command}: ${t.skipped ? "SKIPPED" : t.success ? "PASSED" : "FAILED"}`);
        }
        this.logger.blank();

        // ---- QA (Gemini) ----
        this.logger.step("🧪", "Gemini", "REVIEWING");
        qaOut = await this.timed("QA", iteration, () =>
          this.qa.review(task, spec, devOut!, changedFiles, tests)
        );
        this.logger.step("🧪", "Gemini", qaOut.status);
        if (qaOut.status === "REJECTED") {
          for (const b of qaOut.bugs) {
            this.logger.info(`bug [${b.severity}] ${b.file}: ${b.description}`);
          }
        }
        this.logger.blank();

        if (qaOut.status === "APPROVED" && testsOk) {
          break;
        }

        // Keyingi iteratsiya uchun kontekstni yangilaymiz (yangi yozilgan fayllar)
        const inspectPaths = Array.from(
          new Set([...spec.filesToInspect, ...changedFiles.map((f) => f.path)])
        );
        contextFiles = this.readFiles(root, inspectPaths);

        if (iteration === this.config.maxIterations) {
          this.logger.warn(`MAX_ITERATIONS (${this.config.maxIterations}) ga yetildi.`);
        }
      }

      // ---- Yakuniy qaror ----
      const finalOk =
        qaOut?.status === "APPROVED" && tests.every((t) => t.success);

      if (finalOk) {
        this.logger.step("🌿", "Git", "COMMITTING");
        if (await this.git.hasChanges()) {
          await this.git.commitAll("feat(ai-agent): fix task");
          this.logger.step("🌿", "Git", "COMMITTED");
        } else {
          this.logger.step("🌿", "Git", "NO CHANGES");
        }
        this.logger.blank();
        this.logger.section("✅ TASK COMPLETED");
        result = "COMPLETED";
      } else {
        this.logger.blank();
        this.logger.section("❌ FAILED — QA APPROVED bermadi (commit qilinmadi)");
        result = "FAILED";
      }
    } catch (err) {
      this.logger.blank();
      this.logger.error((err as Error).message);
      this.logger.section("❌ FAILED");
      result = "FAILED";
    } finally {
      const logFile = this.logger.flushToFile(path.join(__dirname, "..", "..", "workspace", "logs"));
      if (logFile) this.logger.info(`Log saqlandi: ${logFile}`);
    }

    return result;
  }

  /* --------------------------- yordamchilar --------------------------- */

  private async preflight(root: string): Promise<void> {
    if (!fs.existsSync(root)) {
      throw new Error(`Target loyiha topilmadi: ${root}`);
    }
    if (!fs.existsSync(path.join(root, "package.json"))) {
      throw new Error(`package.json topilmadi: ${root} (Node/Angular loyiha kutilgan edi)`);
    }
    if (!(await this.git.isGitRepo())) {
      throw new Error(`Bu papka git repository emas: ${root}`);
    }
  }

  /** Architect uchun boshlang'ich muhim fayllarni yig'adi (task kalit so'zlariga qarab). */
  private collectFiles(root: string, tree: string[], task: string): ProjectFile[] {
    const keywords = task
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);

    const scored = tree
      .filter((p) => /\.(ts|html|scss|css|js)$/.test(p))
      .map((p) => {
        const lower = p.toLowerCase();
        const score = keywords.reduce((s, k) => (lower.includes(k) ? s + 1 : s), 0);
        return { path: p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    return this.readFiles(
      root,
      scored.map((s) => s.path)
    );
  }

  private readFiles(root: string, paths: string[]): ProjectFile[] {
    const out: ProjectFile[] = [];
    for (const p of paths) {
      try {
        const content = readProjectFile(root, p);
        if (content !== null) out.push({ path: p, content });
      } catch {
        // xavfsizlik tekshiruvidan o'tmagan yoki mavjud bo'lmagan yo'llar e'tiborsiz qoldiriladi
      }
    }
    return out;
  }

  /** Developer qaytargan o'zgarishlarni diskka yozadi (faqat loyiha ichida). */
  private applyChanges(root: string, dev: DeveloperOutput): ProjectFile[] {
    const applied: ProjectFile[] = [];
    for (const change of dev.changedFiles) {
      try {
        writeProjectFile(root, change.path, change.content);
        applied.push({ path: change.path, content: change.content });
      } catch (err) {
        this.logger.warn(`Fayl yozilmadi (${change.path}): ${(err as Error).message}`);
      }
    }
    return applied;
  }

  private async timed<T>(
    agent: string,
    iteration: number,
    fn: () => Promise<T>
  ): Promise<T> {
    const start = Date.now();
    const out = await fn();
    const durationMs = Date.now() - start;
    this.logger.record({
      agent,
      iteration,
      status: "done",
      durationMs,
      input: "(kontekst)",
      output: JSON.stringify(out).slice(0, 4000),
      timestamp: new Date().toISOString(),
    });
    this.logger.info(`${agent} bajarildi: ${durationMs} ms`);
    return out;
  }
}
