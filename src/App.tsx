import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { DataProvider } from './data';
import Home from './pages/Home';
import CategoryPage from './pages/CategoryPage';
import Money from './pages/Money';
import Account from './pages/Account';
import Categories from './pages/Categories';
import Today from './pages/Today';
import { useData } from './data';

function Nav() {
  const { categories } = useData();
  return (
    <nav className="nav">
      <div className="brand">Suunnittelija</div>
      <NavLink to="/" end>Koti</NavLink>
      <NavLink to="/paiva">Tänään</NavLink>
      {categories.map((c) => (
        <NavLink key={c.id} to={`/${c.id}`}>
          <span className="dot" style={{ background: c.color }} />
          {c.name}
        </NavLink>
      ))}
      <NavLink to="/tili" className="nav-account"><SyncDot />Tili</NavLink>
    </nav>
  );
}

function SyncDot() {
  const { sync } = useData();
  const color = { ok: '#3b7a57', syncing: '#d4a73c', error: '#b4442f' }[sync.status as string] ?? '#c9c5bb';
  return <span className="dot" style={{ background: color }} />;
}

export default function App() {
  return (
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
  );
}
