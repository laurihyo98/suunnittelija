# Suunnittelija

Oma henkilökohtainen suunnittelusovellus: yleisnäkymä tavoitteineen, kategoriat (Terveys, Ura, Raha),
tavat viikkotavoitteella ja rahaosio, johon pudotetaan Nordean tiliote.

Data tallentuu selaimen localStorageen. Valinnaisella Supabase-kirjautumisella tavoitteet, tavat sekä rahan säännöt ja budjetit synkronoituvat laitteiden välillä. Tiliotteen tapahtumat eivät koskaan lähde laitteelta.

## Käynnistys

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parserin ja sivujen testit
npm run build    # tuotantoversio kansioon dist
```

## Rakenne

| Polku | Sisältö |
|---|---|
| `src/pages/Home.tsx` | Yleisnäkymä: kategorioiden edistyminen ja kaikki tavoitteet |
| `src/pages/CategoryPage.tsx` | Terveys ja Ura: tavoitteet askelineen ja tavat |
| `src/pages/Money.tsx` | Rahaosio: tiliotteen tuonti, luokittelu, budjetit, kaavio |
| `src/lib/money.ts` | Nordea-parseri, luokittelusäännöt ja laskenta (testattu) |
| `src/data.tsx` | Tila ja synkronointi (localStorage + Supabase) |
| `src/lib/sync.ts` | Synkronoinnin päätöslogiikka ja Supabase-kutsut (testattu) |
| `src/pages/Account.tsx` | Kirjautuminen ja synkronoinnin tila |
| `supabase/schema.sql` | Taulu ja Row Level Security -säännöt |
| `src/types.ts` | Kategoriat (lisää uusi kategoria tiedostoon `CATEGORIES`) |

## Rahaosio

- Lataa Nordean CSV (Kirjauspäivä; Määrä; Nimi ...). Varaukset ohitetaan ja duplikaatit poistetaan.
- Oletussäännöt ovat tiedostossa `src/lib/money.ts` (`DEFAULT_RULES`). Luokittelemattomat saajat luokitellaan käsin, ja valinta tallentuu säännöksi.
- "Siirrot" ja "Tulot" eivät lasketa kuluiksi. Saman saajan palautus vähentää kuluja.
- "Vie asetukset" tallentaa säännöt ja budjetit tiedostoon, jonka voi tuoda toiseen selaimeen.

## Tietosuoja

`.gitignore` estää `.csv`-tiedostojen ja asetustiedoston vahingossa tapahtuvan lisäämisen GitHubiin. Älä pakota niitä mukaan.

## Synkronointi (Supabase)

Ilman asetuksia sovellus toimii vain paikallisesti. Synkronoinnin käyttöönotto:

1. Luo projekti osoitteessa supabase.com (tai käytä olemassa olevaa).
2. **SQL Editor** → liitä `supabase/schema.sql` → **Run**. Taulu on nimeltä `suunnittelija_state`, joten se ei sotkeudu muihin projekteihin.
3. **Project Settings → API**: kopioi *Project URL* ja *anon public* -avain.
4. Paikallinen kehitys: kopioi `.env.example` tiedostoksi `.env` ja täytä arvot.
5. GitHub Pages: repo → **Settings → Secrets and variables → Actions → Variables** → lisää `VITE_SUPABASE_URL` ja `VITE_SUPABASE_ANON_KEY`.
6. Avaa sovelluksessa **Tili**, luo tili ja kirjaudu. Muista, että sivu on julkinen, joten kun oma tilisi on luotu, kytke Supabasessa pois **Authentication → Sign In / Providers → Allow new users to sign up**.

Tietoturva: anon-avain on tarkoitettu julkiseksi, ja pääsy dataan on rajattu Row Level Security -säännöillä niin, että jokainen näkee vain oman rivinsä. **Älä koskaan** laita `service_role`-avainta koodiin tai GitHubiin.

Synkronointi on "viimeisin muutos voittaa". Jos muokkaat samaan aikaan kahdella laitteella, uudempi tallennus ylikirjoittaa vanhemman. Muutokset haetaan, kun välilehti tulee takaisin esiin tai kun painat **Synkronoi nyt**.

## Julkaisu (GitHub Pages)

Repo julkaistaan osoitteeseen https://laurihyo98.github.io/suunnittelija/ automaattisesti jokaisella pushilla `main`-haaraan.

1. Tee repo julkiseksi: Settings → General → Danger Zone → Change visibility.
2. Settings → Pages → Source: **GitHub Actions**.
3. `git push` ja katso Actions-välilehdeltä, että ajo menee läpi.

Reititys käyttää `HashRouter`iä (osoitteet `/#/terveys`), jotta sivun päivitys ei anna 404-virhettä. Data on vain sillä selaimella, jolla se on syötetty.
