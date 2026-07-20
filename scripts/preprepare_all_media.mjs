import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import os from 'os';
import { execSync, exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_MEDIA_DIR = path.join(__dirname, '..', 'public', 'media');
const TEMP_WMV_DIR = path.join(__dirname, '..', 'data', 'temp_wmv');
const PART2_ZIP_PATH = path.join(__dirname, '..', 'data', 'official', 'multimedia_cz2.zip');
const REMOTE_ZIP_URL = 'https://www.gov.pl/pliki/mi/multimedia_do_pytan.zip';

const DIRECT_ATTACHMENTS = {
  'pj1.jpg': 'https://www.gov.pl/attachment/2af37d93-db22-43bd-a7f6-2e78d44d94c2',
  'pj2.jpg': 'https://www.gov.pl/attachment/e92676b4-eef4-41ca-bf71-e158007961f5',
};

async function fetchRange(url, start, end) {
  const headers = { Range: `bytes=${start}-${end}` };
  const res = await fetch(url, { headers });
  const buf = await res.arrayBuffer();
  return Buffer.from(buf);
}

async function getRemoteZipEntries() {
  console.log('Fetching remote zip index...');
  const res = await fetch(REMOTE_ZIP_URL, { method: 'HEAD' });
  const totalSize = parseInt(res.headers.get('content-length'), 10);
  const tailBuf = await fetchRange(REMOTE_ZIP_URL, totalSize - 2000000, totalSize - 1);

  let zip64LocOffset = -1;
  for (let i = tailBuf.length - 20; i >= 0; i--) {
    if (tailBuf.readUInt32LE(i) === 0x07064b50) {
      zip64LocOffset = i;
      break;
    }
  }

  const zip64EocdOffset = Number(tailBuf.readBigUInt64LE(zip64LocOffset + 8));
  const zip64EocdBuf = await fetchRange(REMOTE_ZIP_URL, zip64EocdOffset, zip64EocdOffset + 56);
  const cdSize = Number(zip64EocdBuf.readBigUInt64LE(40));
  const cdStartOffset = Number(zip64EocdBuf.readBigUInt64LE(48));

  const cdBuf = await fetchRange(REMOTE_ZIP_URL, cdStartOffset, cdStartOffset + cdSize - 1);

  let pos = 0;
  const entries = [];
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

    if (baseName && !baseName.startsWith('.')) {
      entries.push({
        baseName,
        compMethod,
        compSize,
        uncompSize,
        localHeaderOffset: Number(localHeaderOffset),
        source: 'remote',
      });
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function getPart2ZipEntries() {
  if (!fs.existsSync(PART2_ZIP_PATH)) return [];
  const fileBuf = fs.readFileSync(PART2_ZIP_PATH);
  let eocdOffset = -1;
  for (let i = fileBuf.length - 22; i >= 0; i--) {
    if (fileBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return [];

  const cdSize = fileBuf.readUInt32LE(eocdOffset + 12);
  const cdStartOffset = fileBuf.readUInt32LE(eocdOffset + 16);

  let pos = cdStartOffset;
  const end = cdStartOffset + cdSize;
  const entries = [];
  while (pos < end) {
    if (fileBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const compMethod = fileBuf.readUInt16LE(pos + 10);
    const compSize = fileBuf.readUInt32LE(pos + 20);
    const uncompSize = fileBuf.readUInt32LE(pos + 24);
    const nameLen = fileBuf.readUInt16LE(pos + 28);
    const extraLen = fileBuf.readUInt16LE(pos + 30);
    const commentLen = fileBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = fileBuf.readUInt32LE(pos + 42);

    const fullPath = fileBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
    const baseName = path.basename(fullPath);

    if (baseName && !baseName.startsWith('.')) {
      entries.push({
        baseName,
        compMethod,
        compSize,
        uncompSize,
        localHeaderOffset,
        source: 'part2',
        fileBuf,
      });
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function extractRawBuffer(entry) {
  if (entry.source === 'part2') {
    const fnLen = entry.fileBuf.readUInt16LE(entry.localHeaderOffset + 26);
    const exLen = entry.fileBuf.readUInt16LE(entry.localHeaderOffset + 28);
    const dataStart = entry.localHeaderOffset + 30 + fnLen + exLen;
    const rawData = entry.fileBuf.subarray(dataStart, dataStart + entry.compSize);
    if (entry.compMethod === 0) return rawData;
    if (entry.compMethod === 8) return zlib.inflateRawSync(rawData);
  } else {
    const headerBuf = await fetchRange(REMOTE_ZIP_URL, entry.localHeaderOffset, entry.localHeaderOffset + 256);
    const fnLen = headerBuf.readUInt16LE(26);
    const exLen = headerBuf.readUInt16LE(28);
    const dataStart = entry.localHeaderOffset + 30 + fnLen + exLen;

    const rawData = await fetchRange(REMOTE_ZIP_URL, dataStart, dataStart + entry.compSize - 1);
    if (entry.compMethod === 0) return rawData;
    if (entry.compMethod === 8) return zlib.inflateRawSync(rawData);
  }
}

async function main() {
  fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });
  fs.mkdirSync(TEMP_WMV_DIR, { recursive: true });

  console.log('Fetching direct attachments...');
  for (const [name, url] of Object.entries(DIRECT_ATTACHMENTS)) {
    const dest = path.join(PUBLIC_MEDIA_DIR, name.toUpperCase());
    const destOrig = path.join(PUBLIC_MEDIA_DIR, name);
    if (!fs.existsSync(dest) && !fs.existsSync(destOrig)) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          fs.writeFileSync(dest, buf);
          console.log(`Saved direct attachment ${name}`);
        }
      } catch (e) {
        console.error(`Failed direct attachment ${name}:`, e.message);
      }
    }
  }

  const part2Entries = getPart2ZipEntries();
  const remoteEntries = await getRemoteZipEntries();

  // Part 2 overrides Part 1 if same name exists
  const entryMap = new Map();
  for (const e of remoteEntries) entryMap.set(e.baseName.toLowerCase(), e);
  for (const e of part2Entries) entryMap.set(e.baseName.toLowerCase(), e);

  const allEntries = Array.from(entryMap.values());
  console.log(`Total unique media files to process: ${allEntries.length}`);

  const images = allEntries.filter((e) => !e.baseName.toLowerCase().endsWith('.wmv'));
  const wmvs = allEntries.filter((e) => e.baseName.toLowerCase().endsWith('.wmv'));

  console.log(`Images count: ${images.length}`);
  console.log(`WMV Videos count: ${wmvs.length}`);

  // 1. Extract Images
  console.log('\n--- EXTRACTING IMAGES ---');
  let imgCount = 0;
  for (const img of images) {
    const dest = path.join(PUBLIC_MEDIA_DIR, img.baseName);
    if (!fs.existsSync(dest)) {
      try {
        const buf = await extractRawBuffer(img);
        fs.writeFileSync(dest, buf);
        imgCount++;
        if (imgCount % 100 === 0 || imgCount === images.length) {
          console.log(`Extracted ${imgCount}/${images.length} images...`);
        }
      } catch (e) {
        console.error(`Error extracting image ${img.baseName}:`, e.message);
      }
    } else {
      imgCount++;
    }
  }
  console.log(`Images extraction completed! (${imgCount}/${images.length})`);

  // 2. Extract WMV files
  console.log('\n--- EXTRACTING WMV VIDEOS ---');
  let wmvCount = 0;
  for (const wmv of wmvs) {
    const mp4Name = `${path.basename(wmv.baseName, path.extname(wmv.baseName))}.mp4`;
    const destMp4 = path.join(PUBLIC_MEDIA_DIR, mp4Name);
    const destWmv = path.join(TEMP_WMV_DIR, wmv.baseName);

    if (!fs.existsSync(destMp4) && !fs.existsSync(destWmv)) {
      try {
        const buf = await extractRawBuffer(wmv);
        fs.writeFileSync(destWmv, buf);
        wmvCount++;
        if (wmvCount % 50 === 0 || wmvCount === wmvs.length) {
          console.log(`Extracted ${wmvCount}/${wmvs.length} WMVs...`);
        }
      } catch (e) {
        console.error(`Error extracting WMV ${wmv.baseName}:`, e.message);
      }
    } else {
      wmvCount++;
    }
  }
  console.log(`WMV extraction completed! (${wmvCount}/${wmvs.length})`);

  // 3. Batch Convert WMV to MP4 with parallel FFmpeg workers
  console.log('\n--- CONVERTING WMV TO MP4 ---');
  const wmvFiles = fs.readdirSync(TEMP_WMV_DIR).filter((f) => f.toLowerCase().endsWith('.wmv'));
  console.log(`WMV files waiting for conversion: ${wmvFiles.length}`);

  const CONCURRENCY = Math.max(2, os.cpus().length - 1);
  console.log(`Using ${CONCURRENCY} parallel FFmpeg workers.`);

  let convertedCount = 0;
  const totalToConvert = wmvFiles.length;

  async function worker(queue) {
    while (queue.length > 0) {
      const file = queue.shift();
      if (!file) break;
      const srcPath = path.join(TEMP_WMV_DIR, file);
      const baseNameNoExt = path.basename(file, path.extname(file));
      const destPath = path.join(PUBLIC_MEDIA_DIR, `${baseNameNoExt}.mp4`);

      if (!fs.existsSync(destPath)) {
        try {
          await execAsync(
            `ffmpeg -i "${srcPath}" -c:v libx264 -preset ultrafast -crf 26 -c:a aac -movflags +faststart "${destPath}" -y`
          );
          fs.unlinkSync(srcPath);
        } catch (e) {
          console.error(`Error converting ${file}:`, e.message);
        }
      } else {
        if (fs.existsSync(srcPath)) fs.unlinkSync(srcPath);
      }
      convertedCount++;
      if (convertedCount % 20 === 0 || convertedCount === totalToConvert) {
        console.log(`Converted ${convertedCount}/${totalToConvert} videos to MP4...`);
      }
    }
  }

  const queue = [...wmvFiles];
  const workers = Array.from({ length: CONCURRENCY }, () => worker(queue));
  await Promise.all(workers);

  // Clean up temp dir if empty
  if (fs.readdirSync(TEMP_WMV_DIR).length === 0) {
    fs.rmdirSync(TEMP_WMV_DIR);
  }

  console.log('\n✅ ALL MULTIMEDIA PRE-PREPARED AND READY IN public/media/!');
}

main().catch(console.error);
