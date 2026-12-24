// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { iso, today } from './lib/dates';

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const set = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const open = (tab: string) => { render(<MemoryRouter initialEntries={['/raha']}><App /></MemoryRouter>); fireEvent.click(screen.getByRole('tab', { name: tab })); };
const blurWith = (label: string, value: string) => { const el = screen.getByLabelText(label); fireEvent.change(el, { target: { value } }); fireEvent.blur(el); };
const tx = (date: string, amount: number, name: string, n = 0) => ({ date, amount, name, msg: '', key: `${date}|${amount}|${name}|${n}` });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('budjetti: tulot, ryhmät, minimitaso', () => {
  beforeEach(() => {
    set('suunnittelija.money.budgets', { Vuokra: 900, Ruokakaupat: 400, Opintolaina: 250, Sijoitukset: 100 });
    set('suunnittelija.money.groups', { Vuokra: 'kiintea', Opintolaina: 'velka', Sijoitukset: 'saasto' });
  });
  it('tulot tallentuvat ja käteen jäävä summa lasketaan ryhmistä', () => {
    open('Budjetti');
    blurWith('Nettotulot per jakso', '3000');
    expect(get('suunnittelija.money.income')).toBe(3000);
    // kulut 1550, säästö 100, jää 1350
    expect(screen.getAllByText(/1\s?550,00\s€/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1\s?350,00\s€/).length).toBeGreaterThan(0);
    expect(screen.getByText('52 % tuloista')).toBeTruthy();
  });
  it('pakolliset muodostavat minimitason', () => {
    open('Budjetti');
    fireEvent.click(screen.getByLabelText('Pakollinen: Vuokra'));
    fireEvent.click(screen.getByLabelText('Pakollinen: Ruokakaupat'));
    expect(get('suunnittelija.money.essentials')).toEqual(['Vuokra', 'Ruokakaupat']);
    expect(screen.getAllByText(/1\s?300,00\s€/).length).toBeGreaterThan(0);
  });
  it('kategorian ryhmän voi vaihtaa', () => {
    open('Budjetti');
    fireEvent.change(screen.getByLabelText('Ryhmä: Ruokakaupat'), { target: { value: 'kiintea' } });
    expect(get('suunnittelija.money.groups').Ruokakaupat).toBe('kiintea');
  });
  it('ehdottaa tulon tiliotteen keskiarvosta', () => {
    set('suunnittelija.money.tx', [tx('2026-12-10', 2000, 'Työnantaja Oy')]);
    open('Budjetti');
    fireEvent.click(screen.getByText(/Käytä tiliotteen keskiarvoa/));
    expect(get('suunnittelija.money.income')).toBe(2000);
  });
  it('Kulut-välilehti näyttää päiväbudjetin kuluvalle jaksolle', () => {
    set('suunnittelija.money.tx', [tx(today(), -100, 'K-supermarket Redi')]);
    set('suunnittelija.money.budgets', { Ruokakaupat: 500 });
    open('Kulut');
    expect(screen.queryByText('Päivässä jäljellä')).toBeNull(); // kaikki jaksot -näkymässä ei näytetä
    fireEvent.change(screen.getByLabelText('Jakso'), { target: { value: today().slice(0, 8) + '01' } });
    expect(screen.getByText('Päivässä jäljellä')).toBeTruthy();
  });
});

describe('tilaukset', () => {
  it('ehdottaa tunnettua palvelua, lisää sen listaan ja peruu', () => {
    set('suunnittelija.money.tx', [tx('2026-12-03', -13, 'Spotify'), tx('2026-12-05', -20, 'K-market')]);
    open('Tilaukset');
    fireEvent.click(screen.getByLabelText('Lisää tilaukseksi: Spotify'));
    expect(get('suunnittelija.subs')).toMatchObject([{ name: 'Spotify', amount: 13, active: true }]);
    expect(screen.queryByLabelText('Lisää tilaukseksi: Spotify')).toBeNull();
    fireEvent.click(screen.getByText('Merkitse perutuksi'));
    expect(get('suunnittelija.subs')[0].active).toBe(false);
    expect(screen.getByText('Perutut')).toBeTruthy();
    expect(screen.getByText('Palauta aktiiviseksi')).toBeTruthy();
  });
  it('ohitettu ehdotus ei palaa', () => {
    set('suunnittelija.money.tx', [tx('2026-12-03', -13, 'Spotify')]);
    open('Tilaukset');
    fireEvent.click(screen.getByLabelText('Ohita: Spotify'));
    expect(get('suunnittelija.subs.dismissed')).toEqual(['Spotify']);
    expect(screen.queryByLabelText('Lisää tilaukseksi: Spotify')).toBeNull();
  });
  it('käsin lisätty tilaus ja hinnan muutos', () => {
    open('Tilaukset');
    fireEvent.change(screen.getByLabelText('Tilauksen nimi'), { target: { value: 'Netflix' } });
    fireEvent.change(screen.getByLabelText('Tilauksen hinta'), { target: { value: '12,99' } });
    fireEvent.submit(screen.getByLabelText('Tilauksen nimi').closest('form')!);
    expect(get('suunnittelija.subs')[0]).toMatchObject({ name: 'Netflix', amount: 12.99 });
    blurWith('Hinta: Netflix', '13,99');
    expect(get('suunnittelija.subs')[0].amount).toBe(13.99);
  });
});

describe('säästötavoitteet', () => {
  const inMonths = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() + n); return iso(d); };
  beforeEach(() => {
    set('suunnittelija.wealth.accounts', [{ id: 'a', name: 'Säästötili', type: 'saasto' }]);
    set('suunnittelija.wealth.balances', [{ accountId: 'a', date: today(), value: 1000 }]);
  });
  function addGoal(deadline: string, account = 'a') {
    fireEvent.change(screen.getByLabelText('Tavoitteen nimi'), { target: { value: 'Puskuri' } });
    fireEvent.change(screen.getByLabelText('Tavoitesumma'), { target: { value: '4000' } });
    fireEvent.change(screen.getByLabelText('Takaraja'), { target: { value: deadline } });
    fireEvent.change(screen.getByLabelText('Tili tavoitteelle'), { target: { value: account } });
    fireEvent.submit(screen.getByLabelText('Tavoitteen nimi').closest('form')!);
  }
  it('laskee tarvittavan kuukausisäästön tilin saldosta', () => {
    open('Varallisuus');
    addGoal(inMonths(6));
    expect(get('suunnittelija.wealth.goals')[0]).toMatchObject({ name: 'Puskuri', target: 4000, accountId: 'a' });
    expect(screen.getByText(/Säästä 500,00 € \/ kk/)).toBeTruthy();
  });
  it('vertaa tarvetta budjetoituun säästöön', () => {
    set('suunnittelija.money.budgets', { Sijoitukset: 200 });
    set('suunnittelija.money.groups', { Sijoitukset: 'saasto' });
    open('Varallisuus');
    addGoal(inMonths(6));
    expect(screen.getByText(/300,00 € liian vähän/)).toBeTruthy();
  });
  it('mennyt takaraja ja käsin syötetty saldo eivät kaada sivua', () => {
    open('Varallisuus');
    addGoal(inMonths(-2), '');
    expect(screen.getByText(/Takaraja on mennyt/)).toBeTruthy();
    blurWith('Nykysaldo: Puskuri', '4000');
    expect(screen.getByText('Tavoite saavutettu')).toBeTruthy();
  });
});
