# Dashboard för Jönköpings län

Kommundashboard med nyckeltal från Kolada, SCB/Trafikanalys och Havs- och vattenmyndigheten samt daterade utdrag för arbetslöshet, upphandling och företagsklimatranking.

Projektet är vidareutvecklat från [socsavsjo/kommun](https://github.com/socsavsjo/kommun), ursprungsversion `72a005f37e61aeccebf5c53752c28fffc6a9a22f`. Denna version förvaltas i [UtvecklingSavsjo/DashboardKommun](https://github.com/UtvecklingSavsjo/DashboardKommun).

**Webbplats:** [Öppna kommundashboarden](https://utvecklingsavsjo.github.io/DashboardKommun/).

## Övertagande och fortsatt skötsel

Jag har gått igenom webbplatsen, rättat fel och beskrivit vad som behövs för att hålla den aktuell.

### Det vi har gjort

- Samlat och sparat materialet för fortsatt arbete.
- Kontrollerat siffror, beräkningar och källor.
- Rättat felaktiga belopp, årtal och jämförelser.
- Rättat problem med mobilvisning och laddning.
- Lagt in automatiska kontroller vid ändringar.
- Publicerat sidan och dokumenterat fortsatt skötsel.

### När behöver vi gå in och uppdatera?

Kalendern nedan är ett förslag till manuella avstämningar. Lägesuppgiften under "Nu" gäller den 7 december 2026.

| När | Vad vi gör |
| --- | --- |
| **Nu** | Uppdaterar arbetslöshetssiffrorna, som fortfarande går till augusti 2026. |
| **Den 20:e varje månad** | Lägger in den senaste publicerade arbetslöshetsstatistiken. Kontrollerar samtidigt att sidan fungerar och visar rimliga årtal. |
| **Vid samma månadsavstämning** | Ser om nya årsuppgifter för upphandling, företagsklimatranking eller fordon har kommit. Uppdaterar när en ny utgåva finns. |
| **Januari, april, juli och oktober** | Jämför några siffror på sidan med originalkällorna. Kontrollerar att måtten fortfarande betyder samma sak. |
| **En gång om året, förslagsvis i januari** | Går igenom simulatorernas kostnader och antaganden tillsammans med ekonomi/HR. |
| **När sidan visar fel eller reservuppgifter** | Undersöker orsaken. Tillfälliga avbrott kan gå över; återkommande fel behöver åtgärdas. |
| **Varje gång vi ändrar sidan** | Kör kontrollerna och tittar igenom resultatet före publicering. |

### Det som sköter sig självt

Sidan hämtar redan många uppgifter automatiskt och fungerar utan att vår dator är igång. Arbetslöshet, upphandling och ranking behöver fortfarande uppdateras manuellt.

## Starta lokalt

Kör från projektmappen:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Öppna [den lokala webbplatsen](http://127.0.0.1:8000/). Avsluta med Ctrl+C. Ingen byggprocess behövs för själva sidan. Internet krävs för offentliga datakällor, Leaflet och kartbilder.

## Tester

Node.js 22 eller senare krävs. Testat med Node.js 24.

```powershell
npm ci
npm test
npm run test:browser
```

På Windows används Microsoft Edge. På Linux/macOS, installera Chromium och välj den webbläsaren:

```sh
npx playwright install --with-deps chromium
BROWSER_CHANNEL=chromium npm run test:browser
```

Datatesterna kan även köras utan installation av extra paket:

```powershell
node --test tests/data-quality.test.cjs
```

GitHub Actions kör data- och webbläsartester vid push och pull request. Webbläsartesterna använder testdata och sparade offentliga Kolada-svar. Kartbilder ersätts med testbilder; Leaflet laddas från det installerade testpaketet. Därmed är funktionstesterna oberoende av tillfälliga avbrott i externa tjänster.

Separat kontroll mot verkliga källor:

```powershell
npm run audit:live
```

Detta skriver över `audit-results/live-sources.json` med nya källsvar. En lyckad hämtning är inte en fullständig sakgranskning. Vid 429 eller andra källfel kan fordonsladdaren redovisa reservdata; kontrollera fältet `vehicleLoader.fallback`. Testprotokoll och skärmbilder sparas under `audit-results/`.

## Dokumentation

- [Rättningar och kvarstående begränsningar](docs/ANDRINGAR.md)
- [Datakällor och löpande underhåll](docs/FORVALTNING.md)
- [Ursprunglig granskning](GRANSKNING.md), som beskriver problemen före rättningarna

## Publicering

`index.html` är webbplatsens startfil. Projektet kan publiceras som statisk webbplats, exempelvis med GitHub Pages. Ingen hemlig API-nyckel behövs. GitHub Actions testar koden men driftsätter inte sidan. Ändringar av datadefinitioner, manuella utdrag eller simulatorantaganden behöver granskas före en ny publicering.
