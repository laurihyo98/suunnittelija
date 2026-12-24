import { describe, expect, it } from 'vitest';
import { budgetSummary, groupOf, nextPeriodStart, periodDays, periodEnd, periodLabel } from './money';
import { detectSubscriptions, subscriptionTotals } from './subscriptions';
import { goalStatus, monthsUntil, type Balance, type SavingsGoal } from './wealth';

describe('jaksot', () => {
  it('kalenterikuukauden pituus ja loppu', () => {
    expect(periodEnd('2026-12-01', 1)).toBe('2026-12-31');
    expect(periodDays('2026-02-01', 1)).toBe(28);
    expect(nextPeriodStart('2026-12-01', 1)).toBe('2027-01-01');
  });
  it('palkkapäiväjakso', () => {
    expect(nextPeriodStart('2026-12-15', 15)).toBe('2027-01-15');
    expect(periodEnd('2026-12-15', 15)).toBe('2027-01-14');
    expect(periodDays('2026-12-15', 15)).toBe(31);
    expect(periodEnd('2026-11-13', 15)).toBe('2026-12-14'); // 15.11. on sunnuntai
    expect(periodLabel('2026-12-15', 15)).toBe('15.12.–14.1.2027');
  });
  it('palkkapäivä 2, joka voi siirtyä edelliselle kuulle, ei riko jaksoja', () => {
    // 2.8.2027 on maanantai, mutta 2.5.2027 on sunnuntai -> perjantai 30.4.
    expect(nextPeriodStart('2027-04-02', 2)).toBe('2027-04-30');
    expect(periodStart30()).toBe(true);
  });
});
import { periodStart } from './money';
function periodStart30() { return periodStart('2027-04-30', 2) === '2027-04-30' && periodStart('2027-04-29', 2) === '2027-04-02'; }

describe('budjettiyhteenveto', () => {
  const budgets = { Vuokra: 900, Ruokakaupat: 400, Opintolaina: 250, Sijoitukset: 100 };
  const groups = { Vuokra: 'kiintea', Opintolaina: 'velka', Sijoitukset: 'saasto' } as const;
  it('ryhmittelee ja laskee käteen jäävän summan', () => {
    const s = budgetSummary(budgets, groups, ['Vuokra', 'Ruokakaupat', 'Opintolaina'], 3000);
    expect(s.byGroup).toEqual({ kiintea: 900, muuttuva: 400, velka: 250, saasto: 100 });
    expect(s.expenses).toBe(1550);
    expect(s.savings).toBe(100);
    expect(s.left).toBe(1350);
    expect(s.minimum).toBe(1550);
  });
  it('oletusryhmät ja muuttuva oletuksena', () => {
    expect(groupOf('Laskut')).toBe('kiintea');
    expect(groupOf('Luottokortti')).toBe('velka');
    expect(groupOf('Ruokakaupat')).toBe('muuttuva');
    expect(groupOf('Laskut', { Laskut: 'muuttuva' })).toBe('muuttuva');
  });
});

const tx = (date: string, amount: number, name: string) => ({ date, amount, name, msg: '', key: date + name + amount });

describe('tilausten tunnistus', () => {
  it('tunnistaa tunnetun palvelun jo yhdestä jaksosta', () => {
    const r = detectSubscriptions([tx('2026-12-03', -13, 'Spotify'), tx('2026-12-05', -20, 'K-market')], 1);
    expect(r).toEqual([{ name: 'Spotify', amount: 13, periods: 1, reason: 'tunnettu' }]);
  });
  it('tunnistaa toistuvan saman summan maksun usealta jaksolta', () => {
    const r = detectSubscriptions([tx('2026-10-10', -9.99, 'Joku Lehti'), tx('2026-11-10', -9.99, 'Joku Lehti'), tx('2026-12-10', -10.49, 'Joku Lehti')], 1);
    expect(r[0]).toMatchObject({ name: 'Joku Lehti', periods: 3, reason: 'toistuu' });
  });
  it('ei pidä tiheään toistuvaa ruokakauppaa tilauksena', () => {
    const rows = [];
    for (const m of ['10', '11', '12']) for (const d of ['02', '09', '16', '23']) rows.push(tx(`2026-${m}-${d}`, -20 + Number(d) / 3, 'K-market'));
    expect(detectSubscriptions(rows, 1)).toEqual([]);
  });
  it('ei pidä vaihtelevia summia tilauksena', () => {
    expect(detectSubscriptions([tx('2026-11-10', -8, 'Kahvila X'), tx('2026-12-10', -31, 'Kahvila X')], 1)).toEqual([]);
  });
  it('ohittaa jo listatut ja ohitetut nimet', () => {
    expect(detectSubscriptions([tx('2026-12-03', -13, 'Spotify')], 1, ['spotify'])).toEqual([]);
  });
  it('summat: aktiiviset ja perutut', () => {
    const t = subscriptionTotals([{ id: '1', name: 'a', amount: 10, active: true }, { id: '2', name: 'b', amount: 5, active: false }]);
    expect(t).toEqual({ active: 10, cancelled: 5, activeYear: 120, cancelledYear: 60 });
  });
});

describe('säästötavoitteet', () => {
  const balances: Balance[] = [{ accountId: 'a', date: '2026-12-01', value: 3000 }];
  const goal: SavingsGoal = { id: 'g', name: 'Puskuri', target: 6000, deadline: '2027-06-24', accountId: 'a', manual: 0 };
  it('kuukaudet', () => {
    expect(monthsUntil('2026-12-24', '2027-06-24')).toBe(6);
    expect(monthsUntil('2026-12-24', '2027-06-23')).toBe(5);
    expect(monthsUntil('2026-12-24', '2026-12-24')).toBe(0);
    expect(monthsUntil('2026-12-24', '2026-11-01')).toBeLessThan(0);
  });
  it('laskee tarvittavan kuukausisäästön tilin saldosta', () => {
    const s = goalStatus(goal, balances, '2026-12-24');
    expect(s).toMatchObject({ current: 3000, remaining: 3000, months: 6, perMonth: 500, progress: 0.5, done: false, overdue: false });
  });
  it('ei jaa nollalla, kun takaraja on tänään tai mennyt', () => {
    expect(goalStatus({ ...goal, deadline: '2026-12-24' }, balances, '2026-12-24').perMonth).toBe(3000);
    const o = goalStatus({ ...goal, deadline: '2026-11-01' }, balances, '2026-12-24');
    expect(o.overdue).toBe(true);
    expect(Number.isFinite(o.perMonth)).toBe(true);
  });
  it('valmis tavoite ja käsin syötetty saldo', () => {
    expect(goalStatus({ ...goal, accountId: '', manual: 7000 }, balances, '2026-12-24')).toMatchObject({ done: true, perMonth: 0, progress: 1 });
  });
});
