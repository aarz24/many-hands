// Photos to test with: drawn, not downloaded, with the hidden details a phone adds to them.

/** 8 by 6 pixels. */
export const tiny = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAGAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAaEAADAAMBAAAAAAAAAAAAAAAAAQIDBBIx/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQL/xAAYEQEAAwEAAAAAAAAAAAAAAAABAAIhEf/aAAwDAQACEQMRAD8AjtZFijiJ5leJAALPGUbrP//Z', 'base64');

/** What a phone's camera makes: big, lying on its side with a note to turn it, and saying where and on what it was taken. */
export async function fromCamera(page, width = 4000, height = 3000) {
  const drawn = await page.evaluate(async ([width, height]) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const paper = canvas.getContext('2d');
    paper.fillStyle = '#5aa9cd';
    paper.fillRect(0, 0, width, height);
    paper.fillStyle = '#ff0000'; // the top left corner, which ends up at the top right
    paper.fillRect(0, 0, width / 4, height / 4);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [width, height]);
  const jpeg = Buffer.from(drawn, 'base64');

  const entry = (tag, type, count, value) => {
    const bytes = Buffer.alloc(12);
    bytes.writeUInt16LE(tag, 0); bytes.writeUInt16LE(type, 2); bytes.writeUInt32LE(count, 4); bytes.writeUInt32LE(value, 8);
    return bytes;
  };
  const list = (...entries) => Buffer.concat([Buffer.from([entries.length, 0]), ...entries, Buffer.alloc(4)]);
  const degrees = (...parts) => Buffer.concat(parts.map((part) => { const bytes = Buffer.alloc(8); bytes.writeUInt32LE(part, 0); bytes.writeUInt32LE(1, 4); return bytes; }));
  const model = Buffer.from('Redmi Note 12\0');
  const place = 8 + 2 + 3 * 12 + 4;
  const values = place + 2 + 4 * 12 + 4;
  const details = Buffer.concat([
    Buffer.from('Exif\0\0II*\0\x08\0\0\0', 'latin1'),
    list(entry(0x0110, 2, model.length, values + 48), entry(0x0112, 3, 1, 6), entry(0x8825, 4, 1, place)), // the phone, "turn it", and where to find the place
    list(entry(1, 2, 2, 'S'.charCodeAt(0)), entry(2, 5, 3, values), entry(3, 2, 2, 'E'.charCodeAt(0)), entry(4, 5, 3, values + 24)),
    degrees(6, 10, 31), degrees(106, 49, 37), model,
  ]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(details.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, details, jpeg.subarray(2)]);
}

/** The size of a JPEG, and whether it still says anything about the camera. */
export function look(jpeg) {
  for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
    if (jpeg[at + 1] === 0xc0) return { height: jpeg.readUInt16BE(at + 5), width: jpeg.readUInt16BE(at + 7), details: jpeg.includes('Exif') || jpeg.includes('Redmi') };
  }
  throw new Error('Not a JPEG');
}
