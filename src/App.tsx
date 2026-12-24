import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { DataProvider } from './data';
import Home from './pages/Home';
import CategoryPage from './pages/CategoryPage';
import Money from './pages/Money';
import Account from './pages/Account';
import Categories from './pages/Categories';
import Today from './pages/Today';
import { useData } from './data';
import { ThemeProvider } from './theme';
import Icon from './components/Icon';

function Nav() {
  const { categories } = useData();
  return (
    <nav className="nav" aria-label="Päävalikko">
      <div className="brand" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
      </div>
      <NavLink to="/" end><Icon name="koti" /><span className="lbl">Koti</span></NavLink>
      <NavLink to="/paiva"><Icon name="tanaan" /><span className="lbl">Tänään</span></NavLink>
      {categories.map((c) => (
        <NavLink key={c.id} to={`/${c.id}`}>
          <Icon name={c.id} color={c.color} />
          <span className="lbl">{c.name}</span>
        </NavLink>
      ))}
      <NavLink to="/tili" className="nav-account"><Icon name="tili" /><span className="lbl">Tili</span><SyncDot /></NavLink>
    </nav>
  );
}

function SyncDot() {
  const { sync } = useData();
  const color = { ok: 'var(--ok)', syncing: 'var(--accent)', error: 'var(--bad)' }[sync.status as string];
  return color ? <span className="dot" style={{ background: color }} title="Synkronoinnin tila" /> : null;
}

export default function App() {
  return (
    <ThemeProvider>
    <DataProvider>
      <div className="shell">
        <Nav />
        <main className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/paiva" element={<Today />} />
            <Route path="/raha" element={<Money />} />
            <Route path="/tili" element={<Account />} />
            <Route path="/kategoriat" element={<Categories />} />
            <Route path="/:id" element={<CategoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </DataProvider>
    </ThemeProvider>
  );
}
