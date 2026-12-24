import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { DEFAULT_CATEGORIES, migrateCategoryColors, type Category, type Goal, type Habit, type Task } from './types';
import { useLocalStorage } from './lib/storage';
import { WEALTH_KEYS, type Account, type Balance, type SavingsGoal } from './lib/wealth';
import { MONEY_KEYS, type Budgets, type Groups, type Overrides, type Rules } from './lib/money';
import { SUB_KEYS, type Subscription } from './lib/subscriptions';
import { supabase } from './lib/supabase';
import { decide, pull, push, type Snapshot } from './lib/sync';

export type SyncStatus = 'off' | 'signed-out' | 'syncing' | 'ok' | 'error';
export interface SyncState { status: SyncStatus; message?: string; lastSync?: string }

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;
interface DataCtx {
  categories: Category[]; setCategories: Setter<Category[]>;
  goals: Goal[]; setGoals: Setter<Goal[]>;
  habits: Habit[]; setHabits: Setter<Habit[]>;
  tasks: Task[]; setTasks: Setter<Task[]>;
  energy: Record<string, number>; setEnergy: Setter<Record<string, number>>;
  rules: Rules; setRules: Setter<Rules>;
  overrides: Overrides; setOverrides: Setter<Overrides>;
  payday: number; setPayday: Setter<number>;
  accounts: Account[]; setAccounts: Setter<Account[]>;
  balances: Balance[]; setBalances: Setter<Balance[]>;
  showDebts: boolean; setShowDebts: Setter<boolean>;
  income: number; setIncome: Setter<number>;
  groups: Groups; setGroups: Setter<Groups>;
  essentials: string[]; setEssentials: Setter<string[]>;
  subscriptions: Subscription[]; setSubscriptions: Setter<Subscription[]>;
  dismissedSubs: string[]; setDismissedSubs: Setter<string[]>;
  savingsGoals: SavingsGoal[]; setSavingsGoals: Setter<SavingsGoal[]>;
  budgets: Budgets; setBudgets: Setter<Budgets>;
  session: Session | null;
  sync: SyncState;
  syncNow: () => Promise<void>;
}
const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useLocalStorage<Category[]>('suunnittelija.categories', DEFAULT_CATEGORIES);
  const [goals, setGoals] = useLocalStorage<Goal[]>('suunnittelija.goals', []);
  const [habits, setHabits] = useLocalStorage<Habit[]>('suunnittelija.habits', []);
  const [tasks, setTasks] = useLocalStorage<Task[]>('suunnittelija.tasks', []);
  const [energy, setEnergy] = useLocalStorage<Record<string, number>>('suunnittelija.energy', {});
  const [rules, setRules] = useLocalStorage<Rules>(MONEY_KEYS.rules, {});
  const [overrides, setOverrides] = useLocalStorage<Overrides>(MONEY_KEYS.overrides, {});
  const [payday, setPayday] = useLocalStorage<number>(MONEY_KEYS.payday, 1);
  const [accounts, setAccounts] = useLocalStorage<Account[]>(WEALTH_KEYS.accounts, []);
  const [balances, setBalances] = useLocalStorage<Balance[]>(WEALTH_KEYS.balances, []);
  const [showDebts, setShowDebts] = useLocalStorage<boolean>(WEALTH_KEYS.showDebts, true);
  const [income, setIncome] = useLocalStorage<number>(MONEY_KEYS.income, 0);
  const [groups, setGroups] = useLocalStorage<Groups>(MONEY_KEYS.groups, {});
  const [essentials, setEssentials] = useLocalStorage<string[]>(MONEY_KEYS.essentials, []);
  const [subscriptions, setSubscriptions] = useLocalStorage<Subscription[]>(SUB_KEYS.subs, []);
  const [dismissedSubs, setDismissedSubs] = useLocalStorage<string[]>(SUB_KEYS.dismissed, []);
  const [savingsGoals, setSavingsGoals] = useLocalStorage<SavingsGoal[]>(WEALTH_KEYS.goals, []);
  const [budgets, setBudgets] = useLocalStorage<Budgets>(MONEY_KEYS.budgets, {});
  const [updatedAt, setUpdatedAt] = useLocalStorage<string | null>('suunnittelija.updatedAt', null);
  const [session, setSession] = useState<Session | null>(null);
  const [sync, setSync] = useState<SyncState>({ status: supabase ? 'signed-out' : 'off' });

  const snapshot = useMemo<Snapshot>(() => ({ categories, goals, habits, tasks, energy, rules, budgets, overrides, payday, accounts, balances, showDebts, income, groups, essentials, subscriptions, dismissedSubs, savingsGoals }), [categories, goals, habits, tasks, energy, rules, budgets, overrides, payday, accounts, balances, showDebts, income, groups, essentials, subscriptions, dismissedSubs, savingsGoals]);
  const json = JSON.stringify(snapshot);

  // Viimeisimmät arvot refeissä, jotta asynkroniset funktiot eivät käytä vanhentunutta tilaa
  const snapRef = useRef(snapshot); snapRef.current = snapshot;
  const uaRef = useRef(updatedAt); uaRef.current = updatedAt;
  const sessionRef = useRef(session); sessionRef.current = session;
  const lastJson = useRef(json);          // viimeksi nähty sisältö, jolla tunnistetaan oikeat muutokset
  const ready = useRef(false);            // alkusynkronointi tehty
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Vanhat tummat oletusvärit uusiksi
  useEffect(() => { setCategories((cs) => migrateCategoryColors(cs)); }, [setCategories]);

  // 1) Kirjautumistila
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const applyRemote = useCallback((data: Snapshot, at: string) => {
    lastJson.current = JSON.stringify(data); // ei tulkita muutokseksi, jota pitäisi työntää takaisin
    setCategories(migrateCategoryColors(data.categories)); setGoals(data.goals); setHabits(data.habits); setTasks(data.tasks); setEnergy(data.energy); setRules(data.rules); setBudgets(data.budgets); setOverrides(data.overrides); setPayday(data.payday); setAccounts(data.accounts); setBalances(data.balances); setShowDebts(data.showDebts);
    setIncome(data.income); setGroups(data.groups); setEssentials(data.essentials);
    setSubscriptions(data.subscriptions); setDismissedSubs(data.dismissedSubs); setSavingsGoals(data.savingsGoals);
    setUpdatedAt(at); uaRef.current = at;
  }, [setCategories, setGoals, setHabits, setTasks, setEnergy, setRules, setBudgets, setOverrides, setPayday, setAccounts, setBalances, setShowDebts, setIncome, setGroups, setEssentials, setSubscriptions, setDismissedSubs, setSavingsGoals, setUpdatedAt]);

  const pushNow = useCallback(async () => {
    const s = sessionRef.current;
    if (!supabase || !s) return;
    const at = uaRef.current ?? new Date().toISOString();
    await push(supabase, s.user.id, snapRef.current, at);
  }, []);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setSync((x) => ({ ...x, status: 'syncing', message: undefined }));
    try { await fn(); setSync({ status: 'ok', lastSync: new Date().toISOString() }); }
    catch (e) { setSync((x) => ({ ...x, status: 'error', message: (e as Error).message })); }
  }, []);

  const reconcile = useCallback(async () => {
    if (!supabase || !sessionRef.current) return;
    const remote = await pull(supabase);
    const d = decide(uaRef.current, remote?.updatedAt ?? null);
    if (d === 'pull' && remote) applyRemote(remote.data, remote.updatedAt);
    else if (d === 'push') await pushNow();
  }, [applyRemote, pushNow]);

  // 2) Alkusynkronointi kirjautumisen jälkeen
  const userId = session?.user.id;
  useEffect(() => {
    if (!supabase) return;
    ready.current = false;
    if (!userId) { setSync({ status: 'signed-out' }); return; }
    void run(async () => { await reconcile(); ready.current = true; });
  }, [userId, run, reconcile]);

  // 3) Paikalliset muutokset: aikaleima heti, työntö viiveellä
  useEffect(() => {
    if (json === lastJson.current) return;
    lastJson.current = json;
    const now = new Date().toISOString();
    setUpdatedAt(now); uaRef.current = now;
    if (!supabase || !sessionRef.current || !ready.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; void run(pushNow); }, 800);
  }, [json, setUpdatedAt, run, pushNow]);

  // 4) Hae toisen laitteen muutokset, kun välilehti tulee takaisin esiin
  useEffect(() => {
    if (!supabase) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible' && ready.current && !timer.current) void run(reconcile);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [run, reconcile]);

  const syncNow = useCallback(() => run(reconcile), [run, reconcile]);

  return (
    <Ctx.Provider value={{ categories, setCategories, goals, setGoals, habits, setHabits, tasks, setTasks, energy, setEnergy, rules, setRules, overrides, setOverrides, payday, setPayday, accounts, setAccounts, balances, setBalances, showDebts, setShowDebts, income, setIncome, groups, setGroups, essentials, setEssentials,
      subscriptions, setSubscriptions, dismissedSubs, setDismissedSubs, savingsGoals, setSavingsGoals, budgets, setBudgets, session, sync, syncNow }}>
      {children}
    </Ctx.Provider>
  );
}

export function useData(): DataCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData vaatii DataProvidern');
  return c;
}

export const goalProgress = (g: Goal) => (g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);
