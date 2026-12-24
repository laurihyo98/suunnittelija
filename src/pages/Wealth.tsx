import { Fragment, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useData } from '../data';
import { useTheme } from '../theme';
import { uid } from '../lib/storage';
import { today } from '../lib/dates';
import { budgetSummary, eur } from '../lib/money';
import {
  ACCOUNT_TYPES, goalStatus, isLiability, latestEntry, netWorthSeries, totalsAt, typeLabel, upsertBalance, visibleAccounts,
  type AccountType,
} from '../lib/wealth';

export default function Wealth() {
  const { theme } = useTheme();
  const { accounts: allAccounts, setAccounts, balances, setBalances, showDebts, setShowDebts, savingsGoals, setSavingsGoals, budgets, groups } = useData();
  const accounts = visibleAccounts(allAccounts, showDebts);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('saasto');
  const [initial, setInitial] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gDeadline, setGDeadline] = useState('');
  const [gAccount, setGAccount] = useState('');
  const [gManual, setGManual] = useState('');

  const now = totalsAt(accounts, balances);
  const series = netWorthSeries(accounts, balances);
  const prev = series.length > 1 ? series[series.length - 2] : null;
  const change = prev ? now.net - prev.net : null;

  function addAccount(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const id = uid();
    setAccounts((as) => [...as, { id, name: n, type }]);
    const v = Number(initial.replace(',', '.'));
    if (initial.trim() !== '' && Number.isFinite(v) && v >= 0) setBalances((bs) => upsertBalance(bs, id, today(), v));
    setName(''); setInitial('');
  }

  function saveBalance(id: string) {
    const v = Number((drafts[id] ?? '').replace(',', '.'));
    if ((drafts[id] ?? '').trim() === '' || !Number.isFinite(v) || v < 0) return;
    setBalances((bs) => upsertBalance(bs, id, today(), v));
    setDrafts((d) => { const n = { ...d }; delete n[id]; return n; });
  }

  const statuses = savingsGoals.map((g) => ({ g, s: goalStatus(g, balances, today()) }));
  const neededTotal = statuses.reduce((t, x) => t + x.s.perMonth, 0);
  const plannedSavings = budgetSummary(budgets, groups, [], 0).savings;

  function addGoal(e: React.FormEvent) {
    e.preventDefault();
    const target = Number(gTarget.replace(',', '.'));
    const manual = Number(gManual.replace(',', '.')) || 0;
    if (!gName.trim() || !Number.isFinite(target) || target <= 0 || !gDeadline) return;
    setSavingsGoals((gs) => [...gs, { id: uid(), name: gName.trim(), target, deadline: gDeadline, accountId: gAccount, manual: gAccount ? 0 : manual }]);
    setGName(''); setGTarget(''); setGDeadline(''); setGAccount(''); setGManual('');
  }

  function removeAccount(id: string, label: string) {
    if (!confirm(`Poistetaanko "${label}" ja sen saldohistoria?`)) return;
    setAccounts((as) => as.filter((a) => a.id !== id));
    setBalances((bs) => bs.filter((b) => b.accountId !== id));
    if (open === id) setOpen(null);
  }

  const assetAccounts = allAccounts.filter((a) => !isLiability(a.type));
  const typeGroups = ACCOUNT_TYPES.map((t) => ({ t, items: accounts.filter((a) => a.type === t.id) })).filter((g) => g.items.length);

  return (
    <>
      <section className="panel" style={{ margin: '12px 0' }}>
        <label className="toggle">
          <input type="checkbox" checked={showDebts} onChange={(e) => setShowDebts(e.target.checked)} />
          Näytä velat ja laskennassa mukana
        </label>
        <p className="muted" style={{ margin: '4px 0 0' }}>Kun valinta on pois, lainat piilotetaan eikä niitä vähennetä varallisuudesta. Tiedot säilyvät, ja ne tulevat takaisin kun kytket valinnan päälle.</p>
      </section>

      <div className="cards">
        <div className="card"><div className="muted">{showDebts ? 'Nettovarallisuus' : 'Varallisuus'}</div><div className="big">{eur(now.net)}</div>
          {change !== null && <div className={change >= 0 ? 'ok' : 'err'}>{change >= 0 ? '+' : ''}{eur(change)} edelliseen kirjaukseen</div>}
        </div>
        <div className="card"><div className="muted">Varat</div><div className="big">{eur(now.assets)}</div></div>
        {showDebts && <div className="card"><div className="muted">Velat</div><div className="big">{eur(now.debts)}</div></div>}
      </div>

      {series.length > 1 && (
        <section className="panel">
          <h2>Kehitys</h2>
          <div style={{ height: 280 }}>
            <ResponsiveContainer>
              <LineChart data={series}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: number) => eur(v)} />
                <Legend />
                <Line type="monotone" dataKey="net" name={showDebts ? 'Netto' : 'Varallisuus'} stroke={theme.chart.net} strokeWidth={2} dot />
                {showDebts && <Line type="monotone" dataKey="assets" name="Varat" stroke={theme.chart.assets} dot={false} />}
                {showDebts && <Line type="monotone" dataKey="debts" name="Velat" stroke={theme.chart.debts} dot={false} />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="panel">
        <h2>Tilit ja omaisuus</h2>
        {accounts.length === 0 && <p className="muted">Lisää ensimmäinen kohde alta, esimerkiksi käyttötili, säästöt, sijoitukset tai laina. Päivitä saldot esimerkiksi kerran kuussa, niin kehityskäyrä alkaa muodostua.</p>}
        {typeGroups.map(({ t, items }) => (
          <div key={t.id}>
            <div className="muted slot-name" style={{ marginTop: 10 }}>{t.label}</div>
            <table><tbody>
              {items.map((a) => {
                const e = latestEntry(balances, a.id);
                const history = balances.filter((b) => b.accountId === a.id).sort((x, y) => y.date.localeCompare(x.date));
                return (
                  <Fragment key={a.id}>
                    <tr>
                      <td>
                        <button className="link" onClick={() => setOpen(open === a.id ? null : a.id)} aria-label={`Historia: ${a.name}`}>{open === a.id ? '▾' : '▸'}</button>
                        {a.name}
                        <div className="muted">{e ? `päivitetty ${e.date}` : 'ei saldoa'}</div>
                      </td>
                      <td className="n">{e ? (isLiability(a.type) ? '−' : '') + eur(e.value) : '–'}</td>
                      <td style={{ width: 200 }}>
                        <div className="row" style={{ marginTop: 0 }}>
                          <input className="acct-val" inputMode="decimal" placeholder="Uusi saldo" aria-label={`Uusi saldo: ${a.name}`}
                            value={drafts[a.id] ?? ''} onChange={(ev) => setDrafts({ ...drafts, [a.id]: ev.target.value })}
                            onKeyDown={(ev) => ev.key === 'Enter' && saveBalance(a.id)} />
                          <button onClick={() => saveBalance(a.id)} aria-label={`Tallenna saldo: ${a.name}`}>OK</button>
                        </div>
                      </td>
                      <td style={{ width: 60 }}><button className="link danger" onClick={() => removeAccount(a.id, a.name)} aria-label={`Poista: ${a.name}`}>Poista</button></td>
                    </tr>
                    {open === a.id && (
                      <tr><td colSpan={4}>
                        {history.length === 0 ? <span className="muted">Ei kirjauksia.</span> : history.map((b) => (
                          <div className="hist" key={b.date}>
                            <span className="muted">{b.date}</span><span>{eur(b.value)}</span>
                            <button className="link danger" onClick={() => setBalances((bs) => bs.filter((x) => !(x.accountId === b.accountId && x.date === b.date)))} aria-label={`Poista kirjaus ${b.date}`}>×</button>
                          </div>
                        ))}
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody></table>
          </div>
        ))}
        <form className="row wrap" style={{ marginTop: 14 }} onSubmit={addAccount}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nimi, esim. Säästötili" aria-label="Tilin nimi" />
          <select value={type} onChange={(e) => setType(e.target.value as AccountType)} aria-label="Tyyppi">
            {ACCOUNT_TYPES.filter((t) => showDebts || !t.liability).map((t) => <option key={t.id} value={t.id}>{typeLabel(t.id)}</option>)}
          </select>
          <input className="acct-val" inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} placeholder="Saldo nyt" aria-label="Alkusaldo" />
          <button className="primary" type="submit">Lisää</button>
        </form>
        <p className="muted">Velan kohdalla syötä velan määrä positiivisena lukuna. Saldot ovat käsin päivitettäviä, eikä niitä haeta pankista.</p>
      </section>

      <section className="panel">
        <h2>Säästötavoitteet</h2>
        {statuses.length === 0 && <p className="muted">Aseta tavoite ja takaraja, niin lasketaan, paljonko sinun pitää säästää kuukaudessa.</p>}
        {statuses.map(({ g, s }) => (
          <div className="goal" key={g.id}>
            <div className="goal-head">
              <strong>{g.name}</strong>
              <span className="spacer" />
              <span className="muted">{eur(s.current)} / {eur(g.target)} · {g.deadline}</span>
              <button className="link danger" aria-label={`Poista tavoite: ${g.name}`} onClick={() => confirm(`Poistetaanko tavoite "${g.name}"?`) && setSavingsGoals((gs) => gs.filter((x) => x.id !== g.id))}>Poista</button>
            </div>
            <div className="meter"><i style={{ width: `${s.progress * 100}%` }} /></div>
            <div className={s.overdue ? 'err' : s.done ? 'ok' : 'muted'}>
              {s.done ? 'Tavoite saavutettu' : s.overdue ? `Takaraja on mennyt, vielä puuttuu ${eur(s.remaining)}` : `Säästä ${eur(s.perMonth)} / kk (${s.months < 1 ? 'alle kuukausi' : `${s.months} kk`} jäljellä, puuttuu ${eur(s.remaining)})`}
            </div>
            {!g.accountId && !s.done && (
              <div className="row small" style={{ marginTop: 6 }}>
                <span className="muted">Nykysaldo käsin:</span>
                <input className="acct-val" inputMode="decimal" aria-label={`Nykysaldo: ${g.name}`} key={g.id + g.manual} defaultValue={g.manual}
                  onBlur={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v) && v >= 0) setSavingsGoals((gs) => gs.map((x) => (x.id === g.id ? { ...x, manual: v } : x))); }} />
              </div>
            )}
          </div>
        ))}
        {statuses.some((x) => !x.s.done && !x.s.overdue) && (
          <p className={neededTotal > plannedSavings ? 'err' : 'ok'}>
            Tavoitteisiin tarvitaan yhteensä {eur(neededTotal)} / kk. Budjetissa säästöä on {eur(plannedSavings)} / jakso{neededTotal > plannedSavings ? `, eli ${eur(neededTotal - plannedSavings)} liian vähän` : ', joten budjetti riittää'}.
          </p>
        )}
        <form className="row wrap" style={{ marginTop: 12 }} onSubmit={addGoal}>
          <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Tavoite, esim. Puskuri" aria-label="Tavoitteen nimi" />
          <input className="acct-val" inputMode="decimal" value={gTarget} onChange={(e) => setGTarget(e.target.value)} placeholder="Tavoite €" aria-label="Tavoitesumma" />
          <input type="date" value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} aria-label="Takaraja" />
          <select value={gAccount} onChange={(e) => setGAccount(e.target.value)} aria-label="Tili tavoitteelle">
            <option value="">Syötän saldon itse</option>
            {assetAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {!gAccount && <input className="acct-val" inputMode="decimal" value={gManual} onChange={(e) => setGManual(e.target.value)} placeholder="Nyt €" aria-label="Nykysaldo alussa" />}
          <button className="primary" type="submit">Lisää</button>
        </form>
      </section>
    </>
  );
}
