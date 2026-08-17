import { spawn } from "child_process";

/**
 * Shell command execution uchun ALLOWLIST.
 * AI agentlar hech qachon ixtiyoriy buyruq ishga tushira olmaydi —
 * faqat shu ro'yxatdagi binarlar, oldindan belgilangan argumentlar bilan chaqiriladi.
 */
const ALLOWED_COMMANDS = new Set(["git", "npm"]);

export interface ExecResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface ExecOptions {
  cwd: string;
  timeoutMs?: number;
}

/**
 * Xavfsiz buyruq ishga tushirish:
 *  - faqat allowlist'dagi buyruqlar,
 *  - argumentlar massiv sifatida (shell injection yo'q),
 *  - timeout bilan (osilib qolgan test/watch jarayonlaridan himoya).
 */
export function safeExec(
  command: string,
  args: string[],
  options: ExecOptions
): Promise<ExecResult> {
  if (!ALLOWED_COMMANDS.has(command)) {
    return Promise.reject(
      new Error(`Xavfsizlik: "${command}" buyrug'iga ruxsat berilmagan (allowlist)`)
    );
  }

  // Windows'da npm aslida npm.cmd; .cmd fayllarini spawn qilish uchun shell kerak.
  const isWindows = process.platform === "win32";
  const realCommand = command === "npm" && isWindows ? "npm.cmd" : command;
  const useShell = command === "npm" && isWindows;

  const timeoutMs = options.timeoutMs ?? 120_000;

  return new Promise((resolve) => {
    const child = spawn(realCommand, args, {
      cwd: options.cwd,
      shell: useShell,
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);

    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: stderr + "\n" + err.message, timedOut });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}
