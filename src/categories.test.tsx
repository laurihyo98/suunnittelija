// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('suunnittelija.goals', JSON.stringify([{ id: 'g', title: 'Juoksu', category: 'terveys', steps: [], createdAt: 'x' }]));
});
afterEach(cleanup);

const open = () => render(<MemoryRouter initialEntries={['/kategoriat']}><App /></MemoryRouter>);

describe('kategorioiden hallinta', () => {
  it('lisää uuden kategorian, joka näkyy valikossa ja säilyy tallennuksessa', () => {
    open();
    fireEvent.change(screen.getByPlaceholderText(/Uusi kategoria/), { target: { value: 'Ihmissuhteet' } });
    fireEvent.click(screen.getByText('Lisää'));
    expect(screen.getAllByText('Ihmissuhteet').length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem('suunnittelija.categories')!).map((c: { name: string }) => c.name)).toContain('Ihmissuhteet');
  });
  it('nimeää uudelleen', () => {
    open();
    fireEvent.change(screen.getByDisplayValue('Ura'), { target: { value: 'Työ' } });
    expect(JSON.parse(localStorage.getItem('suunnittelija.categories')!).map((c: { name: string }) => c.name)).toContain('Työ');
  });
  it('poisto poistaa myös kategorian tavoitteet, ja Raha on lukittu', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    open();
    expect(screen.getByText('Lukittu')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Poista')[0]); // Terveys
    const cats = JSON.parse(localStorage.getItem('suunnittelija.categories')!).map((c: { id: string }) => c.id);
    expect(cats).not.toContain('terveys');
    expect(cats).toContain('raha');
    expect(JSON.parse(localStorage.getItem('suunnittelija.goals')!)).toHaveLength(0);
  });
  it('siirto alas vaihtaa järjestyksen', () => {
    open();
    fireEvent.click(screen.getAllByLabelText('Siirrä alas')[0]);
    expect(JSON.parse(localStorage.getItem('suunnittelija.categories')!)[0].id).toBe('ura');
  });
});
