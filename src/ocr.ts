// קריאת טקסט מתוך תמונה, בתוך המכשיר. שני מעברים: עברית לכל הטקסט, ואנגלית למספרים,
// כי המנוע העברי טועה במספר שעומד לבד בתא של טבלה

export interface PlacedWord {
  str: string;
  dir: string;
  width: number;
  transform: number[]; // כמו ב-PDF: גודל במקום 3, ואז x ו-y
}

interface Word {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}
interface Reader {
  recognize: (image: HTMLCanvasElement) => Promise<{ data: unknown }>;
  terminate: () => Promise<unknown>;
}

const startReader = async (lang: "heb" | "eng"): Promise<Reader> => {
  const { createWorker, PSM } = (await import("tesseract.js")).default;
  const base = new URL("ocr/", document.baseURI).href;
  const worker = await createWorker(lang, 1, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}tesseract-core-simd-lstm.wasm.js`,
    langPath: base.replace(/\/$/, ""),
    workerBlobURL: false,
    cacheMethod: "none", // ה-service worker שומר את הקבצים
  });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  return worker as unknown as Reader;
};

// גווני אפור בגודל קבוע, ובלי קווי טבלה ומסגרת שמבלבלים את הזיהוי
const prepare = async (image: Blob) => {
  const bitmap = await createImageBitmap(image);
  const scale = Math.min(2, 2200 / bitmap.width);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const pixels = ctx.getImageData(0, 0, width, height);
  const px = pixels.data;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8;

  const line = new Uint8Array(gray.length);
  const markRuns = (count: number, length: number, at: (a: number, b: number) => number, min: number) => {
    for (let a = 0; a < count; a++) {
      let start = 0;
      for (let b = 0; b <= length; b++) {
        if (b < length && gray[at(a, b)] < 170) continue;
        if (b - start >= min) for (let k = start; k < b; k++) line[at(a, k)] = 1;
        start = b + 1;
      }
    }
  };
  markRuns(height, width, (y, x) => y * width + x, width / 14);
  markRuns(width, height, (x, y) => y * width + x, width / 20);
  for (let i = 0; i < gray.length; i++) {
    if (!line[i]) continue;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const near = i + dy * width + dx;
        if (near >= 0 && near < gray.length) gray[near] = 255;
      }
  }
  // רקע צבעוני בהיר הופך ללבן. אחרת כתב על פס צבעוני לא נקרא
  for (let i = 0; i < gray.length; i++) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = Math.min(255, (gray[i] * 255) / 200);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
};

const IS_NUMBER = /^[\d.,:/+-]*\d[\d.,:/+-]*$/;
const IS_LATIN = /^[A-Z]{3,}$/; // למשל LED, DSLR
const IS_EMAIL = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/;

// מחיר עם פסיק של אלפים. הסימן ₪ שצמוד אליו נקרא באנגלית כאות, והביטחון יורד אף שהמספר נכון
const PRICE = /(?<![\d,.])\d{1,3}(?:,\d{3})+(?![\d,])/;

const merge = (hebrew: Word[], english: Word[]) => {
  // סכום עם ₪ שהמנוע העברי לא בטוח בו עדיף שיחסר מאשר שיהיה שגוי
  let words = hebrew.filter((w) => w.text.trim() && w.confidence >= (/₪\s*\d|\d\s*₪/.test(w.text) ? 90 : 25));
  for (const word of english) {
    const price = word.text.match(PRICE)?.[0];
    const found = price && !/[א-ת]/.test(word.text) ? { ...word, text: price } : word;
    const trusted =
      !!price ||
      (found.confidence >= 75 && IS_NUMBER.test(found.text)) ||
      (found.confidence >= 50 && IS_EMAIL.test(found.text)) ||
      (found.confidence >= 85 && IS_LATIN.test(found.text.replace(/\+$/, "")));
    if (!trusted) continue;
    const { x0, x1, y0, y1 } = found.bbox;
    const covers = ({ bbox: b }: Word) => {
      const x = (b.x0 + b.x1) / 2;
      const y = (b.y0 + b.y1) / 2;
      return x >= x0 - 6 && x <= x1 + 6 && y >= y0 - 10 && y <= y1 + 10;
    };
    const under = words.filter(covers);
    // "עד2" או "ל14" הם מילה אחת בעברית. הספרה כבר נמצאת בה, ואסור להוסיף אותה שוב
    const center = (x0 + x1) / 2;
    const inside = ({ text, bbox: b }: Word) =>
      /[א-ת][^א-ת]*\d/.test(text) && center >= b.x0 && center <= b.x1 && Math.abs(b.y0 + b.y1 - y0 - y1) < 2 * (b.y1 - b.y0);
    if (!price && IS_NUMBER.test(found.text) && words.some(inside)) continue;
    if (under.some((w) => /[א-ת].*[א-ת]/.test(w.text) && !IS_EMAIL.test(found.text))) continue;
    const currency = under.some((w) => w.text.includes("₪")) ? " ₪" : "";
    words = words.filter((w) => !covers(w));
    words.push({ ...found, text: found.text + currency });
  }
  return words.map((w) => ({ ...w, text: w.text.replace(/(^|:)עד(\d)/, "$1 עד $2").trim() }));
};

// המנוע נשאר פתוח בין קובץ לקובץ, ונסגר בסוף הייבוא
let open: Promise<Reader[]> | null = null;
export const closeReaders = async () => {
  const readers = await open?.catch(() => []);
  open = null;
  await Promise.all((readers ?? []).map((r) => r.terminate()));
};

export const readImages = async (images: Blob[], joinLine: (words: PlacedWord[]) => string) => {
  open ??= Promise.all([startReader("heb"), startReader("eng")]);
  try {
    const readers = await open;
    const lines: string[] = [];
    for (const image of images) {
      const canvas = await prepare(image);
      const [heb, eng] = await Promise.all(
        readers.map(async (r) => ((await r.recognize(canvas)).data as { words: Word[] }).words),
      );
      const words = merge(heb, eng);
      const heights = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b);
      const near = Math.max(8, (heights[heights.length >> 1] ?? 20) * 0.5);
      const rows: { y: number; words: PlacedWord[] }[] = [];
      for (const { text, bbox } of words) {
        const y = (bbox.y0 + bbox.y1) / 2;
        const placed = {
          str: text,
          dir: "",
          width: bbox.x1 - bbox.x0,
          transform: [1, 0, 0, bbox.y1 - bbox.y0, bbox.x0, y],
        };
        const row = rows.find((r) => Math.abs(r.y - y) < near);
        if (row) row.words.push(placed);
        else rows.push({ y, words: [placed] });
      }
      lines.push(...rows.sort((a, b) => a.y - b.y).map((r) => joinLine(r.words)));
    }
    return lines.join("\n");
  } catch (err) {
    await closeReaders();
    throw err;
  }
};
