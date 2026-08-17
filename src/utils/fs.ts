import * as fs from "fs";
import * as path from "path";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".angular",
  ".next",
  ".cache",
  "out",
  "tmp",
]);

/**
 * Berilgan nisbiy yo'lni loyiha ildizi ichida ekanligini tekshirib,
 * absolyut yo'lni qaytaradi. Ildizdan tashqariga chiqishga (path traversal) yo'l qo'ymaydi.
 */
export function resolveInside(root: string, relPath: string): string {
  const normalizedRoot = path.resolve(root);
  const abs = path.resolve(normalizedRoot, relPath);
  if (abs !== normalizedRoot && !abs.startsWith(normalizedRoot + path.sep)) {
    throw new Error(`Xavfsizlik: yo'l loyiha ildizidan tashqarida — ${relPath}`);
  }
  return abs;
}

export function readProjectFile(
  root: string,
  relPath: string,
  maxBytes = 100_000
): string | null {
  const abs = resolveInside(root, relPath);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  let content = fs.readFileSync(abs, "utf8");
  if (content.length > maxBytes) {
    content = content.slice(0, maxBytes) + "\n/* ... (fayl qisqartirildi) ... */";
  }
  return content;
}

export function writeProjectFile(root: string, relPath: string, content: string): void {
  const abs = resolveInside(root, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

/**
 * Loyiha fayllar daraxtini (nisbiy yo'llar ro'yxati) qaytaradi.
 * Og'ir papkalar (node_modules va h.k.) chetlab o'tiladi va soni cheklangan.
 */
export function listProjectFiles(root: string, maxFiles = 500): string[] {
  const result: string[] = [];
  const normalizedRoot = path.resolve(root);

  const walk = (dir: string): void => {
    if (result.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (result.length >= maxFiles) return;
      if (entry.name.startsWith(".") && entry.name !== ".env.example") {
        if (IGNORED_DIRS.has(entry.name)) continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(full);
      } else if (entry.isFile()) {
        result.push(path.relative(normalizedRoot, full).split(path.sep).join("/"));
      }
    }
  };

  walk(normalizedRoot);
  return result;
}
