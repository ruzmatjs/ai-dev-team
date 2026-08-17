import * as fs from "fs";
import * as path from "path";
import { AgentLogEntry } from "../types/agent.types";

/**
 * Oddiy, terminalga chiroyli chiqaruvchi va faylga saqlovchi logger.
 * API javoblari to'liq chiqarilmaydi — faqat muhim summary ko'rsatiladi.
 */
export class Logger {
  private entries: AgentLogEntry[] = [];

  section(title: string): void {
    console.log("\n" + "─".repeat(52));
    console.log(title);
    console.log("─".repeat(52));
  }

  /** Pipeline holatini ko'rsatuvchi qator: "🧠 Architect     → ANALYZING". */
  step(emoji: string, actor: string, status: string): void {
    console.log(`${emoji}  ${actor.padEnd(12)} → ${status}`);
  }

  info(msg: string): void {
    console.log(`   ${msg}`);
  }

  warn(msg: string): void {
    console.log(`   ⚠️  ${msg}`);
  }

  error(msg: string): void {
    console.log(`   ❌ ${msg}`);
  }

  blank(): void {
    console.log("");
  }

  /** Agent ishlashi haqidagi to'liq yozuvni xotiraga qo'shadi. */
  record(entry: AgentLogEntry): void {
    this.entries.push(entry);
  }

  /** Barcha yozuvlarni JSON faylga saqlaydi. */
  flushToFile(logDir: string): string | null {
    try {
      fs.mkdirSync(logDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const file = path.join(logDir, `run-${stamp}.json`);
      fs.writeFileSync(file, JSON.stringify(this.entries, null, 2), "utf8");
      return file;
    } catch {
      return null;
    }
  }
}
