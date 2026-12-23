import { useState } from 'react';
import { useData } from '../data';
import { uid } from '../lib/storage';
import { WEEKDAY_LABELS, today, weekDays } from '../lib/dates';

export default function HabitList({ category }: { category: string }) {
  const { habits, setHabits } = useData();
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(3);
  const days = weekDays();
  const list = habits.filter((h) => h.category === category);

  const toggle = (id: string, day: string) =>
    setHabits((hs) => hs.map((h) => (h.id === id ? { ...h, done: h.done.includes(day) ? h.done.filter((d) => d !== day) : [...h.done, day] } : h)));

  return (
    <section className="panel">
      <h2>Tavat <span className="muted">· viikkotavoite, ei putkea</span></h2>
      {list.length === 0 && <p className="muted">Lisää tapa, jota haluat seurata (esim. Kävely, 4 krt/vk).</p>}
      {list.map((h) => {
        const count = days.filter((d) => h.done.includes(d)).length;
        return (
          <div className="habit" key={h.id}>
            <div className="habit-name">
              <strong>{h.title}</strong>
              <span className={count >= h.weeklyTarget ? 'ok' : 'muted'}>{count}/{h.weeklyTarget} tällä viikolla</span>
            </div>
            <div className="week">
              {days.map((d, i) => (
                <button key={d} className={`day ${h.done.includes(d) ? 'on' : ''} ${d === today() ? 'today' : ''}`} onClick={() => toggle(h.id, d)} aria-label={`${WEEKDAY_LABELS[i]} ${d}`}>
                  {WEEKDAY_LABELS[i]}
                </button>
              ))}
            </div>
            <button className="link danger" onClick={() => confirm(`Poistetaanko tapa "${h.title}"?`) && setHabits((hs) => hs.filter((x) => x.id !== h.id))}>Poista</button>
          </div>
        );
      })}
      <form className="row" onSubmit={(e) => { e.preventDefault(); const t = title.trim(); if (!t) return; setHabits((hs) => [...hs, { id: uid(), title: t, category, weeklyTarget: target, done: [] }]); setTitle(''); }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Uusi tapa" />
        <select value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Kertaa viikossa">
          {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} krt/vk</option>)}
        </select>
        <button className="primary" type="submit">Lisää</button>
      </form>
    </section>
  );
}
