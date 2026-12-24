// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;

const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const tx = (date: string, amount: number, name: string, n: number) => ({ date, amount, name, msg: '', key: `${date}|${amount}|${name}|${n}` });
const open = () => render(<MemoryRouter initialEntries={['/raha']}><App /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('suunnittelija.money.tx', JSON.stringify([
    tx('2026-12-10', -20, 'Outo Kauppa', 1),
    tx('2026-12-12', -35, 'Outo Kauppa', 2),
    tx('2026-12-16', -10, 'K-supermarket Redi', 3),
    tx('2026-12-14', 2000, 'Työnantaja Oy', 4),
  ]));
});
afterEach(cleanup);

const openUncat = () => fireEvent.click(screen.getByText('Luokittelematon', { selector: 'td' }));

describe('rahaosion muokkaus', () => {
  it('muutos koko saajalle tekee säännön ja siirtää molemmat tapahtumat', () => {
    open();
    openUncat();
    fireEvent.change(screen.getByLabelText('Kategoria: Outo Kauppa 2026-12-12'), { target: { value: 'Ostokset' } });
    expect(get('suunnittelija.money.rules')['outo kauppa']).toBe('Ostokset');
    expect(screen.queryByText('Luokittelematon', { selector: 'td' })).toBeNull();
  });
  it('muutos vain tälle tapahtumalle tekee ohituksen eikä sääntöä', () => {
    open();
    openUncat();
    fireEvent.click(screen.getByLabelText('Vain tälle tapahtumalle'));
    fireEvent.change(screen.getByLabelText('Kategoria: Outo Kauppa 2026-12-12'), { target: { value: 'Ostokset' } });
    expect(get('suunnittelija.money.overrides')['2026-12-12|-35|Outo Kauppa|2']).toBe('Ostokset');
    expect(get('suunnittelija.money.rules')['outo kauppa']).toBeUndefined();
    expect(screen.getByText('Yksittäiset muutokset')).toBeTruthy();
  });
  it('sääntö voidaan poistaa listasta', () => {
    localStorage.setItem('suunnittelija.money.rules', JSON.stringify({ 'outo kauppa': 'Ostokset' }));
    open();
    fireEvent.click(screen.getByText('Poista'));
    expect(get('suunnittelija.money.rules')).toEqual({});
  });
  it('palkkapäivä jakaa tapahtumat jaksoihin', () => {
    open();
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain('2026-12');
    fireEvent.change(screen.getByLabelText('Palkkapäivä'), { target: { value: '15' } });
    const opts = screen.getAllByRole('option').map((o) => o.textContent);
    expect(opts).toContain('15.12.–14.1.2027');
    expect(opts).toContain('13.11.–14.12.2026');
    expect(get('suunnittelija.money.payday')).toBe(15);
  });
});
