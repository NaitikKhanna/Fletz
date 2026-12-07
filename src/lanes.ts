export type LaneRate = {
  id: string;
  from: string;
  to: string;
  truckType: string; // empty means "any truck"
  rate: number;
  carrier: string;
  date: string; // YYYY-MM-DD
  note: string;
};

const KEY = "fletz.laneRates";

export function todayStr(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function loadLaneRates(): LaneRate[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLaneRates(list: LaneRate[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function addLaneRates(rows: Omit<LaneRate, "id">[]) {
  const stamp = Date.now();
  const withIds = rows.map((r, i) => ({ ...r, id: `${stamp}-${i}` }));
  saveLaneRates([...withIds, ...loadLaneRates()]);
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function placeMatches(a: string, b: string) {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  return (x.length >= 3 && y.includes(x)) || (y.length >= 3 && x.includes(y));
}

// Saved carrier rates for a route, newest first
export function findLaneRates(from: string, to: string, truckType?: string): LaneRate[] {
  if (!from.trim() || !to.trim()) return [];
  const truck = norm(truckType || "");
  return loadLaneRates()
    .filter((r) => placeMatches(r.from, from) && placeMatches(r.to, to))
    .filter((r) => !truck || !r.truckType || norm(r.truckType) === truck)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function daysAgo(date: string): string {
  if (!date) return "";
  const d = new Date(date + "T00:00:00").getTime();
  const days = Math.round((Date.now() - d) / 86400000);
  if (isNaN(days)) return "";
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 60) return `${days} days ago`;
  return `${Math.round(days / 30)} months ago`;
}

// ---------- Rate sheet import (CSV, or cells pasted from Excel) ----------

function parseDelimited(text: string): string[][] {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) || "";
  const delim = firstLine.includes("\t")
    ? "\t"
    : firstLine.split(";").length > firstLine.split(",").length
    ? ";"
    : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === delim) {
      row.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      cur = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

function parseDate(v: string): string {
  const s = v.trim();
  if (!s) return todayStr();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
  if (m) {
    const year = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return todayStr();
}

type Col = "from" | "to" | "truck" | "rate" | "carrier" | "date" | "note";

function headerCol(h: string): Col | null {
  const s = h.toLowerCase();
  if (/date|valid|updated/.test(s)) return "date";
  if (/^(from|origin|pickup|source|loading)\b/.test(s)) return "from";
  if (/^(to|destination|drop|delivery|dest)\b/.test(s)) return "to";
  if (/carrier|transporter|vendor|supplier|company/.test(s)) return "carrier";
  if (/rate|price|amount|cost|freight|charge/.test(s)) return "rate";
  if (/truck|vehicle|type|equipment/.test(s)) return "truck";
  if (/note|remark|comment/.test(s)) return "note";
  return null;
}

export function parseRateSheet(text: string): { rows: Omit<LaneRate, "id">[]; skipped: number } {
  const table = parseDelimited(text);
  if (table.length === 0) return { rows: [], skipped: 0 };

  // Find columns from the header row; if there is no header, assume From, To, Truck, Rate, Carrier, Date
  const mapping: Partial<Record<Col, number>> = {};
  table[0].forEach((h, i) => {
    const c = headerCol(h);
    if (c && mapping[c] === undefined) mapping[c] = i;
  });
  const hasHeader = mapping.from !== undefined && mapping.to !== undefined && mapping.rate !== undefined;
  let body = table;
  let cols: Partial<Record<Col, number>>;
  if (hasHeader) {
    cols = mapping;
    body = table.slice(1);
  } else {
    cols = { from: 0, to: 1, truck: 2, rate: 3, carrier: 4, date: 5 };
  }

  const rows: Omit<LaneRate, "id">[] = [];
  let skipped = 0;
  for (const r of body) {
    const get = (c: Col) => (cols[c] !== undefined ? r[cols[c] as number] || "" : "");
    const from = get("from");
    const to = get("to");
    const rate = parseFloat(get("rate").replace(/[^0-9.]/g, ""));
    if (!from || !to || !rate || rate <= 0) {
      skipped++;
      continue;
    }
    rows.push({
      from,
      to,
      truckType: get("truck"),
      rate,
      carrier: get("carrier"),
      date: parseDate(get("date")),
      note: get("note"),
    });
  }
  return { rows, skipped };
}
