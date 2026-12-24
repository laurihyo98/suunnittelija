import { useState } from 'react';
import type { Goal } from '../types';
import { goalProgress, useData } from '../data';
import { uid } from '../lib/storage';

interface Props { category?: string; showCategory?: boolean }

export default function GoalList({ category, showCategory }: Props) {
  const { goals, setGoals, categories } = useData();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState(category ?? categories[0]?.id ?? '');
  const list = goals.filter((g) => !category || g.category === category);

  const patch = (id: string, fn: (g: Goal) => Goal) => setGoals((gs) => gs.map((g) => (g.id === id ? fn(g) : g)));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setGoals((gs) => [...gs, { id: uid(), title: t, category: category ?? cat, steps: [], createdAt: new Date().toISOString() }]);
    setTitle('');
  };

  return (
    <section className="panel">
      <h2>Tavoitteet</h2>
      {list.length === 0 && <p className="muted">Ei vielä tavoitteita. Lisää ensimmäinen alta.</p>}
      {list.map((g) => {
        const p = goalProgress(g);
        const c = categories.find((x) => x.id === g.category);
        return (
          <div className="goal" key={g.id}>
            <div className="goal-head">
              <strong>{g.title}</strong>
              {showCategory && c && <span className="pill" style={{ background: c.color + '22', color: c.color }}>{c.name}</span>}
              <span className="spacer" />
              <span className="muted">{g.steps.filter((s) => s.done).length}/{g.steps.length}</span>
              <button className="link danger" onClick={() => confirm(`Poistetaanko tavoite "${g.title}"?`) && setGoals((gs) => gs.filter((x) => x.id !== g.id))}>Poista</button>
            </div>
            <div className="meter"><i style={{ width: `${p * 100}%`, background: c?.color }} /></div>
            <ul className="steps">
              {g.steps.map((s) => (
                <li key={s.id}>
                  <label>
                    <input type="checkbox" checked={s.done} onChange={() => patch(g.id, (x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done: !y.done } : y)) }))} />
                    <span className={s.done ? 'done' : ''}>{s.text}</span>
                  </label>
                  <button className="link" aria-label="Poista askel" onClick={() => patch(g.id, (x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}>×</button>
                </li>
              ))}
            </ul>
            <AddStep onAdd={(text) => patch(g.id, (x) => ({ ...x, steps: [...x.steps, { id: uid(), text, done: false }] }))} />
          </div>
        );
      })}
      <form className="row" onSubmit={add}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Uusi tavoite, esim. Juokse 10 km" />
        {!category && (
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <button className="primary" type="submit">Lisää</button>
      </form>
    </section>
  );
}

function AddStep({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState('');
  return (
    <form className="row small" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { onAdd(t.trim()); setT(''); } }}>
      <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Lisää askel…" />
    </form>
  );
}
