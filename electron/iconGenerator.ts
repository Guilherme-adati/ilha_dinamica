import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function createDynamicIslandPngBuffer(size = 64, micMuted = false): Buffer {
  const width = size;
  const height = size;
  const rawData = Buffer.alloc(height * (1 + width * 4));

  const cx = width / 2;
  const cy = height / 2;
  const outerR = size * 0.44;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    rawData[rowStart] = 0; // Filter type 0

    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > outerR) {
        rawData[px] = 0;
        rawData[px + 1] = 0;
        rawData[px + 2] = 0;
        rawData[px + 3] = 0;
        continue;
      }

      // Outer glowing ring
      if (dist > outerR - size * 0.06) {
        rawData[px] = micMuted ? 239 : 139;
        rawData[px + 1] = micMuted ? 68 : 92;
        rawData[px + 2] = micMuted ? 68 : 246;
        rawData[px + 3] = 255;
        continue;
      }

      // Inner pill capsule shape
      const pillHalfW = size * 0.25;
      const pillHalfH = size * 0.12;
      const clampedX = Math.max(-pillHalfW + pillHalfH, Math.min(pillHalfW - pillHalfH, dx));
      const pillDist = Math.sqrt((dx - clampedX) ** 2 + dy ** 2);

      if (pillDist <= pillHalfH) {
        rawData[px] = micMuted ? 248 : 56;
        rawData[px + 1] = micMuted ? 113 : 189;
        rawData[px + 2] = micMuted ? 113 : 248;
        rawData[px + 3] = 255;
      } else {
        rawData[px] = 10;
        rawData[px + 1] = 10;
        rawData[px + 2] = 18;
        rawData[px + 3] = 250;
      }
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(rawData);
  const iend = Buffer.alloc(0);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', iend)
  ]);
}

export function createIcoFromPngBuffer(pngBuffer: Buffer): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type 1 = ICO
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px width
  entry[1] = 0; // 256px height
  entry[2] = 0; // Palette
  entry[3] = 0; // Reserved
  entry.writeUInt16LE(1, 4); // Color planes
  entry.writeUInt16LE(32, 6); // 32 bpp
  entry.writeUInt32LE(pngBuffer.length, 8); // Size of PNG data
  entry.writeUInt32LE(22, 12); // Offset = 6 + 16

  return Buffer.concat([header, entry, pngBuffer]);
}

export function ensureAppIconsOnDisk(baseDir: string): string {
  const resDir = path.join(baseDir, 'resources');
  const iconsDir = path.join(resDir, 'icons');
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }
  const png256 = createDynamicIslandPngBuffer(256, false);
  const icoBuf = createIcoFromPngBuffer(png256);

  const iconPath = path.join(iconsDir, 'icon.png');
  fs.writeFileSync(iconPath, png256);
  fs.writeFileSync(path.join(resDir, 'icon.png'), png256);
  fs.writeFileSync(path.join(resDir, 'icon.ico'), icoBuf);
  return iconPath;
}
