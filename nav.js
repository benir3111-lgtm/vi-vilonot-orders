// ניווט מדויק: בודק את הרחוב מול רשימת הרחובות הרשמית של המדינה ומתקן כתיב ("הרואה" ברחובות = הרא"ה),
// מאתר את הבית במפה, ופותח את Waze על הנקודה עצמה במקום על חיפוש שמציע מקומות אחרים.
// לשירותים נשלחות כתובות בלבד, בלי שמות ובלי טלפונים.
(function (root) {
  'use strict';
  const R = root.ViRoute;
  if (!R) { root.ViNav = { attrs: a => `target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(a)}&navigate=yes"`, line: () => '' }; return; }
  const API = 'https://data.gov.il/api/3/action/datastore_search?resource_id=9ad3862c-8391-4b2f-84a4-2d4c68625f4b&limit=10000&q=';
  const OFFICIAL = { 'תל אביב': 'תל אביב - יפו', 'מודיעין': 'מודיעין-מכבים-רעות', 'נצרת עילית': 'נוף הגליל', 'יהוד': 'יהוד-מונוסון', 'יקנעם': 'יקנעם עילית', 'פרדס חנה': 'פרדס חנה-כרכור' };
  const flat = s => String(s || '').replace(/[^א-ת0-9 -]/g, '').replace(/-/g, ' ').replace(/יי/g, 'י').replace(/וו/g, 'ו').replace(/\s+/g, ' ').trim();
  const SKIP = /^(?:רחוב|רח|שד|שדרות|סמטת|סמ|דרך|רבי|הרב|ר|שבט|שבטי|כיכר|מבצע)$/;
  const words = s => { const w = flat(s).split(' ').filter(Boolean), x = w.filter(y => !SKIP.test(y)); return x.length ? x : w; };

  // מרחק בין שני כתיבים: אותיות אהו"י שנוספו או חסרו, אותיות שנשמעות אותו דבר ואותיות שהתחלפו במקומן נחשבות חצי טעות
  const SOUND = ['אעה', 'טת', 'כק', 'כח', 'סש', 'בו'];
  const soft = c => 'אהוי'.includes(c) ? 0.5 : 1;
  function dist(a, b) {
    const D = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) D[i][0] = D[i - 1][0] + soft(a[i - 1]);
    for (let j = 1; j <= b.length; j++) D[0][j] = D[0][j - 1] + soft(b[j - 1]);
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1], y = b[j - 1], sub = x === y ? 0 : SOUND.some(g => g.includes(x) && g.includes(y)) ? 0.5 : 1;
      let v = Math.min(D[i - 1][j] + soft(x), D[i][j - 1] + soft(y), D[i - 1][j - 1] + sub);
      if (i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) v = Math.min(v, D[i - 2][j - 2] + 0.5);
      D[i][j] = v;
    }
    return D[a.length][b.length];
  }
  // {name, fixed}: הרחוב קיים (fixed=false) או שנמצא לו כתיב אחד קרוב וברור (fixed=true). אם יש ספק, null
  function match(street, list) {
    const w = words(street), key = w.slice().sort().join(' '), joined = w.join('');
    if (!joined) return null;
    const L = list.map(n => ({ n, w: words(n) }));
    if (L.some(x => x.w.slice().sort().join(' ') === key || x.w.join('') === joined)) return { name: street, fixed: false };
    if (L.some(x => w.every(y => x.w.includes(y)))) return { name: street, fixed: false }; // "קוק" מול "הרב קוק אברהם"
    const max = joined.length <= 4 ? 0.5 : joined.length <= 6 ? 1 : 1.5, seen = {};
    L.forEach(x => { [x.w.join(''), x.w.slice().reverse().join('')].forEach(k => { const d = dist(joined, k), id = x.w.slice().sort().join(' '); if (!seen[id] || d < seen[id].d) seen[id] = { d, n: x.n }; }); });
    const best = Object.values(seen).sort((a, b) => a.d - b.d);
    if (!best.length || best[0].d > max || (best[1] && best[1].d - best[0].d < 0.5)) return null;
    return { name: best[0].n.trim(), fixed: true };
  }

  async function getJson(url) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  const lists = {};
  function streets(city) {
    if (!lists[city]) {
      const name = OFFICIAL[city] || city;
      lists[city] = getJson(API + encodeURIComponent(name.replace(/"/g, ' ').replace(/ - /g, ' '))).then(j => {
        const out = new Set(); (j.result.records || []).forEach(r => { if (flat(r['שם_ישוב']) === flat(name)) out.add(String(r['שם_רחוב'] || '').trim()); });
        return [...out];
      }).catch(e => { delete lists[city]; throw e; });
    }
    return lists[city];
  }

  const KEY = 'vi-nav';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
  const mem = {}, retry = {}, queue = []; let running = false;
  const get = k => mem[k] || load()[k];
  function put(k, v, save) {
    mem[k] = v;
    if (save) try { const c = load(), ks = Object.keys(c); if (ks.length > 500) ks.slice(0, 150).forEach(x => delete c[x]); c[k] = v; localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {}
    paint(k);
  }
  const textOf = p => [[p.street, p.num].filter(Boolean).join(' '), p.city].filter(Boolean).join(', ');
  const clean = a => { try { const p = R.parse({ address: a, name: '', city: '' }); return p && p.street ? p : { street: '', num: '', city: '', raw: a }; } catch (_) { return { street: '', num: '', city: '', raw: a }; } };

  // t: הכתובת לחיפוש, fixed: הכתיב תוקן, l: house/street/none, a+b: הנקודה
  function url(k) {
    const p = clean(k), x = get(k), q = encodeURIComponent;
    if (x && x.l === 'house') return `https://waze.com/ul?ll=${x.a.toFixed(6)}%2C${x.b.toFixed(6)}&navigate=yes`;
    return `https://waze.com/ul?q=${q((x && x.t) || (p.street ? textOf(p) : k))}&navigate=yes`; // בלי נקודה: Waze מעדיף אותה על הכתובת, והיא רק אמצע הרחוב
  }
  function note(k) {
    const p = clean(k), x = get(k);
    if (!p.street) return ['', ''];
    if (!p.city) return ['bad', 'חסרה עיר בכתובת, אז Waze עלול להציע מקום אחר'];
    if (!x) return ['', retry[k] ? '' : 'בודק את הכתובת במפה…'];
    const was = x.fixed ? ` (נרשם "${p.street}")` : '';
    if (x.l === 'house') return ['ok', `הניווט מגיע בדיוק אל ${x.t}${was}`];
    if (x.l === 'none') return ['bad', `לא מצאתי את הרחוב "${p.street}" ב${p.city}. כדאי לבדוק את הכתובת`];
    if (!p.num) return ['', `חסר מספר בית. הניווט מחפש ${x.t}${was}`];
    return ['', `הניווט מחפש ${x.t}${was}. הבית לא מסומן במפה, אז בודקים ב-Waze שזו הכתובת`];
  }
  function paint(k) {
    if (!root.document) return;
    document.querySelectorAll('[data-nav]').forEach(el => { if (el.dataset.nav === k) el.href = url(k); });
    document.querySelectorAll('[data-nav-note]').forEach(el => { if (el.dataset.navNote === k) { const n = note(k); el.textContent = n[1]; el.className = 'nav-note ' + n[0]; el.hidden = !n[1]; } });
  }
  async function resolve(k) {
    const p = clean(k); if (!p.street || !p.city) return;
    let m, known = true;
    try { const L = await streets(p.city); if (L.length) m = match(p.street, L); else known = false; } catch (_) { known = false; }
    const fixed = Boolean(m && m.fixed), z = { ...p, street: m ? m.name : p.street }; z.text = textOf(z);
    if (fixed) put(k, { t: z.text, fixed, l: 'q' }); // הכתיב כבר נכון, גם לפני שהבית נמצא
    let hit = null, net = false;
    try { hit = await R.spot(z); } catch (_) { net = true; }
    // הרחוב שהמפה החזירה חייב להיות הרחוב שביקשנו
    if (hit && !(hit.r && match(z.street, [hit.r]))) hit = null;
    const v = { t: z.text, fixed, l: hit ? hit.l : m || !known || net ? 'q' : 'none' };
    if (hit) { v.a = hit.a; v.b = hit.b; }
    if (net || !known) retry[k] = Date.now();
    put(k, v, !net && known);
  }
  async function run() {
    if (running) return; running = true;
    while (queue.length) { const k = queue.shift(); try { await resolve(k); } catch (_) { retry[k] = Date.now(); paint(k); } }
    running = false;
  }
  function want(k) {
    const x = get(k); if (x && !retry[k]) return;
    if (retry[k]) { if (Date.now() - retry[k] < 60000) return; delete retry[k]; }
    if (!queue.includes(k)) { queue.push(k); setTimeout(run, 0); }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  root.ViNav = {
    match, dist, streets, url, note, resolve, get,
    // התכונות של קישור הניווט, והשורה שמראה לאן הוא מוביל
    attrs: a => { want(a); return `target="_blank" rel="noopener" data-nav="${esc(a)}" href="${esc(url(a))}"`; },
    line: a => { const n = note(a); return `<small class="nav-note ${n[0]}" data-nav-note="${esc(a)}" ${n[1] ? '' : 'hidden'}>${esc(n[1])}</small>`; }
  };
  if (root.document) { const s = document.createElement('style'); s.textContent = '.nav-note{display:block;margin-top:8px;font-size:15px;line-height:1.35;color:#5F6673}.nav-note[hidden]{display:none}.nav-note.ok{color:#15803D;font-weight:600}.nav-note.bad{color:#D11A2A;font-weight:700}'; document.head.append(s); }
})(typeof window !== 'undefined' ? window : globalThis);
