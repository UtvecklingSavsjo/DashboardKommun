const fs = require('node:fs');
const path = require('node:path');
const { loadDashboard, root } = require('./dashboard-harness.cjs');
const d = loadDashboard();
const outDir = path.join(root, 'audit-results');
fs.mkdirSync(outDir, { recursive: true });
const reviewedDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const result = { reviewedDate, retrievedAt: new Date().toISOString(), requests: [], errors: [] };

async function get(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(25000) });
  result.requests.push({ url, status: response.status, cors: response.headers.get('access-control-allow-origin') });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
}
async function values(url) {
  const rows = [];
  const visited = new Set();
  while (url) {
    if (visited.has(url) || visited.size > 50) throw new Error('Pagination loop');
    visited.add(url);
    const data = await (await get(url)).json();
    rows.push(...(data.values || []));
    url = data.next_url || null;
  }
  return rows;
}
async function check(name, fn) {
  try { result[name] = await fn(); }
  catch (error) { result.errors.push({ name, message: error.message }); }
}

(async () => {
  const defs = JSON.parse(JSON.stringify(d.run('[...Object.values(sections).flatMap(s=>s.metrics),...vehicleGeoKoladaMetrics,...vehicleOrganizationMetrics,...Object.values(simulatorMetrics)].filter(m=>!m.afMonthlyKey)')));
  const ids = [...new Set(defs.map(m => m.id))];
  result.metricCount = ids.length;
  result.embedded = JSON.parse(JSON.stringify(d.run(`({
    af:{sourcePeriod:afMonthlyUnemploymentData.sourcePeriod,regions:Object.keys(afMonthlyUnemploymentData.regions).length,points:Object.values({...afMonthlyUnemploymentData.regions,...afMonthlyUnemploymentData.areas}).flatMap(x=>Object.values(x)).flat().length},
    vehicles:{latestYear:embeddedVehicleTrafficData.latestYear,previousYear:embeddedVehicleTrafficData.previousYear,updated:embeddedVehicleTrafficData.updated,regions:Object.keys(embeddedVehicleTrafficData.regions).length},
    procurement:{rows:PROCUREMENT_DATA.length,years:[...new Set(PROCUREMENT_DATA.map(x=>x.year))],missingMunicipalityYears:countyMunicipalityIds.flatMap(id=>[2021,2022,2023,2024,2025].filter(year=>!procurementRow(id,year)).map(year=>({id,year}))),county2025:procurementAggregate(countyMunicipalityIds,2025)},
    nationalPopulation:"Kolada N01951, aligned to the same year as municipality populations"
  })`)));
  await check('deployedMatchesClone', async () => {
    const deployed = Buffer.from(await (await get('https://socsavsjo.github.io/kommun/')).arrayBuffer()).toString('utf8');
    return deployed.replaceAll('\r\n', '\n') === fs.readFileSync(path.join(root, 'index.html'), 'utf8').replaceAll('\r\n', '\n');
  });
  const batches = [];
  for (let i = 0; i < ids.length; i += 25) batches.push(ids.slice(i, i + 25));
  const metadata = [], observations = [];
  // Two requests at a time; avoid a large burst against public services.
  for (const batch of batches) {
    await Promise.all([
      check(`metadataBatch${metadata.length}`, async () => { metadata.push(...await values(`https://api.kolada.se/v3/kpi/${batch.join(',')}`)); return 'ok'; }),
      check(`dataBatch${observations.length}`, async () => { observations.push(...await values(`https://api.kolada.se/v3/data/municipality/0684/kpi/${batch.join(',')}`)); return 'ok'; }),
    ]);
  }
  result.metadata = metadata.map(m => ({ id: m.id, title: m.title, description: m.description, publication_date: m.publication_date, publ_period: m.publ_period }));
  result.unknownKpis = ids.filter(id => !metadata.some(m => m.id === id));
  const byKpi = ids.map(id => {
    const rows = observations.filter(r => r.kpi === id).sort((a,b) => Number(a.period)-Number(b.period));
    const latest = rows.at(-1);
    return {
      id, app: defs.find(m => m.id === id), officialTitle: metadata.find(m => m.id === id)?.title,
      rows: rows.length, latestPeriod: latest?.period, latestValues: latest?.values,
      nullTotal: rows.filter(r => r.values?.some(v => v.gender === 'T' && v.value === null)).length,
      missingTotal: rows.filter(r => !r.values?.some(v => v.gender === 'T')).length,
      deletedTotal: rows.filter(r => r.values?.some(v => v.gender === 'T' && v.isdeleted)).length,
    };
  });
  result.observations = observations;
  result.savsjo = { rows: observations.length, byKpi,
    nullTotal: byKpi.reduce((s,m) => s+m.nullTotal,0), missingTotal: byKpi.reduce((s,m) => s+m.missingTotal,0),
    latestNull: byKpi.filter(m => m.latestValues?.some(v => v.gender === 'T' && v.value === null)).map(m=>m.id),
    emptyKpis: byKpi.filter(m => !m.rows).map(m => m.id),
    futurePeriods: byKpi.filter(m => Number(m.latestPeriod)>Number(reviewedDate.slice(0,4))).map(m=>({id:m.id,period:m.latestPeriod,title:m.officialTitle})) };
  await check('highlandAgeShare', async () => {
    const rows = await values(`https://api.kolada.se/v3/data/municipality/${d.run('highlandIds.join(",")')}/kpi/N01951,N01919,N01994`);
    const years = [...new Set(rows.map(r => Number(r.period)))].sort((a,b)=>b-a);
    const total = (id,kpi,year) => rows.find(r=>r.municipality===id&&r.kpi===kpi&&Number(r.period)===year)?.values.find(v=>v.gender==='T')?.value;
    const group = d.run('[...highlandIds]');
    const year = years.find(y => group.every(id => ['N01951','N01919','N01994'].every(kpi=>Number.isFinite(total(id,kpi,y)))));
    if (!year) throw new Error('No common year');
    const points = group.map(id=>({id,population:total(id,'N01951',year),young:total(id,'N01919',year),share:total(id,'N01994',year)}));
    return { year, points, appUnweighted:points.reduce((s,p)=>s+p.share,0)/points.length,
      populationShare:100*points.reduce((s,p)=>s+p.young,0)/points.reduce((s,p)=>s+p.population,0) };
  });
  await check('scbVehicleMetadata', async () => {
    const url = `${d.run('SCB_VEHICLE_API_BASE')}/FordonTrafik`;
    const metadata = await (await get(url)).json();
    const time = metadata.variables?.find(v=>v.code==='Tid');
    return { url, title:metadata.title, latestYear:time?.values?.at(-1), variables:metadata.variables };
  });
  await check('vehicleLoader', async () => {
    const app=loadDashboard({fetch});
    const traffic=await app.run('loadVehicleTrafficData()');
    return {latestYear:traffic.latestYear,previousYear:traffic.previousYear,fallback:traffic.fallback,error:traffic.error,
      regions:Object.keys(traffic.regions).length,savsjoCars:traffic.regions['0684']?.[traffic.latestYear]?.['10']};
  });
  await check('hav', async () => {
    const waters = await (await get(`${d.run('HAV_API_BASE')}/bathing-waters`)).json();
    const forecasts = await (await get(`${d.run('HAV_API_BASE')}/forecasts`)).json();
    const sample = forecasts.forecasts?.[0];
    return { waterCount:waters.watersAndAdvisories?.length, forecastCount:forecasts.forecasts?.length,
      forecastSample:sample, countyWaterCount:waters.watersAndAdvisories?.filter(x=>d.run('countyMunicipalityIds').includes(String(x.bathingWater?.municipality?.id).padStart(4,'0'))).length };
  });
  fs.writeFileSync(path.join(outDir, 'live-sources.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ metricCount:result.metricCount,deployedMatchesClone:result.deployedMatchesClone,
    embedded:result.embedded,unknownKpis:result.unknownKpis,savsjo:{rows:result.savsjo.rows,nullTotal:result.savsjo.nullTotal,missingTotal:result.savsjo.missingTotal,latestNull:result.savsjo.latestNull,emptyKpis:result.savsjo.emptyKpis},
    highlandAgeShare:result.highlandAgeShare,scbVehicleLatestYear:result.scbVehicleMetadata?.latestYear,hav:result.hav&&{waterCount:result.hav.waterCount,forecastCount:result.hav.forecastCount,countyWaterCount:result.hav.countyWaterCount},errors:result.errors },null,2));
  if (result.errors.length) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
