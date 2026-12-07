# Datakällor och underhåll

Sidan är en statisk applikation. Datakällornas mätperiod, hämtningstid och eventuell reservstatus behöver bedömas separat. Ingen person eller funktion är utsedd till faktisk förvaltningsansvarig genom projektet.

## Källor och uppdatering

| Källa | Beteende i sidan | Underhåll |
| --- | --- | --- |
| [Kolada API](https://api.kolada.se/v3/) | Offentliga årsserier hämtas direkt, inklusive efterföljande sidor. Minnescache i högst 15 minuter; hämtningsfel lagras inte. | Kontrollera KPI-ID, definition, enhet, geografi, status och referensår minst kvartalsvis och vid källändringar. |
| [SCB fordonsstatistik](https://www.statistikdatabasen.scb.se/api/v1/sv/ssd/START/TK/TK1001/TK1001A/FordonTrafik) | Tabellmetadata bestämmer de två senaste åren. Kolumnnamn, antalsmått TK1001AC och fordonsklasser kontrolleras. Vid fel används tydligt märkta reservdata för 2024/2025 från 2026-02-12. Reservdata låser inte framtida försök till API-hämtning. | Kontrollera fordonsklassificering och ett urval kommun/län/rike när ny årgång publiceras. Byt reservutdrag efter verifierad import. |
| [Havs- och vattenmyndighetens badvatten-API](https://gw.havochvatten.se/external-public/bathing-waters/v2/bathing-waters) | Badplatser/avrådan och temperaturprognoser hämtas vid öppning med högst 15 minuters cache. Misslyckade prognoser markeras och kan hämtas igen. | Kontrollera format och åtkomst. Temperatur är prognos, inte en laboratoriebedömning av badvatten. |
| Arbetsförmedlingen | Inbakat månadsutdrag januari–augusti 2026; 256 punkter för 15 geografier och Höglandet. Markeras som fast utdrag på korten. | Efter varje månadsutgåva: hämta originalunderlaget, spara källa och hämtningsdatum, verifiera arbetskraftsdefinition, total/unga, kommun/län/rike och områdesnämnare. Uppdatera data och källmarkering tillsammans. Importkod och originaluttag saknas ännu. |
| Upphandlingsmyndigheten | Inbakade upphandlingstal 2021–2025. Anbuds-/kontraktsuppgifter går till 2024. Uppgifter för Gnosjö 2022/2023 saknas. | Vid ny utgåva: spara originaluttag och importsteg. Saknade rader får inte tolkas som noll utan källkontroll. Miljö/sociala andelar använder upphandlingar från 2025 och anbudsområden tidigare år. Områdesandelar är ungefärliga eftersom kommunandelarna är avrundade. |
| Svenskt Näringsliv | Inbakad företagsklimatranking för upphandling 2025/2026. | Vid ny utgåva: verifiera rätt rankingmått och båda jämförelseåren, uppdatera rankingfält, etiketter och källnot. |
| Leaflet, OpenStreetMap och Trafikverket | Externa kartbibliotek och kartlager. | Kontrollera att bibliotek, kartbilder och WMS-frågor fungerar. Automatiska funktionstester ersätter kartbilder och bevisar därför inte kartinnehållets riktighet. |

Aktuella KPI-ID:n, lokala enhetsinställningar och Koladas beskrivningar finns i `audit-results/live-sources.json`, fälten `metadata` och `savsjo.byKpi`. Detta är ett daterat granskningsunderlag, inte ett automatiskt uppdaterat register.

## Datakrav

- Mätt noll, saknad uppgift, sekretess och hämtningsfel ska hållas isär. Total T får inte ersättas med ett könsuppdelat värde.
- Ingen aktuell observation ska ersättas med ett äldre värde på ett vanligt kort utan att det förklaras. Härledda tabeller kan använda senaste gemensamma år; årtalet ska synas.
- Områdessummor kräver täckning för samtliga ingående kommuner. Kommunmedel ska märkas som kommunmedel och ska inte tolkas som ett områdes median eller befolkningsviktad andel.
- Befolkningsandelar använder samma år för kommuner, län och rike. Bilar per 1 000 invånare använder fordonsårets befolkning.
- Koladas framtida referensperioder väljs inte som aktuella observationer. Valmått kan avse det senaste valet även om referensåret är senare än valåret.

## Simulatorer

Budgetsimulatorn är en schablonmodell. Den använder kommunens skattesats N00901 och listar basvärdenas olika referensår. Saknade basvärden stoppar beräkningen. Modellen är inte en bokföringsmodell för kommunens hela ekonomi.

Ålderskostnader på 95 000/230 000 kronor, antagen sysselsättningsandel 78 procent och låneandel 70 procent behöver sakgranskas och få dokumenterade prisår. Tidssimulatorns lönepåslag 1,4, 160 timmar per månad, 7,5 timmar per arbetsdag och 1 600 timmar per år är schabloner. Ekonomi/HR bör ompröva dem årligen.

## Inför varje ändring och publicering

1. Dokumentera källa/fil, hämtningsdatum, mätperiod, definition, enhet, nämnare, täckning och ansvar för varje ändrat utdrag.
2. Kontrollera unika kommun/period-nycklar, null/status, procentintervall och jämförbarhet med föregående utgåva. Spara det senast godkända utdraget.
3. Kör `npm test` och `npm run test:browser`. Kör `npm run audit:live` som separat källstickprov när data eller dataladdning ändras.
4. Öppna verklig sida på dator/mobil, kontrollera några faktiska nyckeltal, kartor och PDF-utskrift. Funktionstester med testdata ersätter inte sakgranskning.
5. Dokumentera godkända förändringar och kvarstående dataluckor. Publicera först därefter.

Automatisk månadsimport och schemalagd övervakning av externa källor är inte införda. Sidan behöver fortsatt aktiv förvaltning av de manuella utdragen.
