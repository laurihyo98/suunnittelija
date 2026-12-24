import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import GoalList from '../components/GoalList';
import Wealth from './Wealth';
import Budget from './Budget';
import Subscriptions from './Subscriptions';
import { useLocalStorage } from '../lib/storage';
import { daysBetween, today } from '../lib/dates';
import { useData } from '../data';
import {
  MONEY_KEYS, UNCAT, budgetSummary, categorizeAll, eur, isSpend, knownCategories, parseNordea, periodEnd, periodLabel, periodStart,
  type Tx,
} from '../lib/money';

const PALETTE = ['#3b5b4a', '#c2703d', '#5b7fa6', '#b4442f', '#8a6bb0', '#d4a73c', '#4a9a9a', '#7a7a7a', '#a0507a', '#6b9a3b', '#c28f8f', '#3d5a80'];
type Detail = { type: 'day' | 'cat' | 'payee'; value: string } | null;
type Scope = 'payee' | 'tx';

function Spending() {
  const [txs, setTxs] = useLocalStorage<Tx[]>(MONEY_KEYS.tx, []);
  const { rules, setRules, budgets, setBudgets, overrides, setOverrides, payday, setPayday, groups } = useData();
  const [period, setPeriod] = useState('all');
  const [detail, setDetail] = useState<Detail>(null);
  const [scope, setScope] = useState<Scope>('payee');
  const [payeeAll, setPayeeAll] = useState(false);
  const detailRef = useRef<HTMLElement | null>(null);
  const [status, setStatus] = useState<{ msg: string; err?: boolean } | null>(null);

  const periods = useMemo(() => [...new Set(txs.map((t) => periodStart(t.date, payday)))].sort().reverse(), [txs, payday]);
  const active = period !== 'all' && !periods.includes(period) ? 'all' : period;
  const nPeriods = active === 'all' ? Math.max(1, periods.length) : 1;

  const view = useMemo(
    () => categorizeAll(txs, rules, overrides).filter((t) => active === 'all' || periodStart(t.date, payday) === active),
    [txs, rules, overrides, active, payday],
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
  // Säästöryhmä ei ole kulua, joten sitä ei verrata toteutuneisiin kuluihin
  const totalBudget = budgetSummary(budgets, groups, [], 0).expenses * nPeriods;
  const currentPeriod = periodStart(today(), payday);
  const daysLeft = active === currentPeriod ? daysBetween(today(), periodEnd(active, payday)) + 1 : 0;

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

  const allCats = useMemo(() => knownCategories(rules, overrides, budgets), [rules, overrides, budgets]);

  const catOptions = (current?: string) => (
    <>
      {current && !allCats.includes(current) && current !== 'Tulot' && current !== 'Siirrot' && <option value={current}>{current}</option>}
      {allCats.map((c) => <option key={c} value={c}>{c}</option>)}
      <option value="Siirrot">Siirto (ei kulu)</option>
      <option value="Tulot">Tulo</option>
      <option value="__new">+ Uusi kategoria…</option>
    </>
  );

  function resolveCategory(value: string): string | null {
    if (value !== '__new') return value;
    const c = (prompt('Uuden kategorian nimi:') || '').trim();
    return c || null;
  }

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

  /** Luokittelemattoman saajan valinta tallentuu aina säännöksi */
  function assignPayee(name: string, value: string) {
    const cat = resolveCategory(value);
    if (!cat) return;
    setRules({ ...rules, [name.toLowerCase()]: cat });
  }

  /** Yksittäisen tapahtuman muutos: koko saajalle tai vain tälle tapahtumalle */
  function reassign(t: Tx, value: string) {
    const cat = resolveCategory(value);
    if (!cat) return;
    if (scope === 'payee') {
      setRules({ ...rules, [t.name.toLowerCase()]: cat });
      // saajakohtainen sääntö korvaa saman saajan aiemmat yksittäiset ohitukset
      const next = { ...overrides };
      let changed = false;
      for (const x of txs) if (x.name === t.name && next[x.key]) { delete next[x.key]; changed = true; }
      if (changed) setOverrides(next);
    } else {
      setOverrides({ ...overrides, [t.key]: cat });
    }
  }

  const userRules = Object.entries(rules).sort((a, b) => a[0].localeCompare(b[0], 'fi'));
  const overrideRows = Object.keys(overrides).map((k) => txs.find((t) => t.key === k)).filter((t): t is Tx => !!t);

  function exportSettings() {
    const blob = new Blob([JSON.stringify({ rules, budgets, overrides, payday }, null, 2)], { type: 'application/json' });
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
      if (j.overrides) setOverrides(j.overrides);
      if (typeof j.payday === 'number') setPayday(j.payday);
      setStatus({ msg: 'Asetukset tuotu.' });
    } catch { setStatus({ msg: 'Asetustiedostoa ei voitu lukea.', err: true }); }
  }

  const openPayee = (name: string) => { setDetail({ type: 'payee', value: name }); setPayeeAll(false); };
  const detailRows = detail
    ? (detail.type === 'payee'
        ? categorizeAll(txs, rules, overrides).filter((t) => t.name.toLowerCase() === detail.value.toLowerCase() && (payeeAll || active === 'all' || periodStart(t.date, payday) === active))
        : view.filter((t) => (detail.type === 'day' ? t.date === detail.value : t.cat === detail.value))
      ).sort((a, b) => b.date.localeCompare(a.date) || a.amount - b.amount)
    : [];
  const payeeCats = detail?.type === 'payee' ? [...new Set(detailRows.map((t) => t.cat))] : [];
  const payeeSum = detailRows.reduce((s, t) => s + t.amount, 0);

  useEffect(() => { if (detail) detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [detail]);

  return (
    <>
      <section className="panel">
        <div className="row wrap">
          <label className="btn primary">Lataa tiliote (CSV)<input type="file" accept=".csv" multiple hidden onChange={onFiles} /></label>
          <select value={active} onChange={(e) => { setPeriod(e.target.value); setDetail(null); }} aria-label="Jakso">
            <option value="all">Kaikki jaksot</option>
            {periods.map((p) => <option key={p} value={p}>{periodLabel(p, payday)}</option>)}
          </select>
          <label className="payday">Palkkapäivä
            <input type="number" min={1} max={31} value={payday} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= 31) setPayday(n); }} aria-label="Palkkapäivä" />
          </label>
          <span className="spacer" />
          <button onClick={exportSettings}>Vie asetukset</button>
          <label className="btn">Tuo asetukset<input type="file" accept=".json" hidden onChange={importSettings} /></label>
          <button className="danger" onClick={() => confirm('Poistetaanko kaikki tapahtumat? Säännöt ja budjetit säilyvät.') && (setTxs([]), setDetail(null), setStatus({ msg: 'Data tyhjennetty.' }))}>Tyhjennä data</button>
        </div>
        <p className="muted">
          {payday <= 1 ? 'Jaksot ovat kalenterikuukausia.' : `Jakso alkaa palkkapäivänä (${payday}.). Jos päivä osuu viikonloppuun, se siirtyy edelliseen perjantaihin.`}
          {' '}Nordean tiliote luetaan vain tässä selaimessa.
        </p>
        {status && <p className={status.err ? 'err' : 'ok'}>{status.msg}</p>}
      </section>

      {txs.length === 0 ? (
        <div className="panel empty">Ei vielä dataa. Lataa Nordean tiliote (CSV) yltä.</div>
      ) : (
        <>
          <div className="cards">
            <Stat label="Kulut" value={eur(spent)} />
            <Stat label="Tulot" value={eur(income)} />
            <Stat label={`Budjetti${nPeriods > 1 ? ` (${nPeriods} jaksoa)` : ''}`} value={totalBudget ? eur(totalBudget) : '–'}
              sub={totalBudget ? (spent <= totalBudget ? `Jäljellä ${eur(totalBudget - spent)}` : `Yli ${eur(spent - totalBudget)}`) : 'Aseta budjetit taulukossa'} bad={!!totalBudget && spent > totalBudget} />
            {daysLeft > 0 && totalBudget > 0 && (
              <Stat label="Päivässä jäljellä" value={spent < totalBudget ? eur((totalBudget - spent) / daysLeft) : 'Ylitetty'}
                sub={`${daysLeft} pv jäljellä jaksossa`} bad={spent >= totalBudget} />
            )}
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
                <h2>Kategoriat ja budjetit{nPeriods > 1 && <span className="muted"> (budjetti × {nPeriods} jaksoa)</span>}</h2>
                <table>
                  <thead><tr><th>Kategoria</th><th className="n">Kulut</th><th className="n">Budjetti / jakso</th><th>Toteuma</th></tr></thead>
                  <tbody>
                    {cats.map(([c, v]) => {
                      const b = (Number(budgets[c]) || 0) * nPeriods;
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

              <section className="panel">
                <h2>Säännöt <span className="pill">{userRules.length}</span></h2>
                {userRules.length === 0 ? <p className="muted">Ei omia sääntöjä. Kun luokittelet saajan, siitä tulee sääntö tähän.</p> : (
                  <table><tbody>
                    {userRules.map(([name, cat]) => (
                      <tr key={name}>
                        <td><button className="link payee-link" onClick={() => openPayee(name)}>{name}</button></td>
                        <td style={{ width: 170 }}>
                          <select value={cat} aria-label={`Kategoria: ${name}`} onChange={(e) => { const c = resolveCategory(e.target.value); if (c) setRules({ ...rules, [name]: c }); }}>{catOptions(cat)}</select>
                        </td>
                        <td style={{ width: 60 }}><button className="link danger" onClick={() => { const n = { ...rules }; delete n[name]; setRules(n); }}>Poista</button></td>
                      </tr>
                    ))}
                  </tbody></table>
                )}
                {overrideRows.length > 0 && (
                  <>
                    <h2 style={{ marginTop: 16 }}>Yksittäiset muutokset <span className="pill">{overrideRows.length}</span></h2>
                    <table><tbody>
                      {overrideRows.map((t) => (
                        <tr key={t.key}>
                          <td>{t.date.slice(5)} {t.name}<div className="muted">{eur(t.amount)}</div></td>
                          <td style={{ width: 170 }}>
                            <select value={overrides[t.key]} aria-label={`Kategoria: ${t.name} ${t.date}`} onChange={(e) => { const c = resolveCategory(e.target.value); if (c) setOverrides({ ...overrides, [t.key]: c }); }}>{catOptions(overrides[t.key])}</select>
                          </td>
                          <td style={{ width: 60 }}><button className="link danger" onClick={() => { const n = { ...overrides }; delete n[t.key]; setOverrides(n); }}>Poista</button></td>
                        </tr>
                      ))}
                    </tbody></table>
                  </>
                )}
                <p className="muted">Oletussäännöt (esim. K-supermarket → Ruokakaupat) ovat koodissa. Oma sääntö voittaa aina oletuksen.</p>
              </section>
            </div>

            <div className="col">
              <section className="panel" ref={detailRef} style={{ order: detail ? -1 : 2 }}>
                <h2>
                  {detail?.type === 'payee'
                    ? <>{detail.value} <span className="muted">· {detailRows.length} kpl · {eur(-payeeSum)}</span></>
                    : detail ? <>{detail.value} <span className="muted">· {eur(-detailRows.filter((t) => isSpend(t.cat)).reduce((s, t) => s + t.amount, 0))}</span></> : 'Tapahtumat'}
                  {detail && <button className="link" style={{ float: 'right' }} onClick={() => setDetail(null)} aria-label="Sulje">Sulje ×</button>}
                </h2>
                {!detail ? <p className="muted">Valitse päivä kaaviosta, kategoria taulukosta tai saaja listasta.</p> : (
                  <>
                    {detail.type === 'payee' && (
                      <div className="payee-head">
                        <label className="payday">Luokittele saaja
                          <select value={payeeCats.length === 1 ? payeeCats[0] : ''} aria-label={`Luokittele saaja: ${detail.value}`} onChange={(e) => assignPayee(detail.value, e.target.value)}>
                            <option value="">{payeeCats.length > 1 ? 'Useita kategorioita' : 'Valitse…'}</option>
                            {catOptions(payeeCats.length === 1 ? payeeCats[0] : undefined)}
                          </select>
                        </label>
                        {active !== 'all' && (
                          <label className="toggle"><input type="checkbox" checked={payeeAll} onChange={(e) => setPayeeAll(e.target.checked)} /> Kaikilta jaksoilta</label>
                        )}
                      </div>
                    )}
                    <div className="scope" role="radiogroup" aria-label="Muutoksen laajuus">
                      <label><input type="radio" name="scope" checked={scope === 'payee'} onChange={() => setScope('payee')} /> Koko saajalle</label>
                      <label><input type="radio" name="scope" checked={scope === 'tx'} onChange={() => setScope('tx')} /> Vain tälle tapahtumalle</label>
                    </div>
                    <table><tbody>
                      {detailRows.map((t) => (
                        <tr key={t.key}>
                          <td>
                            {detail.type !== 'day' && <span className="muted">{t.date.slice(5)} </span>}
                            {detail.type === 'payee' ? t.name : <button className="link payee-link" onClick={() => openPayee(t.name)}>{t.name}</button>}
                            <div className="muted">{t.msg}</div>
                          </td>
                          <td className={`n ${t.amount > 0 ? 'err' : ''}`}>{eur(t.amount)}</td>
                          <td style={{ width: 130 }}>
                            <select value={t.cat} aria-label={`Kategoria: ${t.name} ${t.date}`} onChange={(e) => reassign(t, e.target.value)}>{catOptions(t.cat)}</select>
                          </td>
                        </tr>
                      ))}
                      {detailRows.length === 0 && <tr><td className="muted">Ei tapahtumia.</td></tr>}
                    </tbody></table>
                  </>
                )}
              </section>
              <section className="panel">
                <h2>Luokittelemattomat saajat <span className="pill">{unassigned.length}</span></h2>
                {unassigned.length === 0 ? <p className="muted">Kaikki kulut on luokiteltu.</p> : (
                  <>
                    <div className="scroll-list"><table><tbody>
                      {unassigned.map(([name, o]) => (
                        <tr key={name}>
                          <td><button className="link payee-link" onClick={() => openPayee(name)} aria-label={`Näytä maksut: ${name}`}>{name}</button><div className="muted">{o.n} kpl · {eur(o.sum)}</div></td>
                          <td style={{ width: 150 }}>
                            <select value="" aria-label={`Luokittele: ${name}`} onChange={(e) => assignPayee(name, e.target.value)}>
                              <option value="">Valitse…</option>
                              {catOptions()}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody></table></div>
                    <p className="muted">Klikkaa saajan nimeä nähdäksesi kaikki sen maksut. Valinta tallentuu säännöksi, ja sama saaja luokittuu jatkossa itsestään.</p>
                  </>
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

export default function Money() {
  const [tab, setTab] = useState<'kulut' | 'budjetti' | 'tilaukset' | 'varallisuus'>('kulut');
  return (
    <>
      <h1>Raha</h1>
      <GoalList category="raha" />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'kulut'} className={tab === 'kulut' ? 'on' : ''} onClick={() => setTab('kulut')}>Kulut</button>
        <button role="tab" aria-selected={tab === 'budjetti'} className={tab === 'budjetti' ? 'on' : ''} onClick={() => setTab('budjetti')}>Budjetti</button>
        <button role="tab" aria-selected={tab === 'tilaukset'} className={tab === 'tilaukset' ? 'on' : ''} onClick={() => setTab('tilaukset')}>Tilaukset</button>
        <button role="tab" aria-selected={tab === 'varallisuus'} className={tab === 'varallisuus' ? 'on' : ''} onClick={() => setTab('varallisuus')}>Varallisuus</button>
      </div>
      {tab === 'kulut' ? <Spending /> : tab === 'budjetti' ? <Budget /> : tab === 'tilaukset' ? <Subscriptions /> : <Wealth />}
    </>
  );
}
