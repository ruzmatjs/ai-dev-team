# 🤖 Multi-Agent AI Development Team

Lokal kompyuterda ishlaydigan **ko'p-agentli AI dasturchilar jamoasi**. Siz bitta task
berasiz — tizim uchta AI agentni ketma-ket boshqarib, kodni ishlab chiqadi, test qiladi,
QA reviewdan o'tkazadi va APPROVED bo'lganda Git commit qiladi.

```
TASK
 └─ 🧠 OpenAI GPT     — Architect  (tahlil, plan, acceptance criteria)
     └─ 👨‍💻 Claude       — Developer  (minimal production-ready fix)
         └─ 🧪 Tests    — build + test
             └─ 🧪 Gemini    — QA (mustaqil review)
                 ├─ APPROVED → 🌿 Git commit → ✅ DONE
                 └─ REJECTED → Claude'ga feedback → qayta (MAX_ITERATIONS gacha)
```

---

## 1. Project nima?

Bu — CLI orqali ishlaydigan orkestrator. U target loyihada (masalan Angular) berilgan
bug/taskni AI agentlar yordamida avtomatik tuzatadi:

1. **Architect (OpenAI GPT)** — taskni tushunadi, loyihani tahlil qiladi, root cause va
   plan chiqaradi. Kodni **o'zgartirmaydi**.
2. **Developer (Anthropic Claude)** — spetsifikatsiya asosida minimal fix yozadi va
   o'zgartirilgan fayllarning to'liq mazmunini qaytaradi.
3. **QA (Google Gemini)** — Developer xulosasiga ishonmasdan, mustaqil review qiladi.
4. QA `REJECTED` bersa — feedback Claude'ga qaytadi va sikl davom etadi.
5. QA `APPROVED` bersa — o'zgarishlar alohida AI branchda Git'ga commit qilinadi.

---

## 2. Architecture

```
ai-dev-team/
├── src/
│   ├── agents/           # Architect, Developer, QA agentlari
│   ├── orchestrator/     # butun pipeline'ni boshqaruvchi mantiq
│   ├── services/         # provayder servislari (OpenAI/Anthropic/Gemini) + Git + TestRunner
│   ├── types/            # Zod sxemalar va TypeScript tiplari
│   ├── utils/            # logger, fs (xavfsiz), exec (allowlist), json parse
│   ├── config.ts         # .env validatsiyasi (Zod)
│   └── index.ts          # CLI kirish nuqtasi
└── workspace/            # loglar shu yerga saqlanadi
```

**Modularlik:** har bir AI provayder alohida servis (`OpenAIService`, `AnthropicService`,
`GeminiService`) va hammasi bitta `LLMProvider` interfeysini implement qiladi. Agentlar
aniq provayderga emas, shu interfeysga bog'langan — shu sabab yangi provayder qo'shish oson.

---

## 3. Installation

```bash
npm install
```

Talablar: **Node.js 18+**, **npm**, **git**.

---

## 4. API key setup

`.env.example` faylidan nusxa oling:

```bash
copy .env.example .env      # Windows
# yoki: cp .env.example .env
```

`.env` faylini to'ldiring:

```env
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
GEMINI_API_KEY=...

OPENAI_MODEL=gpt-4o
CLAUDE_MODEL=claude-opus-4-8
GEMINI_MODEL=gemini-2.5-pro

MAX_ITERATIONS=5
TARGET_PROJECT_PATH=C:\projects\my-angular-app
```

> ⚠️ API keylarni **hech qachon** source code ichiga yozmang. `.env` fayli `.gitignore`
> orqali Git'dan chiqarib tashlangan.

---

## 5. Target projectni qanday ulash

`TARGET_PROJECT_PATH` ni tuzatilishi kerak bo'lgan loyihaning **absolyut yo'liga** o'rnating.
Target loyiha:

- git repository bo'lishi kerak (`git init` qilingan),
- `package.json` ga ega bo'lishi kerak.

Tizim shu loyiha ichida yangi branch (`ai-agent/task-<timestamp>`) yaratadi va faqat shu
branchda ishlaydi. **Original branch avtomatik o'zgartirilmaydi.**

---

## 6. CLI qanday ishlaydi

```bash
npm run dev
```

Keyin task so'raladi:

```
🤖 AI Development Team

Enter your task:
> Fix polygon closing bug in my Angular project
```

Yoki taskni to'g'ridan-to'g'ri argument sifatida bering:

```bash
npm run dev -- "Fix polygon closing bug"
```

Tizim jarayonni real-time ko'rsatadi:

```
🌿  Git          → branch yaratildi: ai-agent/task-1786973709644
🧠  Architect    → ANALYZING
🧠  Architect    → DONE
👨‍💻  Claude       → IMPLEMENTING
👨‍💻  Claude       → DONE
🧪  Tests        → PASSED
🧪  Gemini       → REVIEWING
🧪  Gemini       → REJECTED
🔧  Claude       → FIXING
🧪  Gemini       → APPROVED
🌿  Git          → COMMITTED
✅ TASK COMPLETED
```

---

## 7. Example

```bash
npm run dev -- "Angular loyihasidagi polygon closing bugini tuzat"
```

- Agar QA `APPROVED` bersa → `feat(ai-agent): fix task` commit'i AI branchda yaratiladi.
- Agar `MAX_ITERATIONS` dan keyin ham `REJECTED` bo'lsa → `FAILED`, commit qilinmaydi.

Har bir run uchun batafsil log `workspace/logs/run-<timestamp>.json` fayliga saqlanadi
(agent, iteratsiya, status, execution time va h.k.).

---

## 8. Agentlarning vazifalari

| Agent      | Provayder       | Vazifasi                                                        | Kod yozadimi? |
| ---------- | --------------- | -------------------------------------------------------------- | ------------- |
| Architect  | OpenAI GPT      | Tahlil, root cause, plan, acceptance criteria, test cases       | ❌ Yo'q        |
| Developer  | Anthropic Claude| Minimal production-ready fix, o'zgartirilgan fayllar to'liq mazmuni | ✅ Ha      |
| QA         | Google Gemini   | Mustaqil review: requirement, regression, edge case, build/test | ❌ Yo'q        |

---

## 9. Security limitations

- **API keylar** faqat `.env` da (source kodda emas); `.env` Git'ga qo'shilmaydi.
- **Shell command allowlist:** AI agentlar ixtiyoriy buyruq ishga tushira olmaydi. Faqat
  `git` va `npm` (oldindan belgilangan argumentlar bilan) ruxsat etilgan — `rm -rf` kabi
  buyruqlar mumkin emas (`src/utils/exec.ts`).
- **Path traversal himoyasi:** Developer faqat `TARGET_PROJECT_PATH` **ichidagi** fayllarni
  o'zgartira oladi; ildizdan tashqariga chiqishga yo'l qo'yilmaydi (`src/utils/fs.ts`).
- **Test timeout:** osilib qolgan watch/test jarayonlari 5 daqiqada to'xtatiladi.
- **Original branch himoyasi:** o'zgarishlar faqat AI branchda; original branch tegilmaydi.
- **Diqqat:** bu MVP AI tomonidan yozilgan kodni avtomatik commit qiladi. Commitlarni
  merge qilishdan oldin har doim ko'rib chiqing (review qiling).

---

## 10. Future improvements

- Frontend dashboard (real-time monitoring).
- REST API rejimi (Express/Fastify) — CLI'dan tashqari.
- Pull Request avtomatik yaratish.
- Structured/diff-based fayl o'zgarishlari (to'liq fayl o'rniga patch).
- Ko'proq provayderlar (Ollama, local modellar) — `LLMProvider` interfeysi orqali.
- Test coverage va lint natijalarini agent kontekstiga chuqurroq integratsiya qilish.

---

## Ishlatilgan versiyalar

SDK versiyalari `package.json` da (`npm install` eng yangilarini o'rnatadi):

| Paket             | Vazifasi              |
| ----------------- | --------------------- |
| `openai`          | OpenAI GPT (Architect)|
| `@anthropic-ai/sdk` | Anthropic Claude (Developer) |
| `@google/genai`   | Google Gemini (QA)    |
| `zod`             | JSON sxema validatsiya|
| `dotenv`          | `.env` yuklash        |
| `typescript`, `tsx` | build / dev runtime |

Standart modellar (`.env` orqali o'zgartiriladi): `gpt-4o`, `claude-opus-4-8`,
`gemini-2.5-pro`.

---

## Ishga tushirish (qisqacha)

```bash
npm install
copy .env.example .env      # .env ni to'ldiring (API keylar + TARGET_PROJECT_PATH)
npm run dev -- "Fix polygon closing bug in my Angular project"
```
