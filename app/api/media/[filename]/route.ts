import { NextRequest, NextResponse } from 'next/server';
import { getOrPrepareMedia } from '@/lib/mediaService';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';

export async function GET(req: NextRequest, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  const safeFilename = path.basename(filename);

  try {
    const filePath = await getOrPrepareMedia(safeFilename);
    if (!filePath || !fs.existsSync(filePath)) {
      return new NextResponse('Media file not found', { status: 404 });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(safeFilename).toLowerCase();

    let contentType = 'application/octet-stream';
    if (ext === '.mp4') contentType = 'video/mp4';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.wmv') contentType = 'video/x-ms-wmv';

    const range = req.headers.get('range');
    if (range && ext === '.mp4') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      const fileStream = fs.createReadStream(filePath, { start, end });
      req.signal.addEventListener('abort', () => {
        fileStream.destroy();
      });

      const stream = Readable.toWeb(fileStream) as ReadableStream<Uint8Array>;

      return new NextResponse(stream, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkSize),
          'Content-Type': contentType,
        },
      });
    }

    const fileStream = fs.createReadStream(filePath);
    req.signal.addEventListener('abort', () => {
      fileStream.destroy();
    });

    const stream = Readable.toWeb(fileStream) as ReadableStream<Uint8Array>;

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Length': String(fileSize),
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err: any) {
    if (req.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }
    console.error(`Media route error for ${filename}:`, err);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
