import { Link } from 'react-router-dom';
import { MONEY_ID } from '../types';
import { goalProgress, useData } from '../data';
import GoalList from '../components/GoalList';
import { iso, weekDays } from '../lib/dates';
import { readJSON } from '../lib/storage';
import { totalsAt, visibleAccounts } from '../lib/wealth';
import { MONEY_KEYS, eur, monthSummary, periodStart, type Budgets, type Rules, type Tx } from '../lib/money';

export default function Home() {
  const { goals, habits, categories, tasks, payday, overrides, accounts, balances, showDebts } = useData();
  const shown = visibleAccounts(accounts, showDebts);
  const wealth = totalsAt(shown, balances);
  const todays = tasks.filter((t) => t.date === iso(new Date()));
  const days = weekDays();
  const period = periodStart(iso(new Date()), payday);
  const money = monthSummary(readJSON<Tx[]>(MONEY_KEYS.tx, []), readJSON<Rules>(MONEY_KEYS.rules, {}), readJSON<Budgets>(MONEY_KEYS.budgets, {}), period, payday, overrides);
  const raw = new Date().toLocaleDateString('fi-FI', { weekday: 'long', day: 'numeric', month: 'long' });
  const date = raw.charAt(0).toUpperCase() + raw.slice(1);

  return (
    <>
      <h1>Yleisnäkymä</h1>
      <p className="muted">{date} · <Link to="/paiva" style={{ textDecoration: 'underline' }}>Tänään: {todays.filter((t) => t.done).length}/{todays.length} tehtävää</Link></p>
      <div className="cards">
        {categories.map((c) => {
          const gs = goals.filter((g) => g.category === c.id);
          const avg = gs.length ? gs.reduce((s, g) => s + goalProgress(g), 0) / gs.length : 0;
          const hs = habits.filter((h) => h.category === c.id);
          const habitDone = hs.reduce((s, h) => s + Math.min(h.weeklyTarget, days.filter((d) => h.done.includes(d)).length), 0);
          const habitGoal = hs.reduce((s, h) => s + h.weeklyTarget, 0);
          return (
            <Link to={`/${c.id}`} className="card" key={c.id} style={{ borderTop: `4px solid ${c.color}` }}>
              <div className="muted">{c.name}</div>
              <div className="big">{Math.round(avg * 100)} %</div>
              <div className="meter"><i style={{ width: `${avg * 100}%`, background: c.color }} /></div>
              <div className="muted">{gs.length} tavoitetta{hs.length ? ` · tavat ${habitDone}/${habitGoal} tällä viikolla` : ''}</div>
              {c.id === MONEY_ID && (
                <div className="muted" style={{ marginTop: 6 }}>
                  Kulut {eur(money.spent)}{money.budget ? ` / budjetti ${eur(money.budget)}` : ' tässä kuussa'}
                  {shown.length > 0 && <div>{showDebts ? 'Nettovarallisuus' : 'Varallisuus'} {eur(wealth.net)}</div>}
                </div>
              )}
            </Link>
          );
        })}
      </div>
      <GoalList showCategory />
      <p className="muted"><Link to="/kategoriat" style={{ textDecoration: 'underline' }}>Muokkaa kategorioita</Link></p>
    </>
  );
}
