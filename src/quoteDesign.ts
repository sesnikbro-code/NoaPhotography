import agencyLogo from "./assets/logo.png";

// הדף שהלקוח מקבל, לפי העיצוב של הסוכנות. המידות בנקודות, נמדדו מהצעה אמיתית (דף A4: ‏595 על 842)

// מה שלא משתנה מהצעה להצעה
export const AGENCY = {
  logo: agencyLogo,
  title: "הצעת מחיר לצילום",
  validity: "ההצעה תקפה ל14 יום",
  phone: "02-6243333",
  footer: ["סוכנות צילום", "הרטום 18 הר חוצבים - ט.ל.ח"],
  site: "www.PhotoAgency.co.il",
  signer: ["בכבוד רב,", "נועה גרינפלסטש מנהלת משרד,", "סוכנות צילום שמואל כהן"],
};

// מה שמשתנה בכל הצעה
export interface QuoteDesign {
  date: string;
  customer: string;
  info: [label: string, value: string][];
  priceTitle: string;
  rows: { service: string; amount: string; detail?: string }[];
  totalLabel: string;
  total: string;
  notes: { text: string; strong?: boolean }[];
  details: { label: string; lines: string[] }[];
}

const FONT = "Heebo, Assistant, 'Segoe UI', Arial, sans-serif";
const PURPLE = "#D7D0DB";
const INK = "#4A4A4A";
const SOFT = "#666666";
const LINE = "#D9D9D9";
const PAGE = { width: 595, height: 842 };
const FOOTER_TOP = 781.8;
const TABLE = { left: 97, currency: 134.4, price: 272.2, amount: 336.6, right: 520.1 };

// כתם המכחול שמאחורי החתימה
const BRUSH = [
  "M120 47L915 47C1060 52 1210 70 1340 98C1400 102 1440 95 1480 95Q1540 98 1540 163L1370 156L970 117L1370 168L1535 181",
  "L1532 208L985 212C1040 222 1040 262 1060 280C1150 297 1300 325 1607 337Q1595 390 1565 428C1480 405 1300 390 1120 378",
  "C1300 400 1420 420 1538 450Q1520 470 1505 478C1400 480 1320 475 1248 468L1248 436C1050 440 850 415 650 432L650 450",
  "C900 446 1100 453 1210 467C1000 457 700 465 455 466L443 445L460 425L440 400L440 370C350 385 260 395 82 390L82 330",
  "Q85 290 155 297L155 262C100 225 60 170 60 125Q62 60 120 47Z",
].join("");

const ltr = (text: string) => `\u2066${text}\u2069`;

// הצעה ארוכה מצטופפת כדי להישאר בעמוד אחד. רק אם גם זה לא מספיק היא גולשת לעמוד שני
export const drawQuote = (quote: QuoteDesign, logo: HTMLImageElement | null, scale: number): HTMLCanvasElement[] => {
  let pages: HTMLCanvasElement[] = [];
  for (const density of [1, 0.94, 0.88, 0.82, 0.76, 0.71]) {
    pages = draw(quote, logo, scale, density);
    if (pages.length === 1) return pages;
  }
  return draw(quote, logo, scale, 1);
};

const draw = (quote: QuoteDesign, logo: HTMLImageElement | null, scale: number, density: number): HTMLCanvasElement[] => {
  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;

  const style = (size: number, weight = 400, color = INK) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
  };
  // y הוא אמצע השורה
  const text = (value: string, x: number, y: number, align: CanvasTextAlign = "right") => {
    ctx.textAlign = align;
    ctx.fillText(value, x, y + 1);
  };
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const wrap = (value: string, width: number) => {
    const lines: string[] = [];
    for (const paragraph of value.split("\n")) {
      let current = "";
      for (const word of paragraph.split(" ")) {
        const joined = current ? `${current} ${word}` : word;
        if (!current || ctx.measureText(joined).width <= width) current = joined;
        else {
          lines.push(current);
          current = word;
        }
      }
      lines.push(current);
    }
    return lines;
  };
  // טקסט ארוך במיוחד מתכווץ כדי להישאר במקום שלו
  const fit = (value: string, width: number, size: number, weight: number, color = INK) => {
    style(size, weight, color);
    const actual = ctx.measureText(value).width;
    if (actual > width) style(Math.max(7, (size * width) / actual), weight, color);
  };

  const newPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PAGE.width * scale);
    canvas.height = Math.round(PAGE.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    ctx = context;
    ctx.scale(scale, scale);
    ctx.direction = "rtl";
    ctx.textBaseline = "middle";
    ctx.imageSmoothingQuality = "high";
    box(0, 0, PAGE.width, PAGE.height, "#FFFFFF");
    box(0, 0, PAGE.width, 13.6, PURPLE);
    if (logo) {
      const size = Math.min(156 / logo.width, 57.6 / logo.height);
      ctx.drawImage(logo, 15.4, 17.2, logo.width * size, logo.height * size);
    }
    style(12, 600);
    text(quote.date, 574.7, 36.3);
    text(AGENCY.validity, 574.7, 52.8);

    box(0, FOOTER_TOP, PAGE.width, PAGE.height - FOOTER_TOP, PURPLE);
    style(12, 600);
    text([ltr(AGENCY.phone), ...AGENCY.footer, ltr(AGENCY.site)].join("  -  "), 296, 810, "center");
    pages.push(canvas);
  };

  newPage();
  box(0, 74.9, PAGE.width, 41.3, PURPLE);
  style(20, 700);
  text(AGENCY.title, 303, 94, "center");

  box(0, 135.8, PAGE.width, 26.5, PURPLE);
  fit(`לכבוד:  ${quote.customer}`, 540, 15, 600);
  text(`לכבוד:  ${quote.customer}`, 309, 147.8, "center");

  let y = 175.5;
  for (const [label, value] of quote.info) {
    style(12.1);
    ctx.letterSpacing = "0.9px";
    text(label, 308.3, y, "left");
    ctx.letterSpacing = "0px";
    text(":", 304.6, y);
    style(12);
    for (const line of wrap(value, 285)) {
      text(line, 300.2, y);
      y += 20.9 * density;
    }
  }

  // הטבלה. בהצעה עם מעט פרטים היא נשארת באותו מקום
  let top = density < 0.8 ? y + 0.6 : Math.max(280.6, y + 0.6); // בהצעה ארוכה במיוחד היא עולה, כדי לפנות מקום
  const columns = [TABLE.left, TABLE.currency, TABLE.price, TABLE.amount, TABLE.right];
  const middle = (a: number, b: number) => (a + b) / 2;
  box(0, top, PAGE.width, 21.8, PURPLE);
  style(12, 600);
  text("שירות", middle(TABLE.amount, TABLE.right), top + 11.2, "center");
  text("כמות", middle(TABLE.price, TABLE.amount), top + 11.2, "center");
  text(quote.priceTitle, middle(TABLE.currency, TABLE.price), top + 11.2, "center");
  top += 21.8;
  const frame = (height: number) => {
    for (const x of columns) box(x - 0.3, top, 0.6, height, LINE);
    box(TABLE.left, top + height - 0.3, TABLE.right - TABLE.left, 0.6, LINE);
  };
  const tight = Math.max(0.84, density);
  const serviceLine = 15.6 * tight;
  const detailLine = 13.4 * tight;
  for (const row of quote.rows) {
    const width = TABLE.right - TABLE.amount - 14;
    style(10.5);
    const detail = row.detail ? wrap(row.detail, width) : [];
    style(12);
    const service = wrap(row.service, width);
    const amount = wrap(row.amount, TABLE.amount - TABLE.price - 6);
    // הפירוט יושב מתחת לשם השירות, באותו תא, באות קטנה יותר
    const serviceHeight = service.length * serviceLine + detail.length * detailLine;
    const height = 10.4 * density ** 2 + Math.max(serviceHeight, amount.length * serviceLine);
    const center = top + height / 2;
    let line = center - serviceHeight / 2;
    for (const value of service) {
      text(value, middle(TABLE.amount, TABLE.right), line + serviceLine / 2, "center");
      line += serviceLine;
    }
    amount.forEach((value, i) =>
      text(value, middle(TABLE.price, TABLE.amount), center + (i - (amount.length - 1) / 2) * serviceLine, "center"),
    );
    style(10.5, 400, SOFT);
    for (const value of detail) {
      text(value, middle(TABLE.amount, TABLE.right), line + detailLine / 2 - 0.5, "center");
      line += detailLine;
    }
    frame(height);
    top += height;
  }
  style(12, 700);
  const totalLines = wrap(quote.totalLabel, TABLE.amount - TABLE.price - 8);
  const totalHeight = 8.6 + 16.4 * totalLines.length;
  totalLines.forEach((line, i) =>
    text(line, middle(TABLE.price, TABLE.amount), top + totalHeight / 2 + (i - (totalLines.length - 1) / 2) * 16.4, "center"),
  );
  style(12);
  text(quote.total, middle(TABLE.currency, TABLE.price), top + totalHeight / 2, "center");
  text("₪", middle(TABLE.left, TABLE.currency), top + totalHeight / 2, "center");
  frame(totalHeight);
  top += totalHeight;

  // מכאן התוכן יכול לגלוש לעמוד נוסף
  const room = (space: number) => {
    if (y + space <= FOOTER_TOP - 6) return;
    newPage();
    y = 100;
  };
  const pitch = 21.8 * density;
  y = top + 19 * density;
  quote.notes.forEach((note, i) => {
    const weight = note.strong ? 700 : 400;
    const size = (note.strong ? 12.7 : 13) * density;
    style(size, weight, SOFT);
    const lines = wrap(note.text, 325);
    room(lines.length * pitch - 10);
    if (i === 0) {
      style(12 * density, 600, SOFT);
      text("הערות :", 478.3, y);
    }
    ctx.beginPath();
    ctx.fillStyle = SOFT;
    ctx.arc(427, y, 2, 0, Math.PI * 2);
    ctx.fill();
    style(size, weight, SOFT);
    for (const line of lines) {
      text(line, 415.4, y);
      y += pitch;
    }
  });
  y += 2.4;
  for (const { label, lines } of quote.details) {
    room(lines.length * pitch - 10);
    style(12.2 * density, 600, SOFT);
    text(`${label} :`, 503.6, y);
    const indent = ctx.measureText(`${label} : `).width;
    style(13 * density, 400, SOFT);
    lines.forEach((line, i) => {
      text(line, i === 0 ? 503.6 - indent : 435.5, y);
      y += pitch;
    });
  }

  // הסיום יושב תמיד מעל הפס התחתון, וזז רק כשאין לו מקום
  if (y + 2 > 686) room(96);
  y = Math.max(686, y + 4);
  style(11, 400);
  text(`אשמח לעמוד לרשותך בכל עת, בכל שאלה/בירור נוספים ניתן ליצור אישי קשר ב${ltr(AGENCY.phone)}`, 503.6, y);
  style(11.4, 400, "#111111");
  for (const [label, right, from] of [
    ["שם:", 508.5, 396.7],
    ["חתימה:", 362, 235.3],
    ["תאריך:", 206.6, 82.1],
  ] as const) {
    style(11.4, 400, "#111111");
    text(label, right, y + 19.8);
    box(from, y + 25, 93.7, 0.8, "#111111");
  }
  ctx.save();
  ctx.translate(70 / 1.815, y + 32);
  ctx.scale(1 / (5 * 1.815), 1 / (5 * 1.815));
  ctx.fillStyle = PURPLE;
  ctx.fill(new Path2D(BRUSH));
  ctx.restore();
  style(9.8, 600);
  AGENCY.signer.forEach((line, i) => text(line, 189, y + 48.3 + i * 12.9));
  return pages;
};
