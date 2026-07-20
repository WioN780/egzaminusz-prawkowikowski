async function fetchRange(url, start, end) {
  const headers = { Range: `bytes=${start}-${end}` };
  const res = await fetch(url, { headers });
  const buf = await res.arrayBuffer();
  return Buffer.from(buf);
}

async function getFileSize(url) {
  const res = await fetch(url, { method: 'HEAD' });
  return parseInt(res.headers.get('content-length'), 10);
}

async function main() {
  const url = 'https://www.gov.pl/pliki/mi/multimedia_do_pytan.zip';
  console.log('Fetching file size...');
  const totalSize = await getFileSize(url);
  console.log(`Total size of zip: ${(totalSize / 1024 / 1024 / 1024).toFixed(2)} GB (${totalSize} bytes)`);

  const readSize = Math.min(totalSize, 2 * 1024 * 1024); // 2MB
  const tailBuf = await fetchRange(url, totalSize - readSize, totalSize - 1);

  // Search backwards for Zip64 EOCD locator signature 0x07064b50 (PK\x06\x07)
  let zip64LocOffset = -1;
  for (let i = tailBuf.length - 20; i >= 0; i--) {
    if (tailBuf.readUInt32LE(i) === 0x07064b50) {
      zip64LocOffset = i;
      break;
    }
  }

  let cdStartOffset, cdSize, totalEntries;

  if (zip64LocOffset !== -1) {
    console.log('Found Zip64 EOCD Locator!');
    const zip64EocdOffset = Number(tailBuf.readBigUInt64LE(zip64LocOffset + 8));
    console.log('Zip64 EOCD Record offset:', zip64EocdOffset);

    const zip64EocdBuf = await fetchRange(url, zip64EocdOffset, zip64EocdOffset + 56);
    if (zip64EocdBuf.readUInt32LE(0) === 0x06064b50) {
      totalEntries = Number(zip64EocdBuf.readBigUInt64LE(32));
      cdSize = Number(zip64EocdBuf.readBigUInt64LE(40));
      cdStartOffset = Number(zip64EocdBuf.readBigUInt64LE(48));
      console.log(`Zip64 info -> entries: ${totalEntries}, size: ${cdSize}, offset: ${cdStartOffset}`);
    }
  } else {
    // Normal EOCD
    let eocdOffset = -1;
    for (let i = tailBuf.length - 22; i >= 0; i--) {
      if (tailBuf.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    totalEntries = tailBuf.readUInt16LE(eocdOffset + 10);
    cdSize = tailBuf.readUInt32LE(eocdOffset + 12);
    cdStartOffset = tailBuf.readUInt32LE(eocdOffset + 16);
  }

  console.log(`Fetching Central Directory (${cdSize} bytes at offset ${cdStartOffset})...`);
  const cdBuf = await fetchRange(url, cdStartOffset, cdStartOffset + cdSize - 1);

  let pos = 0;
  const files = [];
  while (pos < cdBuf.length) {
    const sig = cdBuf.readUInt32LE(pos);
    if (sig !== 0x02014b50) break; // PK\x01\x02
    const compMethod = cdBuf.readUInt16LE(pos + 10);
    let compSize = cdBuf.readUInt32LE(pos + 20);
    let uncompSize = cdBuf.readUInt32LE(pos + 24);
    const nameLen = cdBuf.readUInt16LE(pos + 28);
    const extraLen = cdBuf.readUInt16LE(pos + 30);
    const commentLen = cdBuf.readUInt16LE(pos + 32);
    let localHeaderOffset = BigInt(cdBuf.readUInt32LE(pos + 42));

    const name = cdBuf.toString('utf8', pos + 46, pos + 46 + nameLen);

    // Zip64 extra field check
    if (extraLen > 0) {
      let extraPos = pos + 46 + nameLen;
      const extraEnd = extraPos + extraLen;
      while (extraPos + 4 <= extraEnd) {
        const headerId = cdBuf.readUInt16LE(extraPos);
        const dataSize = cdBuf.readUInt16LE(extraPos + 2);
        if (headerId === 0x0001) { // Zip64 extended information extra field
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

    files.push({ name, compMethod, compSize, uncompSize, localHeaderOffset: Number(localHeaderOffset) });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  console.log(`Successfully parsed ${files.length} files from remote zip!`);
  console.log('Sample 10 files:', files.slice(0, 10));
}

main().catch(console.error);
