import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function fetchRange(url, start, end) {
  const headers = { Range: `bytes=${start}-${end}` };
  const res = await fetch(url, { headers });
  const buf = await res.arrayBuffer();
  return Buffer.from(buf);
}

async function getZipIndex(url) {
  const res = await fetch(url, { method: 'HEAD' });
  const totalSize = parseInt(res.headers.get('content-length'), 10);
  const tailBuf = await fetchRange(url, totalSize - 2000000, totalSize - 1);

  let zip64LocOffset = -1;
  for (let i = tailBuf.length - 20; i >= 0; i--) {
    if (tailBuf.readUInt32LE(i) === 0x07064b50) {
      zip64LocOffset = i;
      break;
    }
  }

  const zip64EocdOffset = Number(tailBuf.readBigUInt64LE(zip64LocOffset + 8));
  const zip64EocdBuf = await fetchRange(url, zip64EocdOffset, zip64EocdOffset + 56);
  const cdSize = Number(zip64EocdBuf.readBigUInt64LE(40));
  const cdStartOffset = Number(zip64EocdBuf.readBigUInt64LE(48));

  const cdBuf = await fetchRange(url, cdStartOffset, cdStartOffset + cdSize - 1);

  let pos = 0;
  const fileMap = new Map();
  while (pos < cdBuf.length) {
    if (cdBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const compMethod = cdBuf.readUInt16LE(pos + 10);
    let compSize = cdBuf.readUInt32LE(pos + 20);
    let uncompSize = cdBuf.readUInt32LE(pos + 24);
    const nameLen = cdBuf.readUInt16LE(pos + 28);
    const extraLen = cdBuf.readUInt16LE(pos + 30);
    const commentLen = cdBuf.readUInt16LE(pos + 32);
    let localHeaderOffset = BigInt(cdBuf.readUInt32LE(pos + 42));

    const fullPath = cdBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
    const baseName = path.basename(fullPath);

    if (extraLen > 0) {
      let extraPos = pos + 46 + nameLen;
      const extraEnd = extraPos + extraLen;
      while (extraPos + 4 <= extraEnd) {
        const headerId = cdBuf.readUInt16LE(extraPos);
        const dataSize = cdBuf.readUInt16LE(extraPos + 2);
        if (headerId === 0x0001) {
          let dPos = extraPos + 4;
          if (uncompSize === 0xffffffff && dPos + 8 <= extraEnd) { uncompSize = Number(cdBuf.readBigUInt64LE(dPos)); dPos += 8; }
          if (compSize === 0xffffffff && dPos + 8 <= extraEnd) { compSize = Number(cdBuf.readBigUInt64LE(dPos)); dPos += 8; }
          if (localHeaderOffset === 0xffffffffn && dPos + 8 <= extraEnd) { localHeaderOffset = cdBuf.readBigUInt64LE(dPos); dPos += 8; }
        }
        extraPos += 4 + dataSize;
      }
    }

    fileMap.set(baseName, { fullPath, compMethod, compSize, uncompSize, localHeaderOffset: Number(localHeaderOffset) });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return { fileMap, zipUrl: url };
}

async function extractFile(zipInfo, filename) {
  const entry = zipInfo.fileMap.get(filename);
  if (!entry) throw new Error(`File ${filename} not found in zip`);

  // Fetch local file header + data
  // Local header size is 30 + filenameLen + extraLen
  const headerBuf = await fetchRange(zipInfo.zipUrl, entry.localHeaderOffset, entry.localHeaderOffset + 256);
  const fnLen = headerBuf.readUInt16LE(26);
  const exLen = headerBuf.readUInt16LE(28);
  const dataStart = entry.localHeaderOffset + 30 + fnLen + exLen;

  console.log(`Fetching compressed data for ${filename} (${entry.compSize} bytes)...`);
  const rawData = await fetchRange(zipInfo.zipUrl, dataStart, dataStart + entry.compSize - 1);

  if (entry.compMethod === 0) return rawData; // Store
  if (entry.compMethod === 8) { // Deflate
    return zlib.inflateRawSync(rawData);
  }
  throw new Error(`Unsupported compression method ${entry.compMethod}`);
}

async function main() {
  const zipUrl = 'https://www.gov.pl/pliki/mi/multimedia_do_pytan.zip';
  console.log('Indexing remote zip...');
  const zipInfo = await getZipIndex(zipUrl);

  const sampleWMV = 'AK_D05_06_org.wmv';
  console.log(`Extracting ${sampleWMV}...`);
  const t0 = Date.now();
  const wmvBuf = await extractFile(zipInfo, sampleWMV);
  console.log(`Extracted ${wmvBuf.length} bytes in ${Date.now() - t0} ms!`);

  const tmpWmv = path.join(__dirname, 'temp_test.wmv');
  const tmpMp4 = path.join(__dirname, 'temp_test.mp4');
  fs.writeFileSync(tmpWmv, wmvBuf);

  console.log('Converting to MP4 with ffmpeg...');
  const t1 = Date.now();
  execSync(`ffmpeg -i "${tmpWmv}" -c:v libx264 -preset ultrafast -crf 26 -c:a aac -movflags +faststart "${tmpMp4}" -y`);
  console.log(`Converted to MP4 (${fs.statSync(tmpMp4).size} bytes) in ${Date.now() - t1} ms!`);

  // Clean up
  fs.unlinkSync(tmpWmv);
  fs.unlinkSync(tmpMp4);
}

main().catch(console.error);
