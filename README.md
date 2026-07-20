# Egzaminusz Prawkowikowski 🚗💨

> A production-ready Polish Category B driving license exam prep platform featuring official state questions and a high-fidelity WORD examination simulation.

![Egzaminusz Prawkowikowski Dashboard](public/dashboard-preview.png)

---

## 🌟 Key Features

- **High-Fidelity WORD State Exam Simulation**:
  - **32 Questions**: 20 basic (YES/NO) and 12 specialist (A/B/C) questions.
  - **Strict Timers**: 25 minutes total (35s per basic question, 50s per specialist question).
  - **Weighted Scoring**: 1–3 points per question (Passing threshold: **68/74 points**).
  - Real-world exam rules (single video playback during tests, no returning to answered questions).
- **Intelligent Practice Engine**:
  - Spaced practice mode prioritizing unseen questions and recent mistakes.
  - Interactive navigation (`← Previous` / `Next →`) with full answer text displays in review mode.
- **Mistake Queue**:
  - Automatically captures wrong answers for focused review until mastered.
- **Question Bank Search**:
  - Browse and search all 3,525 official government questions with media previews and answer keys.
- **Analytics Dashboard**:
  - Exam readiness score (0–100%), pass rate charts, bank coverage, and topic accuracy breakdowns.
- **AI Tutor**:
  - Instant on-demand AI explanations for any official question, powered by local LLM CLI (`claude -p`). The app constructs prompts containing the question, official correct answer, official explanation, and legal basis from the database to guarantee 100% accurate pedagogical explanations, which are then cached in SQLite.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router, TypeScript)
- **Styling**: Vanilla CSS + [Tailwind CSS v4](https://tailwindcss.com/)
- **Database**: [SQLite](https://sqlite.org/) with [Prisma ORM](https://www.prisma.io/)
- **Media Engine**: Node.js Zlib Zip64 Stream Extractor + FFmpeg (WMV to MP4 conversion)

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and **npm**
- **FFmpeg** (required only for initial one-time WMV to MP4 video conversion)

### Installation & Setup

1. **Clone the repository and install dependencies**:
   ```bash
   git clone https://github.com/wion780/egzaminusz-prawkowikowski.git
   cd egzaminusz-prawkowikowski
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```

3. **Download official question data**:
   Download the official driving exam question packages from the [Ministry of Infrastructure website](https://www.gov.pl/web/infrastruktura/prawo-jazdy) and place the downloaded files into the `data/official/` directory.

4. **Initialize database & seed official question bank**:
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```

5. **Pre-extract and convert multimedia assets (one-time)**:
   ```bash
   node scripts/preprepare_all_media.mjs
   ```

6. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📜 NPM Scripts

- `npm run dev` — Starts the Next.js development server
- `npm run build` — Compiles the production build
- `npm start` — Runs the production HTTP server
- `npx tsx prisma/seed.ts` — Imports official government questions into SQLite
- `node scripts/preprepare_all_media.mjs` — Extracts and converts all 2,653 media files into `public/media/`

---

## 📄 License

Distributed under the **MIT License**. Official exam questions and media assets are property of the **Ministry of Infrastructure of the Republic of Poland**.
