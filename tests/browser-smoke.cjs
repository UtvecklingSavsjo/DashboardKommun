const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { root } = require('./dashboard-harness.cjs');
const playwrightPath = process.env.PLAYWRIGHT_MODULE || path.join(process.env.TEMP || '/tmp', 'dashboardkommun-audit-runtime', 'node_modules', 'playwright');
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(playwrightPath); }
const { chromium } = playwright;
const liveSnapshot = JSON.parse(fs.readFileSync(path.join(root,'audit-results/live-sources.json'),'utf8'));
const regressionSnapshot = require('./fixtures/kolada-regressions.json');
const out = path.join(root, 'audit-results');
fs.mkdirSync(out, { recursive: true });
const reviewedDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const result = { reviewedDate, retrievedAt: new Date().toISOString(), mode:'controlled API fixtures; not validation of official statistics', tabs:[], errors:[] };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');

const server = http.createServer((req,res) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, {'content-type':'text/html; charset=utf-8'});
    res.end(fs.readFileSync(path.join(root,'index.html')));
  } else { res.writeHead(404); res.end(); }
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({...(process.env.BROWSER_CHANNEL === 'chromium' ? {} : {channel:process.env.BROWSER_CHANNEL || 'msedge'}), headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000},locale:'sv-SE',timezoneId:'Europe/Stockholm'});
    page.on('pageerror',error=>result.errors.push(error.message));
    let mode = 'normal';
    const pending = new Set();
    await page.route('**/*', async route=>{
      const url = new URL(route.request().url());
      if (mode === 'slow' && ['gw.havochvatten.se','www.statistikdatabasen.scb.se'].includes(url.hostname))
        await new Promise(resolve=>setTimeout(resolve,350));
      if (url.hostname === 'unpkg.com') {
        const file=url.pathname.endsWith('.css')?'leaflet/dist/leaflet.css':'leaflet/dist/leaflet.js';
        return route.fulfill({contentType:file.endsWith('.css')?'text/css':'application/javascript',body:fs.readFileSync(require.resolve(file))});
      }
      if (url.hostname === 'api.kolada.se') {
        if (mode === 'outage') return route.fulfill({status:503,body:'test outage'});
        const delay = mode === 'slow' ? 350 : 0;
        if(delay) await new Promise(resolve=>setTimeout(resolve,delay));
        const id = url.pathname.split('/').at(-1);
        const region = url.pathname.split('/')[4];
        if (mode === 'source-snapshot') {
          const fixed=regressionSnapshot.observations.filter(r=>r.kpi===id&&r.municipality===region);
          return route.fulfill({json:{values:fixed.length?fixed:liveSnapshot.observations.filter(r=>r.kpi===id&&r.municipality===region),next_url:null}});
        }
        const n = {'N01951':10000,'N01919':2000,'N01955':6000,'N01938':2000,'N01957':500,'N00903':200000,'N00900':33,'N00901':22,'N03007':1000,'N03040':80000,'N03046':50000,'N03132':6000}[id] || 40;
        return route.fulfill({json:{values:[2024,2025].map(period=>({period,kpi:id,municipality:region,values:[{gender:'T',value:n+(period===2024?-1:0),status:'',isdeleted:false}]})),next_url:null}});
      }
      if (url.hostname === 'www.statistikdatabasen.scb.se') {
        const regions=['00','06','0604','0617','0642','0643','0662','0665','0680','0682','0683','0684','0685','0686','0687'];
        const types=['10','20','21','22','30','40','50','60','70','71','72','80'];
        return route.fulfill({json:route.request().method()==='POST'
          ? {columns:[{code:'Region'},{code:'Fordonsslag'},{code:'Tid'},{code:'ContentsCode'}],data:regions.flatMap(region=>types.flatMap(type=>['2024','2025'].map(year=>({key:[region,type,year],values:['100']}))))}
          : {title:'SCB testdata',variables:[{code:'Region',values:regions},{code:'Fordonsslag',values:types},{code:'ContentsCode',values:['TK1001AC']},{code:'Tid',values:['2024','2025']}]}});
      }
      if (url.hostname === 'gw.havochvatten.se' && url.pathname.endsWith('/forecasts') && mode==='forecast-outage')
        return route.fulfill({status:503,body:'test forecast outage'});
      if (url.hostname === 'gw.havochvatten.se') return route.fulfill({json:url.pathname.endsWith('/forecasts') ? {forecasts:[]} : {
        watersAndAdvisories:[{bathingWater:{id:'test-water',name:'Testbad',municipality:{id:'0684',name:'Sävsjö'},samplingPointPosition:{latitude:57.4,longitude:14.6},euType:true},adviceAgainstBathing:[]}]
      }});
      if (url.hostname.endsWith('tile.openstreetmap.org') || url.hostname === 'geo-netinfo.trafikverket.se')
        return route.fulfill({contentType:'image/png',body:png});
      return route.continue();
    });
    page.on('request',req=>{if(req.url().includes('api.kolada.se')||req.url().includes('gw.havochvatten.se'))pending.add(req);});
    page.on('requestfinished',req=>pending.delete(req));
    page.on('requestfailed',req=>pending.delete(req));
    const settle = async()=>{
      await page.waitForFunction(()=>!document.getElementById('load-status').textContent.startsWith('Laddar'),{timeout:15000});
      const start = Date.now();
      while(pending.size&&Date.now()-start<15000) await page.waitForTimeout(50);
      await page.waitForTimeout(100);
    };
    await page.goto(`http://127.0.0.1:${server.address().port}`,{waitUntil:'networkidle'});
    const tabs = await page.locator('.tab-btn').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.tab,label:n.textContent.trim()})));
    for (const tab of tabs) {
      const before = result.errors.length;
      await page.locator(`.tab-btn[data-tab="${tab.id}"]`).click();
      await settle();
      result.tabs.push({...tab, status:await page.locator('#load-status').innerText(),
        panel:await page.locator(`#main #${tab.id}`).count(),
        loading:await page.locator('#main').innerText().then(x=>x.includes('Laddar...')),
        errors:result.errors.slice(before)});
    }
    await page.locator('.tab-btn[data-tab="population"]').click();
    await settle();
    await page.locator('#municipality-select').selectOption('0680');
    await settle();
    result.municipalitySwitch = {name:await page.locator('#current-name').innerText(),panel:await page.locator('#main #population').count()};
    await page.locator('#population-metric').selectOption('N01994');
    await settle();
    result.metricSwitch = await page.locator('#population-selected-title').innerText();
    await page.evaluate(()=>{
      const notice=document.createElement('div');notice.textContent='TESTDATA – inte officiell statistik';
      notice.style.cssText='position:fixed;top:0;left:0;z-index:99999;background:#ffed93;color:#111;padding:6px;font-weight:bold';
      document.body.appendChild(notice);
    });
    await page.screenshot({path:path.join(out,'desktop-population.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:path.join(out,'mobile-population.png'),fullPage:true});
    result.mobile = await page.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth}));
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('.tab-btn[data-tab="procurement"]').click();
    await settle();
    result.procurementCardYears = await page.locator('#procurement .card .mini-row').allTextContents();
    mode='source-snapshot';
    await page.locator('#municipality-select').selectOption('0684');
    await page.evaluate(()=>metricCache.clear());
    await page.locator('.tab-btn[data-tab="migration"]').click();
    await settle();
    const live=JSON.parse(fs.readFileSync(path.join(out,'live-sources.json'),'utf8'));
    const nullKpi=regressionSnapshot.observations.find(m=>m.kpi==='N01986');
    result.officialNullRendering={id:'N01986',period:nullKpi.period,sourceValue:nullKpi.values.find(v=>v.gender==='T').value,
      displayed:await page.locator('#migration #card-N01986 .value').innerText()};
    await page.locator('.tab-btn[data-tab="business"]').click();
    await settle();
    result.officialTurnoverRendering={id:'N45703',unit:'tkr/inv',sourceValue:regressionSnapshot.observations.find(m=>m.kpi==='N45703').values.find(v=>v.gender==='T').value,
      displayed:await page.locator('#business #card-N45703 .value').innerText()};
    // Test a real service failure separately from unavailable official observations.
    mode='outage';
    await page.evaluate(()=>metricCache.clear());
    await page.locator('.tab-btn[data-tab="overview"]').click();
    await settle();
    result.outage = {status:await page.locator('#load-status').innerText(),missingCards:await page.locator('#main .value').allTextContents(),messages:await page.locator('#main .delta').allTextContents()};
    // Navigating away while an asynchronous panel is loading must not crash.
    mode='slow';
    await page.evaluate(()=>metricCache.clear());
    const beforeRace = result.errors.length;
    for (const id of ['budgetsimulator','map','bathing','vehicles','population']) {
      await page.evaluate(()=>{metricCache.clear();bathingWaterCache=null;bathingForecastCache=null;vehicleTrafficCache=null;});
      await page.locator(`.tab-btn[data-tab="${id}"]`).click();
      await page.locator('.tab-btn[data-tab="timesimulator"]').click();
      await page.waitForTimeout(1200);
      if (await page.locator('#main section').first().getAttribute('id')!=='timesimulator') result.errors.push(`Stale panel after ${id}`);
    }
    result.fastTabSwitch = {errors:result.errors.slice(beforeRace),active:await page.locator('.tab-btn.active').getAttribute('data-tab'),panel:await page.locator('#main section').first().getAttribute('id')};
    await page.evaluate(()=>metricCache.clear());
    await page.locator('.tab-btn[data-tab="population"]').click();
    await page.locator('#population-metric').selectOption('N01994');
    await settle();
    result.metricChangedWhileLoading = await page.locator('#population-selected-title').innerText();
    await page.evaluate(()=>vehicleTrafficCache=null);
    await page.locator('.tab-btn[data-tab="vehicles"]').click();
    await page.locator('#vehicle-type-select').selectOption('10');
    await settle();
    result.vehicleTypeChangedWhileLoading = await page.locator('#vehicle-selected-title').innerText();
    mode='forecast-outage';
    await page.evaluate(()=>{bathingWaterCache=null;bathingForecastCache=null;});
    await page.locator('.tab-btn[data-tab="bathing"]').click();
    await settle();
    result.forecastOutage={status:await page.locator('#load-status').innerText(),
      count:await page.locator('#bath-cards .card').nth(2).locator('.value').innerText(),
      places:await page.locator('#bath-cards .card').nth(0).locator('.value').innerText()};
    result.checks = [
      ...result.tabs.map(t=>({name:`tab:${t.id}`,pass:t.panel===1&&!t.loading&&t.errors.length===0})),
      {name:'municipality-switch',pass:result.municipalitySwitch.name==='Jönköping'&&result.municipalitySwitch.panel===1},
      {name:'metric-switch',pass:result.metricSwitch.includes('0-19')},
      {name:'mobile-without-page-overflow',pass:result.mobile.documentWidth<=result.mobile.width},
      {name:'outage-status-is-error',pass:!result.outage.status.startsWith('Senast laddad')},
      {name:'fast-tab-switch-without-runtime-error',pass:result.fastTabSwitch.errors.length===0},
      {name:'official-null-is-secret',pass:result.officialNullRendering.displayed==='Sekretess'},
      {name:'official-tkr-unit-is-converted',pass:result.officialTurnoverRendering.displayed.replace(/\s/g,'')===`${regressionSnapshot.expectedTurnoverKr}kr/inv`},
      {name:'metric-title-survives-initial-load',pass:result.metricChangedWhileLoading.includes('andel av totalen')},
      {name:'vehicle-type-survives-initial-load',pass:result.vehicleTypeChangedWhileLoading.startsWith('Personbilar - mätår ')},
      {name:'procurement-six-card-periods',pass:JSON.stringify(result.procurementCardYears)===JSON.stringify(['Mätår2025','Mätår2024','Mätår2026','Mätår2024','Mätår2024','Mätår2024'])},
      {name:'forecast-outage-keeps-places-and-marks-unavailable',pass:result.forecastOutage.places==='1'&&result.forecastOutage.count==='Ej tillgänglig'&&result.forecastOutage.status.includes('kunde inte hämtas')},
      {name:'no-unhandled-page-errors',pass:result.errors.length===0},
    ];
    fs.writeFileSync(path.join(out,'browser-smoke.json'),JSON.stringify(result,null,2));
    console.log(JSON.stringify(result,null,2));
    if(result.checks.some(c=>!c.pass)) process.exitCode=1;
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
