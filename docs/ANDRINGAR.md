# Rättningar den 7 december 2026

Den ursprungliga sidans verifierade datatolkningsfel och navigeringsbuggar har rättats. Efter oberoende kodgranskning och kompletterande rättningar gav slutkontrollen **38 av 38 datatester och 30 av 30 webbläsarkontroller godkända**.

## Genomförda rättningar

- Saknade, tomma, borttagna och sekretessmarkerade uppgifter blir inte noll. Total T krävs. En saknad senaste period ersätts inte tyst med äldre data. Sekretess markerad av Kolada visas som Sekretess.
- N45703 skalas från tusental kronor till kronor, inklusive diagramvärden och axlar. Sävsjös sparade 2024-värde visas som **481 622 kr/inv**. Gini visas med tre decimaler och mycket små förändringar avrundas inte till ett missvisande negativt nollvärde.
- Ofullständiga områdessummor visas inte som fullständiga. Försörjningskvot och pendlingsnetto kräver ett gemensamt år. Härledda tabeller visar år per område.
- Befolkningsandelarna använder Koladas riksvärde och samma år för alla täljare/nämnare. Den fasta juliuppgiften för riket är borttagen. Fordon per invånare använder fordonsårets befolkning.
- Upphandlingskort använder senaste tillgängliga år per mått. Antal gäller 2025, anbuds-/kontraktsmått 2024 och ranking 2026 i nuvarande utdrag. Miljö/sociala områdesandelar använder rätt nämnare från 2025. Ofullständiga upphandlingssummor och saknade andelar blir inte noll.
- Kommunmedel märks uttryckligen. Detta gör inte ett snitt av kommunmedianer till en områdesmedian; sådana jämförelser ska fortsatt läsas som kommunmedel.
- Arbetslöshetskorten och informationstexterna anger att uppgifterna är fasta utdrag till augusti 2026. Sidans titel lovar inte längre enbart livejämförelser.
- SCB:s metadata bestämmer senaste två fordonsår. Vid avbrott finns daterade reservdata med tydlig märkning. Under den verkliga slutkontrollen begränsade SCB anropet med HTTP 429; reservdatan för 2024/2025 användes då. Aktuell metadata angav fortfarande 2025 som senaste år. Källdatan har inte fullständigt stämts av för samtliga fordonstal.
- Hämtningsfel skiljs från saknade observationer, felresultat cachelagras inte och tidsgräns/pagination finns för årsserierna. Normal cache gäller i högst 15 minuter.
- Snabba flikbyten uppdaterar inte längre paneler som användaren lämnat. Ett måttbyte under den första laddningen behåller rätt diagramrubrik. Mobilens breda tabeller rullar inom sidan; dokumentbredden är 390 px vid 390 px visning.
- Budgetsimulatorn stoppar vid saknade basvärden, använder kommunens skattesats N00901 och listar de olika basperioderna. Schablonerna anges tydligt.
- Reproducerbara tester med oföränderliga källfixtures för sekretess/enhet, låsta testberoenden och GitHub Actions har lagts till. Själva webbplatsen behöver fortfarande ingen byggprocess.

## Kompletteringar efter kodgranskning

Sex ytterligare fynd reproducerades och rättades i en samlad rättningspass:

1. Generisk heltalsformatering visar streck för null även i upphandlingstabeller.
2. Ett helt saknat eller sekretessmarkerat senaste år deltar i täckningskontrollen; en äldre komplett summa återkommer inte som aktuell.
3. Kommunmedel-etiketten följer den faktiskt utförda aggregeringen. Arbetsförmedlingens färdiga områdesuttag får rätt etikett, även i kartans och kortens jämförelser.
4. Prognosfel hos HaV lagras inte som tomt lyckat utfall. Badplatserna finns kvar, prognosen markeras som ej tillgänglig och kan hämtas igen. Lyckade badvattenuttag har begränsad cachetid.
5. Ett fordonsval under laddning behålls när SCB-svaret återges.
6. SCB-svar läses efter kolumnnamn, begär uttryckligen antalsmåttet TK1001AC och avvisar ändrade fordonsklasser till daterad reservdata.

De nya testen underkändes före rättningarna och godkändes därefter. Webbläsarsviten kontrollerar även samtliga sidfel, alla sex upphandlingskortens år och exakt förväntad sekretess-/enhetsvisning.

## Verifiering

`npm test` kör verkliga beräkningsfunktioner från applikationen. Webbläsartesterna öppnar alla 18 flikar, byter kommun/nyckeltal, kontrollerar mobilbredd, API-avbrott och snabba byten från budget, karta, badvatten, fordon och befolkning. Två kontroller använder sparade verkliga Kolada-svar för att verifiera sekretess och enhetsskala. Övriga funktionstester använder kontrollerade testdata och testbilder för kartlager.

Källkontrollen kontrollerade **166 KPI-ID:n**, inklusive det tillagda kommunskatte-måttet, och hämtade **2 898 historiska KPI/år-poster för Sävsjö**. De 20 null-markerade senaste perioderna är fortfarande saknade uppgifter i källan; ändringen gäller korrekt visning. Den ursprungliga offentliga sidan skiljer sig avsiktligt från denna rättade version.

Underlag: [datatestprotokoll](../audit-results/data-quality.tap), [webbläsarprotokoll](../audit-results/browser-smoke.json) och [verkliga källsvar](../audit-results/live-sources.json). Skärmbilderna är märkta TESTDATA och visar inte officiell statistik.

## Kvarstående begränsningar

Manuella arbetslöshets-, upphandlings- och rankingutdrag kräver fortfarande nya originalunderlag. Ingen automatisk import för dessa är införd. Upphandlingsuppgifternas och rankingens enskilda tal har inte stämts av mot originalfiler; Gnosjö 2022/2023 är fortsatt en dokumenterad lucka. Områdesandelar från avrundade kommunandelar är ungefärliga.

Simulatorerna är fortsatt schablonmodeller och behöver sakgranskning, prisår och ansvariga. API:er och kartlager kan vara tillfälligt otillgängliga. Faktiska WMS-kameralager, full tillgänglighetsgranskning och PDF-utskrift är inte fullständigt verifierade.

Se [förvaltning och uppdateringsrutiner](FORVALTNING.md) för fortsatt arbete.
