import xlsx from 'xlsx';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const excelPath = path.join(__dirname, '..', 'data', 'official', 'katalog_dla_kandydatow_052026.xlsx');
const workbook = xlsx.readFile(excelPath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

const headers = data[0];
const mediaIdx = headers.indexOf('Media');
const scopeIdx = headers.indexOf('Zakres struktury');
const pointsIdx = headers.indexOf('Liczba punktów');
const catIdx = headers.indexOf('Kategorie');

const mediaList = new Set();
const mediaExts = new Set();
let countWithMedia = 0;

for (let i = 1; i < data.length; i++) {
  const row = data[i];
  const media = row[mediaIdx] ? String(row[mediaIdx]).trim() : '';
  if (media) {
    countWithMedia++;
    mediaList.add(media);
    const ext = path.extname(media).toLowerCase();
    mediaExts.add(ext);
  }
}

console.log(`Total questions: ${data.length - 1}`);
console.log(`Questions with media: ${countWithMedia}`);
console.log(`Unique media files: ${mediaList.size}`);
console.log('Media extensions:', Array.from(mediaExts));

// Print first 20 media files
console.log('Sample media files:', Array.from(mediaList).slice(0, 20));
