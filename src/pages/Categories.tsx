import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data';
import { MONEY_ID, type Category } from '../types';
import { uid } from '../lib/storage';

const PALETTE = ['#3b7a57', '#5b7fa6', '#c2703d', '#8a6bb0', '#d4a73c', '#4a9a9a', '#a0507a', '#b4442f'];

export default function Categories() {
  const { categories, setCategories, goals, setGoals, habits, setHabits } = useData();
  const [name, setName] = useState('');

  const patch = (id: string, p: Partial<Category>) => setCategories((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const move = (i: number, d: -1 | 1) => setCategories((cs) => {
    const j = i + d;
    if (j < 0 || j >= cs.length) return cs;
    const next = [...cs];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  function remove(c: Category) {
    const g = goals.filter((x) => x.category === c.id).length;
    const h = habits.filter((x) => x.category === c.id).length;
    const warn = g || h ? ` Samalla poistuu ${g} tavoitetta ja ${h} tapaa.` : '';
    if (!confirm(`Poistetaanko kategoria "${c.name}"?${warn}`)) return;
    setCategories((cs) => cs.filter((x) => x.id !== c.id));
    setGoals((gs) => gs.filter((x) => x.category !== c.id));
    setHabits((hs) => hs.filter((x) => x.category !== c.id));
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setCategories((cs) => [...cs, { id: 'k' + uid(), name: n, color: PALETTE[cs.length % PALETTE.length], blurb: '' }]);
    setName('');
  }

  return (
    <>
      <h1>Kategoriat</h1>
      <p className="muted"><Link to="/" style={{ textDecoration: 'underline' }}>Takaisin yleisnäkymään</Link></p>
      <section className="panel">
        {categories.map((c, i) => (
          <div className="cat-row" key={c.id}>
            <input type="color" value={c.color} onChange={(e) => patch(c.id, { color: e.target.value })} aria-label="Väri" />
            <div className="cat-fields">
              <input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} aria-label="Nimi" />
              <input value={c.blurb} onChange={(e) => patch(c.id, { blurb: e.target.value })} placeholder="Lyhyt kuvaus" aria-label="Kuvaus" className="small-in" />
            </div>
            <button className="link" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Siirrä ylös">↑</button>
            <button className="link" disabled={i === categories.length - 1} onClick={() => move(i, 1)} aria-label="Siirrä alas">↓</button>
            {c.id === MONEY_ID
              ? <span className="muted" title="Rahakategoria sisältää tiliotenäkymän">Lukittu</span>
              : <button className="link danger" onClick={() => remove(c)}>Poista</button>}
          </div>
        ))}
        <form className="row" onSubmit={add}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Uusi kategoria, esim. Ihmissuhteet" />
          <button className="primary" type="submit">Lisää</button>
        </form>
      </section>
    </>
  );
}
