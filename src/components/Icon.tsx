import type { ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  koti: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  tanaan: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  terveys: <path d="M12 20.5s-7.5-4.6-9.5-9.6A5.3 5.3 0 0 1 12 6.4a5.3 5.3 0 0 1 9.5 4.5c-2 5-9.5 9.6-9.5 9.6z" />,
  ura: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
      <path d="M9 7.5V5.8A1.3 1.3 0 0 1 10.3 4.5h3.4A1.3 1.3 0 0 1 15 5.8v1.7M3 13h18" />
    </>
  ),
  raha: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.8 9.3A3.4 3.4 0 0 0 12 8c-1.6 0-2.9.9-2.9 2.1 0 2.9 5.8 1.4 5.8 4.3 0 1.3-1.3 2.2-2.9 2.2a3.5 3.5 0 0 1-2.9-1.4M12 6.5V8m0 8.2v1.5" />
    </>
  ),
  tili: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
};

export default function Icon({ name, color }: { name: string; color?: string }) {
  const p = PATHS[name];
  return (
    <svg className="icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {p ?? <circle cx="12" cy="12" r="5" fill={color ?? 'currentColor'} stroke="none" />}
    </svg>
  );
}
