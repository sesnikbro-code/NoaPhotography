// קריאת ZIP בלי לטעון את כולו לזיכרון. תיקייה שמורידים מהדרייב מגיעה כקובץ ZIP אחד, וגם DOCX הוא ZIP
export interface ZipEntry {
  name: string;
  size: number;
  read: () => Promise<Blob>;
}

const viewOf = async (blob: Blob) => new DataView(await blob.arrayBuffer());
const big = (view: DataView, at: number) => Number(view.getBigUint64(at, true));

export const zipEntries = async (file: Blob): Promise<ZipEntry[]> => {
  const tailStart = Math.max(0, file.size - 66000);
  const tail = await viewOf(file.slice(tailStart));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  let count = tail.getUint16(end + 10, true);
  let size = tail.getUint32(end + 12, true);
  let start = tail.getUint32(end + 16, true);
  if (end >= 20 && tail.getUint32(end - 20, true) === 0x07064b50) {
    // קובץ גדול במיוחד (ZIP64)
    const at = big(tail, end - 12);
    const wide = await viewOf(file.slice(at, at + 56));
    count = big(wide, 32);
    size = big(wide, 40);
    start = big(wide, 48);
  }
  const list = await viewOf(file.slice(start, start + size));
  const entries: ZipEntry[] = [];
  for (let at = 0, i = 0; i < count && at + 46 <= list.byteLength; i++) {
    const nameLength = list.getUint16(at + 28, true);
    const extraLength = list.getUint16(at + 30, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, nameLength));
    const packedWith = list.getUint16(at + 10, true);
    let packedSize = list.getUint32(at + 20, true);
    let fullSize = list.getUint32(at + 24, true);
    let offset = list.getUint32(at + 42, true);
    for (let x = at + 46 + nameLength; x + 4 <= at + 46 + nameLength + extraLength; x += 4 + list.getUint16(x + 2, true)) {
      if (list.getUint16(x, true) !== 1) continue;
      let field = x + 4;
      const next = () => big(list, (field += 8) - 8);
      if (fullSize === 0xffffffff) fullSize = next();
      if (packedSize === 0xffffffff) packedSize = next();
      if (offset === 0xffffffff) offset = next();
    }
    if (!name.endsWith("/"))
      entries.push({
        name,
        size: fullSize,
        read: async () => {
          const local = await viewOf(file.slice(offset, offset + 30));
          const body = offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
          const packed = file.slice(body, body + packedSize);
          if (packedWith === 0) return packed;
          if (packedWith !== 8) throw new Error("zip method");
          return new Response(packed.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
        },
      });
    at += 46 + nameLength + extraLength + list.getUint16(at + 32, true);
  }
  return entries;
};
