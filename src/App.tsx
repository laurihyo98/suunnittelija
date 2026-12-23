import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { DataProvider } from './data';
import { CATEGORIES } from './types';
import Home from './pages/Home';
import CategoryPage from './pages/CategoryPage';
import Money from './pages/Money';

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
        </nav>
        <main className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/raha" element={<Money />} />
            <Route path="/:id" element={<CategoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </DataProvider>
  );
}
