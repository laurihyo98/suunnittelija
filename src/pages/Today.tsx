import { useState } from 'react';
import { useData } from '../data';
import { SLOTS, type Slot } from '../types';
import { uid } from '../lib/storage';
import { iso, today, weekDays } from '../lib/dates';

const ENERGY = ['Tosi matala', 'Matala', 'Ok', 'Hyvä', 'Erinomainen'];

function shift(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return iso(new Date(y, m - 1, d + days));
}

export default function Today() {
  const { tasks, setTasks, habits, setHabits, categories, energy, setEnergy } = useData();
  const [date, setDate] = useState(today());
  const [text, setText] = useState('');
  const [slot, setSlot] = useState<Slot>('aamu');

  const isToday = date === today();
  const label = (() => {
    const [y, m, d] = date.split('-').map(Number);
    const s = new Date(y, m - 1, d).toLocaleDateString('fi-FI', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  })();

  const dayTasks = tasks.filter((t) => t.date === date);
  const overdue = isToday ? tasks.filter((t) => t.date < date && !t.done) : [];
  const done = dayTasks.filter((t) => t.done).length;
  const week = weekDays(new Date(date + 'T12:00:00'));

  const patch = (id: string, p: Partial<(typeof tasks)[number]>) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const remove = (id: string) => setTasks((ts) => ts.filter((t) => t.id !== id));
  const toggleHabit = (id: string) =>
    setHabits((hs) => hs.map((h) => (h.id === id ? { ...h, done: h.done.includes(date) ? h.done.filter((d) => d !== date) : [...h.done, date] } : h)));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setTasks((ts) => [...ts, { id: uid(), text: t, done: false, date, slot, urgent: false }]);
    setText('');
  }

  const Row = ({ t }: { t: (typeof tasks)[number] }) => (
    <li className="task">
      <label>
        <input type="checkbox" checked={t.done} onChange={() => patch(t.id, { done: !t.done })} />
        <span className={t.done ? 'done' : ''}>{t.text}</span>
      </label>
      <button className={`link star ${t.urgent ? 'on' : ''}`} onClick={() => patch(t.id, { urgent: !t.urgent })} aria-label="Merkitse tärkeäksi" title="Tärkeä">★</button>
      <button className="link" onClick={() => remove(t.id)} aria-label="Poista tehtävä">×</button>
    </li>
  );

  return (
    <>
      <div className="day-nav">
        <button onClick={() => setDate(shift(date, -1))} aria-label="Edellinen päivä">←</button>
        <div>
          <h1>{isToday ? 'Tänään' : label}</h1>
          <p className="muted">{isToday ? label : ''}{isToday ? ' · ' : ''}{done}/{dayTasks.length} tehtävää tehty</p>
        </div>
        <button onClick={() => setDate(shift(date, 1))} aria-label="Seuraava päivä">→</button>
        {!isToday && <button onClick={() => setDate(today())}>Tähän päivään</button>}
      </div>

      <section className="panel">
        <h2>Energiatasosi</h2>
        <div className="energy">
          {ENERGY.map((l, i) => (
            <button key={l} className={energy[date] === i + 1 ? 'on' : ''} onClick={() => setEnergy((e) => { const n = { ...e }; if (n[date] === i + 1) delete n[date]; else n[date] = i + 1; return n; })}>{l}</button>
          ))}
        </div>
        {energy[date] && energy[date] <= 2 && <p className="muted">Matalan energian päivä: valitse vain tärkeimmät tehtävät ja jätä loput huomiselle.</p>}
      </section>

      {overdue.length > 0 && (
        <section className="panel">
          <h2>Edellisiltä päiviltä <span className="pill">{overdue.length}</span></h2>
          <ul className="steps">
            {overdue.sort((a, b) => a.date.localeCompare(b.date)).map((t) => (
              <li key={t.id} className="task">
                <span>{t.text} <span className="muted">· {t.date.slice(8)}.{t.date.slice(5, 7)}.</span></span>
                <span>
                  <button className="link" onClick={() => patch(t.id, { date })}>Siirrä tähän päivään</button>
                  <button className="link" onClick={() => remove(t.id)} aria-label="Poista tehtävä">×</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <h2>Tehtävät</h2>
        {SLOTS.map((s) => {
          const list = dayTasks.filter((t) => t.slot === s.id).sort((a, b) => Number(b.urgent) - Number(a.urgent));
          return (
            <div key={s.id} className="slot">
              <div className="muted slot-name">{s.label}</div>
              {list.length === 0 ? <div className="muted slot-empty">–</div> : <ul className="steps">{list.map((t) => <Row key={t.id} t={t} />)}</ul>}
            </div>
          );
        })}
        <form className="row" onSubmit={add}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Uusi tehtävä" />
          <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)} aria-label="Ajankohta">
            {SLOTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <button className="primary" type="submit">Lisää</button>
        </form>
      </section>

      <section className="panel">
        <h2>Tavat</h2>
        {habits.length === 0 && <p className="muted">Ei vielä tapoja. Lisää niitä kategoriasivuilla.</p>}
        {habits.map((h) => {
          const cat = categories.find((c) => c.id === h.category);
          const count = week.filter((d) => h.done.includes(d)).length;
          const on = h.done.includes(date);
          return (
            <div className="habit-row" key={h.id}>
              <span className="dot" style={{ background: cat?.color ?? '#999' }} />
              <span className="habit-title">{h.title}</span>
              <span className={count >= h.weeklyTarget ? 'ok' : 'muted'}>{count}/{h.weeklyTarget} vk</span>
              <button className={`tick ${on ? 'on' : ''}`} onClick={() => toggleHabit(h.id)} aria-pressed={on} aria-label={`${h.title}: ${on ? 'tehty' : 'ei tehty'}`}>{on ? '✓' : ''}</button>
            </div>
          );
        })}
      </section>
    </>
  );
}
