# Egzaminusz Prawkowikowski

Polski: [README.pl.md](README.pl.md)

A practice tool for the Polish category B driving theory exam (the WORD test). Vibe-coded against the official government question bank, so you can drill the real questions before sitting the actual exam, complete with the official explanation behind every answer.

![Egzaminusz Prawkowikowski Dashboard](public/dashboard-preview.png)

## What it does

- A full WORD exam simulation: 32 questions (20 basic yes/no, 12 specialist A/B/C), timed like the real thing (35 seconds per basic question, 50 per specialist, 25 minutes total), scored 1 to 3 points per question with a 68/74 pass threshold. Video clips play once and you can't go back to a question you've already answered, same as the real exam.
- A practice mode that favors questions you haven't seen yet or got wrong recently, with a review view showing the full answer text.
- A mistake queue: wrong answers keep coming back until you actually get them right.
- A searchable question bank covering all 3,525 official questions, with their media clips and answer keys attached.
- A dashboard with a readiness score, pass rate over time, and which topics you're weak on.
- An AI tutor: ask Claude to explain any question and the answer is grounded in the official explanation and legal basis pulled straight from the database, not a general guess, then cached so it's only generated once per question.

## How it's built

Next.js 15 (App Router, TypeScript), Tailwind v4 plus some plain CSS, SQLite through Prisma. The AI tutor runs through a local CLI (`claude -p` by default, swappable with the `AI_CLI` env var) instead of an API key. The fiddliest part is the media pipeline: the official videos live inside a multi-gigabyte government zip, so instead of downloading the whole archive there's a hand-rolled zip central-directory parser that range-fetches just the file it needs over HTTP, converts it from WMV to MP4 with ffmpeg on first use, and caches the result.

## Setup

1. Clone and install
   ```bash
   git clone https://github.com/wion780/egzaminusz-prawkowikowski.git
   cd egzaminusz-prawkowikowski
   npm install
   ```
2. Copy the env file
   ```bash
   cp .env.example .env
   ```
3. Download the official question packages from the Ministry of Infrastructure (gov.pl/web/infrastruktura/prawo-jazdy) and put them in `data/official/`.
4. Set up the database
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```
5. Pre-extract and convert the media, one time, needs ffmpeg
   ```bash
   node scripts/preprepare_all_media.mjs
   ```
6. Run it
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev`: development server
- `npm run build`: production build
- `npm start`: production server
- `npx tsx prisma/seed.ts`: imports the official questions into SQLite
- `node scripts/preprepare_all_media.mjs`: extracts and converts all 2,653 media files into `public/media/`

## License

MIT. The exam questions and media themselves belong to the Ministry of Infrastructure of the Republic of Poland, not to this repo.
