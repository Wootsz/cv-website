// Makes a zip file (without compression) for the export.
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc32(data) {
  let c = ~0;
  for (const byte of data) c = table[(c ^ byte) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** files: [{ name, data: Uint8Array, time: ms }] → Blob */
export function zip(files) {
  const parts = [], directory = [];
  let offset = 0;
  for (const { name, data, time } of files) {
    const encoded = new TextEncoder().encode(name), d = new Date(time);
    const common = new DataView(new ArrayBuffer(26)); // the fields both headers share
    common.setUint16(0, 20, true);
    common.setUint16(2, 0x0800, true); // names are UTF-8
    common.setUint16(6, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, true);
    common.setUint16(8, Math.max(0, d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), true);
    common.setUint32(10, crc32(data), true);
    common.setUint32(14, data.length, true);
    common.setUint32(18, data.length, true);
    common.setUint16(22, encoded.length, true);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), common, encoded, data);

    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, offset, true);
    directory.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), common, tail, encoded);
    offset += 30 + encoded.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directory.reduce((sum, p) => sum + p.byteLength, 0), true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
