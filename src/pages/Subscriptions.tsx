import { useMemo, useState } from 'react';
import { useData } from '../data';
import { useLocalStorage, uid } from '../lib/storage';
import { MONEY_KEYS, categorizeAll, eur, isSpend, type Tx } from '../lib/money';
import { detectSubscriptions, subscriptionTotals } from '../lib/subscriptions';

export default function Subscriptions() {
  const { subscriptions, setSubscriptions, dismissedSubs, setDismissedSubs, payday, rules, overrides } = useData();
  const [txs] = useLocalStorage<Tx[]>(MONEY_KEYS.tx, []);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');

  const suggestions = useMemo(() => {
    const spend = categorizeAll(txs, rules, overrides).filter((t) => isSpend(t.cat));
    return detectSubscriptions(spend, payday, [...subscriptions.map((s) => s.name), ...dismissedSubs]);
  }, [txs, rules, overrides, payday, subscriptions, dismissedSubs]);

  const totals = subscriptionTotals(subscriptions);
  const active = subscriptions.filter((s) => s.active);
  const cancelled = subscriptions.filter((s) => !s.active);
  const patch = (id: string, p: Partial<(typeof subscriptions)[number]>) => setSubscriptions((ss) => ss.map((s) => (s.id === id ? { ...s, ...p } : s)));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    const v = Number(amount.replace(',', '.'));
    if (!n || !Number.isFinite(v) || v <= 0) return;
    setSubscriptions((ss) => [...ss, { id: uid(), name: n, amount: v, active: true }]);
    setName(''); setAmount('');
  }

  const row = (s: (typeof subscriptions)[number]) => (
    <tr key={s.id}>
      <td>{s.name}</td>
      <td className="n">
        <input className="budget" inputMode="decimal" aria-label={`Hinta: ${s.name}`} key={s.id + s.amount} defaultValue={s.amount}
          onBlur={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v > 0) patch(s.id, { amount: v }); }} />
      </td>
      <td style={{ width: 150 }}>
        <button className="link" onClick={() => patch(s.id, { active: !s.active })}>{s.active ? 'Merkitse perutuksi' : 'Palauta aktiiviseksi'}</button>
      </td>
      <td style={{ width: 60 }}><button className="link danger" aria-label={`Poista: ${s.name}`} onClick={() => setSubscriptions((ss) => ss.filter((x) => x.id !== s.id))}>Poista</button></td>
    </tr>
  );

  return (
    <>
      <div className="cards">
        <div className="card"><div className="muted">Aktiiviset tilaukset</div><div className="big">{eur(totals.active)}</div><div className="muted">/ jakso · {eur(totals.activeYear)} vuodessa</div></div>
        <div className="card"><div className="muted">Perutuilla säästetty</div><div className="big">{eur(totals.cancelled)}</div><div className="muted">/ jakso · {eur(totals.cancelledYear)} vuodessa</div></div>
      </div>

      {suggestions.length > 0 && (
        <section className="panel">
          <h2>Tiliotteesta tunnistetut <span className="pill">{suggestions.length}</span></h2>
          <table><tbody>
            {suggestions.map((s) => (
              <tr key={s.name}>
                <td>{s.name}<div className="muted">{s.reason === 'toistuu' ? `Toistuu ${s.periods} jaksossa samalla summalla` : 'Tunnettu tilauspalvelu'}</div></td>
                <td className="n">{eur(s.amount)}</td>
                <td style={{ width: 170 }}>
                  <button className="link" onClick={() => setSubscriptions((ss) => [...ss, { id: uid(), name: s.name, amount: s.amount, active: true }])} aria-label={`Lisää tilaukseksi: ${s.name}`}>Lisää listaan</button>
                  <button className="link" onClick={() => setDismissedSubs([...dismissedSubs, s.name])} aria-label={`Ohita: ${s.name}`}>Ei tilaus</button>
                </td>
              </tr>
            ))}
          </tbody></table>
          <p className="muted">Tunnistus perustuu saajan nimeen ja siihen, toistuuko sama summa. Se voi erehtyä, joten tarkista ehdotukset.</p>
        </section>
      )}

      <section className="panel">
        <h2>Aktiiviset</h2>
        {active.length === 0 ? <p className="muted">Ei aktiivisia tilauksia. Lisää alta tai valitse ehdotuksista.</p> : <table><tbody>{active.map(row)}</tbody></table>}
        <form className="row wrap" style={{ marginTop: 12 }} onSubmit={add}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Uusi tilaus, esim. Spotify" aria-label="Tilauksen nimi" />
          <input className="acct-val" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="€ / jakso" aria-label="Tilauksen hinta" />
          <button className="primary" type="submit">Lisää</button>
        </form>
      </section>

      {cancelled.length > 0 && (
        <section className="panel">
          <h2>Perutut</h2>
          <table><tbody>{cancelled.map(row)}</tbody></table>
        </section>
      )}
    </>
  );
}
