import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const REMOTE_ZIP_URL = 'https://www.gov.pl/pliki/mi/multimedia_do_pytan.zip';
const MEDIA_CACHE_DIR = path.join(process.cwd(), 'public', 'media');
const PART2_ZIP_PATH = path.join(process.cwd(), 'data', 'official', 'multimedia_cz2.zip');

const DIRECT_ATTACHMENTS: Record<string, string> = {
  'pj1.jpg': 'https://www.gov.pl/attachment/2af37d93-db22-43bd-a7f6-2e78d44d94c2',
  'pj2.jpg': 'https://www.gov.pl/attachment/e92676b4-eef4-41ca-bf71-e158007961f5',
};

interface ZipEntry {
  fullPath: string;
  compMethod: number;
  compSize: number;
  uncompSize: number;
  localHeaderOffset: number;
  zipSource: 'remote' | 'part2';
}

let remoteZipMap: Map<string, ZipEntry> | null = null;
let part2ZipMap: Map<string, ZipEntry> | null = null;
let isIndexing = false;

async function fetchRange(url: string, start: number, end: number): Promise<Buffer> {
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (!res.ok && res.status !== 206) {
    throw new Error(`Failed to fetch range ${start}-${end}: status ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  return Buffer.from(buf);
}

function indexPart2Zip(): Map<string, ZipEntry> {
  if (!fs.existsSync(PART2_ZIP_PATH)) return new Map();
  const fileBuf = fs.readFileSync(PART2_ZIP_PATH);
  const map = new Map<string, ZipEntry>();

  let eocdOffset = -1;
  for (let i = fileBuf.length - 22; i >= 0; i--) {
    if (fileBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) return map;

  const cdSize = fileBuf.readUInt32LE(eocdOffset + 12);
  const cdStartOffset = fileBuf.readUInt32LE(eocdOffset + 16);

  let pos = cdStartOffset;
  const end = cdStartOffset + cdSize;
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
    const baseName = path.basename(fullPath).toLowerCase();

    if (baseName) {
      map.set(baseName, {
        fullPath,
        compMethod,
        compSize,
        uncompSize,
        localHeaderOffset,
        zipSource: 'part2',
      });
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return map;
}

async function indexRemoteZip(): Promise<Map<string, ZipEntry>> {
  const map = new Map<string, ZipEntry>();
  const res = await fetch(REMOTE_ZIP_URL, { method: 'HEAD' });
  if (!res.ok) return map;

  const totalSize = parseInt(res.headers.get('content-length') || '0', 10);
  if (!totalSize) return map;

  const tailBuf = await fetchRange(REMOTE_ZIP_URL, totalSize - 2000000, totalSize - 1);

  let zip64LocOffset = -1;
  for (let i = tailBuf.length - 20; i >= 0; i--) {
    if (tailBuf.readUInt32LE(i) === 0x07064b50) {
      zip64LocOffset = i;
      break;
    }
  }

  if (zip64LocOffset === -1) return map;

  const zip64EocdOffset = Number(tailBuf.readBigUInt64LE(zip64LocOffset + 8));
  const zip64EocdBuf = await fetchRange(REMOTE_ZIP_URL, zip64EocdOffset, zip64EocdOffset + 56);
  const cdSize = Number(zip64EocdBuf.readBigUInt64LE(40));
  const cdStartOffset = Number(zip64EocdBuf.readBigUInt64LE(48));

  const cdBuf = await fetchRange(REMOTE_ZIP_URL, cdStartOffset, cdStartOffset + cdSize - 1);

  let pos = 0;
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
    const baseName = path.basename(fullPath).toLowerCase();

    if (extraLen > 0) {
      let extraPos = pos + 46 + nameLen;
      const extraEnd = extraPos + extraLen;
      while (extraPos + 4 <= extraEnd) {
        const headerId = cdBuf.readUInt16LE(extraPos);
        const dataSize = cdBuf.readUInt16LE(extraPos + 2);
        if (headerId === 0x0001) {
          let dPos = extraPos + 4;
          if (uncompSize === 0xffffffff && dPos + 8 <= extraEnd) {
            uncompSize = Number(cdBuf.readBigUInt64LE(dPos));
            dPos += 8;
          }
          if (compSize === 0xffffffff && dPos + 8 <= extraEnd) {
            compSize = Number(cdBuf.readBigUInt64LE(dPos));
            dPos += 8;
          }
          if (localHeaderOffset === 0xffffffffn && dPos + 8 <= extraEnd) {
            localHeaderOffset = cdBuf.readBigUInt64LE(dPos);
            dPos += 8;
          }
        }
        extraPos += 4 + dataSize;
      }
    }

    if (baseName) {
      map.set(baseName, {
        fullPath,
        compMethod,
        compSize,
        uncompSize,
        localHeaderOffset: Number(localHeaderOffset),
        zipSource: 'remote',
      });
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return map;
}

async function ensureIndexed() {
  if (remoteZipMap && part2ZipMap) return;
  if (isIndexing) {
    while (isIndexing) {
      await new Promise((r) => setTimeout(r, 100));
    }
    return;
  }

  isIndexing = true;
  try {
    console.log('Indexing media archives...');
    part2ZipMap = indexPart2Zip();
    remoteZipMap = await indexRemoteZip();
    console.log(`Indexed ${part2ZipMap.size} files in Part 2 and ${remoteZipMap.size} files in Part 1.`);
  } catch (err) {
    console.error('Error indexing media archives:', err);
  } finally {
    isIndexing = false;
  }
}

// Eagerly trigger background indexing
ensureIndexed().catch(() => {});

async function extractEntry(entry: ZipEntry): Promise<Buffer> {
  if (entry.zipSource === 'part2') {
    const fileBuf = fs.readFileSync(PART2_ZIP_PATH);
    const fnLen = fileBuf.readUInt16LE(entry.localHeaderOffset + 26);
    const exLen = fileBuf.readUInt16LE(entry.localHeaderOffset + 28);
    const dataStart = entry.localHeaderOffset + 30 + fnLen + exLen;
    const rawData = fileBuf.subarray(dataStart, dataStart + entry.compSize);

    if (entry.compMethod === 0) return rawData;
    if (entry.compMethod === 8) return zlib.inflateRawSync(rawData);
    throw new Error(`Unsupported compression method ${entry.compMethod}`);
  } else {
    const headerBuf = await fetchRange(REMOTE_ZIP_URL, entry.localHeaderOffset, entry.localHeaderOffset + 256);
    const fnLen = headerBuf.readUInt16LE(26);
    const exLen = headerBuf.readUInt16LE(28);
    const dataStart = entry.localHeaderOffset + 30 + fnLen + exLen;

    const rawData = await fetchRange(REMOTE_ZIP_URL, dataStart, dataStart + entry.compSize - 1);
    if (entry.compMethod === 0) return rawData;
    if (entry.compMethod === 8) return zlib.inflateRawSync(rawData);
    throw new Error(`Unsupported compression method ${entry.compMethod}`);
  }
}

export async function getOrPrepareMedia(filename: string): Promise<string | null> {
  fs.mkdirSync(MEDIA_CACHE_DIR, { recursive: true });

  const targetPath = path.join(MEDIA_CACHE_DIR, filename);
  if (fs.existsSync(targetPath)) return targetPath;

  const reqExt = path.extname(filename).toLowerCase();
  const baseName = path.basename(filename, reqExt).toLowerCase();
  const sourceFileName = reqExt === '.mp4' ? `${baseName}.wmv` : filename.toLowerCase();

  // Check direct URL attachments first
  if (DIRECT_ATTACHMENTS[sourceFileName]) {
    console.log(`Fetching direct attachment for ${sourceFileName}...`);
    const res = await fetch(DIRECT_ATTACHMENTS[sourceFileName]);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(targetPath, buf);
      return targetPath;
    }
  }

  await ensureIndexed();

  const entry = part2ZipMap?.get(sourceFileName) || remoteZipMap?.get(sourceFileName);
  if (!entry) {
    console.error(`Media entry not found for ${filename} (source: ${sourceFileName})`);
    return null;
  }

  console.log(`Extracting ${entry.fullPath} from ${entry.zipSource}...`);
  const rawBuf = await extractEntry(entry);

  if (reqExt === '.mp4') {
    const tempWmv = path.join(MEDIA_CACHE_DIR, `temp_${Date.now()}_${baseName}.wmv`);
    fs.writeFileSync(tempWmv, rawBuf);
    try {
      console.log(`Converting ${tempWmv} to ${targetPath}...`);
      await execAsync(
        `ffmpeg -i "${tempWmv}" -c:v libx264 -preset ultrafast -crf 26 -c:a aac -movflags +faststart "${targetPath}" -y`
      );
      return targetPath;
    } finally {
      if (fs.existsSync(tempWmv)) fs.unlinkSync(tempWmv);
    }
  } else {
    fs.writeFileSync(targetPath, rawBuf);
    return targetPath;
  }
}
