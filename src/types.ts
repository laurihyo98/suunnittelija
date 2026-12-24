export interface Category { id: string; name: string; color: string; blurb: string }

export const MONEY_ID = 'raha'; // rahakategoria avaa tiliotenäkymän, eikä sitä voi poistaa

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'terveys', name: 'Terveys', color: '#7fc79a', blurb: 'Liikunta, uni, ruoka ja jaksaminen' },
  { id: 'ura', name: 'Ura', color: '#86a9d9', blurb: 'Osaaminen, tavoitteet ja seuraavat askeleet' },
  { id: 'raha', name: 'Raha', color: '#e0a066', blurb: 'Budjetti, kulut ja säästötavoitteet' },
];

/** Vanhat oletusvärit olivat tummia, ja ne vaihdetaan tummalle taustalle sopiviin sävyihin */
const LEGACY_COLORS: Record<string, string> = { '#3b7a57': '#7fc79a', '#5b7fa6': '#86a9d9', '#c2703d': '#e0a066' };
export function migrateCategoryColors(cs: Category[]): Category[] {
  let changed = false;
  const next = cs.map((c) => {
    const m = LEGACY_COLORS[c.color.toLowerCase()];
    if (!m) return c;
    changed = true;
    return { ...c, color: m };
  });
  return changed ? next : cs;
}

export interface Step { id: string; text: string; done: boolean }
export interface Goal { id: string; title: string; category: string; steps: Step[]; createdAt: string }
export interface Habit { id: string; title: string; category: string; weeklyTarget: number; done: string[] } // done = ISO-päivät

export type Slot = 'aamu' | 'iltapaiva' | 'ilta';
export const SLOTS: { id: Slot; label: string }[] = [
  { id: 'aamu', label: 'Aamu' },
  { id: 'iltapaiva', label: 'Iltapäivä' },
  { id: 'ilta', label: 'Ilta' },
];
export interface Task { id: string; text: string; done: boolean; date: string; slot: Slot; urgent: boolean }
