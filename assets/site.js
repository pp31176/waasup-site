// WaasUp – kleine scripts voor de site (geen externe diensten, geen cookies)
(function () {
  // Logo: valt terug op tekst als de afbeelding (nog) ontbreekt
  document.querySelectorAll('img[data-fallback]').forEach(function (img) {
    function vervang() {
      var s = document.createElement('span');
      s.className = img.getAttribute('data-fallback');
      s.innerHTML = 'Waas<span>Up</span>';
      img.replaceWith(s);
    }
    if (img.complete && img.naturalWidth === 0) vervang();
    else img.addEventListener('error', vervang);
  });

  // Fotowissel op de homepage
  var hero = document.querySelector('.hero');
  if (hero) {
    var dias = [].slice.call(hero.querySelectorAll('.dia'));
    var knoppen = [].slice.call(hero.querySelectorAll('[data-dia]'));
    var lbl = hero.querySelector('.lbl');
    var pauze = hero.querySelector('.pauze');
    var i = 0, gepauzeerd = false, hover = false;
    var rustig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function toon(n) {
      i = n;
      dias.forEach(function (d, k) {
        var aan = k === n;
        d.classList.toggle('aan', aan);
        d.setAttribute('aria-hidden', aan ? 'false' : 'true');
        var spiegel = d.classList.contains('spiegel') ? -1 : 1;
        var z = aan && !rustig && !gepauzeerd ? 1.04 : 1;
        d.style.transform = 'scale(' + spiegel * z + ',' + z + ')';
      });
      knoppen.forEach(function (b, k) { b.setAttribute('aria-current', k === n ? 'true' : 'false'); });
      if (lbl) lbl.textContent = dias[n].getAttribute('data-naam');
    }
    knoppen.forEach(function (b, k) { b.addEventListener('click', function () { toon(k); }); });
    hero.addEventListener('mouseenter', function () { hover = true; });
    hero.addEventListener('mouseleave', function () { hover = false; });
    if (pauze) pauze.addEventListener('click', function () {
      gepauzeerd = !gepauzeerd;
      pauze.setAttribute('aria-label', gepauzeerd ? 'Foto’s laten wisselen' : 'Wisselen pauzeren');
      pauze.querySelector('.ico-pauze').style.display = gepauzeerd ? 'none' : '';
      pauze.querySelector('.ico-speel').style.display = gepauzeerd ? '' : 'none';
      toon(i);
    });
    toon(0);
    setInterval(function () {
      if (gepauzeerd || hover || rustig) return;
      toon((i + 1) % dias.length);
    }, 7000);
  }

  // Eerstvolgende activiteit
  var vb = document.querySelector('[data-volgende]');
  if (vb) {
    var vandaag = new Date().toISOString().slice(0, 10);
    var items = [].slice.call(document.querySelectorAll('[data-datum]'));
    var komend = items.filter(function (e) { return e.getAttribute('data-datum') >= vandaag; });
    // Een activiteit met data-uitgelicht gaat voor, zolang ze niet voorbij is
    var uit = komend.filter(function (e) { return e.hasAttribute('data-uitgelicht'); })[0];
    var v = uit || komend[0] || items[items.length - 1];
    if (v) {
      vb.querySelectorAll('[data-v]').forEach(function (el) {
        var w = v.getAttribute('data-' + el.getAttribute('data-v'));
        if (w === null && el.getAttribute('data-v') === 'polaroid') w = v.getAttribute('data-titel');
        if (w !== null) el.textContent = w;
      });
      // Knop "Ik doe mee": naar het inschrijfformulier van die activiteit, anders naar de Doe mee-pagina
      var ins = vb.querySelector('[data-v-inschrijven]');
      if (ins) ins.href = v.getAttribute('data-inschrijven') || 'doe-mee.html';
      var img = vb.querySelector('[data-v-beeld]');
      if (img) {
        var b = v.getAttribute('data-beeld');
        img.src = b || 'images/vos-sleutel.png';
        img.alt = v.getAttribute('data-beeldtekst') || 'De WaasUp-vos';
        img.parentNode.classList.toggle('licht', !!b);
      }
    }
  }

  // Laatste nieuws van Instagram (opgehaald door GitHub Actions, staat op de site zelf: geen Meta-cookies)
  // Voorbeeld bekijken zonder echte posts: voeg ?voorbeeld toe aan het adres.
  var nb = document.querySelector('[data-insta]');
  if (nb) {
    var voorbeeld = /[?&]voorbeeld\b/.test(location.search);
    var proef = [
      { datum: '2026-11-08T10:00:00Z', soort: 'foto', beeld: 'images/kerk.jpg', tekst: 'Zondagochtend op de Markt. Wat maakt Temse voor jou de moeite? Laat het ons weten! #WaasUp #Temse', link: '#' },
      { datum: '2026-11-04T17:30:00Z', soort: 'foto', beeld: 'images/hondenwandeling.png', tekst: 'Save the date: onze Hondenwandeling op zondag 25 april 2027, vanaf 10 uur bij Scouts Steendorp (Sparrenlaan 9, Temse). 🐾', link: '#' },
      { datum: '2026-10-29T12:00:00Z', soort: 'foto', beeld: 'images/kraan.jpg', tekst: 'De Boelwerfkraan: al jaren een baken aan de Schelde. Ken jij het verhaal erachter?', link: '#' }
    ];
    function datumTekst(d) {
      try { return new Date(d).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; }
    }
    function toonNieuws(posts) {
      if (!posts || !posts.length) return;
      nb.innerHTML = '';
      posts.forEach(function (p) {
        var a = document.createElement('a');
        a.className = 'post';
        a.href = p.link || '#';
        a.rel = 'noopener';
        var fig = document.createElement('span');
        fig.className = 'post-beeld' + (p.soort === 'video' ? ' video' : '');
        var img = document.createElement('img');
        img.src = p.beeld; img.alt = ''; img.loading = 'lazy';
        fig.style.setProperty('--post-bg', 'url("' + new URL(p.beeld, location.href).href.replace(/["\\]/g, '') + '")');
        fig.appendChild(img);
        var dt = document.createElement('span');
        dt.className = 'post-datum'; dt.textContent = datumTekst(p.datum);
        var tx = document.createElement('span');
        tx.className = 'post-tekst'; tx.textContent = p.tekst || '';
        a.appendChild(fig); a.appendChild(dt); a.appendChild(tx);
        a.setAttribute('aria-label', (p.soort === 'video' ? 'Video' : 'Foto') + ' van ' + datumTekst(p.datum) + ' op Instagram: ' + (p.tekst || ''));
        nb.appendChild(a);
      });
      nb.hidden = false;
      document.querySelectorAll('[data-insta-ander]').forEach(function (el) { el.hidden = true; });
      var t = document.getElementById('beeld');
      if (t) t.textContent = 'Het laatste van WaasUp.';
    }
    if (voorbeeld) toonNieuws(proef);
    else if (window.fetch) {
      fetch('data/instagram.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j) toonNieuws(j.posts); })
        .catch(function () {});
    }
  }

  // Partnerpakketten: knop kiest meteen het pakket in het formulier
  document.querySelectorAll('[data-pakket]').forEach(function (a) {
    a.addEventListener('click', function () {
      var r = document.querySelector('input[name="pakket"][value="' + a.getAttribute('data-pakket') + '"]');
      if (r) r.checked = true;
      var t = document.querySelector('iframe[data-tally-partner]'), P = { 'Bouwsteen': 'Bouwsteen: in natura, vanaf €250 aan waarde', 'Sleuteldrager': 'Sleuteldrager: €500 per jaar', 'Hart van Temse': 'Hart van Temse: €1.500 per jaar plus in natura' };
      if (t && P[a.getAttribute('data-pakket')]) { var u = new URL(t.getAttribute('src')); u.searchParams.set('pakket', P[a.getAttribute('data-pakket')]); t.setAttribute('src', u.toString()); }
    });
  });

  // Formulieren: controleren en voorlopig doorsturen per e-mail naar info@waasup.be
  var lt = (document.documentElement.lang || 'nl').slice(0, 2);
  var MELD = {
    nl: ['Vul alle verplichte velden in.', 'Vul een geldig e-mailadres in.', 'Vink de toestemming aan om verder te gaan.'],
    fr: ['Remplissez tous les champs obligatoires.', 'Indiquez une adresse e-mail valide.', 'Cochez la case de consentement pour continuer.'],
    en: ['Please fill in all required fields.', 'Please enter a valid email address.', 'Please tick the consent box to continue.']
  }[lt] || null;
  if (!MELD) MELD = ['Vul alle verplichte velden in.', 'Vul een geldig e-mailadres in.', 'Vink de toestemming aan om verder te gaan.'];
  document.querySelectorAll('form[data-onderwerp]:not([data-api])').forEach(function (f) {
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var fout = f.querySelector('.fout');
      var data = new FormData(f);
      var verplicht = (f.getAttribute('data-verplicht') || '').split(',').filter(Boolean);
      for (var k = 0; k < verplicht.length; k++) {
        if (!String(data.get(verplicht[k]) || '').trim()) {
          fout.textContent = MELD[0];
          f.querySelector('[name="' + verplicht[k] + '"]').focus();
          return;
        }
      }
      var mail = String(data.get('email') || '');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { fout.textContent = MELD[1]; return; }
      var ak = f.querySelector('[name="akkoord"]');
      if (ak && !ak.checked) { fout.textContent = MELD[2]; return; }
      fout.textContent = '';
      var vak = f.closest('.vak');
      var naamVeld = String(data.get('voornaam') || data.get('naam') || '').trim();
      var regels = [];
      data.forEach(function (waarde, sleutel) { if (sleutel !== 'akkoord') regels.push(sleutel + ': ' + waarde); });
      if (ak) regels.push('toestemming: ja');
      var url = 'mailto:info@waasup.be?subject=' + encodeURIComponent(f.getAttribute('data-onderwerp')) +
        '&body=' + encodeURIComponent(regels.join('\n'));
      vak.querySelectorAll('[data-naam]').forEach(function (el) { el.textContent = naamVeld; });
      vak.classList.add('verzonden');
      window.location.href = url;
    });
  });
})();

// Vriend (en vrijwilliger) worden op de website: zelfde werking als in de app – kaart meteen klaar, inschrijving automatisch
(function () {
  var f = document.querySelector('form[data-api="aanmelden"]');
  if (!f || !window.WaasUpVriend) return;
  var lt = (document.documentElement.lang || 'nl').slice(0, 2);
  var MELD = {
    nl: ['Vul je voornaam en achternaam in.', 'Vul een geldig e-mailadres in.', 'Vink de toestemming aan om verder te gaan.'],
    fr: ['Indique ton prénom et ton nom.', 'Indique une adresse e-mail valide.', 'Coche la case de consentement pour continuer.'],
    en: ['Please fill in your first and last name.', 'Please enter a valid email address.', 'Please tick the consent box to continue.']
  }[lt] || ['Vul je voornaam en achternaam in.', 'Vul een geldig e-mailadres in.', 'Vink de toestemming aan om verder te gaan.'];
  var vo = f.querySelector('[name="vo"]'), ki = f.querySelector('[name="ki"]'), glv = f.querySelector('[data-gl]');
  function gezin() { if (glv) glv.hidden = (+vo.value) + (+ki.value) < 2; }
  if (vo && ki) { vo.addEventListener('change', gezin); ki.addEventListener('change', gezin); gezin(); }
  var hd = f.querySelector('[name="hd"]'), hdv = f.querySelector('[data-hd]');
  if (hd && hdv) hd.addEventListener('change', function () { hdv.hidden = !hd.checked; });
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var fout = f.querySelector('.fout'), d = new FormData(f);
    var v = String(d.get('voornaam') || '').trim(), a = String(d.get('achternaam') || '').trim(), mail = String(d.get('email') || '').trim();
    if (!v || !a) { fout.textContent = MELD[0]; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { fout.textContent = MELD[1]; return; }
    if (!f.querySelector('[name="akkoord"]').checked) { fout.textContent = MELD[2]; return; }
    fout.textContent = '';
    var knop = f.querySelector('[type="submit"]'); knop.disabled = true;
    var nvo = +(d.get('vo') || 1), nki = +(d.get('ki') || 0);
    WaasUpVriend.inschrijven({
      kaart: { v: v, a: a, vo: nvo, ki: nki, gl: nvo + nki > 1 ? String(d.get('gl') || '') : '',
        hd: hd && hd.checked ? (String(d.get('hdn') || '').trim() || 'ja') : '' },
      email: mail, gsm: String(d.get('gsm') || '').trim(), straat: String(d.get('straat') || '').trim(),
      rol: d.get('rol') === 'allebei' ? 'allebei' : 'vriend', bron: 'website', taal: lt,
      huisdieren: hd && hd.checked ? (String(d.get('hdn') || '').trim() || 'ja') : ''
    }).then(function (r) {
      var vak = f.closest('.vak');
      vak.querySelectorAll('[data-naam]').forEach(function (el) { el.textContent = v; });
      if (r.kaart) vak.querySelectorAll('[data-nummer]').forEach(function (el) { el.textContent = r.kaart.n; });
      if (r.bestond) { var p = vak.querySelector('[data-tekst]'); if (p) p.textContent = f.getAttribute('data-bestond'); }
      if (!r.kaart) vak.querySelectorAll('a[href="/lidkaart.html"]').forEach(function (el) { el.style.display = 'none'; });
      vak.classList.add('verzonden');
      vak.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () {
      knop.disabled = false;
      fout.textContent = f.getAttribute('data-fout-verzenden');
    });
  });
})();

// Taalkeuze: NL · FR · EN. Vertaalde pagina's staan in /fr/ en /en/, de rest gaat via Google Translate.
(function () {
  var VERTAALD = ['doe-mee.html', 'jouw-straat.html'];
  var taal = (document.documentElement.lang || 'nl').slice(0, 2);
  var pad = location.pathname.replace(/^\/(fr|en)\//, '/');
  var pagina = pad.split('/').pop() || 'index.html';
  var naam = { nl: 'NL', fr: 'FR', en: 'EN' };
  var label = { nl: 'Nederlands', fr: 'Français', en: 'English' };
  function link(doel) {
    if (doel === taal) return null;
    if (doel === 'nl') return '/' + pagina;
    if (VERTAALD.indexOf(pagina) > -1) return '/' + doel + '/' + pagina;
    return 'https://waasup-be.translate.goog/' + pagina + '?_x_tr_sl=nl&_x_tr_tl=' + doel + '&_x_tr_hl=' + doel;
  }
  function maak() {
    var nav = document.createElement('nav');
    nav.className = 'taal';
    nav.setAttribute('aria-label', taal === 'fr' ? 'Langue' : taal === 'en' ? 'Language' : 'Taal');
    ['nl', 'fr', 'en'].forEach(function (t, i) {
      if (i) { var s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); s.textContent = '·'; nav.appendChild(s); }
      var href = link(t);
      var el = document.createElement(href ? 'a' : 'span');
      el.textContent = naam[t];
      el.setAttribute('lang', t);
      el.setAttribute('title', label[t]);
      if (href) { el.href = href; if (/translate\.goog/.test(href)) el.rel = 'nofollow'; } else { el.setAttribute('aria-current', 'true'); }
      nav.appendChild(el);
    });
    return nav;
  }
  var wrap = document.querySelector('.kop .wrap');
  if (wrap) { var mnav = wrap.querySelector('.mnav'); wrap.insertBefore(maak(), mnav || null); }
})();

// In de WaasUp-app (op het beginscherm) is er geen terugknop: toon bovenaan "Terug naar mijn kaart"
(function () {
  var app = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (!app || /lidkaart\.html$/.test(location.pathname)) return;
  var taal = (document.documentElement.lang || 'nl').slice(0, 2);
  var tekst = { nl: 'Terug naar mijn kaart', fr: 'Retour à ma carte', en: 'Back to my card' }[taal] || 'Terug naar mijn kaart';
  var balk = document.createElement('a');
  balk.href = '/lidkaart.html';
  balk.className = 'appterug';
  balk.innerHTML = '<span aria-hidden="true">←</span> ' + tekst;
  balk.setAttribute('style', 'position:sticky;top:0;z-index:1000;display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 12px) 18px 12px;background:#011737;color:#fff;font-weight:700;font-size:16px;text-decoration:none');
  document.body.insertBefore(balk, document.body.firstChild);
})();

// Jouw Straat in Kaart: straat opzoeken met het echte aantal huizen en de deelname
(function () {
  var z = document.querySelector('[data-straatzoeker]');
  if (!z || !window.fetch) return;
  var pad = z.getAttribute('data-pad') || '', taal = z.getAttribute('data-taal') || 'nl';
  var L = {
    nl: { huizen: 'huizen', van: 'van', open: 'staat op de kaart', nodig: function (n) { return 'nog ' + n + ' nodig'; }, onbekend: 'Deze straat vonden we niet. Meld ze gerust aan, dan tellen we de huizen zelf.', uitleg: function (n) { return 'Vanaf ' + n + ' ingevulde bevragingen gaat je straat open.'; } },
    en: { huizen: 'houses', van: 'of', open: 'is on the map', nodig: function (n) { return n + ' more needed'; }, onbekend: 'We could not find this street. Sign it up and we will count the houses ourselves.', uitleg: function (n) { return 'From ' + n + ' completed surveys, your street opens up.'; } },
    fr: { huizen: 'maisons', van: 'sur', open: 'est sur la carte', nodig: function (n) { return 'encore ' + n + ' nécessaires'; }, onbekend: 'Nous n’avons pas trouvé cette rue. Inscris-la, nous compterons les maisons nous-mêmes.', uitleg: function (n) { return 'À partir de ' + n + ' questionnaires complets, ta rue s’ouvre.'; } }
  }[taal];
  var inp = z.querySelector('input'), dl = z.querySelector('datalist'), uit = z.querySelector('[data-resultaat]');
  var H = {}, D = {};
  function naam(d) { return d === 'Temse' ? 'Temse-centrum / Velle' : d; }
  Promise.all([
    fetch(pad + 'data/temse-huizen.json').then(function (r) { return r.json(); }),
    fetch(pad + 'data/straat-deelname.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
  ]).then(function (res) {
    H = res[0]; D = res[1] || {};
    Object.keys(H).forEach(function (s) { var o = document.createElement('option'); o.value = s; dl.appendChild(o); });
  }).catch(function () {});
  function toon() {
    var s = inp.value.trim(); uit.innerHTML = '';
    if (!s) return;
    var k = Object.keys(H).filter(function (x) { return x.toLowerCase() === s.toLowerCase(); })[0];
    if (!k) { if (s.length > 3) { var p = document.createElement('p'); p.className = 'small'; p.textContent = L.onbekend; uit.appendChild(p); } return; }
    var h = H[k].huizen, mee = +(D[k] || 0), drempel = Math.min(30, Math.ceil(h * 0.25)), pct = Math.min(100, Math.round(mee / drempel * 100));
    var rij = document.createElement('div');
    var kop = document.createElement('div'); kop.className = 'straat-rij';
    var st = document.createElement('strong'); st.textContent = k + ' '; var em = document.createElement('em'); em.textContent = '· ' + naam(H[k].deelgemeente || 'Temse'); st.appendChild(em);
    var sp = document.createElement('span'); sp.textContent = mee + ' ' + L.van + ' ' + h + ' ' + L.huizen + ' · ' + (mee >= drempel ? L.open : L.nodig(drempel - mee));
    kop.appendChild(st); kop.appendChild(sp);
    var balk = document.createElement('div'); balk.className = 'balk'; balk.setAttribute('role', 'img');
    balk.setAttribute('aria-label', k + ': ' + mee + ' ' + L.van + ' ' + h + ' ' + L.huizen + ', ' + pct + '%');
    var i = document.createElement('i'); i.style.width = pct + '%'; balk.appendChild(i); balk.appendChild(document.createElement('b'));
    var u = document.createElement('p'); u.className = 'small'; u.style.marginTop = '10px'; u.textContent = L.uitleg(drempel);
    rij.appendChild(kop); rij.appendChild(balk); rij.appendChild(u); uit.appendChild(rij);
  }
  inp.addEventListener('input', toon); inp.addEventListener('change', toon);
})();
