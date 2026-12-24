import { Link } from 'react-router-dom';
import { goalProgress, useData } from '../data';
import GoalList from '../components/GoalList';
import { LifeWheel, Ring, WeeksStrip, type WheelItem } from '../components/Charts';
import { iso, today, weekDays, WEEKDAY_LABELS } from '../lib/dates';
import { readJSON } from '../lib/storage';
import { MONEY_KEYS, budgetSummary, eur, monthSummary, periodStart, type Budgets, type Rules, type Tx } from '../lib/money';
import { totalsAt, visibleAccounts } from '../lib/wealth';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function greeting(h: number) {
  if (h < 5) return 'Hyvää yötä';
  if (h < 11) return 'Hyvää huomenta';
  if (h < 17) return 'Hyvää päivää';
  return 'Hyvää iltaa';
}

export default function Home() {
  const { goals, habits, categories, tasks, energy, payday, overrides, groups, budgets, accounts, balances, showDebts } = useData();
  const now = new Date();
  const week = weekDays();
  const t = today();

  // Vuosi
  const y = now.getFullYear();
  const dayOfYear = Math.floor((now.getTime() - new Date(y, 0, 1).getTime()) / 86400000);
  const daysInYear = Math.round((new Date(y + 1, 0, 1).getTime() - new Date(y, 0, 1).getTime()) / 86400000);
  const weekIdx = Math.min(51, Math.floor(dayOfYear / 7));
  const weeksLeft = Math.max(0, Math.ceil((daysInYear - dayOfYear - 1) / 7));

  // Viikon tehtävät
  const perDay = week.map((d) => ({ total: tasks.filter((x) => x.date === d).length, done: tasks.filter((x) => x.date === d && x.done).length }));
  const weekTotal = perDay.reduce((s, d) => s + d.total, 0);
  const weekDone = perDay.reduce((s, d) => s + d.done, 0);
  const maxDay = Math.max(1, ...perDay.map((d) => d.total));
  const todayTasks = perDay[week.indexOf(t)] ?? { total: 0, done: 0 };
  const habitsToday = habits.filter((h) => h.done.includes(t)).length;

  // Tavat
  const weekCount = (h: (typeof habits)[number]) => week.filter((d) => h.done.includes(d)).length;

  // Energia
  const energyVals = week.map((d) => energy[d] ?? 0);
  const energyAvg = avg(energyVals.filter((v) => v > 0));

  // Elämän tasapaino
  const wheel: WheelItem[] = categories.map((c) => {
    const gs = goals.filter((g) => g.category === c.id);
    const hs = habits.filter((h) => h.category === c.id);
    const parts: number[] = [];
    if (gs.length) parts.push(avg(gs.map(goalProgress)));
    if (hs.length) parts.push(avg(hs.map((h) => Math.min(1, weekCount(h) / h.weeklyTarget))));
    return { label: c.name, color: c.color, score: parts.length ? avg(parts) : null };
  });

  // Tavoitteet
  const topGoals = [...goals].sort((a, b) => goalProgress(b) - goalProgress(a)).slice(0, 4);

  // Raha
  const period = periodStart(iso(now), payday);
  const money = monthSummary(readJSON<Tx[]>(MONEY_KEYS.tx, []), readJSON<Rules>(MONEY_KEYS.rules, {}), readJSON<Budgets>(MONEY_KEYS.budgets, {}), period, payday, overrides);
  const expenseBudget = budgetSummary(budgets, groups, [], 0).expenses;
  const shown = visibleAccounts(accounts, showDebts);
  const wealth = totalsAt(shown, balances);

  return (
    <>
      <div className="dash">
        <section className="tile span4 hero">
          <div>
            <h1>{greeting(now.getHours())}</h1>
            <p className="muted" style={{ fontSize: 15 }}>
              {todayTasks.total ? `Tänään ${todayTasks.done}/${todayTasks.total} tehtävää tehty` : 'Tälle päivälle ei ole vielä tehtäviä'}
              {habits.length > 0 && `, ${habitsToday}/${habits.length} tapaa merkitty`}.{' '}
              <Link to="/paiva" className="tile-link" style={{ marginTop: 0 }}>Avaa päivä</Link>
            </p>
          </div>
          <div className="hero-year">
            <div className="muted">{Math.round((dayOfYear / daysInYear) * 100)} % vuodesta takana, {weeksLeft} {weeksLeft === 1 ? 'viikko' : 'viikkoa'} jäljellä</div>
            <WeeksStrip current={weekIdx} />
          </div>
        </section>

        <section className="tile">
          <h3>Viikon tehtävät</h3>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
            <Ring value={weekTotal ? weekDone / weekTotal : 0} label={`Viikon tehtävät ${weekDone}/${weekTotal}`} />
            <div><div className="num">{weekDone}<span className="muted"> / {weekTotal}</span></div><div className="muted">tehty</div></div>
          </div>
          <div className="bars" aria-hidden="true">
            {perDay.map((d, i) => (
              <div key={i}>
                <div className={`col-bar ${d.total && d.done === d.total ? 'on' : ''}`} style={{ height: `${(d.total / maxDay) * 100}%`, opacity: d.total ? 1 : 0.4 }} />
                <span className={week[i] === t ? 'today' : ''}>{WEEKDAY_LABELS[i]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="tile">
          <h3>Tavat tällä viikolla</h3>
          {habits.length === 0 && <p className="muted">Lisää tapoja kategoriasivuilla.</p>}
          {habits.slice(0, 6).map((h) => (
            <div className="mini-habit" key={h.id}>
              <span>{h.title}</span>
              <span className="dots" title={`${weekCount(h)}/${h.weeklyTarget}`}>
                {Array.from({ length: h.weeklyTarget }, (_, i) => <i key={i} className={i < weekCount(h) ? 'on' : ''} />)}
              </span>
            </div>
          ))}
          {habits.length > 6 && <p className="muted">+ {habits.length - 6} muuta</p>}
        </section>

        <section className="tile span2 row2">
          <h3>Elämän tasapaino</h3>
          <LifeWheel items={wheel} />
          <p className="muted" style={{ margin: '6px 0 0' }}>Kunkin alueen terä kasvaa tavoitteiden ja tapojen edistymisen mukaan. <Link to="/kategoriat" className="tile-link" style={{ marginTop: 0 }}>Muokkaa alueita</Link></p>
        </section>

        <section className="tile">
          <h3>Energia</h3>
          <div className="num">{energyAvg ? energyAvg.toFixed(1).replace('.', ',') : '–'}<span className="muted"> / 5</span></div>
          <div className="muted" style={{ marginBottom: 12 }}>viikon keskiarvo</div>
          <div className="bars" aria-hidden="true">
            {energyVals.map((v, i) => (
              <div key={i}>
                <div className={`col-bar ${v ? 'on' : ''}`} style={{ height: `${(v / 5) * 100}%` }} />
                <span className={week[i] === t ? 'today' : ''}>{WEEKDAY_LABELS[i]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="tile">
          <h3>Tavoitteet</h3>
          {topGoals.length === 0 && <p className="muted">Ei vielä tavoitteita.</p>}
          {topGoals.map((g) => (
            <div key={g.id} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}>
                <span>{g.title}</span><span className="muted">{Math.round(goalProgress(g) * 100)} %</span>
              </div>
              <div className="meter"><i style={{ width: `${goalProgress(g) * 100}%`, background: categories.find((c) => c.id === g.category)?.color }} /></div>
            </div>
          ))}
        </section>

        <section className="tile span4" style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ minWidth: 220, flex: 1 }}>
            <h3>Kulut tässä jaksossa</h3>
            <div className="num">{eur(money.spent)}</div>
            {expenseBudget > 0 ? (
              <>
                <div className="meter" style={{ maxWidth: 360 }}><i className={money.spent > expenseBudget ? 'over' : ''} style={{ width: `${Math.min(100, (money.spent / expenseBudget) * 100)}%` }} /></div>
                <div className="muted">budjetti {eur(expenseBudget)}</div>
              </>
            ) : <div className="muted">Aseta budjetti Raha-sivulla</div>}
          </div>
          {shown.length > 0 && (
            <div>
              <h3>{showDebts ? 'Nettovarallisuus' : 'Varallisuus'}</h3>
              <div className="num">{eur(wealth.net)}</div>
            </div>
          )}
          <Link to="/raha" className="tile-link">Avaa Raha</Link>
        </section>
      </div>

      <GoalList showCategory />
    </>
  );
}
