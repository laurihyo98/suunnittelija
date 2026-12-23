import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { DataProvider } from './data';
import { CATEGORIES } from './types';
import Home from './pages/Home';
import CategoryPage from './pages/CategoryPage';
import Money from './pages/Money';
import Account from './pages/Account';
import { useData } from './data';

function SyncDot() {
  const { sync } = useData();
  const color = { ok: '#3b7a57', syncing: '#d4a73c', error: '#b4442f' }[sync.status as string] ?? '#c9c5bb';
  return <span className="dot" style={{ background: color }} />;
}

export default function App() {
  return (
    <DataProvider>
      <div className="shell">
        <nav className="nav">
          <div className="brand">Suunnittelija</div>
          <NavLink to="/" end>Koti</NavLink>
          {CATEGORIES.map((c) => (
            <NavLink key={c.id} to={`/${c.id}`}>
              <span className="dot" style={{ background: c.color }} />
              {c.name}
            </NavLink>
          ))}
          <NavLink to="/tili" className="nav-account"><SyncDot />Tili</NavLink>
        </nav>
        <main className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/raha" element={<Money />} />
            <Route path="/tili" element={<Account />} />
            <Route path="/:id" element={<CategoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </DataProvider>
  );
}
