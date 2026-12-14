// Datenmodell, Standardwerte und Migrationen.
//
// WICHTIG für spätere Änderungen:
// Wer die Struktur der gespeicherten Daten ändert, erhöht SCHEMA_VERSION
// und ergänzt in MIGRATIONS eine Funktion, die alte Daten auf die neue Version hebt.
// So bleiben alte Backups und Sync-Dateien lesbar. Details in docs/ARCHITEKTUR.md.

import { isISODate, toMin } from './dates.js';

export const SCHEMA_VERSION = 4;

export const DEFAULT_PLACES = ['Büro LE', 'Home Office', 'Kunde', 'Reise', 'Messe', 'HQ MUC'];
export const TRAVEL_PLACE = 'Reise';

/** Abwesenheitsarten. credit = Tag zählt als Soll erfüllt. vacation = kostet Urlaub. */
export const ABSENCE = {
  urlaub: { label: 'Urlaub', short: 'Urlaub', credit: true, vacation: true },
  krank: { label: 'Krank', short: 'Krank', credit: true },
  ausgleich: { label: 'Freizeitausgleich', short: 'Ausgl.', credit: false },
  firmenfrei: { label: 'Firmenfrei', short: 'Frei', credit: true },
};

export const SPECIAL_MODES = {
  work: 'Normaler Arbeitstag',
  half: 'Halber Tag geschenkt',
  free: 'Ganzer Tag geschenkt',
};

// Gestellte Mahlzeiten kürzen die Verpflegungspauschale (§ 9 Abs. 4a EStG):
// Frühstück 20 %, Mittag- und Abendessen je 40 % der vollen Tagespauschale (rateFull). Nie unter 0.
export const MEALS = {
  b: { label: 'Frühstück', short: 'F', share: 0.2 },
  l: { label: 'Mittagessen', short: 'M', share: 0.4 },
  d: { label: 'Abendessen', short: 'A', share: 0.4 },
};

export const SPESEN_MODES = {
  auto: 'Automatisch (über 8 Std. unterwegs)',
  none: 'Keine',
  short: 'An- oder Abreisetag',
  full: 'Voller Reisetag (24 Std.)',
};

export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function defaultSettings(today) {
  const first = today.slice(0, 8) + '01';
  return {
    updatedAt: 0,
    setupDone: false,
    region: 'BW',
    trackingStart: first,
    startBalanceMin: 0,
    contracts: [{ id: uid(), from: first, weeklyHours: 40, workdays: [1, 2, 3, 4, 5] }],
    vacation: {
      baseDays: 30,
      baseOverride: {}, // { "2026": 10 } z.B. anteilig im Eintrittsjahr
      extra: [], // [{ id, year, days, reason }]
      carryMode: 'auto', // 'auto' = Resturlaub wandert ins neue Jahr, 'manual' = nur manueller Übertrag
      manualCarry: {}, // { "2027": 3 }
    },
    specialDays: { heiligabend: 'half', silvester: 'half' },
    countTravel: true,
    balanceCapHours: 40, // 0 = aus
    places: [...DEFAULT_PLACES],
    awayPlaces: ['Kunde', 'Reise', 'Messe', 'HQ MUC'],
    spesen: { rateShort: 14, rateFull: 28, kmRate: 0.3 },
    lockedMonths: [],
    nightRest: { from: '23:00', to: '07:00' }, // Nachtruhe für das Reisekonto (Wert "ohne Nachtruhe")
  };
}

export function emptyState(today) {
  return { schemaVersion: SCHEMA_VERSION, settings: defaultSettings(today), days: {}, trips: {}, transfers: {} };
}

export function emptyDay(date) {
  return {
    date,
    updatedAt: 0,
    blocks: [], // [{ id, start, end|null, place, customer }]
    pauses: [], // [{ id, start, end|null }]
    pauseExtraMin: 0,
    absence: null, // { kind: 'urlaub'|'krank'|'ausgleich'|'firmenfrei', portion: 1|0.5 }
    km: 0,
    spesen: 'auto',
    meals: { b: false, l: false, d: false }, // gestellte Mahlzeiten, kürzen die Spesen
    note: '',
  };
}

export function hasContent(day) {
  if (!day || day.deleted) return false;
  return !!(
    day.blocks?.length ||
    day.pauses?.length ||
    day.absence ||
    day.km ||
    day.pauseExtraMin ||
    (day.note && day.note.trim()) ||
    (day.spesen && day.spesen !== 'auto') ||
    (day.meals && (day.meals.b || day.meals.l || day.meals.d))
  );
}

// ---------- Migrationen ----------
// Schlüssel = Version, VON der migriert wird. Beispiel für später:
// 1: (s) => { for (const d of Object.values(s.days)) d.neuesFeld = d.neuesFeld ?? 0; s.schemaVersion = 2; return s; },
const PLACE_RENAMES_V2 = { HQ: 'HQ MUC', 'HQ München': 'HQ MUC', 'Büro Leinfelden': 'Büro LE' };
const MIGRATIONS = {
  // 1 -> 2: Orte "Büro LE" (Leinfelden) ergänzt, "HQ" heißt "HQ MUC". Alte Einträge werden mit umbenannt.
  1: (s) => {
    const ren = (p) => PLACE_RENAMES_V2[p] || p;
    const st = s.settings || {};
    if (Array.isArray(st.places)) {
      const list = [...new Set(st.places.map(ren))];
      st.places = list.includes('Büro LE') ? list : ['Büro LE', ...list];
    }
    if (Array.isArray(st.awayPlaces)) st.awayPlaces = [...new Set(st.awayPlaces.map(ren))].filter((p) => p !== 'Büro LE');
    for (const d of Object.values(s.days || {})) {
      for (const b of d?.blocks || []) if (b && b.place) b.place = ren(b.place);
    }
    s.schemaVersion = 2;
    return s;
  },
  // 2 -> 3: Reisen mit Übernachtung (trips) und Umbuchungen vom Reisekonto (transfers).
  2: (s) => {
    s.trips = s.trips && typeof s.trips === 'object' ? s.trips : {};
    s.transfers = s.transfers && typeof s.transfers === 'object' ? s.transfers : {};
    s.schemaVersion = 3;
    return s;
  },
  // 3 -> 4: gestellte Mahlzeiten pro Tag (meals), Standard alle aus.
  3: (s) => {
    for (const d of Object.values(s.days || {})) if (d && !d.deleted && !d.meals) d.meals = { b: false, l: false, d: false };
    s.schemaVersion = 4;
    return s;
  },
};

const DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export function isDateTime(v) {
  return typeof v === 'string' && DT_RE.test(v) && isISODate(v.slice(0, 10)) && toMin(v.slice(11)) != null;
}

/** Reise mit Übernachtung. start/end = "JJJJ-MM-TTTHH:MM" (Abfahrt und Ankunft zuhause). end leer = noch unterwegs. */
export function normalizeTrip(id, t) {
  if (t.deleted) return { id, deleted: true, updatedAt: num(t.updatedAt) };
  return {
    id,
    updatedAt: num(t.updatedAt),
    start: isDateTime(t.start) ? t.start : '',
    end: isDateTime(t.end) ? t.end : '',
    dest: String(t.dest || ''),
    note: String(t.note || ''),
  };
}

/** Umbuchung vom Reisekonto auf das Überstundenkonto. min = Minuten, immer positiv. */
export function normalizeTransfer(id, t) {
  if (t.deleted) return { id, deleted: true, updatedAt: num(t.updatedAt) };
  return {
    id,
    updatedAt: num(t.updatedAt),
    date: isISODate(t.date) ? t.date : '',
    min: Math.max(0, Math.round(num(t.min))),
    note: String(t.note || ''),
  };
}

function normCollection(obj, fn, valid) {
  const out = {};
  for (const [id, v] of Object.entries(obj && typeof obj === 'object' ? obj : {})) {
    if (!v || typeof v !== 'object') continue;
    const n = fn(id, v);
    if (n.deleted || valid(n)) out[id] = n;
  }
  return out;
}

export class NewerVersionError extends Error {}

/** Prüft, hebt auf die aktuelle Version und füllt fehlende Felder auf. Wirft bei unbrauchbaren Daten. */
export function migrate(raw, today = new Date().toISOString().slice(0, 10)) {
  if (!raw || typeof raw !== 'object' || typeof raw.days !== 'object' || typeof raw.settings !== 'object') {
    throw new Error('Unbekanntes Datenformat.');
  }
  let s = JSON.parse(JSON.stringify(raw));
  let v = Number(s.schemaVersion) || 1;
  if (v > SCHEMA_VERSION) {
    throw new NewerVersionError('Die Daten stammen aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  }
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error('Keine Migration von Version ' + v + ' vorhanden.');
    s = step(s);
    v = s.schemaVersion;
  }
  return normalize(s, today);
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normInterval(iv) {
  return {
    id: iv.id || uid(),
    start: toMin(iv.start) == null ? '' : iv.start,
    end: iv.end && toMin(iv.end) != null ? iv.end : null,
    ...(!iv.end && Number.isInteger(iv.startSec) && iv.startSec >= 0 && iv.startSec < 60 ? { startSec: iv.startSec } : {}),
    ...(iv.place !== undefined ? { place: String(iv.place || '') } : {}),
    ...(iv.customer !== undefined ? { customer: String(iv.customer || '') } : {}),
  };
}

export function normalizeDay(date, d) {
  if (d.deleted) return { date, deleted: true, updatedAt: num(d.updatedAt) };
  const base = emptyDay(date);
  const out = { ...base, ...d, date, updatedAt: num(d.updatedAt) };
  out.blocks = (Array.isArray(d.blocks) ? d.blocks : []).map((b) => {
    const n = normInterval(b);
    return { ...n, place: n.place ?? '', customer: n.customer ?? '' };
  });
  out.pauses = (Array.isArray(d.pauses) ? d.pauses : []).map((p) => {
    const n = normInterval(p);
    return { id: n.id, start: n.start, end: n.end, ...(n.startSec !== undefined ? { startSec: n.startSec } : {}) };
  });
  out.pauseExtraMin = Math.max(0, num(d.pauseExtraMin));
  out.km = Math.max(0, num(d.km));
  out.note = String(d.note || '');
  out.spesen = SPESEN_MODES[d.spesen] ? d.spesen : 'auto';
  out.meals = { b: !!d.meals?.b, l: !!d.meals?.l, d: !!d.meals?.d };
  if (d.absence && ABSENCE[d.absence.kind]) {
    out.absence = { kind: d.absence.kind, portion: d.absence.portion === 0.5 ? 0.5 : 1 };
  } else out.absence = null;
  return out;
}

export function normalize(s, today) {
  const def = defaultSettings(today);
  const st = { ...def, ...(s.settings || {}) };
  st.updatedAt = num(st.updatedAt);
  st.vacation = { ...def.vacation, ...(st.vacation || {}) };
  st.vacation.extra = Array.isArray(st.vacation.extra) ? st.vacation.extra : [];
  st.specialDays = { ...def.specialDays, ...(st.specialDays || {}) };
  st.spesen = { ...def.spesen, ...(st.spesen || {}) };
  st.places = Array.isArray(st.places) && st.places.length ? st.places : def.places;
  st.awayPlaces = Array.isArray(st.awayPlaces) ? st.awayPlaces : def.awayPlaces;
  st.lockedMonths = Array.isArray(st.lockedMonths) ? st.lockedMonths : [];
  st.nightRest = { ...def.nightRest, ...(st.nightRest || {}) };
  if (toMin(st.nightRest.from) == null) st.nightRest.from = def.nightRest.from;
  if (toMin(st.nightRest.to) == null) st.nightRest.to = def.nightRest.to;
  if (!isISODate(st.trackingStart)) st.trackingStart = def.trackingStart;
  st.contracts = (Array.isArray(st.contracts) && st.contracts.length ? st.contracts : def.contracts)
    .filter((c) => isISODate(c.from))
    .map((c) => ({
      id: c.id || uid(),
      from: c.from,
      weeklyHours: Math.max(0, num(c.weeklyHours, 40)),
      workdays: Array.isArray(c.workdays) ? c.workdays.map(Number).filter((x) => x >= 0 && x <= 6) : [1, 2, 3, 4, 5],
    }))
    .sort((a, b) => (a.from < b.from ? -1 : 1));
  if (!st.contracts.length) st.contracts = def.contracts;

  const days = {};
  for (const [date, d] of Object.entries(s.days || {})) {
    if (!isISODate(date) || !d || typeof d !== 'object') continue;
    days[date] = normalizeDay(date, d);
  }
  const trips = normCollection(s.trips, normalizeTrip, (t) => !!t.start);
  const transfers = normCollection(s.transfers, normalizeTransfer, (t) => !!t.date && t.min > 0);
  return { schemaVersion: SCHEMA_VERSION, settings: st, days, trips, transfers };
}
