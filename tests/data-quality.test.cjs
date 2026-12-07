const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDashboard, html } = require('./dashboard-harness.cjs');
const plain = value => JSON.parse(JSON.stringify(value));

test('JavaScript parses and all 13 municipality IDs are unique', () => {
  const d = loadDashboard();
  assert.equal(d.run('municipalities.length'), 13);
  assert.equal(d.run('new Set(municipalities.map(x => x.id)).size'), 13);
});

test('a measured zero remains a measured zero', () => {
  const d = loadDashboard();
  assert.deepEqual(plain(d.run('valuesByYear([{period:2025, values:[{gender:"T",value:0}]}])')),
    [{ period: 2025, value: 0, status: '' }]);
});

test('missing null must not become a measured zero', () => {
  const d = loadDashboard();
  assert.equal(d.run('valuesByYear([{period:2025,values:[{gender:"T",value:null,status:"Saknas"}]}]).length'), 0);
});

test('empty string must not become a measured zero', () => {
  const d = loadDashboard();
  assert.equal(d.run('valuesByYear([{period:2025,values:[{gender:"T",value:""}]}]).length'), 0);
});

test('a gender-specific observation must not silently replace total T', () => {
  const d = loadDashboard();
  assert.equal(d.run('valuesByYear([{period:2025,values:[{gender:"K",value:42}]}]).length'), 0);
});

test('an isdeleted observation must not be used', () => {
  const d = loadDashboard();
  assert.equal(d.run('valuesByYear([{period:2025,values:[{gender:"T",value:42,isdeleted:true}]}]).length'), 0);
});

test('a complete group sum reconciles', () => {
  const d = loadDashboard();
  assert.equal(d.run('aggregateGroup("g",["a","b"],{aggregate:"sum"},{a:{series:[{period:2025,value:10}]},b:{series:[{period:2025,value:20}]}}).latest.value'), 30);
});

test('a partial group must not be presented as a complete total', () => {
  const d = loadDashboard();
  const result = d.run('aggregateGroup("g",["a","b"],{aggregate:"sum"},{a:{series:[{period:2025,value:10}]},b:{series:[]}})');
  assert.ok(!result.latest || result.latest.complete === false,
    `Partial group presented without coverage warning: ${JSON.stringify(result.latest)}`);
});

test('2025 procurement environmental share uses the documented procurement denominator', () => {
  const d = loadDashboard();
  const expected = d.run('PROCUREMENT_DATA.filter(x=>x.year===2025).reduce((s,x)=>s+x.miljoAndel*x.upphandlingar,0)/PROCUREMENT_DATA.filter(x=>x.year===2025).reduce((s,x)=>s+x.upphandlingar,0)');
  assert.ok(expected > 0);
  assert.equal(d.run('procurementAggregate(countyMunicipalityIds,2025).miljoAndel'), expected);
});

test('procurement cards must not label 2025/2026 observations as 2024', () => {
  const d = loadDashboard();
  const card = d.run('procurementCard("Upphandlingar","18","Jämförelse",2025)');
  assert.match(card, /Mätår<\/span><strong>2025/);
});

test('procurement rows have unique municipality-year keys and valid non-null percentages', () => {
  const d = loadDashboard();
  assert.equal(d.run('new Set(PROCUREMENT_DATA.map(x=>`${x.id}:${x.year}`)).size'), d.run('PROCUREMENT_DATA.length'));
  assert.equal(d.run('PROCUREMENT_DATA.some(x=>[x.miljoAndel,x.socialAndel,x.overprovadeAndel].some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))'), false);
});

test('embedded AF series have unique increasing periods and valid percentage values', () => {
  const d = loadDashboard();
  assert.equal(d.run(`Object.values({...afMonthlyUnemploymentData.regions,...afMonthlyUnemploymentData.areas})
    .some(region=>Object.values(region).some(series=>series.some((p,i)=>!Number.isFinite(p.value)||p.value<0||p.value>100||(i>0&&series[i-1].period>=p.period))))`), false);
});

test('vehicle totals must not count empty objects as zero', () => {
  const d = loadDashboard();
  assert.equal(d.run('vehicleTrafficValue({regions:{"0684":{"2025":{}}}},"0684","total","2025")'), null);
});

test('API failure is retained on region result', async () => {
  const d = loadDashboard({ fetch: async () => { throw new Error('test outage'); } });
  const result = await d.run('loadRegionMetric("0684",{id:"N01951"})');
  assert.equal(result.latest, null);
  assert.match(result.error.message, /test outage/);
});

test('dependency ratio requires all component counts', () => {
  const d = loadDashboard();
  d.run(`renderDependencyRatio("population", [
    {metric:{id:"N01919"},byId:{"0684":{}},highland:{},county:{}},
    {metric:{id:"N01955"},byId:{"0684":{latest:{period:2025,value:100}}},highland:{},county:{}},
    {metric:{id:"N01938"},byId:{"0684":{latest:{period:2025,value:20}}},highland:{},county:{}}
  ])`);
  assert.doesNotMatch(d.elements.get('population-dependency-ratio-table').innerHTML, /20 per 100/);
});

test('crime rate conversion uses a population from the same year', () => {
  const d = loadDashboard();
  assert.equal(d.run('convertPer100kToCount([{period:2025,value:500}],[{period:2024,value:10000}]).length'), 0);
  assert.equal(d.run('convertPer100kToCount([{period:2025,value:500}],[{period:2025,value:10000}])[0].value'), 50);
});

test('HTML declares Swedish and a mobile viewport', () => {
  assert.match(html, /<html lang="sv">/);
  assert.match(html, /name="viewport"/);
});

test('N45703 source unit tkr/inv must be preserved or converted to kr/inv', () => {
  const d = loadDashboard();
  const formatted = d.run('formatValue(481.622416,sections.business.metrics.find(x=>x.id==="N45703"))');
  assert.ok(formatted.includes('tkr') || formatted.replace(/\s/g,'') === '481622kr/inv',
    `Source value 481.622416 tkr/inv was displayed as ${formatted}`);
});

test('Gini indices retain three decimals needed to compare income inequality', () => {
  const d = loadDashboard();
  assert.equal(d.run('formatValue(0.274,sections.income.metrics.find(x=>x.id==="N00997"))'), '0,274');
});

test('only periods valid as of today can become a latest observation', () => {
  const d = loadDashboard();
  assert.equal(d.run('valuesByYear([{period:2099,values:[{gender:"T",value:42}]}]).length'), 0);
});

test('latest missing or private observation is not silently replaced by an older year', async () => {
  const d = loadDashboard({fetch:async()=>({ok:true,json:async()=>({values:[
    {period:2024,values:[{gender:'T',value:100,status:''}]},
    {period:2025,values:[{gender:'T',value:null,status:'Privacy'}]}
  ]})})});
  const row=await d.run('loadRegionMetric("0684",{id:"N01986"})');
  assert.equal(row.latest,null);
  assert.equal(row.unavailable.status,'Privacy');
});

test('paginated data includes later pages', async () => {
  let calls=0;
  const d=loadDashboard({fetch:async()=>({ok:true,json:async()=>++calls===1
    ? {values:[{period:2024,values:[{gender:'T',value:1}]}],next_url:'https://api.kolada.se/v3/page2'}
    : {values:[{period:2025,values:[{gender:'T',value:2}]}],next_url:null}})});
  assert.equal((await d.run('loadRegionSeries("0684","N01951")')).length,2);
});

test('an incomplete newer year is not replaced by an unlabelled older group total', () => {
  const d=loadDashboard();
  const row=d.run('aggregateGroup("g",["a","b"],{aggregate:"sum"},{a:{series:[{period:2024,value:1},{period:2025,value:2}]},b:{series:[{period:2024,value:3}]}})');
  assert.ok(!row.latest||row.latest.complete===false);
});

test('dependency ratio uses a common year rather than mixing latest counts', () => {
  const d=loadDashboard();
  d.run(`renderDependencyRatio("population",[
    {metric:{id:"N01919"},byId:{"0684":{series:[{period:2024,value:10}],latest:{period:2024,value:10}}},highland:{},county:{}},
    {metric:{id:"N01955"},byId:{"0684":{series:[{period:2024,value:100},{period:2025,value:200}],latest:{period:2025,value:200}}},highland:{},county:{}},
    {metric:{id:"N01938"},byId:{"0684":{series:[{period:2024,value:20}],latest:{period:2024,value:20}}},highland:{},county:{}}
  ])`);
  assert.match(d.elements.get('population-dependency-ratio-table').innerHTML,/30 per 100/);
});

test('procurement missing shares do not become zero in a weighted result', () => {
  const d=loadDashboard();
  assert.equal(d.run('procurementWeightedPercent([{year:2025,upphandlingar:5,miljoAndel:40},{year:2025,upphandlingar:5,miljoAndel:null}],"miljoAndel")'),null);
});

test('empty simulator data stops calculation instead of manufacturing zero finances', async () => {
  const d=loadDashboard({fetch:async()=>({ok:true,json:async()=>({values:[]})})});
  await assert.rejects(d.run('loadBudgetSimulatorBase()'),/saknas|basvärden/i);
});

test('vehicles select the latest two years from source metadata', async () => {
  const d=loadDashboard({fetch:async(url,options)=>({ok:true,json:async()=>options?.method==='POST'
    ? {columns:[{code:'Region'},{code:'Fordonsslag'},{code:'Tid'},{code:'ContentsCode'}],data:[{key:['0684','10','2026'],values:['123']}]}
    : {variables:[{code:'Region',values:['0684']},{code:'Fordonsslag',values:['10','20','21','22','30','40','50','60','70','71','72','80']},{code:'ContentsCode',values:['TK1001AC']},{code:'Tid',values:['2024','2025','2026']}]}})});
  const traffic=await d.run('loadVehicleTrafficData()');
  assert.equal(traffic.latestYear,'2026');
  assert.equal(traffic.previousYear,'2025');
  assert.equal(traffic.regions['0684']['2026']['10'],123);
});

test('vehicle fallback is explicitly marked when SCB is unavailable', async () => {
  const d=loadDashboard({fetch:async()=>{throw new Error('test outage')}});
  const traffic=await d.run('loadVehicleTrafficData()');
  assert.equal(traffic.fallback,true);
});

test('cars per 1000 inhabitants uses population for the vehicle year', () => {
  const d=loadDashboard();
  d.run('updateVehicleNumberCard=(...args)=>{if(args[0]==="vehicle-cars-per-1000")globalThis.captured=args}');
  d.run('renderVehicleGeoCards(embeddedVehicleTrafficData,{byId:{"0684":{latest:{period:2026,value:20000},series:[{period:2025,value:10000},{period:2026,value:20000}]}},highland:{series:[]},county:{series:[]}})');
  assert.equal(d.run('captured[1]'),658.2);
});

test('procurement cards can use the latest available year for their own measure', () => {
  const d=loadDashboard();
  assert.equal(d.run('procurementLatestRow("0684","kontrakteratVarde").year'),2024);
  assert.equal(d.run('procurementLatestRow("0684","upphandlingar").year'),2025);
});

test('procurement missing numeric cells render as missing, while measured zero stays zero', () => {
  const d=loadDashboard();
  assert.equal(d.run('formatInteger(null)'),'-');
  assert.equal(d.run('formatInteger(undefined)'),'-');
  assert.equal(d.run('formatInteger(0)'),'0');
});

test('an all-private newest year must not revive an older complete group total', () => {
  const d=loadDashboard();
  const result=d.run('aggregateGroup("g",["a","b"],{aggregate:"sum"},{a:{series:[{period:2024,value:6}],unavailable:{period:2025,status:"Privacy"}},b:{series:[{period:2024,value:6}],unavailable:{period:2025,status:"Privacy"}}})');
  assert.equal(result.latest,null);
  assert.equal(result.incomplete,true);
});

test('a supplied AF area rate is not labelled as an unweighted municipality mean', () => {
  const d=loadDashboard();
  assert.equal(d.run('comparisonRows(loadAfMonthlyBundle(afMonthlyMetric("AF_UNEMP_TOTAL","Arbetslöshet","Arbete","total"))).find(row=>row.id==="highland").title'),'Höglandet');
});

test('a failed bathing forecast request is marked unavailable and retried', async () => {
  let calls=0;
  const d=loadDashboard({console:{warn(){}},fetch:async()=>{
    if(++calls===1) throw new Error('test outage');
    return {ok:true,json:async()=>({forecasts:[{bathingWaterId:'a',waterForecasts:[]}]})};
  }});
  const first=await d.run('loadBathingForecasts()');
  assert.ok(first.error);
  assert.equal((await d.run('loadBathingForecasts()')).size,1);
});

test('expired bathing advisories are refreshed when the panel is reopened', async () => {
  let calls=0;
  const d=loadDashboard({fetch:async()=>{calls++;return {ok:true,json:async()=>({watersAndAdvisories:[]})}}});
  await d.run('loadBathingWaters()');
  d.run('bathingWaterFetchedAt=0');
  await d.run('loadBathingWaters()');
  assert.equal(calls,2);
});

test('SCB dimension order is read from response columns', async () => {
  const d=loadDashboard({fetch:async(url,options)=>({ok:true,json:async()=>options?.method==='POST'
    ? {columns:[{code:'Tid'},{code:'Fordonsslag'},{code:'Region'},{code:'ContentsCode'}],data:[{key:['2025','10','0684'],values:['123']}]}
    : {variables:[{code:'Region',values:['0684']},{code:'Fordonsslag',values:['10','20','21','22','30','40','50','60','70','71','72','80']},{code:'ContentsCode',values:['TK1001AC']},{code:'Tid',values:['2024','2025']}]}})});
  const row=await d.run('loadVehicleTrafficData()');
  assert.equal(row.regions['0684']?.['2025']?.['10'],123);
});

test('a new unknown SCB vehicle class cannot silently disappear from totals', async () => {
  const d=loadDashboard({fetch:async()=>({ok:true,json:async()=>({variables:[{code:'Region',values:['0684']},{code:'Fordonsslag',values:['10','90']},{code:'ContentsCode',values:['TK1001AC']},{code:'Tid',values:['2024','2025']}],data:[{key:['0684','10','2025'],values:['123']}]})})});
  assert.equal((await d.run('loadVehicleTrafficData()')).fallback,true);
});

test('SCB requests the documented count measure instead of the first new measure', async () => {
  let query;
  const d=loadDashboard({fetch:async(url,options)=>({ok:true,json:async()=>{
    if(options?.method==='POST') {query=JSON.parse(options.body).query;return {columns:[{code:'Region'},{code:'Fordonsslag'},{code:'Tid'},{code:'ContentsCode'}],data:[{key:['0684','10','2025'],values:['123']}]};}
    return {variables:[{code:'Region',values:['0684']},{code:'Fordonsslag',values:['10','20','21','22','30','40','50','60','70','71','72','80']},{code:'ContentsCode',values:['NEW_MEASURE','TK1001AC']},{code:'Tid',values:['2024','2025']}]};
  }})});
  await d.run('loadVehicleTrafficData()');
  assert.deepEqual(query.find(item=>item.code==='ContentsCode').selection.values,['TK1001AC']);
});
