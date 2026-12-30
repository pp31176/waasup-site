/**
 * WaasUp – bestuurderszone-server (Google Apps Script, gratis)
 *
 * Wat doet dit?
 *  - Aanmelden zonder wachtwoord: een bestuurder vult zijn e-mailadres in op waasup.be/bestuur,
 *    krijgt een code van 6 cijfers per mail en is daarna 30 dagen aangemeld op dat toestel.
 *  - Alleen e-mailadressen in het tabblad "Bestuurders" (Actief = ja) kunnen zich aanmelden.
 *  - Facturen: concept maken en aanpassen, definitief maken. Bij definitief krijgt de factuur het
 *    volgende vaste nummer (JJJJ-001, JJJJ-002, ...) en kan ze daarna door niemand meer gewijzigd
 *    of verwijderd worden. Zo klopt de nummering altijd.
 *  - Boekhouding: inkomsten, uitgaven en balans. Betalingen, boekingen en de gegevens van WaasUp
 *    kan alleen een bestuurder met de rol "beheerder" invullen.
 *  - Verslagen: de beheerder maakt verslagen van bestuursvergaderingen, met bijlagen. De andere bestuurders
 *    kunnen ze lezen en de bijlagen openen. De bijlagen staan in de Drive-map "WaasUp Bestuur - bijlagen",
 *    die met niemand gedeeld is.
 *  - Kalender, evenementen en social media: elke bestuurder ziet ze, de beheerder vult kalender en evenementen aan.
 *    Van deelnemers en vrijwilligers staan er alleen aantallen in, nooit namen.
 *  - Home: cijfers en meldingen voor elke bestuurder. Een bestuurder ziet alleen meldingen met "bestuur": true.
 *  - Het Schip: taken, vrienden en vrijwilligers, partners, mails, subsidies en jaarrekening. Alleen de beheerder
 *    krijgt deze gegevens; de server stuurt ze niet naar de andere bestuurders.
 *  - Het tabblad "Logboek" houdt bij wie wat deed en wanneer.
 *
 * Installeren: zie server/LEESMIJ-bestuur.md
 */

var BLADEN = {
  Bestuurders: ['E-mail', 'Naam', 'Rol', 'Actief'],
  Facturen: ['Id', 'Nummer', 'Status', 'Factuurdatum', 'Vervaldag', 'Partij', 'Bedrag', 'Betaald op', 'Gemaakt door', 'Gemaakt op', 'Definitief op', 'Gegevens'],
  Boekingen: ['Id', 'Datum', 'Soort', 'Categorie', 'Omschrijving', 'Partij', 'Bedrag', 'Factuur', 'Door', 'Op'],
  Verslagen: ['Id', 'Datum', 'Titel', 'Aanwezig', 'Gasten', 'Verslag', 'Bijlagen', 'Gemaakt door', 'Gewijzigd op', 'Gegevens'],
  Kalender: ['Id', 'Datum', 'Uur', 'Titel', 'Plaats', 'Info'],
  Evenementen: ['Id', 'Naam', 'Datum', 'Uur', 'Periode', 'Plaats', 'Fase', 'Stand', 'Te doen'],
  Social: ['Id', 'Datum', 'Uur', 'Kanaal', 'Status', 'Tekst', 'Weergaven', 'Bereik', 'Likes', 'Reacties', 'Delen', 'Bijgewerkt'],
  Stappen: ['Id', 'Wat', 'Stroom', 'Soort', 'Datum', 'Volgorde', 'Klaar', 'Link', 'Nota'],
  Subsidies: ['Id', 'Naam', 'Bedrag', 'Datum', 'Status', 'Voor', 'Link', 'Nota'],
  Begroting: ['Id', 'Gegevens'],
  Overzicht: ['Id', 'Gegevens'],
  Instellingen: ['Sleutel', 'Waarde'],
  Logboek: ['Wanneer', 'Wie', 'Actie', 'Details']
};
var STANDAARD = {
  naam: 'Waas Up vzw', straat: 'Vijfhuizenstraat 13', gemeente: '9140 Temse', ondernemingsnr: 'BE 1035.868.047',
  rpr: 'RPR Gent, afdeling Dendermonde', btwnr: '', email: 'info@waasup.be', web: 'waasup.be', iban: '', bic: '',
  btwStd: '0', termijn: '30', btwNoot: 'Waas Up vzw is niet btw-plichtig. Op deze factuur wordt geen btw aangerekend.',
  voet: 'Bedankt om Temse mee een warm hart toe te dragen.'
};
var AFZENDER = 'WaasUp';
var ANTWOORD_ADRES = 'info@waasup.be';
// In deze tabbladen is alles tekst, zodat Sheets datums en uren niet omzet
var TEKSTBLADEN = ['Kalender', 'Evenementen', 'Social', 'Stappen', 'Subsidies', 'Begroting', 'Overzicht'];
var SESSIE_DAGEN = 30;
var BIJLAGEN_MAP = 'WaasUp Bestuur - bijlagen';
var MAX_BIJLAGE = 10 * 1024 * 1024;

// Eenmalig uitvoeren na het plakken (knop ▶ Uitvoeren, functie "installeer")
function installeer() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(BLADEN).forEach(function (n) {
    var sh = ss.getSheetByName(n) || ss.insertSheet(n);
    if (sh.getLastRow() === 0) { sh.appendRow(BLADEN[n]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, BLADEN[n].length).setFontWeight('bold'); }
  });
  var inst = ss.getSheetByName('Instellingen');
  if (inst.getLastRow() === 1) Object.keys(STANDAARD).forEach(function (k) { inst.appendRow([k, STANDAARD[k]]); });
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('GEHEIM')) p.setProperty('GEHEIM', Utilities.getUuid() + Utilities.getUuid());
  var leeg = ss.getSheetByName('Blad1') || ss.getSheetByName('Sheet1');
  if (leeg && leeg.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(leeg);
  log_('installatie', 'installeer', 'tabbladen klaar');
}

// Eenmalig uitvoeren na de uitbreiding met verslagen: Google vraagt dan toestemming voor Drive.
function zetVerslagenKlaar() {
  ['Verslagen'].concat(TEKSTBLADEN).forEach(blad_); map_();
  log_('installatie', 'zetVerslagenKlaar', 'tabbladen en map klaar');
}

function doGet() { return ContentService.createTextOutput('De WaasUp bestuurderszone-server werkt.'); }

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return uit({ ok: false, fout: 'json' }); }
  try {
    if (d.actie === 'code') return uit(stuurCode(d));
    if (d.actie === 'aanmelden') return uit(aanmelden(d));
    var wie = sessie_(d.token);
    if (!wie) return uit({ ok: false, fout: 'sessie' });
    var slot = LockService.getScriptLock();
    slot.waitLock(20000);
    try {
      switch (d.actie) {
        case 'alles': return uit(alles(wie));
        case 'concept': return uit(bewaarConcept(wie, d.factuur));
        case 'concept-weg': return uit(verwijderConcept(wie, d.id));
        case 'definitief': return uit(maakDefinitief(wie, d.factuur));
        case 'betaald': return uit(zetBetaald(wie, d.id, d.op));
        case 'boeking': return uit(bewaarBoeking(wie, d.boeking));
        case 'boeking-weg': return uit(verwijderBoeking(wie, d.id));
        case 'instellingen': return uit(bewaarInstellingen(wie, d.inst));
        case 'kalender': return uit(bewaarRij_(wie, 'Kalender', d.rij));
        case 'kalender-weg': return uit(verwijderRij_(wie, 'Kalender', d.id));
        case 'evenement': return uit(bewaarRij_(wie, 'Evenementen', d.rij));
        case 'evenement-weg': return uit(verwijderRij_(wie, 'Evenementen', d.id));
        case 'stap': return uit(bewaarRij_(wie, 'Stappen', d.rij));
        case 'stap-weg': return uit(verwijderRij_(wie, 'Stappen', d.id));
        case 'stap-klaar': return uit(zetKlaar(wie, d.id, d.klaar));
        case 'subsidie': return uit(bewaarRij_(wie, 'Subsidies', d.rij));
        case 'subsidie-weg': return uit(verwijderRij_(wie, 'Subsidies', d.id));
        case 'begroting': return uit(bewaarBegroting(wie, d.jaar, d.begroting));
        case 'vrienden': return uit(geefVrienden(wie));
        case 'verslag': return uit(bewaarVerslag(wie, d.verslag));
        case 'verslag-weg': return uit(verwijderVerslag(wie, d.id));
        case 'bijlage-bij': return uit(voegBijlageToe(wie, d));
        case 'bijlage-weg': return uit(verwijderBijlage(wie, d.id, d.bijlage));
        case 'bijlage': return uit(geefBijlage(wie, d.id, d.bijlage));
        case 'afmelden': return uit({ ok: true });
      }
      return uit({ ok: false, fout: 'actie' });
    } finally { slot.releaseLock(); }
  } catch (x) {
    console.error(x);
    return uit({ ok: false, fout: 'server', melding: String(x.message || x) });
  }
}

// ---------- Aanmelden ----------

function stuurCode(d) {
  var mail = schoon(d.email, 120).toLowerCase();
  var cache = CacheService.getScriptCache(), teller = Number(cache.get('aantal:' + mail) || 0);
  if (!mailOk(mail) || teller >= 5) return { ok: true };             // max 5 codes per uur per adres
  cache.put('aantal:' + mail, String(teller + 1), 3600);
  var b = bestuurder_(mail);
  if (!b) return { ok: true };                                       // zelfde antwoord: verraadt niet wie bestuurder is
  var code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('code:' + mail, JSON.stringify({ code: code, pogingen: 0 }), 600);
  stuurMail(mail, 'Je code voor de WaasUp-bestuurderszone: ' + code,
    '<p>Dag ' + html(b.naam || '') + ',</p><p>Vul deze code in op waasup.be/bestuur om je aan te melden:</p>' +
    '<p style="font-size:32px;font-weight:800;letter-spacing:6px;color:#011737;margin:18px 0">' + code + '</p>' +
    '<p>De code is 10 minuten geldig. Heb je dit niet zelf gevraagd? Dan mag je deze mail gewoon negeren.</p>');
  return { ok: true };
}

function aanmelden(d) {
  var mail = schoon(d.email, 120).toLowerCase(), cache = CacheService.getScriptCache();
  var bewaard = cache.get('code:' + mail);
  if (!bewaard) return { ok: false, fout: 'code' };
  bewaard = JSON.parse(bewaard);
  if (String(d.code).replace(/\D/g, '') !== bewaard.code) {
    bewaard.pogingen++;
    if (bewaard.pogingen >= 5) cache.remove('code:' + mail); else cache.put('code:' + mail, JSON.stringify(bewaard), 600);
    return { ok: false, fout: 'code' };
  }
  cache.remove('code:' + mail);
  var b = bestuurder_(mail);
  if (!b) return { ok: false, fout: 'code' };
  var tot = Date.now() + SESSIE_DAGEN * 864e5;
  var basis = mail + '|' + tot;
  log_(mail, 'aangemeld', '');
  return { ok: true, token: basis + '|' + teken_(basis), naam: b.naam, rol: b.rol };
}

function sessie_(token) {
  var t = String(token || '').split('|');
  if (t.length !== 3) return null;
  var basis = t[0] + '|' + t[1];
  if (teken_(basis) !== t[2] || Number(t[1]) < Date.now()) return null;
  var b = bestuurder_(t[0]);              // wie uit de lijst gaat of op Actief = nee staat, is meteen afgemeld
  return b ? { mail: t[0], naam: b.naam, rol: b.rol } : null;
}

function teken_(s) {
  var g = PropertiesService.getScriptProperties().getProperty('GEHEIM');
  if (!g) throw new Error('Voer eerst de functie installeer uit.');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, g)).replace(/=+$/, '');
}

function bestuurder_(mail) {
  var rijen = rijen_('Bestuurders');
  for (var i = 0; i < rijen.length; i++) {
    var r = rijen[i];
    if (String(r['E-mail']).trim().toLowerCase() === mail && String(r.Actief).trim().toLowerCase() !== 'nee')
      return { naam: String(r.Naam || ''), rol: String(r.Rol).trim().toLowerCase() === 'beheerder' ? 'beheerder' : 'bestuurder' };
  }
  return null;
}

// ---------- Gegevens ----------

function alles(wie) {
  var o = overzicht_(), baas = wie.rol === 'beheerder';
  return {
    ok: true, ik: wie, inst: instellingen_(),
    home: { stand: o.stand || '', volgers: o.volgers, linkedin: o.linkedin, cijfers: o.cijfers || [], meldingen: (o.meldingen || []).filter(function (m) { return baas || m.bestuur === true; }) },
    schip: baas ? { stappen: rijen_('Stappen').map(tekstRij_), subsidies: rijen_('Subsidies').map(tekstRij_), begroting: begroting_(), partners: o.partners || [], mails: o.mails || [], planning: o.planning || [], links: o.links || [] } : undefined,
    facturen: rijen_('Facturen').map(factuurUitRij_),
    boekingen: rijen_('Boekingen').map(function (r) {
      return { id: r.Id, datum: dt_(r.Datum), soort: r.Soort, categorie: r.Categorie, omschrijving: r.Omschrijving, partij: r.Partij, bedrag: Number(r.Bedrag) || 0, factuurNr: r.Factuur };
    }),
    bestuurders: rijen_('Bestuurders').map(function (r) { return String(r.Naam || '').trim(); }).filter(String),
    verslagen: rijen_('Verslagen').map(verslagUitRij_),
    kalender: rijen_('Kalender').map(tekstRij_), evenementen: rijen_('Evenementen').map(tekstRij_), social: rijen_('Social').map(tekstRij_)
  };
}

function factuurUitRij_(r) {
  var g = {}; try { g = JSON.parse(r.Gegevens || '{}'); } catch (x) {}
  g.id = r.Id; g.nummer = String(r.Nummer || ''); g.status = r.Status; g.betaaldOp = dt_(r['Betaald op']) || null;
  g.door = r['Gemaakt door']; return g;
}

function schoonFactuur_(f) {
  f = f || {};
  var k = f.klant || {};
  var regels = (f.regels || []).slice(0, 30).map(function (x) {
    return { omschrijving: schoon(x.omschrijving, 300), aantal: Number(x.aantal) || 0, prijs: Math.round((Number(x.prijs) || 0) * 100) / 100, btw: [0, 6, 21].indexOf(Number(x.btw)) >= 0 ? Number(x.btw) : 0 };
  });
  return {
    datum: datumOk(f.datum), vervaldatum: datumOk(f.vervaldatum), referentie: schoon(f.referentie, 80), periode: schoon(f.periode, 160),
    btwNoot: schoon(f.btwNoot, 300),
    klant: { naam: schoon(k.naam, 120), contact: schoon(k.contact, 120), straat: schoon(k.straat, 160), gemeente: schoon(k.gemeente, 120), btw: schoon(k.btw, 40), email: schoon(k.email, 120) },
    regels: regels
  };
}
function bedrag_(f) {
  return Math.round(f.regels.reduce(function (a, r) { var l = r.aantal * r.prijs; return a + l + Math.round(l * r.btw) / 100; }, 0) * 100) / 100;
}

function bewaarConcept(wie, f) {
  var g = schoonFactuur_(f);
  if (!g.klant.naam || !g.datum) return { ok: false, fout: 'gegevens' };
  var sh = blad_('Facturen'), id = schoon(f && f.id, 40), nu = new Date();
  if (id) {
    var rij = zoek_('Facturen', id);
    if (!rij) return { ok: false, fout: 'bestaat niet' };
    if (rij.r.Status !== 'concept') return { ok: false, fout: 'vast' };
    zetRij_(sh, rij.nr, { Factuurdatum: g.datum, Vervaldag: g.vervaldatum, Partij: g.klant.naam, Bedrag: bedrag_(g), Gegevens: JSON.stringify(g) });
  } else {
    id = 'f' + nu.getTime().toString(36);
    voegToe_('Facturen', { Id: id, Nummer: '', Status: 'concept', Factuurdatum: g.datum, Vervaldag: g.vervaldatum, Partij: g.klant.naam, Bedrag: bedrag_(g), 'Gemaakt door': wie.mail, 'Gemaakt op': nu, Gegevens: JSON.stringify(g) });
  }
  log_(wie.mail, 'concept bewaard', g.klant.naam);
  return { ok: true, id: id };
}

function verwijderConcept(wie, id) {
  var rij = zoek_('Facturen', schoon(id, 40));
  if (!rij) return { ok: true };
  if (rij.r.Status !== 'concept') return { ok: false, fout: 'vast' };
  blad_('Facturen').deleteRow(rij.nr);
  log_(wie.mail, 'concept verwijderd', rij.r.Partij);
  return { ok: true };
}

function maakDefinitief(wie, f) {
  var r = bewaarConcept(wie, f);
  if (!r.ok) return r;
  var rij = zoek_('Facturen', r.id), g = JSON.parse(rij.r.Gegevens);
  var jaar = g.datum.slice(0, 4), hoogste = 0;
  rijen_('Facturen').forEach(function (x) { var n = String(x.Nummer || ''); if (n.indexOf(jaar + '-') === 0) hoogste = Math.max(hoogste, Number(n.split('-')[1]) || 0); });
  var nummer = jaar + '-' + ('00' + (hoogste + 1)).slice(-3);
  zetRij_(blad_('Facturen'), rij.nr, { Nummer: nummer, Status: 'verstuurd', 'Definitief op': new Date() });
  log_(wie.mail, 'factuur definitief', nummer + ' ' + g.klant.naam + ' € ' + bedrag_(g));
  return { ok: true, id: r.id, nummer: nummer };
}

function zetBetaald(wie, id, op) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Facturen', schoon(id, 40));
  if (!rij || rij.r.Status !== 'verstuurd') return { ok: false, fout: 'status' };
  op = datumOk(op) || Utilities.formatDate(new Date(), 'Europe/Brussels', 'yyyy-MM-dd');
  zetRij_(blad_('Facturen'), rij.nr, { Status: 'betaald', 'Betaald op': op });
  voegToe_('Boekingen', { Id: 'b' + rij.r.Id, Datum: op, Soort: 'in', Categorie: 'Partnergeld', Omschrijving: 'Factuur ' + rij.r.Nummer, Partij: rij.r.Partij, Bedrag: Number(rij.r.Bedrag) || 0, Factuur: rij.r.Nummer, Door: wie.mail, Op: new Date() });
  log_(wie.mail, 'factuur betaald', rij.r.Nummer + ' op ' + op);
  return { ok: true };
}

function bewaarBoeking(wie, b) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  b = b || {};
  var d = { Datum: datumOk(b.datum), Soort: b.soort === 'uit' ? 'uit' : 'in', Categorie: schoon(b.categorie, 60), Omschrijving: schoon(b.omschrijving, 200), Partij: schoon(b.partij, 120), Bedrag: Math.round((Number(b.bedrag) || 0) * 100) / 100 };
  if (!d.Datum || !d.Omschrijving) return { ok: false, fout: 'gegevens' };
  var id = schoon(b.id, 40), rij = id && zoek_('Boekingen', id);
  if (rij) { if (rij.r.Factuur) return { ok: false, fout: 'vast' }; zetRij_(blad_('Boekingen'), rij.nr, d); }
  else { d.Id = 'b' + Date.now().toString(36); d.Door = wie.mail; d.Op = new Date(); voegToe_('Boekingen', d); }
  log_(wie.mail, 'boeking bewaard', d.Soort + ' ' + d.Omschrijving + ' € ' + d.Bedrag);
  return { ok: true };
}

function verwijderBoeking(wie, id) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Boekingen', schoon(id, 40));
  if (!rij) return { ok: true };
  if (rij.r.Factuur) return { ok: false, fout: 'vast' };
  blad_('Boekingen').deleteRow(rij.nr);
  log_(wie.mail, 'boeking verwijderd', rij.r.Omschrijving);
  return { ok: true };
}

function bewaarInstellingen(wie, inst) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var sh = blad_('Instellingen'), rijen = rijen_('Instellingen');
  Object.keys(STANDAARD).forEach(function (k) {
    if (!inst || inst[k] === undefined) return;
    var v = schoon(inst[k], 300), i = rijen.map(function (r) { return r.Sleutel; }).indexOf(k);
    if (i >= 0) sh.getRange(i + 2, 2).setValue(v); else sh.appendRow([k, v]);
  });
  log_(wie.mail, 'gegevens WaasUp aangepast', '');
  return { ok: true, inst: instellingen_() };
}

function instellingen_() {
  var o = {}; Object.keys(STANDAARD).forEach(function (k) { o[k] = STANDAARD[k]; });
  rijen_('Instellingen').forEach(function (r) { if (r.Sleutel) o[r.Sleutel] = String(r.Waarde); });
  return o;
}

// ---------- Het Schip (alleen beheerder) ----------

// Tabblad Overzicht: één rij per onderdeel (stand, cijfers, meldingen, partners, mails, planning, deelnemers,
// vrijwilligers, vriendenlijst), met de inhoud als JSON. De dagelijkse taak vult dit in.
function json_(blad) {
  var o = {};
  rijen_(blad).forEach(function (r) { try { o[String(r.Id)] = JSON.parse(String(r.Gegevens)); } catch (x) {} });
  return o;
}
function overzicht_() { return json_('Overzicht'); }
function begroting_() { return json_('Begroting'); }

function zetKlaar(wie, id, klaar) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Stappen', schoon(id, 40));
  if (!rij) return { ok: false, fout: 'bestaat niet' };
  zetRij_(blad_('Stappen'), rij.nr, { Klaar: klaar ? 'ja' : '' });
  log_(wie.mail, klaar ? 'taak klaar' : 'taak weer open', rij.r.Wat);
  return { ok: true };
}

function bewaarBegroting(wie, jaar, b) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  jaar = String(jaar || ''); if (!/^20\d\d$/.test(jaar)) return { ok: false, fout: 'gegevens' };
  var o = {}; ['begin', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'].forEach(function (k) { o[k] = Math.round((Number((b || {})[k]) || 0) * 100) / 100; });
  var rij = zoek_('Begroting', jaar), g = JSON.stringify(o);
  if (rij) zetRij_(blad_('Begroting'), rij.nr, { Gegevens: g }); else voegToe_('Begroting', { Id: jaar, Gegevens: g });
  log_(wie.mail, 'begroting bewaard', jaar);
  return { ok: true };
}

// Leest de lijst rechtstreeks uit de Sheet "WaasUp Vrienden". De id staat in het tabblad Overzicht, rij vriendenlijst.
function geefVrienden(wie) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var o = overzicht_(), sh = o.vriendenlijst && SpreadsheetApp.openById(o.vriendenlijst).getSheetByName('Vrienden');
  var v = sh ? sh.getDataRange().getDisplayValues().slice(1) : [];
  return { ok: true, vrijwilligers: o.vrijwilligers || [], deelnemers: o.deelnemers || [], vrienden: v.filter(function (r) { return r[2] || r[4]; }).map(function (r) {
    return { op: r[0], nr: r[1], naam: [r[2], r[3]].filter(String).join(' '), mail: String(r[4]).toLowerCase(), gsm: String(r[5]).replace(/^'/, ''), volw: r[6], kind: r[7], gezin: r[8], tot: r[9], type: r[10], straat: r[11], bron: r[12], dieren: r[15] || '' };
  }) };
}

// ---------- Kalender en evenementen ----------

function tekstRij_(r) {
  var o = {};
  Object.keys(r).forEach(function (k) { o[k] = k === 'Datum' ? dt_(r[k]) : r[k] instanceof Date ? Utilities.formatDate(r[k], 'Europe/Brussels', 'yyyy-MM-dd') : String(r[k]); });
  return o;
}

function bewaarRij_(wie, blad, v) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  v = v || {};
  var o = {}, naam = { Kalender: 'Titel', Stappen: 'Wat' }[blad] || 'Naam';
  BLADEN[blad].slice(1).forEach(function (k) {
    if (k === 'Datum') o[k] = datumOk(v[k]);
    else if (k === 'Uur') o[k] = tijdOk(v[k]);
    else if (k === 'Te doen') o[k] = String(v[k] || '').split(/\n/).map(function (l) { return schoon(l, 200); }).filter(String).slice(0, 20).join('\n');
    else if (k === 'Link') o[k] = /^https:\/\//.test(String(v[k] || '')) ? schoon(v[k], 400) : '';
    else if (k === 'Klaar') o[k] = v[k] ? 'ja' : '';
    else if (k === 'Soort') o[k] = ['auto', 'zelf', 'bouw'].indexOf(v[k]) >= 0 ? v[k] : 'zelf';
    else o[k] = schoon(v[k], k === 'Nota' ? 800 : 300);
  });
  if (!o[naam] || (blad === 'Kalender' && !o.Datum)) return { ok: false, fout: 'gegevens' };
  Object.keys(o).forEach(function (k) { if (o[k]) o[k] = "'" + o[k]; });       // altijd tekst, nooit een formule
  var id = schoon(v.Id, 40), rij = id && zoek_(blad, id);
  if (id && !rij) return { ok: false, fout: 'bestaat niet' };
  if (rij) zetRij_(blad_(blad), rij.nr, o); else { o.Id = 'k' + Date.now().toString(36); voegToe_(blad, o); }
  log_(wie.mail, blad.toLowerCase() + ' bewaard', o[naam].slice(1));
  return { ok: true };
}

function verwijderRij_(wie, blad, id) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_(blad, schoon(id, 40));
  if (!rij) return { ok: true };
  blad_(blad).deleteRow(rij.nr);
  log_(wie.mail, blad.toLowerCase() + ' verwijderd', rij.r.Titel || rij.r.Naam || rij.r.Wat);
  return { ok: true };
}

// ---------- Verslagen ----------

function verslagUitRij_(r) {
  var g = {}; try { g = JSON.parse(r.Gegevens || '{}'); } catch (x) {}
  g.id = String(r.Id); g.tekst = String(r.Verslag || ''); g.bijlagen = g.bijlagen || [];
  return g;
}

function bewaarVerslag(wie, v) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  v = v || {};
  var namen = rijen_('Bestuurders').map(function (r) { return String(r.Naam || '').trim(); });
  var tekst = String(v.tekst || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim();
  if (tekst.length > 45000) return { ok: false, fout: 'te lang' };
  var g = {
    titel: schoon(v.titel, 160), datum: datumOk(v.datum), begin: tijdOk(v.begin), einde: tijdOk(v.einde), plaats: schoon(v.plaats, 160),
    bestuurders: namen.filter(String), gasten: schoon(v.gasten, 500), verslaggever: schoon(v.verslaggever, 60)
  };
  g.aanwezig = g.bestuurders.filter(function (n) { return (v.aanwezig || []).indexOf(n) >= 0; });
  if (!g.titel || !g.datum) return { ok: false, fout: 'gegevens' };
  var id = schoon(v.id, 40), rij = id && zoek_('Verslagen', id);
  if (id && !rij) return { ok: false, fout: 'bestaat niet' };
  if (rij) { var oud = verslagUitRij_(rij.r); g.bijlagen = oud.bijlagen; g.bestuurders = oud.bestuurders || g.bestuurders; g.aanwezig = g.bestuurders.filter(function (n) { return (v.aanwezig || []).indexOf(n) >= 0; }); }
  else g.bijlagen = [];
  // Het voorvoegsel ' zorgt dat Sheets de tekst nooit als formule leest
  var o = { Datum: g.datum, Titel: "'" + g.titel, Aanwezig: g.aanwezig.join(', '), Gasten: "'" + g.gasten, Verslag: "'" + tekst, Bijlagen: g.bijlagen.length, 'Gewijzigd op': new Date(), Gegevens: JSON.stringify(g) };
  if (rij) zetRij_(blad_('Verslagen'), rij.nr, o);
  else { id = 'v' + Date.now().toString(36); o.Id = id; o['Gemaakt door'] = wie.mail; voegToe_('Verslagen', o); }
  log_(wie.mail, 'verslag bewaard', g.datum + ' ' + g.titel);
  return { ok: true, id: id };
}

function zetBijlagen_(rij, l) {
  var g = {}; try { g = JSON.parse(rij.r.Gegevens || '{}'); } catch (x) {}
  g.bijlagen = l;
  zetRij_(blad_('Verslagen'), rij.nr, { Bijlagen: l.length, 'Gewijzigd op': new Date(), Gegevens: JSON.stringify(g) });
}

function voegBijlageToe(wie, d) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Verslagen', schoon(d.id, 40));
  if (!rij) return { ok: false, fout: 'bestaat niet' };
  var naam = schoon(d.naam, 150).replace(/[\/\\]/g, '-') || 'bijlage', bytes = Utilities.base64Decode(String(d.data || ''));
  if (!bytes.length || bytes.length > MAX_BIJLAGE) return { ok: false, fout: 'bestand' };
  var l = verslagUitRij_(rij.r).bijlagen;
  if (l.length >= 15) return { ok: false, fout: 'aantal' };
  var f = map_().createFile(Utilities.newBlob(bytes, schoon(d.type, 100) || 'application/octet-stream', naam));
  l.push({ id: f.getId(), naam: naam, grootte: bytes.length });
  zetBijlagen_(rij, l);
  log_(wie.mail, 'bijlage toegevoegd', naam);
  return { ok: true };
}

function verwijderBijlage(wie, id, bijlage) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Verslagen', schoon(id, 40));
  if (!rij) return { ok: false, fout: 'bestaat niet' };
  var l = verslagUitRij_(rij.r).bijlagen, b = l.filter(function (x) { return x.id === bijlage; })[0];
  if (!b) return { ok: true };
  prullenbak_(b.id); zetBijlagen_(rij, l.filter(function (x) { return x !== b; }));
  log_(wie.mail, 'bijlage verwijderd', b.naam);
  return { ok: true };
}

function verwijderVerslag(wie, id) {
  if (wie.rol !== 'beheerder') return { ok: false, fout: 'rechten' };
  var rij = zoek_('Verslagen', schoon(id, 40));
  if (!rij) return { ok: true };
  verslagUitRij_(rij.r).bijlagen.forEach(function (b) { prullenbak_(b.id); });
  blad_('Verslagen').deleteRow(rij.nr);
  log_(wie.mail, 'verslag verwijderd', rij.r.Titel);
  return { ok: true };
}

// Elke aangemelde bestuurder mag een bijlage openen, maar alleen als ze echt bij dat verslag hoort
function geefBijlage(wie, id, bijlage) {
  var rij = zoek_('Verslagen', schoon(id, 40));
  var b = rij && verslagUitRij_(rij.r).bijlagen.filter(function (x) { return x.id === bijlage; })[0];
  if (!b) return { ok: false, fout: 'bestaat niet' };
  var blob = DriveApp.getFileById(b.id).getBlob();
  return { ok: true, naam: b.naam, type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function map_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('BIJLAGEN');
  if (id) return DriveApp.getFolderById(id);
  var m = DriveApp.createFolder(BIJLAGEN_MAP); p.setProperty('BIJLAGEN', m.getId()); return m;
}
function prullenbak_(id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) { console.error(x); } }
function tijdOk(s) { s = String(s || ''); return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : ''; }

// ---------- Hulpjes ----------

function blad_(n) { var sh = SpreadsheetApp.getActive().getSheetByName(n); if (!sh) { sh = SpreadsheetApp.getActive().insertSheet(n); if (TEKSTBLADEN.indexOf(n) >= 0) sh.getRange(1, 1, sh.getMaxRows(), BLADEN[n].length).setNumberFormat('@'); sh.appendRow(BLADEN[n]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, BLADEN[n].length).setFontWeight('bold'); } return sh; }
function rijen_(n) {
  var v = blad_(n).getDataRange().getValues(), kop = v.shift() || [];
  return v.map(function (r) { var o = {}; kop.forEach(function (k, i) { o[k] = r[i]; }); return o; });
}
function zoek_(n, id) { var r = rijen_(n); for (var i = 0; i < r.length; i++) if (String(r[i].Id) === id) return { nr: i + 2, r: r[i] }; return null; }
function voegToe_(n, o) { blad_(n).appendRow(BLADEN[n].map(function (k) { return o[k] === undefined ? '' : o[k]; })); }
function zetRij_(sh, nr, o) { var kop = BLADEN[sh.getName()]; Object.keys(o).forEach(function (k) { var i = kop.indexOf(k); if (i >= 0) sh.getRange(nr, i + 1).setValue(o[k]); }); }
function log_(wie, actie, details) { try { voegToe_('Logboek', { Wanneer: new Date(), Wie: wie, Actie: actie, Details: details }); } catch (x) {} }
function dt_(v) { if (!v) return ''; if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Brussels', 'yyyy-MM-dd'); return String(v).slice(0, 10); }
function datumOk(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
function schoon(s, max) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); }
function mailOk(m) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m); }
function html(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function stuurMail(aan, onderwerp, inhoud) {
  MailApp.sendEmail({ to: aan, subject: onderwerp, name: AFZENDER, replyTo: ANTWOORD_ADRES,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#3B4A63;max-width:520px">' + inhoud +
      '<p style="margin-top:28px;color:#5A6880;font-size:13px">WaasUp · Vijfhuizenstraat 13, 9140 Temse · waasup.be</p></div>' });
}
function uit(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
