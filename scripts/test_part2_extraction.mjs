import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const zipPath = path.join(__dirname, '..', 'data', 'official', 'multimedia_cz2.zip');

const fileBuf = fs.readFileSync(zipPath);

let eocdOffset = -1;
for (let i = fileBuf.length - 22; i >= 0; i--) {
  if (fileBuf.readUInt32LE(i) === 0x06054b50) {
    eocdOffset = i;
    break;
  }
}

const cdSize = fileBuf.readUInt32LE(eocdOffset + 12);
const cdStartOffset = fileBuf.readUInt32LE(eocdOffset + 16);

let pos = cdStartOffset;
const end = cdStartOffset + cdSize;

console.log('Testing extraction of ALL 14 files in Part 2 zip...');
while (pos < end) {
  if (fileBuf.readUInt32LE(pos) !== 0x02014b50) break;
  const compMethod = fileBuf.readUInt16LE(pos + 10);
  const compSize = fileBuf.readUInt32LE(pos + 20);
  const uncompSize = fileBuf.readUInt32LE(pos + 24);
  const nameLen = fileBuf.readUInt16LE(pos + 28);
  const extraLen = fileBuf.readUInt16LE(pos + 30);
  const commentLen = fileBuf.readUInt16LE(pos + 32);
  const localHeaderOffset = fileBuf.readUInt32LE(pos + 42); // FIXED TO 32-bit!

  const fullPath = fileBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
  const baseName = path.basename(fullPath);

  if (baseName) {
    const fnLen = fileBuf.readUInt16LE(localHeaderOffset + 26);
    const exLen = fileBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + fnLen + exLen;
    const rawData = fileBuf.subarray(dataStart, dataStart + compSize);

    try {
      let extracted;
      if (compMethod === 0) extracted = rawData;
      else if (compMethod === 8) extracted = zlib.inflateRawSync(rawData);
      console.log(`✓ Successfully extracted ${baseName} (${extracted.length} bytes)`);
    } catch (e) {
      console.error(`✗ FAILED to extract ${baseName}:`, e.message);
    }
  }

  pos += 46 + nameLen + extraLen + commentLen;
}
