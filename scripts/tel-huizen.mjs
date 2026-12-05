// Telt per straat in Groot-Temse hoeveel adressen (huisnummers) er zijn, uit OpenStreetMap
// (in Vlaanderen gebaseerd op het officiële adressenregister CRAB/Adressenregister).
// Resultaat: data/temse-huizen.json  { "Kouterstraat": { "huizen": 123, "deelgemeente": "Temse" }, ... }
import { writeFileSync, mkdirSync } from 'node:fs';
const Q = `[out:json][timeout:180];
area["name"="Temse"]["admin_level"="8"]->.t;
rel(area.t)["boundary"="administrative"]["admin_level"="9"];
map_to_area->.d;
foreach.d->.x(
  .x out tags;
  nwr(area.x)["addr:housenumber"]["addr:street"];
  out tags;
);
nwr(area.t)["addr:housenumber"]["addr:street"];
out tags;`;
const SERVERS = ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'];
let data;
ronde: for (let r = 1; r <= 4; r++) {
  if (r > 1) await new Promise(z => setTimeout(z, 90000));
  for (const s of SERVERS) {
    try {
      const res = await fetch(s, { method: 'POST', body: 'data=' + encodeURIComponent(Q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'waasup.be huizen (info@waasup.be)' }, signal: AbortSignal.timeout(200000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
      if (data.elements?.length) { console.log('OK via', s, data.elements.length); break ronde; }
    } catch (e) { console.log('Mislukt:', s, e.message); }
  }
}
if (!data?.elements?.length) { console.error('Geen data'); process.exit(1); }
const deel = {};           // "straat|nr" -> deelgemeente
const alle = {};           // straat -> Set(nr)
let huidig = null, inDeel = true;
for (const e of data.elements) {
  if (e.type === 'area') { huidig = e.tags.name; continue; }
  const st = e.tags['addr:street'], nr = String(e.tags['addr:housenumber']).trim().toLowerCase().split(/[;,]/);
  for (const n of nr) {
    const k = st + '|' + n.trim();
    if (huidig && !(k in deel)) deel[k] = huidig;
    (alle[st] ||= new Set()).add(n.trim());
  }
}
const uit = {};
for (const [st, set] of Object.entries(alle).sort((a, b) => a[0].localeCompare(b[0], 'nl'))) {
  const tel = {};
  for (const n of set) { const d = deel[st + '|' + n]; if (d) tel[d] = (tel[d] || 0) + 1; }
  const top = Object.entries(tel).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  uit[st] = { huizen: set.size, deelgemeente: top.join(' / ') || null };
}
mkdirSync('data', { recursive: true });
writeFileSync('data/temse-huizen.json', JSON.stringify(uit, null, 1));
console.log(Object.keys(uit).length, 'straten,', Object.values(uit).reduce((a, b) => a + b.huizen, 0), 'adressen');
console.log('Deelgemeenten:', [...new Set(Object.values(deel))].join(', '));
