// בכל שינוי: להעלות את APP_VERSION, להוסיף רשומה בראש CHANGELOG, ובועה ב-TIPS אם יש כפתור חדש
export const APP_VERSION = "1.1";

export const CHANGELOG: { version: string; items: string[] }[] = [
  {
    version: "1.1",
    items: [
      "בועות ורודות מובילות לדברים החדשים",
      "הצעה שהתחלת ולא שמרת מחכה לך במסך הבית",
      "גיבוי נשמר לבד כל יום, ואפשר לחזור ליום קודם",
      "האפליקציה נפתחת גם בלי אינטרנט",
      "גרסה חדשה נכנסת לבד",
      "תוקן: כפתור החזרה סוגר את טופס העריכה",
    ],
  },
];

export const TIPS = [
  { key: "logo", tab: "templates", text: "כאן מעלים את הלוגו שיופיע בכל הצעה וחוזה" },
  { key: "import", tab: "clients", text: "כאן מכניסים הצעות ישנות, PDF או Word, כמה ביחד" },
  { key: "backup", tab: "reports", text: "גיבוי של כל יום. מכאן חוזרים ליום קודם" },
] as const;
export type TipKey = (typeof TIPS)[number]["key"];
