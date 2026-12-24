import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import App from './App';

const page = (url: string) => renderToString(<StaticRouter location={url}><App /></StaticRouter>);

describe('sivut renderöityvät', () => {
  it('kotisivu', () => { const h = page('/'); expect(h).toMatch(/Hyvää (yötä|huomenta|päivää|iltaa)/); expect(h).toContain('Elämän tasapaino'); expect(h).toContain('Terveys'); });
  it('terveys', () => { const h = page('/terveys'); expect(h).toContain('Tavat'); expect(h).toContain('Tavoitteet'); });
  it('ura', () => expect(page('/ura')).toContain('Ura'));
  it('raha', () => { const h = page('/raha'); expect(h).toContain('Lataa tiliote'); expect(h).toContain('Ei vielä dataa'); });
  it('tuntematon osoite ohjataan kotiin', () => expect(page('/foo')).not.toContain('Tavat'));
});
