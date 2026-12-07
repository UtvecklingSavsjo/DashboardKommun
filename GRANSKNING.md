# Granskning av kommundashboarden

> Historisk rapport från kontrollen före rättningar. Se [aktuell åtgärdsstatus](docs/ANDRINGAR.md). Radreferenserna gäller [ursprungsversionen](https://github.com/socsavsjo/kommun/blob/72a005f37e61aeccebf5c53752c28fffc6a9a22f/index.html). Länkade testprotokoll och skärmbilder visar den senaste körningen.

Granskad den **7 december 2026**. Webbplatsen fungerar som en översikt, men behöver rättningar innan siffrorna används som tillförlitligt beslutsunderlag. De viktigaste felen är att saknade och sekretessmarkerade uppgifter blir noll och att ett omsättningsmått visas med fel enhet. Flera dataserier uppdateras endast genom ändring av HTML-filen.

Koden är klonad från [socsavsjo/kommun](https://github.com/socsavsjo/kommun), commit `72a005f37e61aeccebf5c53752c28fffc6a9a22f`. Den publicerade sidans innehåll överensstämde med klonen efter normalisering av radslut. Applikationsfilen är inte ändrad; rapporten, startinstruktionerna, testerna och deras underlag är lokala tillägg.

## Tester

| Kontroll | Resultat | Vad resultatet visar |
| --- | --- | --- |
| Databeräkningar och gränsfall | 19 tester: 8 godkända, 11 underkända | Reproducerbara fel i den hämtade koden. |
| Webbläsare, Edge på dator och 390 px mobilbredd | 25 kontroller: 20 godkända, 5 underkända | Alla 18 flikar öppnades med testdata; kommun- och nyckeltalsbyte fungerade. Mobilbredd, avbrott, snabb navigering och två verkliga datatolkningar gav fel. |
| Kolada | 165 av 165 använda KPI-ID:n finns i katalogen | För Sävsjö hämtades 2 866 historiska KPI/år-poster. 250 totalvärden är null; 20 nyckeltal har null i sin senaste period. |
| SCB fordonsmetadata | Svarade; senaste tillgängliga år var 2025 | Den inbakade datans årtal ligger i nivå med tabellens senaste år vid kontrollen. Alla inbakade fordonsvärden har inte stämts av mot SCB. |
| Havs- och vattenmyndigheten | Båda anropen svarade | 2 634 badplatser nationellt, varav 139 i länets 13 kommuner, samt 652 poster med temperaturprognoser. |

Webbläsarens vanliga funktionskontroller använder kontrollerade testdata. Två kontroller matar däremot in sparade verkliga Kolada-svar för att verifiera hur gränssnittet behandlar null och tusental kronor. Dessa fel överlappar datatesterna; antalet underkända tester ska inte tolkas som antalet oberoende fel.

Detaljer: [datatester](tests/data-quality.test.cjs), [testprotokoll](audit-results/data-quality.tap), [källkontroll och rådata](audit-results/live-sources.json), [webbläsarprotokoll](audit-results/browser-smoke.json). Bilderna [dator](audit-results/desktop-population.png) och [mobil](audit-results/mobile-population.png) är märkta TESTDATA.

## Brister i data och beräkningar

### 1 Saknade och sekretessmarkerade uppgifter visas som noll

**Prioritet: åtgärda först. Verifierat med verklig källdata och webbläsartest.**

`valuesByYear`, rad 4528–4536 i `index.html`, använder `Number(value?.value)`. Både `null` och en tom sträng blir då 0. Statusen följer med internt men påverkar inte visningen. Funktionen kan också välja första könsuppdelade värdet när totalen T saknas och använder värden utan att kontrollera `isdeleted`.

För Sävsjö innehåller senaste värdet för N01986, kommunmottagna i flyktingmottagandet 2025, `value: null`, `status: Privacy`. Webbplatsen visar **0**. N07711, snabbladdpunkter 2025, har `status: Missing` och behandlas på samma sätt. Totalt berörs 20 av de 165 granskade KPI:ernas senaste perioder av null-felet. Detta kan ge fel slutsatser om exempelvis mottagande, trygghet och kommunens resultat.

Åtgärd: skilj mätt noll från saknad, sekretessmarkerad och borttagen observation. Kräv rätt total/kön och giltig period. Visa källans status och bestäm uttryckligen hur senaste tillgängliga giltiga värde får användas utan att dölja dess äldre mätår.

### 2 Företagens omsättning visas med tusen gånger för liten skala

**Prioritet: åtgärda först. Verifierat med verklig källdata och webbläsartest.**

N45703 definieras som `currency` med suffix `/inv` på rad 1850. Koladas enhet är **tkr/inv**, medan `formatValue` på rad 4861 alltid skriver kr. Sävsjös värde 2024, **481,622416 tkr/inv**, visas som **482 kr/inv**. Rätt storleksordning är cirka **481 622 kr/inv**, alternativt **481,6 tkr/inv**.

En oberoende avstämning inom källdatan ger samma skala: N45704, 5 569 mnkr, dividerat med 11 563 invånare 2024 ger cirka 481 622 kr/inv. Ange enhet och eventuell skalomräkning per KPI, även för diagramaxlar och förändringar.

### 3 Summor och kvoter kan se fullständiga ut trots dataluckor

**Prioritet: hög. Reproducerat med gränsfall.**

`aggregateGroup`, rad 4543–4555, summerar eller snittar alla tillgängliga kommuner utan att redovisa täckning. Ett test med två kommuner, där bara den ena har data, ger en vanlig områdessumma utan varning. Därmed kan ett nytt år med ofullständig rapportering jämföras med ett äldre komplett år som om geografin vore oförändrad.

`renderDependencyRatio`, rad 3859–3870, ersätter saknat antal unga/äldre med noll. Om unga saknas men 20 äldre och 100 personer i arbetsför ålder finns, visas ändå 20 per 100. Funktionen kombinerar dessutom respektive komponents senaste värde och märker resultatet med det minsta årtalet; den väljer inte ett gemensamt år. Pendlingens in-/utvärden kan på liknande sätt komma från olika perioder, rad 3932–3940.

Åtgärd: kräv gemensam period för härledda mått. Redovisa antal ingående/krävda kommuner och dölj eller märk ofullständiga summor. Ett tomt fordonsobjekt blir också 0 i `vehicleTrafficValue`, rad 3204–3208, och behöver samma hantering.

### 4 Områdessnitt behöver tydligare definition

**Prioritet: hög för tolkningen. Beräkningen är verifierad; delar av metoden anges redan i sidans informationstexter.**

Alla mått som inte summeras får ett oviktat kommunmedel. Det kan vara ett relevant jämförelsemått, men motsvarar inte alltid Höglandets andel, median eller ekonomiska nyckeltal som helhet. För åldersandelen 0–19 år 2025 ger koden **23,4129 %**, medan antal unga dividerat med befolkningen i samma sex kommuner ger **23,3058 %**.

Märk kommunmedel tydligt. Beräkna områdesandelar med relevant nämnare: exempelvis invånare, elever eller ekonomiskt underlag beroende på KPI. En områdesmedian kan inte skapas genom att bara snitta kommunernas medianer. Länet använder dessutom ett direkt Kolada-värde när det finns, annars ett kommunmedel/en summa; jämförelsen kan därför byta metod utan särskild varning.

### 5 Upphandlingsfliken innehåller fel årtal och bortfall i summeringar

**Prioritet: hög. Verifierat i kod, inbakade data och webbläsare.**

- Alla sex kort skriver **Senaste år 2024**, rad 2237, trots att antal upphandlingar gäller 2025 och företagsklimatrankingen gäller 2026.
- För 2025 använder källnoten upphandlingar som nämnare för miljö/social hänsyn. `procurementWeightedPercent`, rad 2225–2228, använder ändå anbudsområden, vilka är null för samtliga kommuner 2025. Länets sammanvägda miljö- och socialandelar blir därför null. En viktning av de avrundade kommunandelarna med antal upphandlingar skulle ge omkring 21,24 % miljöandel; exakt beräkning bör använda källans underliggande antal.
- Fliken väljer ett gemensamt senaste år för alla upphandlingsmått. Anbuds-/kontraktsuppgifter saknas 2025 enligt källnoten, så kort blir tomma trots att 2024 finns. Välj och märk period per mått.
- Det finns 63 av 65 möjliga kommun/år-rader 2021–2025. Gnosjö saknas 2022 och 2023. Det är inte verifierat om detta betyder noll upphandlingar eller saknade observationer; gör inte om det till noll utan källkontroll.

### 6 Årtal, precision och simulatorer behöver granskas per mått

**Prioritet: medel till hög beroende på användning.**

Rikets befolkning i befolkningsandelarna är en fast juliuppgift 2026, medan kommunernas senaste årsfolkmängd vid kontrollen gäller 2025. Periodskillnaden anges i texten, men resultaten är inte andelar för en gemensam referensdag. Även bilar per 1 000 invånare använder senaste befolkning utan att matcha fordonsåret.

Ginikoefficienterna N00997/N00956 formateras med högst en decimal. Sävsjös verkliga 0,274 och 0,354 blir 0,3 och 0,4, vilket tappar viktig jämförelseprecision. Små förändringar kan skrivas exempelvis minus 0 procentenheter.

Koladas senaste poster för N05404 ligger på 2028 och N05831/N05833 på 2027, alltså efter granskningsåret. Det gäller mått för senaste val. Koden väljer bara sista årtalet. Kontrollera källans regler för giltighetsperiod/vidareförda valresultat innan dessa presenteras som senaste mätår; detta är en konstaterad periodavvikelse, inte bevis för felaktigt källvärde.

Budgetsimulatorn kombinerar senaste värden från olika år och ersätter saknade basvärden med noll. Den använder N00900, **total skattesats**, samtidigt som reglaget benämns ändrad kommunalskatt. Modellen är märkt som schablon, men val av skattebas, total skattesats, kostnadsbas och fasta koefficienter behöver sakgranskas och dokumenteras innan simuleringar får ligga till grund för ekonomiska beslut. Att statistiska basvärden saknas bör stoppa beräkningen eller visas uttryckligen.

## Hårdkodade nyckeltal och antaganden

| Innehåll | Placering i index.html | Vad som krävs för uppdatering |
| --- | --- | --- |
| Rikets folkmängd: 10 613 531, juli 2026 | Rad 1683, 3839, 4103–4125 | Tal och periodtexter ändras manuellt. Ersätt helst med rikets N01951 för samma år som täljaren. |
| Arbetslöshet: januari–augusti 2026, 15 geografier och Höglandet | `afMonthlyUnemploymentData`, rad 2050; 256 punkter | Ingen hämtning från Arbetsförmedlingen görs vid användning. Nya månader kräver nytt underlag och ändrad fil. Rubriktexter som säger att värden hämtas månadsvis bör förklara detta. |
| Fordon: 2024 och 2025, 15 geografier | `embeddedVehicleTrafficData`, rad 2048 | `loadVehicleTrafficData` returnerar alltid inbakade data först, rad 3041–3043. SCB-anropet används inte. Även reservanropets årtal och datum är fasta. |
| Upphandling 2021–2025 och företagsklimatranking 2025/2026 | Rad 1684–1690 | Manuellt underlag; årtalsfält, jämförelseår, rubriker och källnoter behöver ändras tillsammans. |
| Budgetmodellens koefficienter | Rad 2541, 2692, 2702 | Bland annat 55 %, 78 %, 95 000 kr per ung, 230 000 kr per person 80+ och 70 % finansieringsantagande. Underlag, prisår och ansvar för omprövning saknas. |
| Tidssimulatorns schabloner | Rad 2790, 2841–2845 | 1,4 lönepåslag, 160 timmar/månad, 7,5 timmar/dag, 1 600 timmar/år. Flera förklaras i gränssnittet men har inget dokumenterat beslutsdatum eller ansvar. |
| Geografier, kartpositioner, KPI-ID:n, enheter och värdering av upp/nedgång | Rad 1662–2045 | Konfiguration är normalt fast, men måste stämmas av vid definitionsändringar. Generellt högre=bra passar inte automatiskt alla volymmått. |

Hårdkodning är inte i sig bevis på felaktig statistik. Problemet är att webbplatsens allmänna beteckning livejämförelser inte gör skillnaden mellan aktuella API-svar och fasta utdrag tillräckligt tydlig.

## Dokumentation

Ursprungsprojektets enda versionshanterade fil är `index.html`. Det fanns ingen README, testsvit, separat datakatalog, importkod, underhållsinstruktion eller egen automatiserad test-/publiceringskonfiguration.

Det finns användbar dokumentation i gränssnittet: källnamn, flera KPI-ID:n, periodförklaring, information om kommun/organisation, schabloner i tidssimulatorn och en upphandlingsnot om ändrad nämnare mellan åren. Det saknas däremot en samlad beskrivning av importsteg, exakta källfiler/uttag, enheter, sekretesshantering, datatäckning, prisår, godkännande och ansvar. Den nya README-filen förklarar hur kopian och testerna startas; detta ersätter inte dessa sakuppgifter.

## Funktion och teknisk förvaltning

- **API-avbrott maskeras som dataluckor.** Ett simulerat HTTP 503 gav nio kort med texten att Kolada saknar värde och statusen Senast laddad. `loadRegionMetric`, rad 4498–4508, fångar felen; anroparna kontrollerar inte felmarkeringen. Även felresultat kan sedan ligga kvar i minnescachen. Separera fel från legitimt bortfall och ge möjlighet att försöka igen.
- **Snabbt flikbyte ger körfel.** Budgetsimulator följd av tidssimulator innan svaren kommit gav `Cannot set properties of null (setting 'innerHTML')`. Simulatorns fortsättning och felhantering skriver till element som redan försvunnit, rad 2517–2525. Avbryt eller ignorera inaktuella laddningar med en identifierare för den aktiva vyn.
- **Mobilvyn blir för bred.** Vid 390 px blev dokumentet 556 px brett, bland annat genom befolkningsandels- och jämförelsetabeller. Lägg breda tabeller i en egen rullbar yta och kontrollera att hela sidan håller mobilbredd.
- **Beroenden saknar övervakning.** Kartor kräver Leaflet 1.9.4 från unpkg, OpenStreetMap och Trafikverkets WMS. Testet kontrollerade Leaflets grundfunktion men ersatte kartbilder; WMS-kamerornas innehåll och kartornas faktiska leverans är inte verifierade. HaV- och Kolada-svar fungerade vid källkontrollen. Ett SCB-anrop gav tillfälligt 429 under arbetet; slutkontrollen lyckades. Det visar behovet av att hantera begränsningar och tillfälliga avbrott.
- **Cache och hämtning behöver tydliga regler.** Minnescachen har ingen livslängd, API-pagination följs inte i applikationen och de flesta anrop har ingen tidsgräns. `loadedTabs` fylls men används inte för att förhindra omladdning. Inget faktiskt pagineringsbortfall är konstaterat för de enskilda serierna i denna kontroll.

## Underhåll över tid

Följande är ett förslag till förvaltning. Ingen ansvarig person är utsedd genom denna granskning, och inga schemalagda jobb har skapats.

| När | Uppgift | Föreslagen ansvarsfunktion | Kontroll innan publicering |
| --- | --- | --- | --- |
| Nu | Rätta null/status, omsättningsenhet, upphandlingsår/nämnare och hantering av ofullständiga data | Utvecklare tillsammans med statistikansvarig | Datatesterna ska gå igenom och riktiga exempel ska stämmas av i gränssnittet. |
| Varje månad efter källans publicering | Uppdatera eller automatisera arbetslöshet; kontrollera senaste månad och jämförelseperiod | Statistikansvarig | Full täckning, unika kommun/månad-nycklar, rimliga andelar, daterat källuttag. |
| Vid SCB:s årliga fordonsutgåva | Hämta senaste två år, stäm av fordonsslag och matcha befolkningens år | Statistikansvarig och teknisk förvaltare | Avstämning kommun/län/rike och inga ofullständiga totalsummor. |
| Vid nya upphandlings- och rankingutgåvor | Importera källfiler och bedöm ändrade definitioner, täckning och jämförelsebarhet | Upphandlingsfunktion och statistikansvarig | Rätt nämnare per år, period per mått, dokumenterat bortfall och aktuella rubriker. |
| Minst kvartalsvis | Kontrollera KPI-definitioner, enheter, periodlogik, källstatus och externa tjänster | Statistikansvarig och teknisk förvaltare | Ändringar jämförs mot datakatalogen; inga tysta byten av definition eller skala. |
| Årligen | Ompröva simulatorernas schabloner och prisår | Ekonomi/HR med teknisk förvaltare | Antaganden, beslutsdatum, giltighet och ansvar anges. |
| Vid varje ändring | Kör datatester, webbläsartester och ett kontrollerat källstickprov | Utvecklare | Mobil, avbrott, snabba byten, saknade värden och verkliga KPI-exempel fungerar. |

För varje dataserie bör en datakatalog innehålla källa/URL, KPI eller tabellkod, definition, enhet, geografi, periodtyp, nämnare/aggregation, uppdateringsfrekvens, senaste mätperiod, hämtningstid, ansvarsfunktion, tillåtna statusar och hur för gammal data märks.

Ett hållbart nästa steg är att flytta de inbakade tabellerna till versionshanterade datafiler och lägga till reproducerbara importsteg som validerar innehållet före publicering. Spara senast godkända utdrag vid källavbrott och märk dem med både mätperiod och hämtningsdatum. Visa om ett mått kommer från API eller ett fast utdrag. Årtal och källnoter bör hämtas ur samma metadata som själva värdena.

## Avgränsning

Kontrollen täcker hela filens dataladdning/centrala beräkningar, katalogexistens för 165 KPI-ID:n, verklig historik för Sävsjö, ett sexkommunsexempel och de beskrivna webbläsarfallen. Den är inte en fullständig avstämning av varje värde för alla kommuner. De manuella upphandlings- och rankingtalen har strukturellt kontrollerats men inte jämförts rad för rad mot originaluttag; ingen sådan importkod eller källfil följde med. PDF-utskrift, full tillgänglighetsgranskning och faktiska WMS-kartlager återstår att verifiera om de är viktiga inför publicering.
