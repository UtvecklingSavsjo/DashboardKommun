# Rättningar och publicering

Utgångspunkt: GRANSKNING.md och användarens uppdrag att rätta verifierade fel och lägga projektet i UtvecklingSavsjo/DashboardKommun.

Behåll den statiska webbplatsen. Ändra beräkningar och felhantering i index.html, utöka befintliga tester och uppdatera dokumentationen. Uppgifter från manuella uttag får inte ersättas med påhittade värden.

1. Datakontrakt: null, sekretess, total/kön, borttagning, gemensamma perioder, fullständiga grupper, enheter och precision. Bekräfta först befintliga röda tester, lägg till gränsfall och gör dem gröna.
2. Presentation och källor: rätt upphandlingsår/nämnare, period per mått, befolkningsnämnare från samma år, tydligt kommunmedel och statiska utdrag. SCB ska använda senaste år med märkt reservdata vid avbrott.
3. Robusthet: förhindra uppdateringar av lämnade vyer, visa verkliga hämtningsfel, tidsbegränsa anrop, följ pagination och undvik att cachelagra fel. Tabellen ska rulla inom mobilbredden.
4. Verifiering: samtliga data- och webbläsartester, verkliga källstickprov och oberoende slutgranskning. Uppdatera README och dokumentera kvarstående manuellt underhåll.
5. Publicering: kontrollera att målrepot är tomt, publicera utan att skriva över någon annans arbete och verifiera samma commit på GitHub.

Särskilda kontroller: olika år i en kvot, saknad senaste period med äldre värden, parallella kommun-/flik-/måttbyten, delvis API-avbrott, schemaändring och SCB:s trafikslag.

Status: baseline 19 datatester, 11 underkända; webbläsare 25 kontroller, 5 underkända. Målrepot tomt vid start. Ingen produktionspublicering via GitHub Pages ingår i uppdraget.
