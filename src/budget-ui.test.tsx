// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const open = (tab: string) => { render(<MemoryRouter initialEntries={['/raha']}><App /></MemoryRouter>); fireEvent.click(screen.getByRole('tab', { name: tab })); };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('budjetti-välilehti', () => {
  it('budjetin voi syöttää ilman tiliotetta', () => {
    open('Budjetti');
    const inp = screen.getByLabelText('Budjetti: Ruokakaupat');
    fireEvent.change(inp, { target: { value: '320,50' } });
    fireEvent.blur(inp);
    expect(get('suunnittelija.money.budgets')).toEqual({ Ruokakaupat: 320.5 });
  });
  it('tyhjennys poistaa budjetin, ja uuden kategorian voi lisätä', () => {
    localStorage.setItem('suunnittelija.money.budgets', JSON.stringify({ Ruokakaupat: 300 }));
    open('Budjetti');
    const inp = screen.getByLabelText('Budjetti: Ruokakaupat');
    fireEvent.change(inp, { target: { value: '' } });
    fireEvent.blur(inp);
    expect(get('suunnittelija.money.budgets')).toEqual({});
    fireEvent.change(screen.getByLabelText('Uusi kategoria'), { target: { value: 'Vuokra' } });
    fireEvent.change(screen.getByLabelText('Uusi budjettisumma'), { target: { value: '900' } });
    fireEvent.submit(screen.getByLabelText('Uusi kategoria').closest('form')!);
    expect(get('suunnittelija.money.budgets')).toEqual({ Vuokra: 900 });
  });
  it('kulut-välilehti vertaa tiliotteen kuluja tallennettuun budjettiin', () => {
    localStorage.setItem('suunnittelija.money.budgets', JSON.stringify({ Ruokakaupat: 100 }));
    localStorage.setItem('suunnittelija.money.tx', JSON.stringify([{ date: '2026-12-10', amount: -50, name: 'K-supermarket Redi', msg: '', key: 'k1' }]));
    open('Kulut');
    expect(screen.getByText('50 %')).toBeTruthy();
  });
});

describe('velkojen piilotus', () => {
  beforeEach(() => {
    localStorage.setItem('suunnittelija.wealth.accounts', JSON.stringify([{ id: 'a', name: 'Säästötili', type: 'saasto' }, { id: 'b', name: 'Asuntolaina', type: 'laina' }]));
    localStorage.setItem('suunnittelija.wealth.balances', JSON.stringify([{ accountId: 'a', date: '2026-12-01', value: 10000 }, { accountId: 'b', date: '2026-12-01', value: 4000 }]));
  });
  it('oletuksena velat ovat mukana', () => {
    open('Varallisuus');
    expect(screen.getByText('Asuntolaina')).toBeTruthy();
    expect(screen.getByText('Nettovarallisuus')).toBeTruthy();
  });
  it('piilotus poistaa velat näkyvistä ja laskennasta, ja palauttaminen tuo ne takaisin', () => {
    open('Varallisuus');
    fireEvent.click(screen.getByLabelText(/Näytä velat/));
    expect(screen.queryByText('Asuntolaina')).toBeNull();
    expect(screen.getByText('Varallisuus', { selector: '.card .muted' })).toBeTruthy();
    expect(get('suunnittelija.wealth.showDebts')).toBe(false);
    expect(Array.from((screen.getByLabelText('Tyyppi') as HTMLSelectElement).options).map((o) => o.value)).not.toContain('laina');
    fireEvent.click(screen.getByLabelText(/Näytä velat/));
    expect(screen.getByText('Asuntolaina')).toBeTruthy();
    expect(get('suunnittelija.wealth.accounts')).toHaveLength(2);
  });
});
