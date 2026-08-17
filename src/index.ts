import * as readline from "readline";
import { loadConfig } from "./config";
import { Orchestrator } from "./orchestrator/orchestrator";

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main(): Promise<void> {
  console.log("\n🤖 AI Development Team");
  console.log("   OpenAI GPT (Architect) → Claude (Developer) → Gemini (QA) → Git\n");

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error("❌ " + (err as Error).message);
    process.exit(1);
  }

  console.log(`   Target: ${config.targetProjectPath}`);
  console.log(
    `   Modellar: ${config.openaiModel} | ${config.claudeModel} | ${config.geminiModel}`
  );
  console.log(`   Max iteratsiya: ${config.maxIterations}\n`);

  // Task argumentdan yoki interaktiv so'raladi
  const argTask = process.argv.slice(2).join(" ").trim();
  let task = argTask;
  if (!task) {
    console.log("Enter your task:");
    task = await ask("> ");
  }

  if (!task) {
    console.error("❌ Task kiritilmadi.");
    process.exit(1);
  }

  const orchestrator = new Orchestrator(config);
  const result = await orchestrator.run(task);

  process.exit(result === "COMPLETED" ? 0 : 1);
}

main().catch((err) => {
  console.error("❌ Kutilmagan xato:", err);
  process.exit(1);
});
