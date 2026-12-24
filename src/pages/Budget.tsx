import { Fragment, useMemo, useState } from 'react';
import { useData } from '../data';
import { useLocalStorage } from '../lib/storage';
import { today } from '../lib/dates';
import {
  GROUPS, MONEY_KEYS, budgetSummary, categorizeAll, eur, groupOf, isSpend, knownCategories, periodDays, periodLabel, periodStart,
  type Group, type Tx,
} from '../lib/money';
import { totalsAt } from '../lib/wealth';

const pct = (v: number, income: number) => (income > 0 ? `${Math.round((v / income) * 100)} %` : '–');

export default function Budget() {
  const { budgets, setBudgets, rules, overrides, payday, income, setIncome, groups, setGroups, essentials, setEssentials, accounts, balances } = useData();
  const [txs] = useLocalStorage<Tx[]>(MONEY_KEYS.tx, []);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [newGroup, setNewGroup] = useState<Group>('muuttuva');

  const cats = useMemo(() => knownCategories(rules, overrides, budgets), [rules, overrides, budgets]);

  const stats = useMemo(() => {
    const all = categorizeAll(txs, rules, overrides);
    const periods = [...new Set(txs.map((t) => periodStart(t.date, payday)))].sort();
    const latest = periods[periods.length - 1];
    const byCat: Record<string, { latest: number; total: number }> = {};
    for (const t of all.filter((x) => isSpend(x.cat))) {
      const o = (byCat[t.cat] ??= { latest: 0, total: 0 });
      o.total -= t.amount;
      if (periodStart(t.date, payday) === latest) o.latest -= t.amount;
    }
    const incomeByPeriod = new Map<string, number>();
    for (const t of all.filter((x) => x.cat === 'Tulot')) {
      const p = periodStart(t.date, payday);
      incomeByPeriod.set(p, (incomeByPeriod.get(p) ?? 0) + t.amount);
    }
    const avgIncome = incomeByPeriod.size ? [...incomeByPeriod.values()].reduce((a, b) => a + b, 0) / incomeByPeriod.size : 0;
    return { byCat, n: periods.length, latest, avgIncome };
  }, [txs, rules, overrides, payday]);

  const sum = budgetSummary(budgets, groups, essentials, income);
  const days = periodDays(periodStart(today(), payday), payday);
  const savingsBalance = totalsAt(accounts.filter((a) => a.type === 'saasto'), balances).assets;
  const bufferMonths = sum.minimum > 0 && savingsBalance > 0 ? savingsBalance / sum.minimum : null;

  function setBudget(cat: string, raw: string) {
    const n = Number(raw.replace(',', '.'));
    const next = { ...budgets };
    if (raw.trim() !== '' && Number.isFinite(n) && n > 0) next[cat] = n; else delete next[cat];
    setBudgets(next);
  }
  const setGroup = (cat: string, g: Group) => setGroups({ ...groups, [cat]: g });
  const toggleEssential = (cat: string) => setEssentials(essentials.includes(cat) ? essentials.filter((c) => c !== cat) : [...essentials, cat]);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const c = name.trim();
    const n = Number(amount.replace(',', '.'));
    if (!c || !Number.isFinite(n) || n <= 0) return;
    setBudgets({ ...budgets, [c]: n });
    setGroups({ ...groups, [c]: newGroup });
    setName(''); setAmount('');
  }

  const showActuals = stats.n > 0;
  const cols = 5 + (showActuals ? 1 : 0) + (stats.n > 1 ? 1 : 0);

  return (
    <>
      <section className="panel">
        <h2>Tulot ja jäävä raha</h2>
        <div className="row wrap" style={{ marginTop: 0 }}>
          <label className="payday">Nettotulot / jakso
            <input className="acct-val" inputMode="decimal" key={income} defaultValue={income || ''} placeholder="esim. 3650" aria-label="Nettotulot per jakso"
              onBlur={(e) => { const n = Number(e.target.value.replace(',', '.')); setIncome(Number.isFinite(n) && n > 0 ? n : 0); }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          </label>
          {!income && stats.avgIncome > 0 && (
            <button onClick={() => setIncome(Math.round(stats.avgIncome))}>Käytä tiliotteen keskiarvoa ({eur(stats.avgIncome)})</button>
          )}
        </div>
        <div className="cards">
          <div className="card"><div className="muted">Kulut</div><div className="big">{eur(sum.expenses)}</div><div className="muted">{pct(sum.expenses, income)} tuloista</div></div>
          <div className="card"><div className="muted">Säästö</div><div className="big">{eur(sum.savings)}</div><div className="muted">{pct(sum.savings, income)} tuloista</div></div>
          <div className="card">
            <div className="muted">Käteen jää</div>
            <div className={`big ${income && sum.left < 0 ? 'err' : ''}`}>{income ? eur(sum.left) : '–'}</div>
            {income > 0 && <div className="muted">{eur(sum.left / (days / 7))} viikossa · {eur(sum.left / days)} päivässä</div>}
            {!income && <div className="muted">Syötä nettotulot</div>}
          </div>
          <div className="card">
            <div className="muted">Minimitaso</div>
            <div className="big">{sum.minimum ? eur(sum.minimum) : '–'}</div>
            <div className="muted">
              {sum.minimum === 0 ? 'Merkitse pakolliset kategoriat' : bufferMonths !== null ? `Säästöt riittävät ~${bufferMonths.toFixed(1).replace('.', ',')} kk` : income ? `${pct(sum.minimum, income)} tuloista` : 'pakolliset kulut / jakso'}
            </div>
          </div>
        </div>
        <p className="muted">Jakso on {days} päivää ({payday <= 1 ? 'kalenterikuukausi' : `palkkapäivä ${payday}.`}). Säästöt-laskennassa käytetään tilityypin "Säästöt" saldoja Varallisuus-välilehdeltä.</p>
      </section>

      <section className="panel">
        <h2>Budjetti per jakso</h2>
        <p className="muted">Summat ovat euroa jaksoa kohden. Budjetti tallentuu tiliisi, ja Kulut-välilehti vertaa tiliotteen toteumaa siihen. Merkitse <strong>pakollinen</strong> ne kategoriat, joita ei voi jättää pois: niistä lasketaan minimitaso.</p>
        <table>
          <thead>
            <tr>
              <th>Kategoria</th><th>Ryhmä</th><th>Pakollinen</th><th className="n">Budjetti</th><th className="n">% tuloista</th>
              {showActuals && <th className="n">Viim. jakso{stats.latest ? ` (${periodLabel(stats.latest, payday)})` : ''}</th>}
              {stats.n > 1 && <th className="n">Keskim.</th>}
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => {
              const rows = cats.filter((c) => groupOf(c, groups) === g.id);
              if (!rows.length && !sum.byGroup[g.id]) return null;
              return (
                <Fragment key={g.id}>
                  <tr className="group-row">
                    <td colSpan={3}><strong>{g.label}</strong></td>
                    <td className="n"><strong>{eur(sum.byGroup[g.id])}</strong></td>
                    <td className="n">{pct(sum.byGroup[g.id], income)}</td>
                    <td colSpan={cols - 5} />
                  </tr>
                  {rows.map((c) => (
                    <tr key={c}>
                      <td>{c}</td>
                      <td>
                        <select value={groupOf(c, groups)} aria-label={`Ryhmä: ${c}`} onChange={(e) => setGroup(c, e.target.value as Group)}>
                          {GROUPS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                        </select>
                      </td>
                      <td><input type="checkbox" checked={essentials.includes(c)} onChange={() => toggleEssential(c)} aria-label={`Pakollinen: ${c}`} /></td>
                      <td className="n">
                        <input className="budget" inputMode="decimal" placeholder="–" aria-label={`Budjetti: ${c}`} key={c + (budgets[c] ?? '')}
                          defaultValue={budgets[c] ?? ''} onBlur={(e) => setBudget(c, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                      </td>
                      <td className="n">{budgets[c] ? pct(budgets[c], income) : ''}</td>
                      {showActuals && <td className="n">{eur(stats.byCat[c]?.latest ?? 0)}</td>}
                      {stats.n > 1 && <td className="n">{eur((stats.byCat[c]?.total ?? 0) / stats.n)}</td>}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr><th colSpan={3}>Yhteensä</th><th className="n">{eur(sum.total)}</th><th className="n">{pct(sum.total, income)}</th><th colSpan={cols - 5} /></tr>
          </tfoot>
        </table>
        <form className="row wrap" style={{ marginTop: 14 }} onSubmit={add}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Uusi budjettikategoria, esim. Vuokra" aria-label="Uusi kategoria" />
          <select value={newGroup} onChange={(e) => setNewGroup(e.target.value as Group)} aria-label="Uusi ryhmä">
            {GROUPS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
          <input className="acct-val" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="€ / jakso" aria-label="Uusi budjettisumma" />
          <button className="primary" type="submit">Lisää</button>
        </form>
      </section>
    </>
  );
}
