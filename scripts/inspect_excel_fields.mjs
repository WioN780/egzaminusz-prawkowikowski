import xlsx from 'xlsx';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const excelPath = path.join(__dirname, '..', 'data', 'official', 'katalog_dla_kandydatow_052026.xlsx');
const workbook = xlsx.readFile(excelPath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

console.log('Row count:', data.length);
console.log('Headers:', data[0]);

for (let i = 1; i <= 5; i++) {
  console.log(`\nRow ${i}:`);
  data[0].forEach((h, colIdx) => {
    if (data[i][colIdx]) {
      console.log(`  ${h}: ${data[i][colIdx]}`);
    }
  });
}
