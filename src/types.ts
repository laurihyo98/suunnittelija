export interface Category { id: string; name: string; color: string; blurb: string }

export const MONEY_ID = 'raha'; // rahakategoria avaa tiliotenäkymän, eikä sitä voi poistaa

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'terveys', name: 'Terveys', color: '#3b7a57', blurb: 'Liikunta, uni, ruoka ja jaksaminen' },
  { id: 'ura', name: 'Ura', color: '#5b7fa6', blurb: 'Osaaminen, tavoitteet ja seuraavat askeleet' },
  { id: 'raha', name: 'Raha', color: '#c2703d', blurb: 'Budjetti, kulut ja säästötavoitteet' },
];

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
