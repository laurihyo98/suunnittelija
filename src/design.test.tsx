// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { DEFAULT_CATEGORIES, migrateCategoryColors } from './types';
import { iso, today } from './lib/dates';

const set = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const open = (path = '/') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

beforeEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; });
afterEach(cleanup);

describe('teemat', () => {
  it('oletus on luumu ja valinta vaihtaa teeman sekä tallentuu', () => {
    open('/tili');
    expect(document.documentElement.dataset.theme).toBe('luumu');
    fireEvent.click(screen.getByRole('button', { name: /Samppanja/ }));
    expect(document.documentElement.dataset.theme).toBe('samppanja');
    expect(get('suunnittelija.theme')).toBe('samppanja');
    expect(screen.getByRole('button', { name: /Samppanja/ }).getAttribute('aria-pressed')).toBe('true');
  });
  it('tallennettu teema otetaan käyttöön käynnistyksessä', () => {
    set('suunnittelija.theme', 'metsa');
    open('/');
    expect(document.documentElement.dataset.theme).toBe('metsa');
  });
});

describe('väri-migraatio', () => {
  it('vaihtaa vanhat tummat oletusvärit mutta jättää omat värit', () => {
    const old = [{ id: 'a', name: 'A', color: '#3b7a57', blurb: '' }, { id: 'b', name: 'B', color: '#123456', blurb: '' }];
    const out = migrateCategoryColors(old);
    expect(out[0].color).toBe('#7fc79a');
    expect(out[1].color).toBe('#123456');
    expect(migrateCategoryColors(DEFAULT_CATEGORIES)).toBe(DEFAULT_CATEGORIES);
  });
  it('tallennetut vanhat värit päivittyvät sovelluksen käynnistyessä', () => {
    set('suunnittelija.categories', [{ id: 'terveys', name: 'Terveys', color: '#3b7a57', blurb: '' }]);
    open('/');
    expect(get('suunnittelija.categories')[0].color).toBe('#7fc79a');
  });
});

describe('yleisnäkymä', () => {
  it('näyttää tasapainokuvion arvot tavoitteista ja tavoista sekä viikot', () => {
    set('suunnittelija.goals', [{ id: 'g', title: 'Juoksu', category: 'terveys', createdAt: 'x', steps: [{ id: 'a', text: 'a', done: true }, { id: 'b', text: 'b', done: false }] }]);
    open('/');
    const wheel = screen.getByRole('img', { name: /Elämän tasapaino/ });
    expect(wheel.getAttribute('aria-label')).toContain('Terveys 50 %');
    expect(wheel.getAttribute('aria-label')).toContain('Ura ei dataa');
    expect(screen.getByRole('img', { name: /Viikko \d+ \/ 52/ })).toBeTruthy();
  });
  it('viikon tehtävät ja energia näkyvät', () => {
    set('suunnittelija.tasks', [
      { id: '1', text: 'a', done: true, date: today(), slot: 'aamu', urgent: false },
      { id: '2', text: 'b', done: false, date: today(), slot: 'ilta', urgent: false },
    ]);
    set('suunnittelija.energy', { [today()]: 4 });
    open('/');
    expect(screen.getByRole('img', { name: 'Viikon tehtävät 1/2' })).toBeTruthy();
    expect(screen.getByText(/Tänään 1\/2 tehtävää tehty/)).toBeTruthy();
    expect(screen.getByText('4,0')).toBeTruthy();
    expect(iso(new Date())).toBe(today());
  });
  it('tyhjä tila ei kaada sivua', () => {
    open('/');
    expect(screen.getByText('Lisää tapoja kategoriasivuilla.')).toBeTruthy();
    expect(screen.getByText('Ei vielä tavoitteita.')).toBeTruthy();
  });
});
