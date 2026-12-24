import { describe, expect, it } from 'vitest';
import { visibleAccounts, latestEntry, netWorthSeries, totalsAt, upsertBalance, type Account, type Balance } from './wealth';

const accounts: Account[] = [
  { id: 'a', name: 'Säästötili', type: 'saasto' },
  { id: 'b', name: 'Osakkeet', type: 'sijoitus' },
  { id: 'c', name: 'Opintolaina', type: 'laina' },
];
const balances: Balance[] = [
  { accountId: 'a', date: '2026-10-01', value: 1000 },
  { accountId: 'c', date: '2026-10-01', value: 5000 },
  { accountId: 'a', date: '2026-11-01', value: 1500 },
  { accountId: 'b', date: '2026-11-01', value: 2000 },
  { accountId: 'c', date: '2026-12-01', value: 4800 },
];

describe('varallisuus', () => {
  it('käyttää viimeisintä saldoa annettuun päivään asti', () => {
    expect(latestEntry(balances, 'a', '2026-10-15')?.value).toBe(1000);
    expect(latestEntry(balances, 'a')?.value).toBe(1500);
    expect(latestEntry(balances, 'b', '2026-10-15')).toBeNull();
  });
  it('velat vähennetään nettovarallisuudesta', () => {
    expect(totalsAt(accounts, balances, '2026-10-01')).toEqual({ assets: 1000, debts: 5000, net: -4000 });
    expect(totalsAt(accounts, balances)).toEqual({ assets: 3500, debts: 4800, net: -1300 });
  });
  it('sarja kulkee päivä kerrallaan ja kantaa edelliset saldot eteenpäin', () => {
    const s = netWorthSeries(accounts, balances);
    expect(s.map((x) => x.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01']);
    expect(s.map((x) => x.net)).toEqual([-4000, -1500, -1300]);
  });
  it('upsert korvaa saman päivän arvon eikä kasvata listaa', () => {
    const next = upsertBalance(balances, 'a', '2026-11-01', 1600);
    expect(next).toHaveLength(balances.length);
    expect(latestEntry(next, 'a')?.value).toBe(1600);
    expect(upsertBalance(balances, 'a', '2026-12-05', 1700)).toHaveLength(balances.length + 1);
  });
  it('poistetun tilin saldot eivät vaikuta sarjaan', () => {
    expect(netWorthSeries(accounts.slice(0, 1), balances).map((x) => x.net)).toEqual([1000, 1500]);
  });
});

describe('velkojen piilotus', () => {
  it('piilottaa lainatilit ja nettovarallisuus on silloin pelkät varat', () => {
    const vis = visibleAccounts(accounts, false);
    expect(vis.map((a) => a.id)).toEqual(['a', 'b']);
    expect(totalsAt(vis, balances)).toEqual({ assets: 3500, debts: 0, net: 3500 });
    expect(visibleAccounts(accounts, true)).toHaveLength(3);
  });
});
