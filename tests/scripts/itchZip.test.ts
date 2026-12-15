// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import { crc32, createZip } from '../../scripts/itch/zip';
import { findAbsoluteRefs } from '../../scripts/itch/build';

interface ReadEntry {
  name: string;
  method: number;
  data: Buffer;
  crc: number;
}

/** Reads an archive back through its central directory, the way unzip tools do. */
function readZip(zip: Buffer): ReadEntry[] {
  const eocd = zip.length - 22;
  expect(zip.readUInt32LE(eocd)).toBe(0x06054b50);
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  const out: ReadEntry[] = [];
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(p)).toBe(0x02014b50);
    const method = zip.readUInt16LE(p + 10);
    const crc = zip.readUInt32LE(p + 16);
    const csize = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    expect(zip.readUInt32LE(local)).toBe(0x04034b50);
    const localName = zip.readUInt16LE(local + 26);
    const localExtra = zip.readUInt16LE(local + 28);
    const start = local + 30 + localName + localExtra;
    const body = zip.subarray(start, start + csize);
    out.push({ name, method, crc, data: method === 8 ? inflateRawSync(body) : Buffer.from(body) });
    p += 46 + nameLen;
  }
  return out;
}

describe('itch zip writer (030 D2)', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('round-trips entries with index.html at the archive root', () => {
    const html = Buffer.from('<!doctype html><script src="./assets/index.js"></script>'.repeat(20));
    const js = Buffer.from('console.log("parsnip");'.repeat(50));
    const random = Buffer.from(Array.from({ length: 64 }, (_, i) => (i * 97 + 13) % 256));
    const zip = createZip([
      { name: 'index.html', data: html },
      { name: 'assets/index.js', data: js },
      { name: 'assets/img.png', data: random },
    ]);

    const entries = readZip(zip);
    expect(entries.map(e => e.name)).toEqual(['index.html', 'assets/index.js', 'assets/img.png']);
    expect(entries[0].data.equals(html)).toBe(true);
    expect(entries[1].data.equals(js)).toBe(true);
    expect(entries[2].data.equals(random)).toBe(true);
    for (const e of entries) expect(e.crc).toBe(crc32(e.data));
    // Compressible text is deflated; incompressible bytes are stored as-is.
    expect(entries[0].method).toBe(8);
    expect(entries[2].method).toBe(0);
  });

  it('is byte-for-byte reproducible', () => {
    const entries = [{ name: 'index.html', data: Buffer.from('hello') }];
    expect(createZip(entries).equals(createZip(entries))).toBe(true);
  });

  it('rejects names that would not unpack inside the upload root', () => {
    expect(() => createZip([{ name: '/index.html', data: Buffer.from('x') }])).toThrow();
    expect(() => createZip([{ name: 'assets\\a.js', data: Buffer.from('x') }])).toThrow();
  });
});

describe('findAbsoluteRefs', () => {
  it('flags root-absolute src/href, which 404 under itch.io’s subpath', () => {
    const html =
      '<link rel="icon" href="/favicon.svg"><script src="/assets/a.js"></script>' +
      '<script src="./assets/b.js"></script><a href="https://x.test/">x</a><link href="//cdn.test/c.css">';
    expect(findAbsoluteRefs(html)).toEqual(['/favicon.svg', '/assets/a.js']);
  });

  it('catches single-quoted, unquoted and spaced attributes, in any case', () => {
    const html =
      "<a href='/outside'>x</a><img src=/img.png alt=x><script SRC = \"/c.js\"></script>" +
      "<link href = '/d.css'><img src='./ok.png'><img src=./ok2.png>";
    expect(findAbsoluteRefs(html)).toEqual(['/outside', '/img.png', '/c.js', '/d.css']);
  });

  it('never flags protocol-relative URLs, whatever the quoting', () => {
    const html = `<script src="//a.test/x.js"></script><script src='//b.test/y.js'></script><img src=//c.test/z.png>`;
    expect(findAbsoluteRefs(html)).toEqual([]);
  });
});
