export interface Tx { date: string; amount: number; name: string; msg: string; key: string }
export type Rules = Record<string, string>;     // saajan nimi pienillä -> kategoria
export type Budgets = Record<string, number>;   // kategoria -> euroa / kk

export const UNCAT = 'Luokittelematon';
export const EXCLUDED = ['Siirrot', 'Tulot']; // ei lasketa kuluiksi

export const MONEY_KEYS = {
  tx: 'suunnittelija.money.tx',
  rules: 'suunnittelija.money.rules',
  budgets: 'suunnittelija.money.budgets',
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
export function categorizeAll(txs: Tx[], userRules: Rules = {}): (Tx & { cat: string })[] {
  const expenseCat = new Map<string, string>();
  for (const t of txs) if (t.amount < 0) expenseCat.set(t.name.toLowerCase(), categorize(t, userRules));
  return txs.map((t) => {
    let cat = categorize(t, userRules);
    if (t.amount > 0 && cat === 'Tulot') cat = expenseCat.get(t.name.toLowerCase()) ?? cat;
    return { ...t, cat };
  });
}

export const isSpend = (cat: string) => !EXCLUDED.includes(cat);
export const monthOf = (date: string) => date.slice(0, 7);

/** Kuukauden kulut ja budjetti Kotisivun yhteenvetoa varten */
export function monthSummary(txs: Tx[], rules: Rules, budgets: Budgets, month: string) {
  const spent = -categorizeAll(txs, rules)
    .filter((t) => monthOf(t.date) === month && isSpend(t.cat))
    .reduce((s, t) => s + t.amount, 0);
  const budget = Object.values(budgets).reduce((s, v) => s + (Number(v) || 0), 0);
  return { spent, budget };
}

export const eur = (v: number) =>
  v.toLocaleString('fi-FI', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
