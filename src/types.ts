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
