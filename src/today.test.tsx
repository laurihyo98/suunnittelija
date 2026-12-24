// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { iso, today } from './lib/dates';

const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };
const get = (k: string) => JSON.parse(localStorage.getItem(k)!);
const open = () => render(<MemoryRouter initialEntries={['/paiva']}><App /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('suunnittelija.habits', JSON.stringify([{ id: 'h', title: 'Kävely', category: 'terveys', weeklyTarget: 3, done: [] }]));
  localStorage.setItem('suunnittelija.tasks', JSON.stringify([{ id: 'old', text: 'Eilinen homma', done: false, date: yesterday(), slot: 'aamu', urgent: false }]));
});
afterEach(cleanup);

describe('päivänäkymä', () => {
  it('lisää tehtävän valittuun ajankohtaan tälle päivälle', () => {
    open();
    fireEvent.change(screen.getByPlaceholderText('Uusi tehtävä'), { target: { value: 'Soita äidille' } });
    fireEvent.change(screen.getByLabelText('Ajankohta'), { target: { value: 'ilta' } });
    fireEvent.click(screen.getByText('Lisää'));
    const t = get('suunnittelija.tasks').find((x: { text: string }) => x.text === 'Soita äidille');
    expect(t).toMatchObject({ date: today(), slot: 'ilta', done: false });
  });
  it('merkitsee tehdyksi ja tärkeäksi', () => {
    open();
    fireEvent.change(screen.getByPlaceholderText('Uusi tehtävä'), { target: { value: 'Tärkeä asia' } });
    fireEvent.click(screen.getByText('Lisää'));
    fireEvent.click(screen.getAllByLabelText('Merkitse tärkeäksi')[0]);
    expect(get('suunnittelija.tasks').find((x: { text: string }) => x.text === 'Tärkeä asia').urgent).toBe(true);
    fireEvent.click(screen.getAllByRole('checkbox')[screen.getAllByRole('checkbox').length - 1]);
    expect(get('suunnittelija.tasks').find((x: { text: string }) => x.text === 'Tärkeä asia').done).toBe(true);
  });
  it('siirtää edelliseltä päivältä jääneen tehtävän tälle päivälle', () => {
    open();
    expect(screen.getByText('Edellisiltä päiviltä')).toBeTruthy();
    fireEvent.click(screen.getByText('Siirrä tähän päivään'));
    expect(get('suunnittelija.tasks')[0].date).toBe(today());
    expect(screen.queryByText('Edellisiltä päiviltä')).toBeNull();
  });
  it('merkitsee tavan tehdyksi tälle päivälle ja peruu sen', () => {
    open();
    const b = screen.getByLabelText('Kävely: ei tehty');
    fireEvent.click(b);
    expect(get('suunnittelija.habits')[0].done).toEqual([today()]);
    fireEvent.click(screen.getByLabelText('Kävely: tehty'));
    expect(get('suunnittelija.habits')[0].done).toEqual([]);
  });
  it('tallentaa energiatason ja poistaa sen uudella painalluksella', () => {
    open();
    fireEvent.click(screen.getByText('Hyvä'));
    expect(get('suunnittelija.energy')[today()]).toBe(4);
    fireEvent.click(screen.getByText('Hyvä'));
    expect(get('suunnittelija.energy')[today()]).toBeUndefined();
  });
  it('edellinen päivä -nuoli näyttää eilisen tehtävät', () => {
    open();
    fireEvent.click(screen.getByLabelText('Edellinen päivä'));
    expect(screen.getByText('Eilinen homma')).toBeTruthy();
  });
});
