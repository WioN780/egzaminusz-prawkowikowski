import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function downloadFile(url, dest) {
  console.log(`Downloading ${url} -> ${dest}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
  const buffer = await res.arrayBuffer();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(buffer));
  console.log(`Saved ${dest} (${fs.statSync(dest).size} bytes)`);
}

async function main() {
  const excelUrl = 'https://www.gov.pl/attachment/69a8e63a-4f9d-4c97-88e8-e6724214a886';
  const destExcel = path.join(__dirname, '..', 'data', 'official', 'katalog_dla_kandydatow_052026.xlsx');
  await downloadFile(excelUrl, destExcel);

  const mediaPart2Url = 'https://www.gov.pl/attachment/10d143bf-9e93-4d82-935d-48c89353d3ce';
  const destPart2 = path.join(__dirname, '..', 'data', 'official', 'multimedia_cz2.zip');
  await downloadFile(mediaPart2Url, destPart2);
}

main().catch(console.error);
