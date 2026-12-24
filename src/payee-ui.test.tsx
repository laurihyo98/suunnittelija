// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const set = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const tx = (date: string, amount: number, name: string, msg: string, n: number) => ({ date, amount, name, msg, key: `${date}|${amount}|${name}|${n}` });
const open = () => render(<MemoryRouter initialEntries={['/raha']}><App /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  set('suunnittelija.money.tx', [
    tx('2026-12-02', -900, 'ALA-UOTILA ANNI', 'Vuokra joulukuu', 1),
    tx('2026-12-18', -250, 'ALA-UOTILA ANNI', 'Lahja', 2),
    tx('2026-11-02', -900, 'ALA-UOTILA ANNI', 'Vuokra marraskuu', 3),
    tx('2026-12-05', -20, 'Outo Kauppa', '', 4),
  ]);
});
afterEach(cleanup);

describe('saajan maksut', () => {
  it('saajan nimeä klikkaamalla näkyvät kaikki sen maksut viesteineen', () => {
    open();
    fireEvent.click(screen.getByLabelText('Näytä maksut: ALA-UOTILA ANNI'));
    const heading = screen.getByRole('heading', { name: /ALA-UOTILA ANNI/ });
    expect(heading.textContent).toContain('3 kpl');
    expect(screen.getByText('Vuokra joulukuu')).toBeTruthy();
    expect(screen.getByText('Lahja')).toBeTruthy();
    expect(screen.getByText('Vuokra marraskuu')).toBeTruthy();
    expect(screen.queryByText('Outo Kauppa', { selector: 'td' })).toBeNull();
  });
  it('rajaa rajatun jakson maksuihin ja laajenee valinnalla', () => {
    open();
    fireEvent.change(screen.getByLabelText('Jakso'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByLabelText('Näytä maksut: ALA-UOTILA ANNI'));
    expect(screen.getByRole('heading', { name: /ALA-UOTILA ANNI/ }).textContent).toContain('2 kpl');
    expect(screen.queryByText('Vuokra marraskuu')).toBeNull();
    fireEvent.click(screen.getByLabelText('Kaikilta jaksoilta'));
    expect(screen.getByText('Vuokra marraskuu')).toBeTruthy();
  });
  it('saajan voi luokitella suoraan maksunäkymästä, ja se lähtee luokittelemattomista', () => {
    open();
    fireEvent.click(screen.getByLabelText('Näytä maksut: ALA-UOTILA ANNI'));
    fireEvent.change(screen.getByLabelText('Luokittele saaja: ALA-UOTILA ANNI'), { target: { value: 'Ostokset' } });
    expect(get('suunnittelija.money.rules')['ala-uotila anni']).toBe('Ostokset');
    expect(screen.queryByLabelText('Näytä maksut: ALA-UOTILA ANNI')).toBeNull();
    expect(screen.getByLabelText('Näytä maksut: Outo Kauppa')).toBeTruthy();
  });
  it('sulje-nappi tyhjentää näkymän', () => {
    open();
    fireEvent.click(screen.getByLabelText('Näytä maksut: Outo Kauppa'));
    fireEvent.click(screen.getByLabelText('Sulje'));
    expect(screen.getByText(/Valitse päivä kaaviosta/)).toBeTruthy();
  });
  it('kategorianäkymän saajan nimestä pääsee saajan maksuihin', () => {
    set('suunnittelija.money.rules', { 'ala-uotila anni': 'Vuokra' });
    open();
    fireEvent.click(screen.getByText('Vuokra', { selector: 'td' }));
    const panel = screen.getByRole('heading', { name: /Vuokra/ }).closest('section')!;
    fireEvent.click(within(panel).getAllByText('ALA-UOTILA ANNI', { selector: 'button' })[0]);
    expect(screen.getByRole('heading', { name: /ALA-UOTILA ANNI/ }).textContent).toContain('3 kpl');
  });
});
