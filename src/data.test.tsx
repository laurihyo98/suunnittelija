// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

const upsert = vi.fn(async (_row: unknown) => ({ error: null }));
let remoteRow: { data: unknown; updated_at: string } | null = null;

vi.mock('./lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.fi' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select: () => ({ maybeSingle: async () => ({ data: remoteRow, error: null }) }),
      upsert,
    }),
  },
}));

import { DataProvider, useData } from './data';

function Probe() {
  const { goals, setGoals, sync } = useData();
  return (
    <div>
      <span data-testid="n">{goals.length}</span>
      <span data-testid="status">{sync.status}</span>
      <button onClick={() => setGoals((g) => [...g, { id: 'x', title: 'Uusi', category: 'terveys', steps: [], createdAt: 'now' }])}>lisaa</button>
    </div>
  );
}
const goal = { id: 'r1', title: 'Etä', category: 'ura', steps: [], createdAt: 'then' };

beforeEach(() => { localStorage.clear(); upsert.mockClear(); remoteRow = null; });
afterEach(cleanup);

describe('DataProvider + Supabase', () => {
  it('hakee palvelimen datan, kun laitteella ei ole mitään, eikä työnnä sitä takaisin', async () => {
    remoteRow = { data: { goals: [goal] }, updated_at: '2026-12-23T10:00:00Z' };
    render(<DataProvider><Probe /></DataProvider>);
    await waitFor(() => expect(screen.getByTestId('n').textContent).toBe('1'));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ok'));
    await new Promise((r) => setTimeout(r, 1200));
    expect(upsert).not.toHaveBeenCalled();
  });

  it('työntää paikallisen datan, kun palvelimella ei ole mitään ja laite on uudempi', async () => {
    localStorage.setItem('suunnittelija.goals', JSON.stringify([goal]));
    localStorage.setItem('suunnittelija.updatedAt', JSON.stringify('2026-12-23T09:00:00.000Z'));
    render(<DataProvider><Probe /></DataProvider>);
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    const row = upsert.mock.calls[0][0] as { user_id: string; data: { goals: unknown[] } };
    expect(row.user_id).toBe('u1');
    expect(row.data.goals).toHaveLength(1);
  });

  it('muutos tallennetaan palvelimelle viiveellä, yhtenä kutsuna', async () => {
    remoteRow = { data: { goals: [] }, updated_at: '2026-12-23T10:00:00Z' };
    render(<DataProvider><Probe /></DataProvider>);
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ok'));
    act(() => { screen.getByText('lisaa').click(); });
    act(() => { screen.getByText('lisaa').click(); });
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect((upsert.mock.calls[0][0] as { data: { goals: unknown[] } }).data.goals).toHaveLength(2);
  });
});
