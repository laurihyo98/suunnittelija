import { describe, expect, it } from 'vitest';
import { categorize, categorizeAll, cleanName, monthSummary, parseNordea, periodLabel, periodStart, toISODate, toNum } from './money';

// Keksitty esimerkki Nordean viennin sarakkeista (ei oikeaa dataa)
const CSV = [
  'Kirjauspäivä;Määrä;Maksaja;Maksunsaaja;Nimi;Otsikko;Viesti;Viitenumero;Saldo;Valuutta;',
  '2026/12/10;-6,00;FI00 0000 0000 0000 00;;Kahvila Testi Oy;Kahvila Testi Oy;Lohja;261208131627;556,18;EUR;',
  '2026/12/22;-28,90;FI00 0000 0000 0000 00;;Vapiano 4243852-446615;Vapiano 4243852-446615;EUR 28,90 Tallinn;261221002700;1116,72;EUR;',
  '2026/12/21;29,99;;FI00 0000 0000 0000 00;VOLT T89 REDI;VOLT T89 REDI;Helsinki;261219800276;1149,70;EUR;',
  '2026/12/21;-79,99;FI00 0000 0000 0000 00;;VOLT T89 REDI;VOLT T89 REDI;Helsinki;261219800277;1119,71;EUR;',
  '2026/12/20;2000,00;;FI00 0000 0000 0000 00;Työnantaja Oy;Palkka;;;3000,00;EUR;',
  'Varaus;-12,50;FI00 0000 0000 0000 00;;K-supermarket Redi;K-supermarket Redi;;;;EUR;',
].join('\n');

describe('parseNordea', () => {
  const r = parseNordea('\uFEFF' + CSV);
  it('lukee kirjatut rivit ja ohittaa varaukset', () => {
    expect(r.rows).toHaveLength(5);
    expect(r.pending).toBe(1);
  });
  it('muuntaa päivämäärän ja summan', () => {
    expect(r.rows[0].date).toBe('2026-12-10');
    expect(r.rows[0].amount).toBe(-6);
  });
  it('siivoo saajan nimen perästä viitenumerot', () => {
    expect(r.rows[1].name).toBe('Vapiano');
  });
  it('heittää virheen, jos sarakkeet puuttuvat', () => {
    expect(() => parseNordea('a;b\n1;2')).toThrow();
  });
});

describe('apufunktiot', () => {
  it('toISODate', () => {
    expect(toISODate('2026/1/5')).toBe('2026-01-05');
    expect(toISODate('5.1.2026')).toBe('2026-01-05');
    expect(toISODate('Varaus')).toBeNull();
  });
  it('toNum', () => {
    expect(toNum('-1 234,50')).toBe(-1234.5);
    expect(toNum('')).toBeNull();
  });
  it('cleanName', () => {
    expect(cleanName('Vapiano 4243852-446615')).toBe('Vapiano');
  });
});

describe('categorize', () => {
  it('käyttää oletussääntöjä', () => {
    expect(categorize({ name: 'K-supermarket Redi', amount: -10 })).toBe('Ruokakaupat');
    expect(categorize({ name: 'Mob.Pay*Helsingin seud', amount: -3 })).toBe('Liikenne');
    expect(categorize({ name: 'Mob.Pay*Joku Henkilö', amount: -3 })).toBe('MobilePay (henkilöt)');
  });
  it('omat säännöt ohittavat oletukset', () => {
    expect(categorize({ name: 'Lidl Helsinki', amount: -5 }, { 'lidl helsinki': 'Herkut' })).toBe('Herkut');
  });
  it('tuntematon meno on luokittelematon, tuntematon tulo on tulo', () => {
    expect(categorize({ name: 'Joku', amount: -5 })).toBe('Luokittelematon');
    expect(categorize({ name: 'Työnantaja Oy', amount: 100 })).toBe('Tulot');
  });
});

describe('monthSummary', () => {
  it('laskee kulut ilman siirtoja ja tuloja', () => {
    const rows = parseNordea(CSV).rows;
    const s = monthSummary(rows, {}, { Ruokakaupat: 100, Ravintolat: 50 }, '2026-12-01');
    // -6 -28,90 -79,99 +29,99 (Voltin palautus vähentää kuluja) = 84,90
    expect(s.spent).toBeCloseTo(84.9, 2);
    expect(s.budget).toBe(150);
  });
});

describe('categorizeAll', () => {
  it('palautus saa saman kategorian kuin saman saajan meno', () => {
    const rows = parseNordea(CSV).rows;
    const volt = categorizeAll(rows).filter((t) => t.name.startsWith('VOLT'));
    expect(volt.map((t) => t.cat)).toEqual(['Luokittelematon', 'Luokittelematon']);
    expect(categorizeAll(rows).find((t) => t.name === 'Työnantaja Oy')?.cat).toBe('Tulot');
  });
});

describe('palkkapäiväjaksot', () => {
  it('palkkapäivä 1 = kalenterikuukausi', () => {
    expect(periodStart('2026-12-24', 1)).toBe('2026-12-01');
    expect(periodLabel('2026-12-01', 1)).toBe('2026-12');
  });
  it('jakso alkaa palkkapäivänä', () => {
    expect(periodStart('2026-12-15', 15)).toBe('2026-12-15');
    expect(periodStart('2026-12-31', 15)).toBe('2026-12-15');
    expect(periodStart('2027-01-14', 15)).toBe('2026-12-15');
    expect(periodStart('2027-01-15', 15)).toBe('2027-01-15');
  });
  it('viikonloppuna palkkapäivä siirtyy edelliseen perjantaihin', () => {
    // 15.11.2026 on sunnuntai -> pe 13.11.
    expect(periodStart('2026-11-13', 15)).toBe('2026-11-13');
    expect(periodStart('2026-11-12', 15)).toBe('2026-10-15');
    expect(periodStart('2026-12-14', 15)).toBe('2026-11-13');
  });
  it('lyhyen kuukauden palkkapäivä 31 osuu kuun viimeiseen päivään', () => {
    expect(periodStart('2027-02-28', 31)).toBe('2027-02-26'); // 28.2.2027 on su -> pe 26.2.
  });
  it('jakson nimi', () => {
    expect(periodLabel('2026-12-15', 15)).toBe('15.12.–14.1.2027');
  });
});

describe('yksittäisen tapahtuman ohitus', () => {
  it('ohitus voittaa säännön ja koskee vain yhtä tapahtumaa', () => {
    const rows = parseNordea(CSV).rows;
    const a = rows.find((t) => t.name === 'Vapiano')!;
    const r = categorizeAll(rows, {}, { [a.key]: 'Herkut' });
    expect(r.find((t) => t.key === a.key)!.cat).toBe('Herkut');
    expect(r.filter((t) => t.cat === 'Herkut')).toHaveLength(1);
  });
});
