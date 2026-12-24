// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { today } from './lib/dates';

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const open = () => { render(<MemoryRouter initialEntries={['/raha']}><App /></MemoryRouter>); fireEvent.click(screen.getByRole('tab', { name: 'Varallisuus' })); };

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function addAccount(name: string, type: string, value: string) {
  fireEvent.change(screen.getByLabelText('Tilin nimi'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Tyyppi'), { target: { value: type } });
  fireEvent.change(screen.getByLabelText('Alkusaldo'), { target: { value } });
  fireEvent.submit(screen.getByLabelText('Alkusaldo').closest('form')!);
}

describe('varallisuus-välilehti', () => {
  it('lisää tilin alkusaldolla ja laskee nettovarallisuuden velat vähentäen', () => {
    open();
    addAccount('Säästötili', 'saasto', '12000');
    addAccount('Opintolaina', 'laina', '4500,50');
    expect(get('suunnittelija.wealth.accounts')).toHaveLength(2);
    const bal = get('suunnittelija.wealth.balances');
    expect(bal.map((b: { value: number }) => b.value).sort((a: number, b: number) => a - b)).toEqual([4500.5, 12000]);
    expect(screen.getAllByText(/7\s?499,50\s€/).length).toBeGreaterThan(0);
  });
  it('päivittää saldon samalle päivälle ilman päällekkäistä kirjausta', () => {
    open();
    addAccount('Säästötili', 'saasto', '1000');
    fireEvent.change(screen.getByLabelText('Uusi saldo: Säästötili'), { target: { value: '1250' } });
    fireEvent.click(screen.getByLabelText('Tallenna saldo: Säästötili'));
    const bal = get('suunnittelija.wealth.balances');
    expect(bal).toHaveLength(1);
    expect(bal[0]).toMatchObject({ date: today(), value: 1250 });
  });
  it('hylkää virheellisen saldon', () => {
    open();
    addAccount('Säästötili', 'saasto', '1000');
    fireEvent.change(screen.getByLabelText('Uusi saldo: Säästötili'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByLabelText('Tallenna saldo: Säästötili'));
    expect(get('suunnittelija.wealth.balances')[0].value).toBe(1000);
  });
  it('tilin poisto poistaa myös sen saldot', () => {
    window.confirm = () => true;
    open();
    addAccount('Säästötili', 'saasto', '1000');
    fireEvent.click(screen.getByLabelText('Poista: Säästötili'));
    expect(get('suunnittelija.wealth.accounts')).toHaveLength(0);
    expect(get('suunnittelija.wealth.balances')).toHaveLength(0);
  });
});
