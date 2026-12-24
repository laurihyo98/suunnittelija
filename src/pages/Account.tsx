import { useState } from 'react';
import { supabase, supabaseError } from '../lib/supabase';
import { useData } from '../data';
import { THEMES, useTheme } from '../theme';

function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <section className="panel">
      <h2>Ulkoasu</h2>
      <div className="theme-pick">
        {THEMES.map((t) => (
          <button key={t.id} aria-pressed={theme.id === t.id} onClick={() => setTheme(t.id)}>
            <span className="sw" style={{ background: t.swatch }} />{t.label}
          </button>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 10 }}>Valinta tallentuu tähän laitteeseen.</p>
    </section>
  );
}

export default function Account() {
  const { session, sync, syncNow } = useData();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return (
      <>
        <h1>Tili</h1>
        <section className="panel">
          <p>Synkronointi ei ole käytössä, joten tiedot tallentuvat vain tähän selaimeen.</p>
          {supabaseError && <p className="err">{supabaseError}</p>}
          <p className="muted">Ota synkronointi käyttöön asettamalla ympäristömuuttujat <code>VITE_SUPABASE_URL</code> ja <code>VITE_SUPABASE_ANON_KEY</code>. Ohjeet ovat README-tiedostossa.</p>
        </section>
        <ThemePicker />
      </>
    );
  }

  async function submit(mode: 'in' | 'up') {
    if (!supabase) return;
    setBusy(true); setMsg(null);
    const { data, error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) setMsg({ text: error.message, err: true });
    else if (mode === 'up' && !data.session) setMsg({ text: 'Tili luotu. Vahvista sähköpostisi linkistä ja kirjaudu sitten sisään.' });
    else setPassword('');
  }

  const statusText: Record<string, string> = {
    'signed-out': 'Ei kirjautuneena', syncing: 'Synkronoidaan…', ok: 'Synkronoitu', error: 'Synkronointi epäonnistui', off: 'Pois käytöstä',
  };

  return (
    <>
      <h1>Tili</h1>
      <section className="panel">
        {session ? (
          <>
            <p>Kirjautuneena: <strong>{session.user.email}</strong></p>
            <p className={sync.status === 'error' ? 'err' : sync.status === 'ok' ? 'ok' : 'muted'}>
              {statusText[sync.status]}
              {sync.status === 'ok' && sync.lastSync && ` · ${new Date(sync.lastSync).toLocaleTimeString('fi-FI')}`}
              {sync.message && ` · ${sync.message}`}
            </p>
            <div className="row wrap">
              <button className="primary" onClick={() => void syncNow()}>Synkronoi nyt</button>
              <button onClick={() => void supabase!.auth.signOut()}>Kirjaudu ulos</button>
            </div>
            <p className="muted" style={{ marginTop: 12 }}>Tavoitteet, tavat sekä rahan säännöt ja budjetit synkronoituvat laitteiden välillä. Tiliotteen tapahtumat pysyvät vain tällä laitteella.</p>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void submit('in'); }}>
            <p className="muted">Kirjaudu sisään, niin tiedot synkronoituvat laitteiden välillä.</p>
            <div className="row wrap">
              <input type="email" autoComplete="email" placeholder="Sähköposti" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <input type="password" autoComplete="current-password" placeholder="Salasana (väh. 6 merkkiä)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>
            <div className="row wrap">
              <button className="primary" type="submit" disabled={busy}>Kirjaudu</button>
              <button type="button" disabled={busy} onClick={() => void submit('up')}>Luo tili</button>
            </div>
          </form>
        )}
        {msg && <p className={msg.err ? 'err' : 'ok'}>{msg.text}</p>}
      </section>
      <ThemePicker />
    </>
  );
}
