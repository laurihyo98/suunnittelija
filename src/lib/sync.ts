import type { SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_CATEGORIES, type Category, type Goal, type Habit, type Task } from '../types';
import type { Budgets, Groups, Overrides, Rules } from './money';
import type { Subscription } from './subscriptions';
import type { Account, Balance, SavingsGoal } from './wealth';

export const TABLE = 'suunnittelija_state';

/** Se, mitä synkronoidaan. Tiliotteen tapahtumat jäävät tarkoituksella vain laitteelle. */
export interface Snapshot {
  categories: Category[];
  goals: Goal[];
  habits: Habit[];
  tasks: Task[];
  energy: Record<string, number>;
  rules: Rules;
  budgets: Budgets;
  overrides: Overrides;
  payday: number;
  accounts: Account[];
  balances: Balance[];
  showDebts: boolean;
  income: number;
  groups: Groups;
  essentials: string[];
  subscriptions: Subscription[];
  dismissedSubs: string[];
  savingsGoals: SavingsGoal[];
}
export interface Remote { data: Snapshot; updatedAt: string }

export type Decision = 'push' | 'pull' | 'none';

/** Viimeisin muutos voittaa. Aikaleimat ovat ISO-merkkijonoja (UTC), joten ne vertautuvat sellaisenaan. */
export function decide(localUpdatedAt: string | null, remoteUpdatedAt: string | null): Decision {
  if (!remoteUpdatedAt) return localUpdatedAt ? 'push' : 'none';
  if (!localUpdatedAt) return 'pull';
  const l = Date.parse(localUpdatedAt), r = Date.parse(remoteUpdatedAt);
  if (r > l) return 'pull';
  if (l > r) return 'push';
  return 'none';
}

export function normalize(d: Partial<Snapshot> | null | undefined): Snapshot {
  return { categories: d?.categories?.length ? d.categories : DEFAULT_CATEGORIES, goals: d?.goals ?? [], habits: d?.habits ?? [], tasks: d?.tasks ?? [], energy: d?.energy ?? {}, rules: d?.rules ?? {}, budgets: d?.budgets ?? {}, overrides: d?.overrides ?? {}, payday: d?.payday ?? 1, accounts: d?.accounts ?? [], balances: d?.balances ?? [], showDebts: d?.showDebts ?? true,
    income: d?.income ?? 0, groups: d?.groups ?? {}, essentials: d?.essentials ?? [], subscriptions: d?.subscriptions ?? [], dismissedSubs: d?.dismissedSubs ?? [], savingsGoals: d?.savingsGoals ?? [] };
}

export async function pull(client: SupabaseClient): Promise<Remote | null> {
  const { data, error } = await client.from(TABLE).select('data, updated_at').maybeSingle();
  if (error) throw error;
  return data ? { data: normalize(data.data as Partial<Snapshot>), updatedAt: new Date(data.updated_at as string).toISOString() } : null;
}

export async function push(client: SupabaseClient, userId: string, data: Snapshot, updatedAt: string): Promise<void> {
  const { error } = await client.from(TABLE).upsert({ user_id: userId, data, updated_at: updatedAt });
  if (error) throw error;
}
