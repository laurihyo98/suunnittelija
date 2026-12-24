export type AccountType = 'kasa' | 'saasto' | 'sijoitus' | 'kiinteisto' | 'muu' | 'laina';

export const ACCOUNT_TYPES: { id: AccountType; label: string; liability: boolean }[] = [
  { id: 'kasa', label: 'Käyttötili / käteinen', liability: false },
  { id: 'saasto', label: 'Säästöt', liability: false },
  { id: 'sijoitus', label: 'Sijoitukset', liability: false },
  { id: 'kiinteisto', label: 'Asunto / kiinteistö', liability: false },
  { id: 'muu', label: 'Muu omaisuus', liability: false },
  { id: 'laina', label: 'Laina / velka', liability: true },
];

export interface Account { id: string; name: string; type: AccountType }
/** value on aina positiivinen: velan kohdalla se on velan määrä */
export interface Balance { accountId: string; date: string; value: number }

export const WEALTH_KEYS = {
  goals: 'suunnittelija.wealth.goals',
  accounts: 'suunnittelija.wealth.accounts',
  balances: 'suunnittelija.wealth.balances',
  showDebts: 'suunnittelija.wealth.showDebts',
};

export const isLiability = (t: AccountType) => ACCOUNT_TYPES.find((x) => x.id === t)?.liability ?? false;
export const typeLabel = (t: AccountType) => ACCOUNT_TYPES.find((x) => x.id === t)?.label ?? t;

/** Tilin viimeisin tunnettu saldo annettuna päivänä tai sitä ennen */
export function latestEntry(balances: Balance[], accountId: string, date = '9999-12-31'): Balance | null {
  let best: Balance | null = null;
  for (const b of balances) if (b.accountId === accountId && b.date <= date && (!best || b.date >= best.date)) best = b;
  return best;
}

export function totalsAt(accounts: Account[], balances: Balance[], date?: string) {
  let assets = 0, debts = 0;
  for (const a of accounts) {
    const e = latestEntry(balances, a.id, date);
    if (!e) continue;
    if (isLiability(a.type)) debts += e.value; else assets += e.value;
  }
  return { assets, debts, net: assets - debts };
}

/** Nettovarallisuus jokaisena päivänä, jolle on kirjattu jokin saldo */
export function netWorthSeries(accounts: Account[], balances: Balance[]) {
  const ids = new Set(accounts.map((a) => a.id));
  const dates = [...new Set(balances.filter((b) => ids.has(b.accountId)).map((b) => b.date))].sort();
  return dates.map((date) => ({ date, ...totalsAt(accounts, balances, date) }));
}

/** Lisää tai korvaa saman päivän saldo */
export function upsertBalance(balances: Balance[], accountId: string, date: string, value: number): Balance[] {
  const rest = balances.filter((b) => !(b.accountId === accountId && b.date === date));
  return [...rest, { accountId, date, value }];
}

/** Kun velat on piilotettu, lainatilejä ei lasketa mukaan eikä näytetä */
export const visibleAccounts = (accounts: Account[], showDebts: boolean) =>
  showDebts ? accounts : accounts.filter((a) => !isLiability(a.type));

// ---- Säästötavoitteet ----
export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  deadline: string;    // YYYY-MM-DD
  accountId: string;   // tyhjä = käsin syötetty nykysaldo
  manual: number;
}

/** Täysiä kuukausia päivästä toiseen. Negatiivinen, jos takaraja on mennyt. */
export function monthsUntil(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  let m = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) m -= 1;
  return m;
}

export function goalStatus(goal: SavingsGoal, balances: Balance[], todayISO: string) {
  const current = goal.accountId ? latestEntry(balances, goal.accountId)?.value ?? 0 : goal.manual;
  const remaining = Math.max(0, goal.target - current);
  const months = monthsUntil(todayISO, goal.deadline);
  const done = remaining === 0;
  const overdue = !done && months < 0;
  // Alle kuukauden jäljellä oleva aika lasketaan yhdeksi kuukaudeksi, jotta jako ei kaadu nollaan
  const perMonth = done ? 0 : remaining / Math.max(1, months);
  const progress = goal.target > 0 ? Math.min(1, current / goal.target) : 0;
  return { current, remaining, months, perMonth, progress, done, overdue };
}
