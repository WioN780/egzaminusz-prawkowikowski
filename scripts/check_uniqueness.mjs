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

const nums = new Set();
const duplicates = [];

for (let i = 1; i < data.length; i++) {
  const num = String(data[i][qNumIdx]).trim();
  if (nums.has(num)) {
    duplicates.push({ row: i + 1, num });
  } else {
    nums.add(num);
  }
}

console.log('Total rows:', data.length - 1);
console.log('Unique question numbers:', nums.size);
console.log('Duplicates count:', duplicates.length);
if (duplicates.length > 0) {
  console.log('First 10 duplicates:', duplicates.slice(0, 10));
}
