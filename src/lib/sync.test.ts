import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATEGORIES } from '../types';
import { decide, normalize, pull, push } from './sync';

describe('decide', () => {
  it('ei mitään tehtävää, kun kumpikaan ei ole muuttunut', () => expect(decide(null, null)).toBe('none'));
  it('työntää, kun palvelimella ei ole mitään', () => expect(decide('2026-12-23T10:00:00.000Z', null)).toBe('push'));
  it('hakee, kun laitteella ei ole mitään', () => expect(decide(null, '2026-12-23T10:00:00.000Z')).toBe('pull'));
  it('uudempi voittaa', () => {
    expect(decide('2026-12-23T10:00:00.000Z', '2026-12-23T11:00:00.000Z')).toBe('pull');
    expect(decide('2026-12-23T12:00:00.000Z', '2026-12-23T11:00:00.000Z')).toBe('push');
    expect(decide('2026-12-23T11:00:00.000Z', '2026-12-23T11:00:00.000Z')).toBe('none');
  });
  it('vertaa aikaa eikä merkkijonoa (eri aikavyöhyke-esitys)', () => {
    expect(decide('2026-12-23T10:00:00.000Z', '2026-12-23T13:00:00+02:00')).toBe('pull');
  });
});

describe('normalize', () => {
  it('täyttää puuttuvat kentät', () => {
    expect(normalize({ goals: [] })).toEqual({ categories: DEFAULT_CATEGORIES, goals: [], habits: [], tasks: [], energy: {}, rules: {}, budgets: {}, overrides: {}, payday: 1, accounts: [], balances: [], showDebts: true, income: 0, groups: {}, essentials: [], subscriptions: [], dismissedSubs: [], savingsGoals: [] });
    expect(normalize(null).habits).toEqual([]);
  });
});

describe('pull / push', () => {
  it('pull palauttaa null, kun riviä ei ole', async () => {
    const client = { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
    expect(await pull(client as never)).toBeNull();
  });
  it('pull normalisoi datan ja aikaleiman', async () => {
    const client = { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { data: { goals: [] }, updated_at: '2026-12-23T12:00:00+00:00' }, error: null }) }) }) };
    const r = await pull(client as never);
    expect(r?.updatedAt).toBe('2026-12-23T12:00:00.000Z');
    expect(r?.data.habits).toEqual([]);
  });
  it('push lähettää upsertin oikealla käyttäjällä', async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const client = { from: () => ({ upsert }) };
    await push(client as never, 'u1', normalize(null), '2026-12-23T12:00:00.000Z');
    expect(upsert).toHaveBeenCalledWith({ user_id: 'u1', data: normalize(null), updated_at: '2026-12-23T12:00:00.000Z' });
  });
  it('virhe heitetään eteenpäin', async () => {
    const client = { from: () => ({ upsert: async () => ({ error: new Error('rls') }) }) };
    await expect(push(client as never, 'u1', normalize(null), 'x')).rejects.toThrow('rls');
  });
});
