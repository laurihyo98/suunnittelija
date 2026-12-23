import { createContext, useContext, type ReactNode } from 'react';
import type { Goal, Habit } from './types';
import { useLocalStorage } from './lib/storage';

interface DataCtx {
  goals: Goal[];
  setGoals: React.Dispatch<React.SetStateAction<Goal[]>>;
  habits: Habit[];
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>;
}
const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [goals, setGoals] = useLocalStorage<Goal[]>('suunnittelija.goals', []);
  const [habits, setHabits] = useLocalStorage<Habit[]>('suunnittelija.habits', []);
  return <Ctx.Provider value={{ goals, setGoals, habits, setHabits }}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData vaatii DataProviderin');
  return c;
}

export const goalProgress = (g: Goal) => (g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);
