import { iso } from './dates';

export interface Tx { date: string; amount: number; name: string; msg: string; key: string }
export type Rules = Record<string, string>;     // saajan nimi pienillä -> kategoria
export type Budgets = Record<string, number>;   // kategoria -> euroa / jakso
export type Overrides = Record<string, string>; // tapahtuman avain -> kategoria (vain tämä tapahtuma)

export const UNCAT = 'Luokittelematon';
export const EXCLUDED = ['Siirrot', 'Tulot']; // ei lasketa kuluiksi

export const MONEY_KEYS = {
  tx: 'suunnittelija.money.tx',
  rules: 'suunnittelija.money.rules',
  budgets: 'suunnittelija.money.budgets',
  overrides: 'suunnittelija.money.overrides',
  payday: 'suunnittelija.money.payday',
  income: 'suunnittelija.money.income',
  groups: 'suunnittelija.money.groups',
  essentials: 'suunnittelija.money.essentials',
};

/** Oletussäännöt: ensimmäinen osuma voittaa. "Sisältää"-haku, kirjainkoolla ei väliä. */
export const DEFAULT_RULES: [string, string][] = [
  ['lauri hyöky', 'Siirrot'],
  ['mob.pay*helsingin seud', 'Liikenne'],
  ['hsl', 'Liikenne'], ['bolt', 'Liikenne'], ['neste', 'Liikenne'], ['taksi', 'Liikenne'],
  ['k-supermarket', 'Ruokakaupat'], ['k-market', 'Ruokakaupat'], ['s-market', 'Ruokakaupat'], ['lidl', 'Ruokakaupat'],
  ['herkku', 'Ruokakaupat'], ['prisma', 'Ruokakaupat'], ['alepa', 'Ruokakaupat'], ['ruohonjuuri', 'Ruokakaupat'],
  ['vapiano', 'Ravintolat'], ['subway', 'Ravintolat'], ['hesburger', 'Ravintolat'], ['arnolds', 'Ravintolat'],
  ['ravintola', 'Ravintolat'], ['uber *eats', 'Ravintolat'], ['wolt', 'Ravintolat'], ['topmeal', 'Ravintolat'],
  ['kasvisravintola', 'Ravintolat'], ['the bull and the firm', 'Ravintolat'], ['charmes', 'Ravintolat'],
  ['almost vege', 'Ravintolat'], ['mcdonald', 'Ravintolat'], ['kahvila', 'Ravintolat'], ['cafe', 'Ravintolat'],
  ['pizza', 'Ravintolat'], ['burger', 'Ravintolat'], ['clarion', 'Ravintolat'], ['taco bell', 'Ravintolat'],
  ['juice bar', 'Ravintolat'], ['syriana', 'Ravintolat'], ['kioski', 'Ravintolat'],
  ['kicks', 'Ostokset'], ['stockmann', 'Ostokset'], ['normal helsinki', 'Ostokset'], ['vaatelainaamo', 'Ostokset'],
  ['elisa', 'Laskut'], ['dna oyj', 'Laskut'], ['turva', 'Laskut'], ['vero', 'Laskut'], ['nordea bank', 'Laskut'], ['telia', 'Laskut'],
  ['american express', 'Luottokortti'],
  ['viking line', 'Matkailu'], ['vipps', 'Matkailu'], ['finnair', 'Matkailu'],
  ['lyko', 'Hyvinvointi'], ['apteekki', 'Hyvinvointi'], ['gym', 'Hyvinvointi'],
  ['lahjakortti', 'Lahjat'],
  ['mob.pay*', 'MobilePay (henkilöt)'],
];

export function splitLine(line: string, d: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (ch === d && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

export function toNum(s: string | undefined): number | null {
  const n = Number(String(s ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && String(s ?? '').trim() !== '' ? n : null;
}

export function toISODate(s: string): string | null {
  const t = (s || '').trim();
  let m = t.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

/** Poistaa saajan nimen perästä viite- ja korttinumerot */
export function cleanName(s: string): string {
  return (s || '').replace(/\s+\d{5,}.*$/, '').replace(/\s+/g, ' ').trim();
}

export interface ParseResult { rows: Tx[]; pending: number; skipped: number }

export function parseNordea(text: string): ParseResult {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { rows: [], pending: 0, skipped: 0 };
  const d = lines[0].includes(';') ? ';' : ',';
  const head = splitLine(lines[0], d).map((h) => h.trim().toLowerCase());
  const idx = (n: string) => head.indexOf(n);
  const iDate = idx('kirjauspäivä'), iAmt = idx('määrä'), iName = idx('nimi'), iPayee = idx('maksunsaaja'),
    iTitle = idx('otsikko'), iMsg = idx('viesti'), iRef = idx('viitenumero'), iBal = idx('saldo');
  if (iDate < 0 || iAmt < 0) {
    throw new Error('Tiedosto ei näytä Nordean tiliotteelta (sarakkeet Kirjauspäivä ja Määrä puuttuvat).');
  }
  const rows: Tx[] = [];
  let pending = 0, skipped = 0;
  for (const line of lines.slice(1)) {
    const c = splitLine(line, d);
    const g = (i: number) => (i >= 0 ? (c[i] || '').trim() : '');
    const date = toISODate(g(iDate));
    const amount = toNum(g(iAmt));
    if (amount === null) { skipped++; continue; }
    if (!date) { pending++; continue; } // "Varaus" = ei vielä kirjattu
    const name = cleanName(g(iName)) || cleanName(g(iPayee)) || cleanName(g(iTitle)) || 'Tuntematon';
    rows.push({ date, amount, name, msg: g(iMsg), key: [date, amount, name, g(iRef), g(iBal)].join('|') });
  }
  return { rows, pending, skipped };
}

export function categorize(tx: Pick<Tx, 'name' | 'amount'>, userRules: Rules = {}): string {
  const n = tx.name.toLowerCase();
  if (userRules[n]) return userRules[n];
  for (const [p, cat] of DEFAULT_RULES) if (n.includes(p)) return cat;
  return tx.amount > 0 ? 'Tulot' : UNCAT;
}

/**
 * Luokittelee kaikki tapahtumat. Positiivinen summa samalta saajalta, jolta on myös meno
 * (esim. palautus), saa saman kategorian kuin meno ja vähentää kuluja. Muu positiivinen on tulo.
 */
export function categorizeAll(txs: Tx[], userRules: Rules = {}, overrides: Overrides = {}): (Tx & { cat: string })[] {
  const expenseCat = new Map<string, string>();
  for (const t of txs) if (t.amount < 0) expenseCat.set(t.name.toLowerCase(), categorize(t, userRules));
  return txs.map((t) => {
    if (overrides[t.key]) return { ...t, cat: overrides[t.key] };
    let cat = categorize(t, userRules);
    if (t.amount > 0 && cat === 'Tulot') cat = expenseCat.get(t.name.toLowerCase()) ?? cat;
    return { ...t, cat };
  });
}

export const isSpend = (cat: string) => !EXCLUDED.includes(cat);
export const monthOf = (date: string) => date.slice(0, 7);

/** Jakson alku palkkapäivän mukaan. Palkkapäivä 1 tarkoittaa kalenterikuukautta. */
function effectivePayday(y: number, m: number, payday: number): string {
  const dim = new Date(y, m + 1, 0).getDate();
  let day = Math.min(Math.max(1, Math.round(payday)), dim);
  if (payday > 1) {
    const dow = new Date(y, m, day).getDay();
    if (dow === 6) day -= 1; // la -> pe
    if (dow === 0) day -= 2; // su -> pe
  }
  return iso(new Date(y, m, day));
}

export function periodStart(date: string, payday: number): string {
  const [y, m] = date.split('-').map(Number);
  if (payday <= 1) return `${y}-${String(m).padStart(2, '0')}-01`;
  // Viikonlopun siirto voi tuoda jakson alun edelliselle kuulle, joten tarkistetaan myös seuraava kuukausi
  let best = '';
  for (const off of [-1, 0, 1]) {
    const first = new Date(y, m - 1 + off, 1);
    const eff = effectivePayday(first.getFullYear(), first.getMonth(), payday);
    if (eff <= date && eff > best) best = eff;
  }
  return best;
}

const addDays = (date: string, n: number): string => {
  const [y, m, d] = date.split('-').map(Number);
  return iso(new Date(y, m - 1, d + n));
};

/** Seuraavan jakson ensimmäinen päivä */
export function nextPeriodStart(start: string, payday: number): string {
  let d = addDays(start, 27);
  for (let i = 0; i < 20 && periodStart(d, payday) === start; i++) d = addDays(d, 1);
  return d;
}

/** Jakson viimeinen päivä (mukana) */
export function periodEnd(start: string, payday: number): string {
  return addDays(nextPeriodStart(start, payday), -1);
}

export function periodDays(start: string, payday: number): number {
  const [y1, m1, d1] = start.split('-').map(Number);
  const [y2, m2, d2] = nextPeriodStart(start, payday).split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function periodLabel(start: string, payday: number): string {
  if (payday <= 1) return start.slice(0, 7);
  const [, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = periodEnd(start, payday).split('-').map(Number);
  return `${sd}.${sm}.–${ed}.${em}.${ey}`;
}

/** Kuukauden kulut ja budjetti Kotisivun yhteenvetoa varten */
export function monthSummary(txs: Tx[], rules: Rules, budgets: Budgets, period: string, payday = 1, overrides: Overrides = {}) {
  const spent = -categorizeAll(txs, rules, overrides)
    .filter((t) => periodStart(t.date, payday) === period && isSpend(t.cat))
    .reduce((s, t) => s + t.amount, 0);
  const budget = Object.values(budgets).reduce((s, v) => s + (Number(v) || 0), 0);
  return { spent, budget };
}

export const eur = (v: number) =>
  (v || 0).toLocaleString('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/** Kaikki tunnetut menokategoriat: oletussäännöt, omat säännöt, ohitukset ja budjetit */
export function knownCategories(rules: Rules, overrides: Overrides, budgets: Budgets): string[] {
  const s = new Set(DEFAULT_RULES.map((r) => r[1]));
  Object.values(rules).forEach((c) => s.add(c));
  Object.values(overrides).forEach((c) => s.add(c));
  Object.keys(budgets).forEach((c) => s.add(c));
  EXCLUDED.forEach((c) => s.delete(c));
  s.delete(UNCAT);
  return [...s].sort((a, b) => a.localeCompare(b, 'fi'));
}

// ---- Budjettiryhmät, tulot ja minimitaso ----
export type Group = 'kiintea' | 'muuttuva' | 'velka' | 'saasto';
export const GROUPS: { id: Group; label: string }[] = [
  { id: 'kiintea', label: 'Kiinteät' },
  { id: 'muuttuva', label: 'Muuttuvat' },
  { id: 'velka', label: 'Velka' },
  { id: 'saasto', label: 'Säästö' },
];
export type Groups = Record<string, Group>;
export const DEFAULT_GROUPS: Record<string, Group> = {
  Laskut: 'kiintea',
  Luottokortti: 'velka',
};
export const groupOf = (cat: string, groups: Groups = {}): Group => groups[cat] ?? DEFAULT_GROUPS[cat] ?? 'muuttuva';

export interface BudgetSummary {
  byGroup: Record<Group, number>;
  expenses: number;   // kiinteät + muuttuvat + velka
  savings: number;
  total: number;      // kaikki budjetoitu
  left: number;       // tulot - total
  minimum: number;    // pakollisiksi merkittyjen budjetit
}

export function budgetSummary(budgets: Budgets, groups: Groups, essentials: string[], income: number): BudgetSummary {
  const byGroup: Record<Group, number> = { kiintea: 0, muuttuva: 0, velka: 0, saasto: 0 };
  let minimum = 0;
  for (const [cat, v] of Object.entries(budgets)) {
    const n = Number(v) || 0;
    byGroup[groupOf(cat, groups)] += n;
    if (essentials.includes(cat)) minimum += n;
  }
  const savings = byGroup.saasto;
  const expenses = byGroup.kiintea + byGroup.muuttuva + byGroup.velka;
  const total = expenses + savings;
  return { byGroup, expenses, savings, total, left: income - total, minimum };
}
