import type { ClientRecord } from "./App";

// מי הלקוח של כל הצעה: הצעות של אותו לקוח מתאחדות לבד, ומה שלא בטוח מוצג כחיבור אפשרי שמחכה לאישור

export interface Relation {
  a: string; // מזהה של הצעה אחת מכל צד
  b: string;
  kind: "same" | "family";
  answer: "yes" | "no";
}
export interface Suggestion {
  a: ClientRecord;
  b: ClientRecord;
  kind: Relation["kind"];
  reason: string;
}
export interface CustomerMap {
  groups: ClientRecord[][];
  groupOf: Map<string, number>;
  suggestions: Suggestion[];
  family: { a: number; b: number; relation: Relation }[];
  joined: { group: number; relation: Relation }[];
}

const memo = (make: (text: string) => string) => {
  const known = new Map<string, string>();
  return (text: string) => {
    let value = known.get(text);
    if (value === undefined) known.set(text, (value = make(text)));
    return value;
  };
};

const tidy = (text: string) =>
  text
    .replace(/["״'׳.,]/g, "")
    .replace(/[\-–_/()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// "חברת נובה בע״מ" ו"נובה" הם אותו לקוח
export const nameKey = memo((name) => {
  const key = tidy(name);
  return key.replace(/^חברת /, "").replace(/ בעמ$/, "") || key;
});
export const placeKey = memo(tidy);

const SURNAMES_WITH_VAV = /^(?:וו|ויי|ויצ|ויס|וק|ועק|ולד|ולך|ונט|ורד|ורש|ורט|ושד)/;
const EVENT_WORDS = / (?:בר מצווה|בת מצווה|ברית מילה|ברית|חתונה|אירוע|חינה)(?= |$)/g;
export const surnameOf = memo((name) => {
  const words = `${nameKey(name)} `
    .replace(EVENT_WORDS, " ")
    .trim()
    .split(" ")
    .filter((w) => w && !/\d/.test(w));
  const isFamily = /^(?:משפחת|משפ|משפחה)$/.test(words[0] ?? "");
  if (isFamily) return words.slice(1).join(" ");
  const last = words[words.length - 1] ?? "";
  // "דנה ואורי" הם שני שמות פרטיים
  if (words.length < 2 || last.length < 2 || (words.length === 2 && last.startsWith("ו") && !SURNAMES_WITH_VAV.test(last)))
    return "";
  return last;
});

// שמות שכיחים: אצלם שם משפחה זהה לבדו לא אומר כלום
const COMMON =
  /^(?:כהן|לוי|מזרחי|פרץ|ביטון|דהן|אברהם|פרידמן|מלכה|אזולאי|כץ|יוסף|דוד|עמר|אוחיון|חדד|גבאי|בן|אדרי|לוין|טל|קליין|חן|שפירא|חזן|משה|אשכנזי|אוחנה|סגל|גולן|יצחק|בר|מור|שלום|אליהו)$/;
const PHONES = /(?:\+?972[-\s]?|0)5\d[-\s]?\d{3}[-\s]?\d{4}(?!\d)/g;

const MANY_NAMES = 3; // טלפון שמופיע אצל יותר שמות מזה הוא כנראה של אולם או של מפיק
const SMALL_FAMILY = 4;

export const mapCustomers = (
  clients: ClientRecord[],
  relations: Relation[],
  normalizePhone: (phone: string) => string,
): CustomerMap => {
  const parent = clients.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const join = (list: number[]) => list.forEach((i) => (parent[root(i)] = root(list[0])));
  const collect = (key: (c: ClientRecord) => string) => {
    const found = new Map<string, number[]>();
    clients.forEach((c, i) => {
      const k = key(c);
      if (!k) return;
      const list = found.get(k);
      if (list) list.push(i);
      else found.set(k, [i]);
    });
    return found;
  };
  const byName = collect((c) => nameKey(c.name));
  const byPhone = collect((c) => c.phone);

  for (const found of [byPhone, collect((c) => c.email.trim().toLowerCase())])
    for (const list of found.values())
      if (list.length > 1 && new Set(list.map((i) => nameKey(clients[i].name))).size <= MANY_NAMES) join(list);

  const isFull = (c: ClientRecord) => nameKey(c.name).includes(" ") && !/^משפ/.test(nameKey(c.name));
  for (const list of byName.values()) {
    if (list.length < 2) continue;
    const business = list.filter((i) => clients[i].clientType === "עסקי");
    if (business.length > 1) join(business);
    const phones = new Set(list.map((i) => clients[i].phone).filter(Boolean));
    if (phones.size > 1) continue; // אותו שם עם טלפונים שונים: מחכה לאישור
    if (isFull(clients[list[0]])) join(list);
    else {
      // שם פרטי לבד מספיק רק כשגם תאריך האירוע זהה
      const byDate = new Map<string, number[]>();
      for (const i of list) {
        const date = clients[i].eventDate;
        if (date) byDate.set(date, [...(byDate.get(date) ?? []), i]);
      }
      for (const same of byDate.values()) join(same);
    }
  }

  const indexOf = new Map(clients.map((c, i) => [c.id, i]));
  const known = relations.filter((r) => indexOf.has(r.a) && indexOf.has(r.b));
  for (const r of known) if (r.kind === "same" && r.answer === "yes") join([indexOf.get(r.a)!, indexOf.get(r.b)!]);

  const groups: ClientRecord[][] = [];
  const numberOf = new Map<number, number>();
  const groupOf = new Map<string, number>();
  clients.forEach((c, i) => {
    const r = root(i);
    let n = numberOf.get(r);
    if (n === undefined) {
      numberOf.set(r, (n = groups.length));
      groups.push([]);
    }
    groups[n].push(c);
    groupOf.set(c.id, n);
  });

  const pair = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const settled = new Set<string>(); // חיבור שכבר נענה, או שכבר ברשימה
  const family: CustomerMap["family"] = [];
  const joined: CustomerMap["joined"] = [];
  for (const relation of known) {
    const [a, b] = [groupOf.get(relation.a)!, groupOf.get(relation.b)!];
    if (a === b) {
      if (relation.kind === "same" && relation.answer === "yes") joined.push({ group: a, relation });
      continue;
    }
    if (relation.kind === "family" && relation.answer === "yes" && !settled.has(pair(a, b))) family.push({ a, b, relation });
    settled.add(pair(a, b));
  }
  const suggestions: Suggestion[] = [];
  const suggest = (a: number, b: number, kind: Relation["kind"], reason: string) => {
    if (a === b || settled.has(pair(a, b))) return;
    settled.add(pair(a, b));
    suggestions.push({ a: groups[a][0], b: groups[b][0], kind, reason });
  };
  const everyPair = (list: number[], run: (a: number, b: number) => void) =>
    list.forEach((a, i) => list.slice(i + 1).forEach((b) => run(a, b)));
  const distinct = (list: number[]) => [...new Set(list.map((i) => groupOf.get(clients[i].id)!))];

  for (const list of byName.values()) {
    const found = distinct(list);
    if (found.length < 2 || found.length > SMALL_FAMILY) continue;
    const full = isFull(clients[list[0]]);
    everyPair(found, (a, b) => {
      const bothHavePhones = [a, b].every((g) => groups[g].some((c) => c.phone));
      if (full || !bothHavePhones) suggest(a, b, "same", bothHavePhones ? "אותו שם, טלפון שונה" : "אותו שם");
      else settled.add(pair(a, b)); // "לירון" ו"לירון" עם טלפונים שונים הם פשוט שני אנשים
    });
  }

  const isPrivate = (g: number) => groups[g].every((c) => c.clientType === "פרטי");
  clients.forEach((c) => {
    for (const text of c.contactName.match(PHONES) ?? []) {
      const phone = normalizePhone(text);
      const other = phone === c.phone ? undefined : byPhone.get(phone);
      if (!other || other.length > MANY_NAMES) continue;
      const [a, b] = [groupOf.get(c.id)!, groupOf.get(clients[other[0]].id)!];
      if (isPrivate(a) && isPrivate(b)) suggest(a, b, "family", "הטלפון של אחד מופיע בהצעה של השני");
    }
  });
  const households = new Map<string, number[]>();
  for (const [surname, list] of collect((c) => (c.clientType === "פרטי" ? surnameOf(c.name) : ""))) {
    const found = distinct(list).filter(isPrivate);
    if (found.length < 2) continue;
    if (found.length <= SMALL_FAMILY && !COMMON.test(surname))
      everyPair(found, (a, b) => suggest(a, b, "family", `אותו שם משפחה: ${surname}`));
    else
      for (const i of list) {
        const place = placeKey(clients[i].location);
        const key = `${surname}|${place}`;
        if (place) households.set(key, [...(households.get(key) ?? []), groupOf.get(clients[i].id)!]);
      }
  }
  for (const list of households.values()) {
    const found = [...new Set(list)].filter(isPrivate);
    if (found.length <= SMALL_FAMILY) everyPair(found, (a, b) => suggest(a, b, "family", "אותו שם משפחה ואותו מקום אירוע"));
  }
  return { groups, groupOf, suggestions, family, joined };
};
