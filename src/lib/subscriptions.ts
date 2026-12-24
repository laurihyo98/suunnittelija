import { periodStart, type Tx } from './money';

export interface Subscription { id: string; name: string; amount: number; active: boolean }
export interface Suggestion { name: string; amount: number; periods: number; reason: 'toistuu' | 'tunnettu' }

export const SUB_KEYS = { subs: 'suunnittelija.subs', dismissed: 'suunnittelija.subs.dismissed' };

/** Palvelut, jotka ovat lähes aina tilauksia. Tunnistetaan jo yhden jakson datasta. */
export const KNOWN_SUBSCRIPTIONS = [
  'spotify', 'netflix', 'hbo', 'disney', 'youtube', 'icloud', 'apple.com', 'google *', 'bookbeat', 'storytel', 'audible',
  'viaplay', 'elisa', 'dna oyj', 'telia', 'hesari', 'helsingin sanomat', 'oura', 'amazon prime', 'patreon', 'openai',
  'anthropic', 'chatgpt', 'adobe', 'dropbox', 'kuntosali', 'fitness', 'sats', 'puhelinliittymä',
];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Ehdottaa tilauksia menoista. Tilaus on joko tunnettu palvelu tai saaja, joka toistuu
 * vähintään kahdessa jaksossa (enintään 2 kertaa jaksossa) lähes samalla summalla.
 * `skip` sisältää jo listatut ja ohitetut nimet (pienillä kirjaimilla).
 */
export function detectSubscriptions(rows: Tx[], payday: number, skip: string[] = []): Suggestion[] {
  const skipSet = new Set(skip.map((s) => s.toLowerCase()));
  const groups = new Map<string, { name: string; amounts: number[]; perPeriod: Map<string, number> }>();
  for (const t of rows) {
    if (t.amount >= 0) continue;
    const key = t.name.toLowerCase();
    const g = groups.get(key) ?? { name: t.name, amounts: [] as number[], perPeriod: new Map<string, number>() };
    g.amounts.push(-t.amount);
    const p = periodStart(t.date, payday);
    g.perPeriod.set(p, (g.perPeriod.get(p) ?? 0) + 1);
    groups.set(key, g);
  }
  const out: Suggestion[] = [];
  for (const [key, g] of groups) {
    if (skipSet.has(key)) continue;
    const med = median(g.amounts);
    const spread = Math.max(...g.amounts) - Math.min(...g.amounts);
    const periods = g.perPeriod.size;
    const maxPerPeriod = Math.max(...g.perPeriod.values());
    const repeating = periods >= 2 && maxPerPeriod <= 2 && spread <= 0.15 * med + 0.5;
    const known = KNOWN_SUBSCRIPTIONS.some((k) => key.includes(k));
    if (repeating) out.push({ name: g.name, amount: Math.round(med * 100) / 100, periods, reason: 'toistuu' });
    else if (known) out.push({ name: g.name, amount: Math.round(med * 100) / 100, periods, reason: 'tunnettu' });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

export function subscriptionTotals(subs: Subscription[]) {
  const active = subs.filter((s) => s.active).reduce((t, s) => t + s.amount, 0);
  const cancelled = subs.filter((s) => !s.active).reduce((t, s) => t + s.amount, 0);
  return { active, cancelled, activeYear: active * 12, cancelledYear: cancelled * 12 };
}
