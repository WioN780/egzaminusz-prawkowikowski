import xlsx from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const excelPath = path.join(__dirname, '..', 'data', 'official', 'katalog_dla_kandydatow_052026.xlsx');
const workbook = xlsx.readFile(excelPath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

const headers = data[0];
const qNumIdx = headers.indexOf('Numer pytania');
const textIdx = headers.indexOf('Pytanie');
const scopeIdx = headers.indexOf('Zakres struktury');
const ptsIdx = headers.indexOf('Liczba punktów');
const catIdx = headers.indexOf('Kategorie');

const BASIC_DIST = { 3: 10, 2: 6, 1: 4 };
const SPECIALIST_DIST = { 6: 6, 3: 6, 2: 4, 1: 2 };

const categoriesList = ['AM', 'A1', 'A2', 'A', 'B1', 'B', 'C1', 'C', 'D1', 'D', 'T'];

const validQuestions = [];

for (let i = 1; i < data.length; i++) {
  const row = data[i];
  const num = row[qNumIdx] ? String(row[qNumIdx]).trim() : '';
  const text = row[textIdx] ? String(row[textIdx]).trim() : '';
  if (!num || !text || num === 'undefined') continue;

  const scopeRaw = String(row[scopeIdx]).trim();
  const scope = scopeRaw.toUpperCase() === 'PODSTAWOWY' ? 'basic' : 'specialist';
  const pts = parseInt(row[ptsIdx], 10);
  const cats = String(row[catIdx] || '').split(',').map((c) => c.trim().toUpperCase());

  validQuestions.push({ num, text, scope, pts, cats });
}

console.log(`Total valid questions parsed: ${validQuestions.length}`);

for (const cat of categoriesList) {
  console.log(`\n--- DRAWABILITY FOR CATEGORY ${cat} ---`);
  const catQuestions = validQuestions.filter((q) => q.cats.includes(cat));
  console.log(`Total questions for cat ${cat}: ${catQuestions.length}`);

  for (const scope of ['basic', 'specialist']) {
    const dist = scope === 'basic' ? { 3: 10, 2: 6, 1: 4 } : { 3: 6, 2: 4, 1: 2 };
    for (const [pts, count] of Object.entries(dist)) {
      const have = catQuestions.filter((q) => q.scope === scope && q.pts === Number(pts)).length;
      console.log(`  Scope: ${scope}, Pts: ${pts} -> Need: ${count}, Have: ${have} (${have >= count ? 'OK' : 'MISSING!'})`);
    }
  }
}
