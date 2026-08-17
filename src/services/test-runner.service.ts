import * as fs from "fs";
import * as path from "path";
import { safeExec } from "../utils/exec";
import { TestResult } from "../types/agent.types";
import { truncate } from "../utils/json";

/**
 * Target loyihaning package.json'idagi scriptlarni aniqlab, build va test'ni ishga tushiradi.
 * Natijalar Developer va QA agentlariga uzatiladi.
 */
export class TestRunnerService {
  constructor(private projectPath: string) {}

  private readScripts(): Record<string, string> {
    const pkgPath = path.join(this.projectPath, "package.json");
    if (!fs.existsSync(pkgPath)) return {};
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      return pkg.scripts ?? {};
    } catch {
      return {};
    }
  }

  private async runScript(scriptName: string, extraArgs: string[] = []): Promise<TestResult> {
    const scripts = this.readScripts();
    const command = `npm run ${scriptName}`;

    if (!scripts[scriptName]) {
      return { command, success: true, skipped: true, output: `"${scriptName}" scripti topilmadi — o'tkazib yuborildi.` };
    }

    const args = ["run", scriptName, ...(extraArgs.length ? ["--", ...extraArgs] : [])];
    const res = await safeExec("npm", args, { cwd: this.projectPath, timeoutMs: 300_000 });

    const output = truncate([res.stdout, res.stderr].filter(Boolean).join("\n"), 6000);
    if (res.timedOut) {
      return { command, success: false, skipped: false, output: output + "\n(TIMEOUT: jarayon 5 daqiqada tugamadi)" };
    }
    return { command, success: res.code === 0, skipped: false, output };
  }

  /** TypeScript compilation / build tekshiruvi. */
  async runBuild(): Promise<TestResult> {
    return this.runScript("build");
  }

  /**
   * Testlarni ishga tushiradi. Angular/karma watch rejimida osilib qolmasligi uchun
   * keng tarqalgan CI bayroqlari qo'shiladi (agar script ularni qo'llab-quvvatlamasa, e'tiborsiz qoladi).
   */
  async runTests(): Promise<TestResult> {
    const scripts = this.readScripts();
    if (!scripts["test"]) {
      return { command: "npm test", success: true, skipped: true, output: '"test" scripti topilmadi — o\'tkazib yuborildi.' };
    }
    return this.runScript("test", ["--watch=false", "--browsers=ChromeHeadless"]);
  }
}
