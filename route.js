// סידור המסלול של היום: מחלץ את הכתובת של כל לקוח (גם כשהכול כתוב בשורה אחת), מאתר אותה במפה,
// ומוצא את סדר הביקורים שמבזבז הכי מעט זמן, בהתחשב בשעות שנקבעו מראש.
// לשירותי המפות נשלחות כתובות בלבד, בלי שמות ובלי טלפונים.
(function (root) {
  'use strict';
  // ---------- חילוץ הכתובת ----------
  const CITIES = ['ירושלים', 'בני ברק', 'תל אביב', 'פתח תקווה', 'פתח תקוה', 'ביתר עילית', 'ביתר', 'בית שמש', 'מודיעין עילית', 'קרית ספר', 'מודיעין', 'אלעד', 'אשדוד', 'אשקלון', 'נתניה', 'חיפה', 'רכסים', 'צפת', 'טבריה', 'רחובות', 'רמת גן', 'גבעתיים', 'חולון', 'בת ים', 'ראשון לציון', 'לוד', 'רמלה', 'באר שבע', 'נתיבות', 'אופקים', 'שדרות', 'הרצליה', 'רעננה', 'כפר סבא', 'הוד השרון', 'כפר חבד', 'כפר חב"ד', 'עפולה', 'חדרה', 'גבעת שמואל', 'רמת השרון', 'קרית גת', 'קרית מלאכי', 'קרית אונו', 'קרית אתא', 'קרית ביאליק', 'קרית מוצקין', 'קרית ים', 'קרית שמונה', 'קרית ארבע', 'יבנה', 'גדרה', 'נס ציונה', 'עמנואל', 'חריש', 'כרמיאל', 'נהריה', 'עכו', 'אריאל', 'מירון', 'תפרח', 'קוממיות', 'גבעת זאב', 'אור יהודה', 'יהוד', 'ראש העין', 'שוהם', 'זכרון יעקב', 'פרדס חנה', 'מגדל העמק', 'נצרת', 'נוף הגליל', 'אילת', 'דימונה', 'ערד', 'מעלה אדומים', 'מבשרת ציון', 'אור עקיבא', 'טירת כרמל', 'נשר', 'יקנעם', 'קיסריה', 'גני תקווה', 'סביון', 'אזור', 'אפרת', 'כוכב יעקב', 'תל ציון', 'באר יעקב', 'אחיסמך', 'גני איילון', 'גני אילון'];
  // שמות שהמפות לא מכירות כעיר, או קיצורים. הרחובות "שבט..." של אחיסמך רשומים במפות בלוד
  const ALIAS = { 'אחיסמך': 'לוד', 'גני איילון': 'לוד', 'גני אילון': 'לוד', 'קרית ספר': 'מודיעין עילית', 'ביתר': 'ביתר עילית', 'פתח תקוה': 'פתח תקווה', 'כפר חבד': 'כפר חב"ד', 'תל ציון': 'כוכב יעקב' };
  const SHORT = [[/ב["״]ב/g, 'בני ברק'], [/ת["״]א/g, 'תל אביב'], [/פ["״]ת/g, 'פתח תקווה'], [/ר["״]ג/g, 'רמת גן'], [/ראשל["״]צ/g, 'ראשון לציון'], [/ב["״]ש/g, 'באר שבע']];
  const STREET = 'רחוב|רח|שבטי|שבט|שדרות|שד|סמטת|דרך|כיכר|מבצע';
  const tidy = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/[״]/g, '"').replace(/[׳]/g, "'").replace(/\s+/g, ' ').trim();
  const strip = s => tidy(s)
    .replace(/\+?\d[\d\-]{7,}\d/g, ' ')
    .replace(/(?:^|[\s,])(?:ב?קומת|ב?קומה|קו'|דירה|דיר|כניסה|בניין|קוד(?: כניסה)?|טלפון|טל'?|נייד)\s*[:#]?\s*(?:\d+[א-ת]?|(?:ראשונה|שניה|שנייה|שלישית|רביעית|חמישית|שישית|שביעית|קרקע|[א-ת])(?=$|[\s,]))/g, ' ')
    .replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ -]');
  function takeCity(s) {
    SHORT.forEach(([re, v]) => { s = s.replace(re, v); });
    let best = null;
    for (const c of CITIES) {
      const m = new RegExp(`(^|[\\s,.])ב?(${reEsc(c.replace(/^קרית /, 'קריית '))}|${reEsc(c)})(?=$|[\\s,.])`).exec(s);
      // אחרי "רחוב" זה שם של רחוב, לא עיר ("רחוב ירושלים 5")
      if (m && !(c === 'שדרות' && /^ [א-ת]/.test(s.slice(m.index + m[0].length))) && !new RegExp(`(?:${STREET})'?$`).test(s.slice(0, m.index).trim()) && !/^\s*\d/.test(s.slice(m.index + m[0].length)) && (!best || m.index > best.i || (m.index === best.i && c.length > best.c.length))) best = { i: m.index, len: m[0].length, c };
    }
    return best ? [best.c, (s.slice(0, best.i) + ' , ' + s.slice(best.i + best.len)).trim()] : ['', s];
  }
  function streetOf(s, afterName) {
    s = s.replace(/\s+/g, ' ');
    let m = new RegExp(`(?:^|[\\s,.])(${STREET})'?\\.?\\s+([א-ת][א-ת'"\\- ]*?)\\s*(\\d+\\s?[א-ו]?(?![א-ת\\d]))`).exec(s);
    if (m) return { street: (/^רח/.test(m[1]) ? '' : m[1] + ' ') + m[2].trim(), num: m[3].replace(/\s/g, '') };
    // בלי המילה "רחוב": המילים שלפני המספר
    m = new RegExp(`([א-ת][א-ת'"\\- ]*?)[ ,]*\\s(\\d{1,3}\\s?[א-ו]?(?![א-ת\\d]))`).exec(afterName);
    if (m) return { street: m[1].trim().split(' ').slice(-3).join(' '), num: m[2].replace(/\s/g, '') };
    m = new RegExp(`(?:^|[\\s,.])(${STREET})'?\\.?\\s+([א-ת][א-ת'"\\-]*(?: [א-ת][א-ת'"\\-]*)?)`).exec(s);
    return m ? { street: (/^רח/.test(m[1]) ? '' : m[1] + ' ') + m[2].trim(), num: '' } : { street: '', num: '' };
  }
  // j: {name, address, city}. מעדיפים את השדות עצמם, ורק אם אין כתובת מחפשים אותה בשורת השם
  function parse(j) {
    let city = tidy(j.city), src = strip(j.address), after = src;
    if (city) SHORT.forEach(([re, v]) => { city = city.replace(re, v); });
    if (!src) {
      if (!/\d/.test(j.name || '') && !new RegExp(`(?:^|\\s)(?:${STREET})'?\\s`).test(j.name || '')) return { street: '', num: '', city: ALIAS[city] || city };
      src = strip(j.name);
      const R = root.ViRed, seg = R ? R.name(src) : [[src, false]], k = seg.findIndex(p => p[1]);
      after = k >= 0 && seg.length > k + 1 ? seg.slice(k + 1).map(p => p[0]).join('') : src;
      // בלי "משפחת" לא יודעים אם השם הוא מילה אחת או שתיים, אז מורידים רק את הראשונה (ובחיפוש במפה מנסים גם בלי השנייה)
      if (!/(?:^|\s)(?:משפ|מש['׳])/.test(src)) after = src.replace(/^\S+\s+/, '');
    }
    let c1; if (!city) { [c1, src] = takeCity(src); city = c1; after = takeCity(after)[1]; }
    let st = streetOf(src, after);
    if (!st.street && strip(j.address)) st = { street: src.replace(/[,\s]+$/, ''), num: '' };
    return { ...st, city: ALIAS[city] || city };
  }
  // כל הכתובות של יום. מי שאין לו עיר מקבל את העיר של רוב הלקוחות באותו יום, ומסומן
  function places(jobs) {
    const out = {}, count = {};
    jobs.forEach(j => { const p = out[j.id] = parse(j); if (p.city && p.street) count[p.city] = (count[p.city] || 0) + 1; });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || '';
    jobs.forEach(j => {
      const p = out[j.id];
      if (p.street && !p.city && top) { p.city = top; p.guess = true; }
      p.text = p.street || p.city ? [[p.street, p.num].filter(Boolean).join(' '), p.city].filter(Boolean).join(', ') : '';
    });
    return out;
  }

  // ---------- מציאת הסדר ----------
  // D: זמני נסיעה בדקות. start: האינדקס של נקודת היציאה ב-D, או null. fixed: שעה קבועה בדקות מחצות, או null
  function timing(D, order, o) {
    let begin = o.begin;
    order.forEach(i => { if (o.fixed[i] != null) begin = Math.min(begin, o.fixed[i] - (o.start == null ? 0 : D[o.start][i])); });
    if (o.floor != null) begin = Math.max(begin, o.floor);
    let t = begin, prev = o.start, drive = 0, late = 0; const arrive = {}, leg = {};
    for (const i of order) {
      const d = prev == null ? 0 : D[prev][i];
      t += d; drive += d; leg[i] = d;
      if (o.fixed[i] != null) { if (t < o.fixed[i]) t = o.fixed[i]; else late += Math.max(0, t - o.fixed[i] - 10); }
      arrive[i] = t; t += o.stay; prev = i;
    }
    if (o.back && o.start != null && order.length) { const d = D[prev][o.start]; t += d; drive += d; }
    return { cost: (t - begin) + drive * 0.5 + late * 20, drive, late, arrive, leg, end: t };
  }
  function solve(D, n, o, k) {
    k = k || 1; const best = [];
    const add = (order, cost) => {
      const key = order.join(); if (best.some(b => b.key === key)) return;
      best.push({ key, order: order.slice(), cost }); best.sort((a, b) => a.cost - b.cost); if (best.length > k) best.pop();
    };
    if (n < 1) return [];
    const all = [...Array(n).keys()];
    if (n <= 8) {
      const cur = [], used = Array(n).fill(false);
      (function go() {
        if (cur.length === n) { add(cur, timing(D, cur, o).cost); return; }
        for (let i = 0; i < n; i++) if (!used[i]) { used[i] = true; cur.push(i); go(); cur.pop(); used[i] = false; }
      })();
      return best.map(b => b.order);
    }
    // הרבה לקוחות: מתחילים מהרבה סדרים שונים ומשפרים כל אחד עד שאין יותר מה לשפר
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const until = Date.now() + 1500;
    for (let r = 0; r < 200 && (r < n + 4 || Date.now() < until); r++) {
      let ord;
      if (r < n) { ord = [r]; const left = all.filter(i => i !== r); while (left.length) { const p = ord[ord.length - 1]; left.sort((a, b) => D[p][a] - D[p][b]); ord.push(left.shift()); } }
      else { ord = all.slice(); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; } }
      let c = timing(D, ord, o).cost, again = true;
      while (again) {
        again = false;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const tries = [];
          if (i < j) tries.push(ord.slice(0, i).concat(ord.slice(i, j + 1).reverse(), ord.slice(j + 1)));
          for (let len = 1; len <= 3 && i + len <= n; len++) { const rest = ord.slice(0, i).concat(ord.slice(i + len)); if (j <= rest.length) tries.push(rest.slice(0, j).concat(ord.slice(i, i + len), rest.slice(j))); }
          for (const t of tries) { const x = timing(D, t, o).cost; if (x < c - 1e-6) { ord = t; c = x; again = true; } }
        }
      }
      add(ord, c);
    }
    return best.map(b => b.order);
  }
  // גוגל מאפ פותח עד 10 תחנות בקישור אחד. יום ארוך יותר מתחלק לכמה קישורים
  function mapsUrls(texts, origin) {
    const out = [], q = encodeURIComponent; let from = origin || '';
    for (let i = 0; i < texts.length; i += 10) {
      const part = texts.slice(i, i + 10), last = part[part.length - 1], mid = part.slice(0, -1);
      out.push(`https://www.google.com/maps/dir/?api=1${from ? '&origin=' + q(from) : ''}&destination=${q(last)}${mid.length ? '&waypoints=' + q(mid.join('|')) : ''}&travelmode=driving`);
      from = last;
    }
    return out;
  }
  // מסדר רשימה לפי הסדר השמור. לקוחות שנוספו אחרי הסידור נשארים בסוף
  function sort(list, ids, raw) {
    if (!ids || !ids.length) return list;
    const at = x => { const i = ids.indexOf(raw(x)); return i < 0 ? 1e6 : i; };
    return list.map((x, i) => [x, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(x => x[0]);
  }
  const V = root.ViRoute = { CITIES, parse, places, solve, timing, mapsUrls, sort };

  // ---------- איתור במפה ----------
  const norm = s => tidy(s).replace(/[^א-ת0-9]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו').replace(/תקוה$/, 'תקוה');
  const has = (hay, needle) => !needle || norm(hay).includes(norm(needle));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function getJson(url, ms, opt) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 12000);
    try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  let lastNom = 0;
  async function nominatim(q) { // השירות מבקש לא יותר מפנייה אחת בשנייה
    const gap = 1100 - (Date.now() - lastNom); if (gap > 0) await wait(gap); lastNom = Date.now();
    return getJson('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=3&countrycodes=il,ps&accept-language=he&q=' + encodeURIComponent(q));
  }
  const word = s => (tidy(s).split(' ').filter(w => !/^(?:שבט|שבטי|רבי|הרב|שד'?|שדרות|סמטת|דרך|רח'?|רחוב)$/.test(w)).pop() || s);
  // הרמה: house = הבית עצמו, street = הרחוב, city = רק העיר. תוצאה מעיר אחרת נפסלת
  async function free(p) {
    if (!p.city) return null;
    const words = p.street.split(' ');
    if (words.length > 2 && !new RegExp(`^(?:${STREET})\\s`).test(p.street)) { // אולי נשאר חלק מהשם לפני הרחוב
      const q = { ...p, street: words.slice(1).join(' ') }; q.text = [[q.street, q.num].filter(Boolean).join(' '), q.city].join(', ');
      const full = await spot(p); return full && full.l === 'house' ? full : (x => x && x.l !== 'city' ? x : full || x)(await spot(q)) || town(p);
    }
    return await spot(p) || town(p);
  }
  async function spot(p) {
    let street = null, err = 0;
    if (p.street) {
      try {
        for (const x of await nominatim(p.text)) {
          // בלי "נפת רחובות" ובלי שם הרחוב עצמו: העיר צריכה להיות העיר, לא האזור
          const ad = x.address || {}, road = ad.road || x.name || '';
          const area = x.display_name.split(',').map(tidy).filter(s => s !== tidy(road) && !/^(?:נפת|מחוז|מועצה)/.test(s)).join(' ');
          if (!has(area, p.city) || !has(x.display_name, word(p.street))) continue;
          const hit = { a: +x.lat, b: +x.lon, r: road };
          if (p.num && x.address && norm(x.address.house_number) === norm(p.num)) return { ...hit, l: 'house' };
          street = street || { ...hit, l: 'street' };
        }
      } catch (_) { err++; }
      try {
        const r = await getJson('https://photon.komoot.io/api/?limit=5&bbox=34.2,29.4,35.9,33.4&q=' + encodeURIComponent(p.text));
        for (const f of r.features || []) {
          const v = f.properties || {}, c = f.geometry.coordinates;
          if (!has([v.city, v.locality, v.district, v.name, v.county].join(' '), p.city) || !has([v.street, v.name].join(' '), word(p.street))) continue;
          const hit = { a: c[1], b: c[0], r: v.street || v.name || '' };
          if (p.num && norm(v.housenumber) === norm(p.num)) return { ...hit, l: 'house' };
          street = street || { ...hit, l: 'street' };
        }
      } catch (_) { err++; }
      if (street) return street;
      if (err === 2) throw new Error('net');
    }
    return null;
  }
  async function town(p) {
    const x = (await nominatim(p.city)).find(y => has(y.display_name, p.city));
    return x ? { a: +x.lat, b: +x.lon, l: 'city' } : null;
  }

  V.spot = spot;

  const h = root.LazyApp && root.LazyApp.helpers;
  if (!h) return; // דף המתקין משתמש רק בחלק שלמעלה

  const GEO = 'vi-geo', TABLE = 'install_routes';
  const cache = () => { try { return JSON.parse(localStorage.getItem(GEO)) || {}; } catch (_) { return {}; } };
  const keep = (k, v) => { const c = cache(), ks = Object.keys(c); if (ks.length > 600) ks.slice(0, 200).forEach(x => delete c[x]); c[k] = v; try { localStorage.setItem(GEO, JSON.stringify(c)); } catch (_) {} };
  // החיבור לגוגל עצמו (לא חובה): הסקריפט שבגיליון. הקוד הסודי נשלח רק לכתובת של גוגל
  const GURL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/;
  const gUrl = () => { const u = String(h.settings.mapsUrl || '').trim(); return GURL.test(u) && h.settings.sheetToken ? u : ''; };
  const google = body => getJson(gUrl(), 50000, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: h.settings.sheetToken, ...body }) })
    .then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'google'); return r; });

  async function locate(list, tell) {
    const c = cache(), g = gUrl(), out = {}, need = [];
    list.forEach(p => { const x = c[p.text]; if (x && (!g || x.s === 'g')) out[p.text] = x; else if (!need.some(y => y.text === p.text)) need.push(p); });
    if (g && need.length) {
      tell('גוגל מאתר את הכתובות…');
      try {
        const r = await google({ op: 'geo', list: need.map(p => p.text) });
        need.forEach((p, i) => { const x = r.list[i]; if (x && (!p.city || has(x.t, p.city))) keep(p.text, out[p.text] = { a: x.a, b: x.b, l: x.l, s: 'g' }); });
      } catch (_) { V.googleDown = true; }
    }
    const left = need.filter(p => !out[p.text]);
    let bad = 0;
    for (let i = 0; i < left.length; i++) {
      const p = left[i]; if (c[p.text]) { out[p.text] = c[p.text]; continue; }
      tell(`מאתר כתובות במפה, ${i + 1} מתוך ${left.length}…`);
      try { const x = await free(p); if (x) { out[p.text] = x; if (x.l !== 'city') keep(p.text, x); } } catch (_) { bad++; }
    }
    if (left.length && bad === left.length) throw new Error('net');
    return out;
  }
  function crow(a, b) { const r = Math.PI / 180, x = (b.b - a.b) * r * Math.cos((a.a + b.a) / 2 * r), y = (b.a - a.a) * r; return Math.sqrt(x * x + y * y) * 6371 * 1.35; }
  async function matrix(pts) {
    try {
      const r = await getJson(`https://router.project-osrm.org/table/v1/driving/${pts.map(p => p.b.toFixed(6) + ',' + p.a.toFixed(6)).join(';')}?annotations=duration,distance`, 15000);
      if (r.code !== 'Ok' || r.durations.some(x => x.some(y => y == null))) throw new Error('osrm');
      return { D: r.durations.map(x => x.map(y => y / 60)), K: r.distances.map(x => x.map(y => y / 1000)), src: 'osm' };
    } catch (_) { // אין חיבור לשירות הדרכים: מעריכים לפי מרחק
      const K = pts.map(a => pts.map(b => crow(a, b)));
      return { K, D: K.map(x => x.map(k => k ? k / 35 * 60 + 1 : 0)), src: 'air' };
    }
  }

  // ---------- חישוב ושמירה ----------
  const raw = j => j.orderId || j.id;
  const I = () => root.ViInstall;
  const toMin = s => { const m = /^(\d{1,2}):(\d\d)/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const clock = m => { m = Math.round(m / 5) * 5; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const prefs = () => { const x = I().installer(); return { start: x.routeStart || '', time: x.routeTime || '09:00', stay: +x.routeStay || 45, back: Boolean(x.routeBack) }; };
  const get = V.get = day => (h.rows[TABLE] || []).filter(r => r.date === day).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  function sign(day) {
    const jobs = I().base(day), P = places(jobs), f = prefs();
    return jobs.map(j => `${raw(j)}~${P[j.id].text}~${j.time || ''}`).sort().join('|') + '#' + [f.start, f.time, f.stay, f.back].join('~');
  }
  const busy = {}, fail = {}, tried = {}, run = {};
  V.fresh = ''; // יום שהרגע נשמרו בו לקוחות
  function tell(day, text) { busy[day] = text; const el = document.querySelector(`[data-rt="${day}"]`); if (el) el.innerHTML = inner(day); }

  async function compute(day, manual) {
    const mine = run[day] = (run[day] || 0) + 1; fail[day] = ''; V.googleDown = false;
    tell(day, 'מתחיל…');
    try {
      const sig = sign(day), f = prefs(), jobs = I().base(day), P = places(jobs);
      const old = get(day), cur = sort(jobs, old && old.ids, raw);
      const done = cur.filter(j => j.done), open = jobs.filter(j => !j.done);
      const home = f.start ? parse({ address: f.start }) : null;
      if (home) home.text = [[home.street, home.num].filter(Boolean).join(' '), home.city].filter(Boolean).join(', ');
      const want = open.concat(done.slice(-1)).map(j => P[j.id]).filter(p => p.text);
      const L = await locate((home && home.text ? [home] : []).concat(want), t => tell(day, t));
      const at = j => L[P[j.id].text];
      const go = open.filter(at), lost = open.filter(j => !at(j));
      let from = home && L[home.text] || null, floor = null;
      if (day === today()) { // באמצע היום: ממשיכים מהלקוח האחרון שסיימו, ומהשעה הנוכחית
        const n = new Date(); if (done.length) { from = at(done[done.length - 1]) || from; floor = n.getHours() * 60 + n.getMinutes(); }
      }
      let res = null, D, K, src = 'osm';
      const o = { start: from ? go.length : null, back: f.back && Boolean(from), fixed: go.map(j => toMin(j.time)), begin: Math.max(toMin(f.time) || 540, floor || 0), floor, stay: f.stay };
      if (go.length) {
        tell(day, 'מחשב זמני נסיעה…');
        const pts = go.map(at).concat(from ? [from] : []);
        if (pts.length > 1) ({ D, K, src } = await matrix(pts)); else { D = K = [[0]]; }
        // הסדר שבו הלקוחות הוכנסו, להשוואה
        const entry = go.map((_, i) => i).sort((a, b) => (go[a].order || 0) - (go[b].order || 0) || a - b);
        const idx = manual ? manual.map(id => go.findIndex(j => raw(j) === id)).filter(i => i >= 0) : null;
        let cands = idx ? [idx.concat(go.map((_, i) => i).filter(i => !idx.includes(i)))] : solve(D, go.length, o, gUrl() ? 4 : 1);
        if (gUrl() && !V.googleDown && pts.length > 1) { // הסדרים הטובים ביותר נבדקים מול זמני הנסיעה של גוגל
          tell(day, 'בודק מול גוגל מאפ…');
          const need = {};
          cands.concat([entry]).forEach(c => { let p = o.start; c.concat(o.back ? [o.start] : []).forEach(i => { if (p != null && p !== i) need[p + '>' + i] = [p, i]; p = i; }); });
          const legs = Object.values(need);
          if (legs.length <= 60) try {
            const [y, m, d] = day.split('-').map(Number), when = new Date(y, m - 1, d, 0, o.begin).getTime();
            const r = await google({ op: 'legs', when, legs: legs.map(([a, b]) => [pts[a].a, pts[a].b, pts[b].a, pts[b].b]) });
            if (r.list.length !== legs.length || r.list.some(x => !x || !(x.m >= 0))) throw new Error('legs');
            legs.forEach(([a, b], i) => { D[a][b] = r.list[i].m; K[a][b] = r.list[i].k; }); src = 'google';
            cands = cands.map(c => [timing(D, c, o).cost, c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
          } catch (_) { V.googleDown = true; }
        }
        const best = cands[0]; res = { best, ...timing(D, best, o) };
        const path = best.concat(o.back ? [o.start] : []); let p = o.start, km = 0; path.forEach(i => { if (p != null) km += K[p][i]; p = i; });
        res.km = km; res.was = timing(D, entry, o).drive;
      }
      if (mine !== run[day]) return;
      if (sign(day) !== sig) { busy[day] = ''; return compute(day, manual); } // הלו"ז השתנה בזמן החישוב
      const order = res ? res.best.map(i => go[i]) : [];
      const info = {}; order.forEach((j, n) => { const i = res.best[n]; info[raw(j)] = { at: Math.round(res.arrive[i]), leg: Math.round(res.leg[i]), first: !n && !from, l: at(j).l, late: o.fixed[i] != null && res.arrive[i] > o.fixed[i] + 10 }; });
      lost.forEach(j => { info[raw(j)] = { l: 'none' }; });
      const row = { ...(old || {}), date: day, ids: done.concat(order, lost).map(raw), info, drive: res ? Math.round(res.drive) : 0, was: res ? Math.round(res.was) : 0, km: res ? Math.round(res.km * 10) / 10 : 0, src, manual: Boolean(manual), noHome: Boolean(f.start && !(home && L[home.text])), sig, at: new Date().toISOString() };
      await h.save(TABLE, row);
      busy[day] = ''; repaint(day);
    } catch (err) {
      if (mine !== run[day]) return;
      busy[day] = ''; fail[day] = err && err.message === 'net' ? 'שירות המפות לא ענה. בודקים את הקליטה ומנסים שוב.' : 'הסידור לא הצליח. מנסים שוב בעוד רגע.';
      repaint(day);
    }
  }
  const showing = day => location.hash.startsWith('#/x/install') && document.querySelector(`[data-rt="${day}"]`);
  // לא מציירים מחדש באמצע הקלדה, כדי לא למחוק את מה שנכתב
  function repaint(day) {
    if (!showing(day)) return;
    const a = document.activeElement;
    if (I().editing() || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { document.querySelector(`[data-rt="${day}"]`).innerHTML = inner(day); setTimeout(() => repaint(day), 1500); return; }
    const y = root.scrollY; h.render(); root.scrollTo(0, y);
  }
  // סידור לבד: רק ליום שעוד לא נשלח ממנו כלום, ולא אחרי שהסדר שונה ביד
  function auto(day) {
    if (busy[day] || !showing(day) || I().editing() || day < today()) return;
    const jobs = I().base(day), r = get(day); if (jobs.filter(j => !j.done).length < 2 || (r && r.manual) || I().anySent(day)) return;
    if (day === today() && V.fresh !== day && !r) return;
    if (jobs.some(j => j.done)) return;
    const s = sign(day); if ((r && r.sig === s) || tried[day] === s) return;
    if (Object.values(places(jobs)).filter(p => p.text).length < 2) return;
    tried[day] = s; compute(day);
  }

  // ---------- התצוגה ----------
  function inner(day) {
    const jobs = I().base(day), r = get(day), P = places(jobs), f = prefs(), esc = h.esc;
    if (jobs.length < 2) return '';
    const list = sort(jobs, r && r.ids, raw), stale = r && r.sig !== sign(day), open = list.filter(j => !j.done);
    const RED = root.ViRed, nm = j => j.name ? (RED ? RED.html(RED.name(j.name).filter((p, i, a) => a.some(x => x[1]) ? p[1] : true), esc) : esc(j.name)) : 'משימה';
    const btn = (t, main) => `<button type="button" class="btn ${main ? 'btn--primary' : 'btn--ghost'}" style="width:100%;margin-top:10px" data-rt-go ${busy[day] ? 'disabled' : ''}>${h.icon('map')}${t}</button>`;
    const urls = r ? mapsUrls(open.map(j => P[j.id].text).filter(Boolean), f.start) : [];
    const saved = r && !r.manual && r.was - r.drive >= 3 ? ` <b class="green">${r.was - r.drive} דקות פחות מהסדר שהוכנס.</b>` : '';
    const row = (j, i) => {
      const x = (r.info || {})[raw(j)] || {}, p = P[j.id], warn = [];
      if (!j.done && x.l === 'none') warn.push(p.text ? 'הכתובת לא נמצאה במפה, אז הלקוח בסוף' : 'חסרה כתובת, אז הלקוח בסוף');
      else if (!j.done && x.l === 'city') warn.push('נמצאה רק העיר, המיקום לא מדויק');
      if (p.guess) warn.push(`לא נרשמה עיר, הנחתי ${p.city}`);
      if (x.late) warn.push(`ההגעה אחרי השעה שנקבעה, ${j.time}`);
      const facts = j.done ? ['בוצע'] : x.at != null ? [x.leg ? `נסיעה ${x.leg} דק׳` : x.first ? 'מתחילים כאן' : 'ממש קרוב', `הגעה בערך ${clock(x.at)}`] : [];
      return `<li class="${j.done ? 'ok' : ''}"><i>${i + 1}</i><span><b>${nm(j)}</b>${p.text ? `<small>${esc(p.text)}</small>` : ''}${facts.length ? `<small>${facts.join(' · ')}</small>` : ''}${warn.map(w => `<small class="red">${esc(w)}</small>`).join('')}</span>
        ${j.done || x.l === 'none' ? '' : `<button type="button" data-rt-mv="-1" data-id="${esc(raw(j))}" aria-label="להקדים" ${i && !list[i - 1].done ? '' : 'disabled'}>▲</button><button type="button" data-rt-mv="1" data-id="${esc(raw(j))}" aria-label="לאחר" ${list[i + 1] && ((r.info || {})[raw(list[i + 1])] || {}).l !== 'none' ? '' : 'disabled'}>▼</button>`}</li>`;
    };
    return `<section class="card set"><style>
      .rt{list-style:none;margin:10px 0 0;padding:0}.rt li{display:grid;grid-template-columns:28px minmax(0,1fr) 44px 44px;gap:6px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
      .rt li.ok{opacity:.55}.rt i{font-style:normal;font-weight:800;width:28px;height:28px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-size:15px}
      .rt span{min-width:0;display:grid;gap:1px}.rt b{font-size:17px}.rt small{font-size:15px;color:var(--muted)}.rt small.red{color:#D11A2A;font-weight:700}
      .rt button{height:44px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font-size:15px;cursor:pointer}.rt button:disabled{opacity:.3}</style>
      <h3>המסלול של היום</h3>
      ${busy[day] ? `<p role="status" style="margin:0"><b>${esc(busy[day])}</b></p>` : fail[day] ? `<p class="red" role="alert" style="margin:0">${esc(fail[day])}</p>`
        : r ? `<p class="muted" style="margin:0">${r.manual ? 'הסדר שקבעת ביד. ' : ''}<b>${r.drive} דקות נסיעה · ${r.km} ק״מ.</b>${saved}</p>` : `<p class="muted" style="margin:0">מסדר את הלקוחות לפי הדרך הכי קצרה. מי שנקבעה לו שעה נשאר בשעה שלו.</p>`}
      ${stale && !busy[day] ? `<p class="red" style="margin:8px 0 0">הלו״ז השתנה מאז הסידור. לוחצים כדי לסדר שוב.</p>` : ''}
      ${!r || stale || fail[day] ? btn('סידור המסלול הכי קצר', true) : ''}
      ${r ? `<ol class="rt">${list.map(row).join('')}</ol>
        ${urls.map((u, i) => `<a class="btn ${stale ? 'btn--ghost' : 'btn--primary'}" style="width:100%;margin-top:10px" target="_blank" rel="noopener" href="${esc(u)}">${h.icon('map')}פתיחה בגוגל מאפ${urls.length > 1 ? `, חלק ${i + 1}` : ''}</a>`).join('')}
        ${!stale && !fail[day] ? btn(r.manual ? 'לחזור לסידור הכי קצר' : 'לסדר שוב') : ''}` : ''}
      ${r && r.noHome ? '<p class="red" style="margin:10px 0 0">כתובת היציאה לא נמצאה במפה. כותבים רחוב, מספר ועיר.</p>' : ''}
      <details style="margin-top:12px"><summary style="font-weight:700;cursor:pointer;padding:8px 0">מאיפה יוצאים ובאיזו שעה</summary><div style="padding-top:8px">
        <div class="f"><label for="rt-start">כתובת היציאה (לא חובה)</label><input id="rt-start" data-rt-f="start" value="${esc(f.start)}" placeholder="הרצל 20, פתח תקווה"></div>
        <div class="grid2"><div class="f"><label for="rt-time">שעת יציאה</label><input id="rt-time" type="time" data-rt-f="time" value="${esc(f.time)}"></div>
        <div class="f"><label for="rt-stay">דקות אצל לקוח</label><input id="rt-stay" inputmode="numeric" data-rt-f="stay" value="${f.stay}"></div></div>
        <label style="display:flex;gap:10px;align-items:center;min-height:44px;font-size:16px"><input type="checkbox" data-rt-f="back" ${f.back ? 'checked' : ''} style="width:22px;height:22px">חוזרים לכתובת היציאה בסוף</label>
        ${btn('שמירה וסידור')}</div></details>
      <p class="muted" style="margin:10px 0 0;font-size:14px">${r && r.src === 'google' ? 'הזמנים לפי גוגל מאפ.' : r && r.src === 'air' ? 'שירות הדרכים לא ענה, אז הזמנים מוערכים לפי מרחק.' : 'הזמנים בערך, בלי פקקים. גוגל מאפ מציג את הפקקים בנסיעה.'} נתוני מפה: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></p>
    </section>`;
  }
  V.card = day => { setTimeout(() => auto(day), 0); return `<div data-rt="${h.esc(day)}">${inner(day)}</div>`; };
  V.ids = day => { const r = get(day); return r && r.ids; };
  V.test = () => google({ op: 'geo', list: ['דיזנגוף 100, תל אביב'] }).then(r => Boolean(r.list[0] && r.list[0].a));
  V.googleUrl = GURL;

  document.addEventListener('click', async e => {
    const box = e.target.closest('[data-rt]'); if (!box) return;
    const day = box.dataset.rt;
    if (e.target.closest('[data-rt-go]')) {
      const v = k => box.querySelector(`[data-rt-f="${k}"]`), x = I().installer();
      const next = { routeStart: tidy(v('start').value), routeTime: v('time').value || '09:00', routeStay: Math.min(300, Math.max(5, parseInt(v('stay').value, 10) || 45)), routeBack: v('back').checked };
      const now = prefs();
      if (next.routeStart !== now.start || next.routeTime !== now.time || next.routeStay !== now.stay || next.routeBack !== now.back) { try { await I().saveInstaller(next); } catch (_) { h.toast('הפרטים לא נשמרו. בודקים את הקליטה ומנסים שוב'); return; } }
      if (document.activeElement) document.activeElement.blur();
      tried[day] = ''; compute(day); return;
    }
    const mv = e.target.closest('[data-rt-mv]');
    if (mv && !busy[day]) {
      const ids = sort(I().base(day), V.ids(day), raw).filter(j => !j.done).map(raw), i = ids.indexOf(mv.dataset.id), j = i + +mv.dataset.rtMv;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; mv.blur(); compute(day, ids);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
