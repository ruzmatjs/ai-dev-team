import { safeExec } from "../utils/exec";

/**
 * Git integratsiyasi. Barcha buyruqlar allowlist orqali (safeExec) ishga tushiriladi.
 * Original branch avtomatik o'zgartirilmaydi — AI o'zgarishlari alohida branchda bajariladi.
 */
export class GitService {
  constructor(private projectPath: string) {}

  private async git(args: string[]): Promise<string> {
    const res = await safeExec("git", args, { cwd: this.projectPath, timeoutMs: 30_000 });
    if (res.code !== 0) {
      throw new Error(`git ${args.join(" ")} xatosi:\n${res.stderr || res.stdout}`);
    }
    return res.stdout.trim();
  }

  async isGitRepo(): Promise<boolean> {
    const res = await safeExec("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: this.projectPath,
      timeoutMs: 15_000,
    });
    return res.code === 0 && res.stdout.trim() === "true";
  }

  async currentBranch(): Promise<string> {
    return this.git(["rev-parse", "--abbrev-ref", "HEAD"]);
  }

  /** Yangi AI branch yaratadi va unga o'tadi. Branch nomi qat'iy tekshiriladi. */
  async createBranch(branch: string): Promise<void> {
    if (!/^ai-agent\/task-\d+$/.test(branch)) {
      throw new Error(`Xavfsizlik: yaroqsiz branch nomi — ${branch}`);
    }
    await this.git(["checkout", "-b", branch]);
  }

  async hasChanges(): Promise<boolean> {
    const out = await this.git(["status", "--porcelain"]);
    return out.length > 0;
  }

  /** Barcha o'zgarishlarni stage qiladi va commit qiladi. */
  async commitAll(message: string): Promise<void> {
    await this.git(["add", "-A"]);
    await this.git(["commit", "-m", message]);
  }
}
