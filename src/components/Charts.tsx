import { useId } from 'react';

/** Pyöreä edistymisrengas */
export function Ring({ value, size = 84, label }: { value: number; size?: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v * 100)} %`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="ring-num">{Math.round(v * 100)}<small> %</small></span>
    </div>
  );
}

export interface WheelItem { label: string; color: string; score: number | null }

/** Elämän tasapaino: napakoordinaatiston ruusukuvio, jossa kunkin kategorian terä kasvaa edistymisen mukaan */
export function LifeWheel({ items }: { items: WheelItem[] }) {
  const id = useId().replace(/:/g, '');
  const W = 480, H = 410, cx = W / 2, cy = H / 2, R = 132, r0 = 22;
  const n = Math.max(1, items.length);
  const pt = (a: number, r: number): [number, number] => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const gap = n > 1 ? 0.035 : 0;
  const rings = [0.25, 0.5, 0.75, 1].map((k) => r0 + (R - r0) * k);

  return (
    <svg className="wheel" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={'Elämän tasapaino: ' + items.map((i) => `${i.label} ${i.score === null ? 'ei dataa' : Math.round(i.score * 100) + ' %'}`).join(', ')}>
      <defs>
        <filter id={`glow${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id={`core${id}`}>
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".9" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {rings.map((r, i) => <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke="var(--line)" strokeDasharray={i === 3 ? undefined : '2 5'} />)}
      {items.map((it, i) => {
        const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n + gap;
        const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n - gap;
        const mid = (a0 + a1) / 2;
        const r = r0 + (R - r0) * (it.score ?? 0);
        const [x0, y0] = pt(a0, r);
        const [x1, y1] = pt(a1, r);
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const [lx, ly] = pt(mid, R + 22);
        const anchor = Math.abs(Math.cos(mid)) < 0.25 ? 'middle' : Math.cos(mid) > 0 ? 'start' : 'end';
        return (
          <g key={i}>
            <path d={`M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`} fill={it.color} fillOpacity={it.score === null ? 0.25 : 0.82}
              stroke={it.color} strokeWidth="1" filter={it.score ? `url(#glow${id})` : undefined} />
            <text x={lx} y={ly - 2} textAnchor={anchor} className="wheel-name">{it.label}</text>
            <text x={lx} y={ly + 15} textAnchor={anchor} className="wheel-pct">{it.score === null ? '–' : `${Math.round(it.score * 100)} %`}</text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={r0 + 8} fill={`url(#core${id})`} />
    </svg>
  );
}

/** Vuoden viikot: kuluneet täytettyinä, nykyinen korostettuna */
export function WeeksStrip({ current }: { current: number }) {
  return (
    <div className="weeks" role="img" aria-label={`Viikko ${current + 1} / 52`}>
      {Array.from({ length: 52 }, (_, i) => <i key={i} className={i < current ? 'past' : i === current ? 'now' : ''} />)}
    </div>
  );
}
