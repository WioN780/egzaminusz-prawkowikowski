import { PrismaClient } from "@prisma/client";
import xlsx from "xlsx";
import path from "path";
import fs from "fs";

const prisma = new PrismaClient();

function getTopic(text: string): string {
  const t = text.toLowerCase();
  if (t.includes("ostrzegawcz") || t.includes("znak a-")) return "znaki-ostrzegawcze";
  if (t.includes("zakaz") || t.includes("znak b-")) return "znaki-zakazu";
  if (t.includes("nakaz") || t.includes("znak c-")) return "znaki-nakazu";
  if (t.includes("informacyjn") || t.includes("znak d-")) return "znaki-informacyjne";
  if (t.includes("poziom") || t.includes("linia") || t.includes("znak p-")) return "znaki-poziome";
  if (t.includes("znak") || t.includes("tablicz")) return "znaki-drogowe";
  if (t.includes("skrzyżowan") || t.includes("rond")) return "skrzyzowania";
  if (t.includes("pierwszeństw")) return "pierwszenstwo";
  if (t.includes("prędkoś")) return "predkosc";
  if (t.includes("wyprzedza")) return "wyprzedzanie";
  if (t.includes("zatrzyma") || t.includes("postój") || t.includes("parkow")) return "zatrzymanie-postoj";
  if (t.includes("światł") || t.includes("sygnał") || t.includes("sygnalizacj")) return "sygnalizacja";
  if (t.includes("piesz") || t.includes("przejści")) return "piesi";
  if (t.includes("rower") || t.includes("hulajnoga")) return "niechronieni-uczestnicy";
  if (t.includes("alkohol") || t.includes("stanu") || t.includes("leki") || t.includes("promil")) return "stan-kierujacego";
  if (t.includes("hamow") || t.includes("poślizg") || t.includes("opon") || t.includes("abs") || t.includes("esp")) return "technika-jazdy";
  if (t.includes("pomoc") || t.includes("wypadk") || t.includes("poszkodowan") || t.includes("reanimacj")) return "pierwsza-pomoc";
  if (t.includes("autostrad") || t.includes("ekspresow")) return "autostrada-ekspresowka";
  if (t.includes("holow") || t.includes("przewóz") || t.includes("ładunek")) return "holowanie-przewoz";
  if (t.includes("światła mijania") || t.includes("drogowe") || t.includes("przeciwmgłow")) return "oswietlenie-pojazdu";
  return "przepisy-ogolne";
}

async function main() {
  console.log("Starting official question bank import...");

  const excelPath = path.join(__dirname, "..", "data", "official", "katalog_dla_kandydatow_052026.xlsx");
  if (!fs.existsSync(excelPath)) {
    throw new Error(`Official excel file not found at ${excelPath}`);
  }

  const workbook = xlsx.readFile(excelPath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data: any[][] = xlsx.utils.sheet_to_json(sheet, { header: 1 });

  const headers = data[0];
  const qNumIdx = headers.indexOf("Numer pytania");
  const textIdx = headers.indexOf("Pytanie");
  const ansAIdx = headers.indexOf("Odpowiedź A");
  const ansBIdx = headers.indexOf("Odpowiedź B");
  const ansCIdx = headers.indexOf("Odpowiedź C");
  const correctIdx = headers.indexOf("Poprawna odp");
  const mediaIdx = headers.indexOf("Media");
  const scopeIdx = headers.indexOf("Zakres struktury");
  const ptsIdx = headers.indexOf("Liczba punktów");
  const catIdx = headers.indexOf("Kategorie");

  // Delete old questions to ensure pure official bank
  console.log("Clearing old questions and answers from database...");
  await prisma.attemptAnswer.deleteMany({});
  await prisma.practiceAnswer.deleteMany({});
  await prisma.userQuestionStat.deleteMany({});
  await prisma.aiExplanation.deleteMany({});
  await prisma.question.deleteMany({});

  const questionsToCreate = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const qNum = row[qNumIdx] ? String(row[qNumIdx]).trim() : "";
    const text = row[textIdx] ? String(row[textIdx]).trim() : "";

    if (!qNum || !text || qNum === "undefined") continue;

    const scopeRaw = String(row[scopeIdx] || "").trim();
    const scope = scopeRaw.toUpperCase() === "PODSTAWOWY" ? "basic" : "specialist";

    const points = parseInt(String(row[ptsIdx] || "1"), 10);
    const categories = String(row[catIdx] || "")
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean)
      .join(",");

    const answerA = row[ansAIdx] ? String(row[ansAIdx]).trim() : null;
    const answerB = row[ansBIdx] ? String(row[ansBIdx]).trim() : null;
    const answerC = row[ansCIdx] ? String(row[ansCIdx]).trim() : null;

    let correct = String(row[correctIdx] || "").trim().toUpperCase();
    if (scope === "basic") {
      if (correct === "TAK") correct = "T";
      if (correct === "NIE") correct = "N";
    }

    const rawMedia = row[mediaIdx] ? String(row[mediaIdx]).trim() : null;
    let mediaUrl: string | null = null;
    let mediaType: string | null = null;

    if (rawMedia) {
      const ext = path.extname(rawMedia).toLowerCase();
      if (ext === ".wmv") {
        // We link to /api/media/<filename_no_ext>.mp4 for video tag playback
        const baseNameNoExt = path.basename(rawMedia, ext);
        mediaUrl = `/api/media/${baseNameNoExt}.mp4`;
        mediaType = "video";
      } else {
        mediaUrl = `/api/media/${rawMedia}`;
        mediaType = "image";
      }
    }

    const topic = getTopic(text);
    const slug = `q-${qNum}`;

    questionsToCreate.push({
      slug,
      scope,
      categories,
      topic,
      points,
      text,
      answerA: scope === "specialist" ? answerA : null,
      answerB: scope === "specialist" ? answerB : null,
      answerC: scope === "specialist" ? answerC : null,
      correct,
      explanation: `Oficjalne pytanie egzaminacyjne nr ${qNum}.`,
      legalBasis: null,
      mediaUrl,
      mediaType,
      active: true,
    });
  }

  console.log(`Inserting ${questionsToCreate.length} official questions...`);

  // Batch insert in chunks of 500
  const CHUNK_SIZE = 500;
  for (let i = 0; i < questionsToCreate.length; i += CHUNK_SIZE) {
    const chunk = questionsToCreate.slice(i, i + CHUNK_SIZE);
    await prisma.question.createMany({ data: chunk });
    console.log(`Imported ${i + chunk.length}/${questionsToCreate.length}`);
  }

  console.log("Official question bank successfully seeded!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
