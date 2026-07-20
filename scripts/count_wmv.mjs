import xlsx from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const excelPath = path.join(__dirname, '..', 'data', 'official', 'katalog_dla_kandydatow_052026.xlsx');
const workbook = xlsx.readFile(excelPath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

const headers = data[0];
const mediaIdx = headers.indexOf('Media');

const wmvFiles = new Set();
const imgFiles = new Set();

for (let i = 1; i < data.length; i++) {
  const media = data[i][mediaIdx] ? String(data[i][mediaIdx]).trim() : '';
  if (media) {
    if (media.toLowerCase().endsWith('.wmv')) {
      wmvFiles.add(media);
    } else {
      imgFiles.add(media);
    }
  }
}

console.log(`Unique WMV files: ${wmvFiles.size}`);
console.log(`Unique Image files: ${imgFiles.size}`);
