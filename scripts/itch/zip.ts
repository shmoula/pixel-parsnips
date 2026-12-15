import { deflateRawSync } from 'node:zlib';

/**
 * 030 (D2) — a minimal, dependency-free ZIP writer for the itch.io upload.
 *
 * Writes plain PKZIP (no ZIP64; fine far below 4 GB): each entry is deflated,
 * or stored when deflate doesn't shrink it (already-compressed PNG/WebP/WOFF2).
 * Timestamps are pinned to 1980-01-01 so the same input gives the same bytes.
 */
export interface ZipEntry {
  /** Path inside the archive, forward slashes, no leading slash. */
  name: string;
  data: Uint8Array;
}

const DOS_DATE_1980_01_01 = (0 << 9) | (1 << 5) | 1;
const DOS_TIME_MIDNIGHT = 0;
const FLAG_UTF8 = 0x0800;
const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;
const VERSION = 20;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

interface Packed {
  name: Buffer;
  method: number;
  crc: number;
  size: number;
  body: Uint8Array;
  offset: number;
}

function pack(entry: ZipEntry, offset: number): Packed {
  if (!entry.name || entry.name.startsWith('/') || entry.name.includes('\\')) {
    throw new Error(`zip: invalid entry name "${entry.name}"`);
  }
  const deflated = deflateRawSync(entry.data, { level: 9 });
  const store = deflated.length >= entry.data.length;
  return {
    name: Buffer.from(entry.name, 'utf8'),
    method: store ? METHOD_STORE : METHOD_DEFLATE,
    crc: crc32(entry.data),
    size: entry.data.length,
    body: store ? entry.data : deflated,
    offset,
  };
}

function localHeader(p: Packed): Buffer {
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0);
  h.writeUInt16LE(VERSION, 4);
  h.writeUInt16LE(FLAG_UTF8, 6);
  h.writeUInt16LE(p.method, 8);
  h.writeUInt16LE(DOS_TIME_MIDNIGHT, 10);
  h.writeUInt16LE(DOS_DATE_1980_01_01, 12);
  h.writeUInt32LE(p.crc, 14);
  h.writeUInt32LE(p.body.length, 18);
  h.writeUInt32LE(p.size, 22);
  h.writeUInt16LE(p.name.length, 26);
  h.writeUInt16LE(0, 28);
  return h;
}

function centralHeader(p: Packed): Buffer {
  const h = Buffer.alloc(46);
  h.writeUInt32LE(0x02014b50, 0);
  h.writeUInt16LE(VERSION, 4);
  h.writeUInt16LE(VERSION, 6);
  h.writeUInt16LE(FLAG_UTF8, 8);
  h.writeUInt16LE(p.method, 10);
  h.writeUInt16LE(DOS_TIME_MIDNIGHT, 12);
  h.writeUInt16LE(DOS_DATE_1980_01_01, 14);
  h.writeUInt32LE(p.crc, 16);
  h.writeUInt32LE(p.body.length, 20);
  h.writeUInt32LE(p.size, 24);
  h.writeUInt16LE(p.name.length, 28);
  // extra, comment, disk start, internal attrs, external attrs: all zero
  h.writeUInt32LE(p.offset, 42);
  return h;
}

function endOfCentralDirectory(count: number, cdSize: number, cdOffset: number): Buffer {
  const h = Buffer.alloc(22);
  h.writeUInt32LE(0x06054b50, 0);
  h.writeUInt16LE(count, 8);
  h.writeUInt16LE(count, 10);
  h.writeUInt32LE(cdSize, 12);
  h.writeUInt32LE(cdOffset, 16);
  return h;
}

/** Builds the archive in memory. Entries are written in the order given. */
export function createZip(entries: readonly ZipEntry[]): Buffer {
  const chunks: Uint8Array[] = [];
  const packed: Packed[] = [];
  let offset = 0;
  for (const entry of entries) {
    const p = pack(entry, offset);
    const header = localHeader(p);
    chunks.push(header, p.name, p.body);
    offset += header.length + p.name.length + p.body.length;
    packed.push(p);
  }
  const cdOffset = offset;
  for (const p of packed) {
    const header = centralHeader(p);
    chunks.push(header, p.name);
    offset += header.length + p.name.length;
  }
  chunks.push(endOfCentralDirectory(packed.length, offset - cdOffset, cdOffset));
  return Buffer.concat(chunks);
}
