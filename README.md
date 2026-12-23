# Suunnittelija

Oma henkilökohtainen suunnittelusovellus: yleisnäkymä tavoitteineen, kategoriat (Terveys, Ura, Raha),
tavat viikkotavoitteella ja rahaosio, johon pudotetaan Nordean tiliote.

Kaikki data tallentuu selaimen localStorageen. Mitään ei lähetetä palvelimelle.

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
| `src/types.ts` | Kategoriat (lisää uusi kategoria tiedostoon `CATEGORIES`) |

## Rahaosio

- Lataa Nordean CSV (Kirjauspäivä; Määrä; Nimi ...). Varaukset ohitetaan ja duplikaatit poistetaan.
- Oletussäännöt ovat tiedostossa `src/lib/money.ts` (`DEFAULT_RULES`). Luokittelemattomat saajat luokitellaan käsin, ja valinta tallentuu säännöksi.
- "Siirrot" ja "Tulot" eivät lasketa kuluiksi. Saman saajan palautus vähentää kuluja.
- "Vie asetukset" tallentaa säännöt ja budjetit tiedostoon, jonka voi tuoda toiseen selaimeen.

## Tietosuoja

`.gitignore` estää `.csv`-tiedostojen ja asetustiedoston vahingossa tapahtuvan lisäämisen GitHubiin. Älä pakota niitä mukaan.

## Julkaisu (valinnainen)

Vercel tunnistaa Vite-projektin automaattisesti. Data on silti vain sillä selaimella, jolla se on syötetty, eikä synkkaa laitteiden välillä.
