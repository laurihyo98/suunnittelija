import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import GoalList from '../components/GoalList';
import { useLocalStorage } from '../lib/storage';
import {
  DEFAULT_RULES, MONEY_KEYS, UNCAT, categorizeAll, eur, isSpend, monthOf, parseNordea,
  type Budgets, type Rules, type Tx,
} from '../lib/money';

const PALETTE = ['#3b5b4a', '#c2703d', '#5b7fa6', '#b4442f', '#8a6bb0', '#d4a73c', '#4a9a9a', '#7a7a7a', '#a0507a', '#6b9a3b', '#c28f8f', '#3d5a80'];
type Detail = { type: 'day' | 'cat'; value: string } | null;

export default function Money() {
  const [txs, setTxs] = useLocalStorage<Tx[]>(MONEY_KEYS.tx, []);
  const [rules, setRules] = useLocalStorage<Rules>(MONEY_KEYS.rules, {});
  const [budgets, setBudgets] = useLocalStorage<Budgets>(MONEY_KEYS.budgets, {});
  const [month, setMonth] = useState('all');
  const [detail, setDetail] = useState<Detail>(null);
  const [status, setStatus] = useState<{ msg: string; err?: boolean } | null>(null);

  const months = useMemo(() => [...new Set(txs.map((t) => monthOf(t.date)))].sort().reverse(), [txs]);
  const activeMonth = month !== 'all' && !months.includes(month) ? 'all' : month;
  const nMonths = activeMonth === 'all' ? Math.max(1, months.length) : 1;

  const view = useMemo(
    () => categorizeAll(txs, rules).filter((t) => activeMonth === 'all' || monthOf(t.date) === activeMonth),
    [txs, rules, activeMonth],
  );
  const spendRows = view.filter((t) => isSpend(t.cat));
  const spent = -spendRows.reduce((s, t) => s + t.amount, 0);
  const income = view.filter((t) => t.cat === 'Tulot').reduce((s, t) => s + t.amount, 0);
  const transfers = Math.abs(view.filter((t) => t.cat === 'Siirrot').reduce((s, t) => s + t.amount, 0));
  const uncat = spendRows.filter((t) => t.cat === UNCAT);

  const byCat: Record<string, number> = {};
  spendRows.forEach((t) => { byCat[t.cat] = (byCat[t.cat] || 0) - t.amount; });
  Object.keys(budgets).forEach((c) => { if (!(c in byCat)) byCat[c] = 0; });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const totalBudget = Object.values(budgets).reduce((s, v) => s + (Number(v) || 0), 0) * nMonths;

  const chartCats = cats.filter(([, v]) => v !== 0).map(([c]) => c);
  const days = [...new Set(view.map((t) => t.date))].sort();
  const chartData = days.map((d) => {
    const row: Record<string, string | number> = { date: d };
    chartCats.forEach((c) => { row[c] = -spendRows.filter((t) => t.cat === c && t.date === d).reduce((s, t) => s + t.amount, 0); });
    return row;
  });

  const unassigned = useMemo(() => {
    const m = new Map<string, { sum: number; n: number }>();
    uncat.forEach((t) => { const o = m.get(t.name) ?? { sum: 0, n: 0 }; o.sum -= t.amount; o.n++; m.set(t.name, o); });
    return [...m.entries()].sort((a, b) => b[1].sum - a[1].sum);
  }, [uncat]);

  const allCats = useMemo(() => {
    const s = new Set(DEFAULT_RULES.map((r) => r[1]));
    Object.values(rules).forEach((c) => s.add(c));
    Object.keys(budgets).forEach((c) => s.add(c));
    ['Tulot', 'Siirrot'].forEach((c) => s.delete(c));
    return [...s].sort((a, b) => a.localeCompare(b, 'fi'));
  }, [rules, budgets]);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    try {
      const known = new Set(txs.map((t) => t.key));
      const added: Tx[] = [];
      let dup = 0, pending = 0;
      for (const f of files) {
        const r = parseNordea(await f.text());
        pending += r.pending;
        for (const t of r.rows) { if (known.has(t.key)) dup++; else { known.add(t.key); added.push(t); } }
      }
      setTxs([...txs, ...added].sort((a, b) => a.date.localeCompare(b.date)));
      setStatus({ msg: `Lisättiin ${added.length} tapahtumaa${dup ? `, ohitettiin ${dup} duplikaattia` : ''}${pending ? `, ${pending} varausta ei huomioitu (ei vielä kirjattu)` : ''}.` });
    } catch (err) { setStatus({ msg: (err as Error).message, err: true }); }
  }

  function assign(name: string, value: string) {
    let cat = value;
    if (cat === '__new') cat = (prompt('Uuden kategorian nimi:') || '').trim();
    if (!cat) return;
    setRules({ ...rules, [name.toLowerCase()]: cat });
  }

  function exportSettings() {
    const blob = new Blob([JSON.stringify({ rules, budgets }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'raha-asetukset.json';
    a.click();
  }
  async function importSettings(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.rules) setRules(j.rules);
      if (j.budgets) setBudgets(j.budgets);
      setStatus({ msg: 'Asetukset tuotu.' });
    } catch { setStatus({ msg: 'Asetustiedostoa ei voitu lukea.', err: true }); }
  }

  const detailRows = detail
    ? view.filter((t) => (detail.type === 'day' ? t.date === detail.value : t.cat === detail.value))
        .sort((a, b) => b.date.localeCompare(a.date) || a.amount - b.amount)
    : [];

  return (
    <>
      <h1>Raha</h1>
      <GoalList category="raha" />

      <section className="panel">
        <div className="row wrap">
          <label className="btn primary">Lataa tiliote (CSV)<input type="file" accept=".csv" multiple hidden onChange={onFiles} /></label>
          <select value={activeMonth} onChange={(e) => { setMonth(e.target.value); setDetail(null); }}>
            <option value="all">Kaikki kuukaudet</option>
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <span className="spacer" />
          <button onClick={exportSettings}>Vie asetukset</button>
          <label className="btn">Tuo asetukset<input type="file" accept=".json" hidden onChange={importSettings} /></label>
          <button className="danger" onClick={() => confirm('Poistetaanko kaikki tapahtumat? Säännöt ja budjetit säilyvät.') && (setTxs([]), setDetail(null), setStatus({ msg: 'Data tyhjennetty.' }))}>Tyhjennä data</button>
        </div>
        <p className="muted">Nordean tiliote (CSV) luetaan vain tässä selaimessa. Mitään ei lähetetä minnekään.</p>
        {status && <p className={status.err ? 'err' : 'ok'}>{status.msg}</p>}
      </section>

      {txs.length === 0 ? (
        <div className="panel empty">Ei vielä dataa. Lataa Nordean tiliote (CSV) yltä.</div>
      ) : (
        <>
          <div className="cards">
            <Stat label="Kulut" value={eur(spent)} />
            <Stat label="Tulot" value={eur(income)} />
            <Stat label={`Budjetti${nMonths > 1 ? ` (${nMonths} kk)` : ''}`} value={totalBudget ? eur(totalBudget) : '–'}
              sub={totalBudget ? (spent <= totalBudget ? `Jäljellä ${eur(totalBudget - spent)}` : `Yli ${eur(spent - totalBudget)}`) : 'Aseta budjetit taulukossa'} bad={!!totalBudget && spent > totalBudget} />
            <Stat label="Omat siirrot (ei kuluja)" value={eur(transfers)} />
            <Stat label="Luokittelemattomia" value={`${uncat.length} kpl`} sub={eur(-uncat.reduce((s, t) => s + t.amount, 0))} />
          </div>

          <div className="two">
            <div>
              <section className="panel">
                <h2>Kulut päivittäin</h2>
                <div style={{ height: 320 }}>
                  <ResponsiveContainer>
                    <BarChart data={chartData} onClick={(s) => { const d = s?.activeLabel; if (d) setDetail({ type: 'day', value: String(d) }); }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip formatter={(v: number) => eur(v)} />
                      <Legend />
                      {chartCats.map((c, i) => <Bar key={c} dataKey={c} stackId="a" fill={PALETTE[i % PALETTE.length]} />)}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="muted">Klikkaa päivää nähdäksesi tapahtumat.</p>
              </section>

              <section className="panel">
                <h2>Kategoriat ja budjetit{nMonths > 1 && <span className="muted"> (budjetti × {nMonths} kk)</span>}</h2>
                <table>
                  <thead><tr><th>Kategoria</th><th className="n">Kulut</th><th className="n">Budjetti / kk</th><th>Toteuma</th></tr></thead>
                  <tbody>
                    {cats.map(([c, v]) => {
                      const b = (Number(budgets[c]) || 0) * nMonths;
                      return (
                        <tr key={c} className="click" onClick={() => setDetail({ type: 'cat', value: c })}>
                          <td>{c}</td>
                          <td className="n">{eur(v)}</td>
                          <td className="n" onClick={(e) => e.stopPropagation()}>
                            <input className="budget" type="number" min={0} step={10} defaultValue={budgets[c] ?? ''} placeholder="–" key={c + (budgets[c] ?? '')}
                              onBlur={(e) => { const n = Number(e.target.value); const next = { ...budgets }; if (n > 0) next[c] = n; else delete next[c]; setBudgets(next); }} />
                          </td>
                          <td>{b > 0 && <><div className="meter"><i className={v > b ? 'over' : ''} style={{ width: `${Math.min(100, (v / b) * 100)}%` }} /></div><span className="muted">{Math.round((v / b) * 100)} %</span></>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </div>

            <div>
              <section className="panel">
                <h2>Luokittelemattomat saajat <span className="pill">{unassigned.length}</span></h2>
                {unassigned.length === 0 ? <p className="muted">Kaikki kulut on luokiteltu.</p> : (
                  <>
                    <table><tbody>
                      {unassigned.map(([name, o]) => (
                        <tr key={name}>
                          <td>{name}<div className="muted">{o.n} kpl · {eur(o.sum)}</div></td>
                          <td style={{ width: 150 }}>
                            <select value="" onChange={(e) => assign(name, e.target.value)}>
                              <option value="">Valitse…</option>
                              {allCats.map((c) => <option key={c}>{c}</option>)}
                              <option value="Siirrot">Siirto (ei kulu)</option>
                              <option value="__new">+ Uusi kategoria…</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody></table>
                    <p className="muted">Valinta tallentuu säännöksi, ja sama saaja luokittuu jatkossa itsestään.</p>
                  </>
                )}
              </section>

              <section className="panel">
                <h2>{detail ? <>{detail.value} <span className="muted">· {eur(-detailRows.filter((t) => isSpend(t.cat)).reduce((s, t) => s + t.amount, 0))}</span></> : 'Tapahtumat'}</h2>
                {!detail ? <p className="muted">Valitse päivä kaaviosta tai kategoria taulukosta.</p> : (
                  <table><tbody>
                    {detailRows.map((t) => (
                      <tr key={t.key}>
                        <td>{detail.type === 'cat' && `${t.date.slice(5)} `}{t.name}<div className="muted">{detail.type === 'day' && t.cat}{t.msg && ` ${t.msg}`}</div></td>
                        <td className={`n ${t.amount > 0 ? 'err' : ''}`}>{eur(t.amount)}</td>
                      </tr>
                    ))}
                    {detailRows.length === 0 && <tr><td className="muted">Ei tapahtumia.</td></tr>}
                  </tbody></table>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Stat({ label, value, sub, bad }: { label: string; value: string; sub?: string; bad?: boolean }) {
  return (
    <div className="card">
      <div className="muted">{label}</div>
      <div className="big">{value}</div>
      {sub && <div className={bad ? 'err' : 'muted'}>{sub}</div>}
    </div>
  );
}
