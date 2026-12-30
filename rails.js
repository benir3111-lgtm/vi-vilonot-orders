// הכנת מסילות לפי שם: מוצא את הרוחבים שנמדדו בהזמנה של הלקוח (ואם אין, בדף לפאדי),
// כדי שלא יצטרכו לכתוב שוב את האורך של כל מסילה.
(function (root) {
  'use strict';
  const BLIND = /רומאי|גלילה|זברה|ונציאני|וניציאני|פליסה/; // נתלים בלי מסילה
  const CURTAIN = /הסטה|מסיל|קרפ|פשתן|(?:^|\s)[והל]?ו?ילון(?:ות)?(?=\s|$)/;
  const PRICED = /₪|ש["״]?ח|מחיר|אחוז|%|בד|קרפ|פשתן|ארנה|ואגס|שטייף|סיכה|מכפלת|סה["״]?כ/;
  const LRM = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
  const text = s => String(s || '').replace(LRM, '');

  // "3.42", "3,42", "342", "3.42.5" (שלושה מטר ארבעים ושניים וחצי)
  function meters(tok, loose) {
    const t = tok.replace(/,/g, '.');
    let v;
    if (/^\d{1,2}\.\d\d\.\d$/.test(t)) v = +t.replace(/\.(\d)$/, '$1');
    else if (/^\d{1,2}(\.\d{1,3})?$/.test(t)) { if (!t.includes('.') && !loose) return 0; v = +t; }
    else if (/^\d{2,4}(\.\d)?$/.test(t)) v = +t;
    else return 0;
    if (v >= 30) v /= 100;
    return v >= 0.3 && v <= 12 ? v : 0;
  }
  const show = v => { const s = v.toFixed(3); return s.endsWith('0') ? s.slice(0, -1) : s; };
  const close = (a, b) => Math.abs(a - b) <= 0.035;

  // כל הרוחבים מתוך "מידות החלונות", כמו שכותבים אותן ביד
  function widths(sizes, fabric) {
    const out = [];
    let blind = BLIND.test(fabric || ''), wait = false; // wait: יש רוחב, ועוד לא נרשם לו אורך
    for (let line of text(sizes).split('\n')) {
      line = line.trim();
      if (!line) { blind = BLIND.test(fabric || ''); wait = false; continue; }
      if (BLIND.test(line)) blind = true; else if (CURTAIN.test(line)) blind = false; else if (/סלון|חדר|מטבח|פינת/.test(line)) blind = BLIND.test(fabric || '');
      if (blind) continue;
      const times = /(?:^|\s)(\d)\s*(?:חלונות|וילונות|מסילות|יחידות)/.exec(line);
      // "לחלק 2.20 ו-1.20" זו חלוקה של הבד. המסילה נשארת אחת
      line = line.replace(/\+?\d[\d-]{7,}/g, ' ').replace(/(?:לחלק|מחולק|חלוקה|מתחלק).*$/, ' ')
        .replace(/-?\s*\d[\d.,]*\s*(?:₪|ש["״]?ח|אחוז|%|שקל)/g, ' ')
        .replace(/(?:ארנה|ואגס|אמרלד|לרנקה|מוניקה|חדר|חלון|שטייף|סיכה|מכפלת|קומה|דירה)\s*\d{1,2}(?![.,\dxX×*])/g, m => m.replace(/\d+$/, ' '));
      const priced = PRICED.test(line), found = [];
      let mode = '';
      for (const m of line.matchAll(/(רוחב|אורך|גובה)|(על|x|X|×|\*)(?=\s*\d)|(\d+(?:[.,]\d+)*)/g)) {
        if (m[1]) { mode = m[1] === 'רוחב' ? 'w' : 'h'; continue; }
        if (m[2]) { mode = 'h'; continue; }
        const v = meters(m[3], mode === 'w'); if (!v) continue;
        if (!mode && priced && !/[.,]/.test(m[3])) continue;
        found.push({ v, mode });
      }
      const bare = found.filter(x => !x.mode).map(x => x.v);
      let w = found.filter(x => x.mode === 'w').map(x => x.v);
      if (w.length > 1 && w.every(v => close(v, w[0]))) w = [Math.min(...w)]; // נמדד פעמיים
      if (bare.length) {
        const twice = bare.length > 1 && bare.every(v => close(v, bare[0]));
        const digitsOnly = !/[א-ת]/.test(line);
        if (digitsOnly && wait && (twice || (bare.length === 1 && bare[0] >= 2.3 && bare[0] <= 3.1))) { wait = false; continue; } // שורת הגובה
        if (bare.length === 1) w.push(bare[0]);
        else if (twice) w.push(Math.min(...bare));
        else if (bare.length === 2) w.push(bare[0]); // קודם רוחב ואז גובה
        else if (bare.slice(1).every(v => close(v, bare[1])) && bare[1] >= 2.2) w.push(bare[0]);
        else w.push(...bare);
      }
      if (w.length) { const n = times && w.length === 1 ? +times[1] : 1; w.forEach(v => { for (let i = 0; i < n; i++) out.push(show(v)); }); }
      const tall = found.some(x => x.mode === 'h') || (bare.length >= 2 && w.length === 1);
      wait = w.length ? !tall : tall ? false : wait;
    }
    return out;
  }

  // כל החלונות מתוך "מידות החלונות", עם חדר, רוחב, אורך, חלוקה וקפל: בשביל הדפים של מרסל.
  // מה שלא תופרים (גלילה, זברה, ונציאני, פליסה) לא נכנס. מה שלא ברור נשאר ריק, והמשתמש בודק לפני ההכנה.
  const NOSEW = /גלילה|זברה|ונציאני|וניציאני|פליסה/;
  const ROOMS = /(?:^|[^א-ת])[להב]?((?:חצי )?חדר(?![א-ת])(?:\s*(?:של\s+)?(?:\d{1,2}(?![.,\d])|(?!רוחב|אורך|גובה|חלק|קפל|קרפ|פשתן|בד(?![א-ת])|אמרלד|ארנה|ואגס|וילון|לחלק|רומאי)[א-ת]+))?|פינת\s+[א-ת]+|סלון|מטבח|מרפסת|יחידה|משרד|ממ["״]?ד|כניסה|אמבטיה|מקלחת)/;
  function windows(sizes, fabric) {
    const F = fabric || '', secs = [];
    const open = room => { const s = { room, blind: /רומאי/.test(F), skip: NOSEW.test(F), wins: [], split: '', parts: '', pleat: '', roman: '', fabric: '', qty: '', notes: [], tail: {} }; secs.push(s); return s; };
    let sec = open(''), last = null, pend = [], every = '';
    const heights = hs => { const to = pend.length ? pend : last ? [last] : []; to.forEach(w => { w.hs.push(...hs); }); pend = []; };
    for (let line of text(sizes).split('\n')) {
      line = line.trim(); if (!line) { pend = []; continue; }
      const rm = ROOMS.exec(line), kind = /רומאי/.test(line) ? 'r' : NOSEW.test(line) ? 'n' : CURTAIN.test(line) ? 'c' : '';
      const room = rm ? rm[1].replace(/\s+/g, ' ').replace(/^(חדר) ?(?=\d)/, '$1 ') : '';
      if (room || (kind && kind !== 'c') || (kind === 'c' && (sec.blind || sec.skip))) { const old = sec.room; sec = open(room || (kind === 'r' || kind === 'n' ? '' : old)); if (kind) { sec.blind = kind === 'r'; sec.skip = kind === 'n'; } last = null; pend = []; }
      const set = (k, v) => { sec[k] = v; sec.tail[k] = sec.wins.length > 0; };
      const q = /(?:^|\s)(\d{1,2})\s*(?:חלונות|וילונות|יחידות)/.exec(line); if (q && +q[1] > 1) sec.qty = q[1];
      const pl = /(?:קפל\s*|ק\.\s*)(בננה|שטוח|כיווץ)/.exec(line) || /(?:^|\s)(בננה|כיווץ)(?=\s|$)/.exec(line); if (pl) set('pleat', pl[1]);
      if (/רומאי|רומי/.test(line)) { const s = /(?:^|\s)(רך|קשיח)(?=\s|$|[.,])/.exec(line); if (s) set('roman', s[1]); }
      const fab = [...line.matchAll(/(?:ואגס|ארנה|אמרלד|לרנקה|מוניקה)\s*\d{0,2}(?![.,\d])|(?:^|[^א-ת])(?:קרפ|פשתן)(?![א-ת])/g)].map(m => m[0].replace(/^[^א-ת]+/, '').replace(/([א-ת])\s*(\d)/, '$1 $2').trim());
      if (fab.length && !/\?/.test(line)) { const g = /(?:ב?גוון)\s+([א-ת]+(?:\s+(?:כהה|בהיר|טבעי))?)/.exec(line); set('fabric', fab.join(', ') + (g ? ' גוון ' + g[1] : '')); if (/לכל ה?(?:חדרים|חלונות|וילונות)/.test(line)) every = sec.fabric; }
      const dv = /(?:^|\s)(לא\s+)?(?:לחלק|מחולק|חלוקה|מתחלק)(?![א-ת])(.*)$/.exec(line), one = /חלק\s*(?:אחד|1)(?!\d)/.test(line);
      let note = '', own = {}; const cut = (k, v) => { own[k] = v; };
      if (dv && dv[1]) cut('split', 'לא');
      else if (dv) {
        const rest = dv[2].replace(/(?:אורך|גובה|קפל).*$/, '').trim(), n = /^ל?\s*-?\s*([2-9])(?![.,\d])/.exec(rest), two = /^ל?שני(?:י)?ם/.test(rest), sz = rest.match(/\d+[.,]\d+/g) || [];
        cut('split', 'כן'); if (n || two || sz.length > 1) cut('parts', n ? n[1] : two ? '2' : String(sz.length));
        if (sz.length) note = 'לחלק ' + rest.replace(/\s+/g, ' ');
      } else if (one) cut('split', 'לא');
      if (sec.skip) continue;
      const clean = line.replace(/\+?\d[\d-]{7,}/g, ' ').replace(/(?:לחלק|מחולק|חלוקה|מתחלק)(?![א-ת])(?:(?!אורך|גובה).)*/, ' ')
        .replace(/-?\s*\d[\d.,]*\s*(?:₪|ש["״]?ח|אחוז|%|שקל)/g, ' ')
        .replace(/(?:ארנה|ואגס|אמרלד|לרנקה|מוניקה|חדר|חלון|חלק|שטייף|סיכה|מכפלת|קומה|דירה|גלילה)\s*\d{1,2}(?![.,\dxX×*])/g, m => m.replace(/\d+$/, ' '));
      const priced = PRICED.test(clean), nums = [];
      let mode = '';
      for (const m of clean.matchAll(/(רוחב|אורך|גובה)|(על|x|X|×|\*)(?=\s*\d)|(\d+(?:[.,]\d+)*)/g)) {
        if (m[1]) { mode = m[1] === 'רוחב' ? 'w' : 'h'; continue; }
        if (m[2]) { mode = 'h'; continue; }
        const v = meters(m[3], mode === 'w'); if (!v || (!mode && priced && !/[.,]/.test(m[3]))) continue;
        nums.push({ v, mode });
      }
      const add = ws => { last = { ws, hs: [], note }; note = ''; sec.wins.push(last); pend.push(last); };
      const bare = nums.filter(x => !x.mode).map(x => x.v), wm = nums.filter(x => x.mode === 'w').map(x => x.v), hm = nums.filter(x => x.mode === 'h').map(x => x.v);
      if (wm.length && pend.every(w => w.hs.length === 0) && pend.length) pend = []; // רוחב חדש: הקודם נשאר בלי אורך
      if (wm.length) { if (wm.every(v => close(v, wm[0]))) add(wm); else wm.forEach(v => add([v])); }
      if (bare.length) {
        const twice = bare.length > 1 && bare.every(v => close(v, bare[0]));
        if (!/[א-ת]/.test(clean) && pend.length && !wm.length && (twice || (bare.length === 1 && bare[0] >= 2.3 && bare[0] <= 3.1))) { heights(bare); continue; }
        if (bare.length === 1 || twice) add(bare);
        else if (bare.length === 2 || (bare.slice(1).every(v => close(v, bare[1])) && bare[1] >= 2.2)) { add([bare[0]]); heights(bare.slice(1)); }
        else bare.forEach(v => add([v]));
      }
      if (hm.length) heights(hm);
      // חלוקה שנכתבה בשורה של הרוחב שייכת רק לחלון הזה, ובשורה נפרדת לכל החדר
      if (own.split) { if (wm.length || bare.length) last.own = own; else ['split', 'parts'].forEach(k => { if (own[k]) set(k, own[k]); }); }
      if (note && last) last.note = last.note || note; else if (note) sec.notes.push(note);
    }
    // מה שנכתב פעם אחת, בסוף הכל, שייך לכל החלונות
    const all = {}, end = secs[secs.length - 1];
    ['split', 'parts', 'pleat', 'fabric'].forEach(k => { if (end && end[k] && end.tail[k] && !end.blind && !secs.some(s => s !== end && s[k])) all[k] = end[k]; });
    if (every && !all.fabric) all.fabric = every; // "לכל החדרים קרפ"
    return secs.filter(s => !s.skip).flatMap(s => s.wins.map(w => {
      const g = k => (w.own && /split|parts/.test(k) ? w.own[k] || '' : s[k] || all[k] || ''), base = F && F !== 'אחר' ? F : '', fb = g('fabric');
      return { room: s.room, w: w.ws.map(show).join(' / '), h: w.hs.map(show).join(' / '), split: g('split'), parts: g('split') === 'כן' ? g('parts') : '', pleat: s.blind ? '' : g('pleat'), roman: s.roman, blind: s.blind,
        fabricType: fb ? (base && !fb.includes(base) && !/קרפ|פשתן/.test(fb) ? base + ', ' : '') + fb : base === 'רומאי' ? '' : base,
        notes: [s.blind && !s.roman ? 'וילון רומאי' : '', s.qty ? `כמות: ${s.qty} חלונות באותה מידה` : '', w.note, ...s.notes].filter(Boolean).join('. '), check: !w.hs.length ? 'חסר אורך' : w.hs.some(v => !close(v, w.hs[0])) ? 'רשומים כמה אורכים שונים' : '' };
    }));
  }

  // הרוחבים מהדפים לפאדי. דף שנשלח פעמיים נספר פעם אחת
  function padWidths(pads) {
    const seen = new Set(), out = [];
    for (const p of pads) {
      const ws = (p.rows || []).map(r => (text(r.w).match(/\d+(?:[.,]\d+)*/g) || []).map(t => meters(t, true)).filter(Boolean))
        .flatMap(a => (a.length > 1 && a.every(v => close(v, a[0])) ? [Math.min(...a)] : a)).map(show);
      // אצל מרסל כל דף הוא וילון אחד, אז שני דפים באותה מידה הם שני חלונות
      const key = (p.maker ? p.num : '') + JSON.stringify((p.rows || []).map(r => [r.h, r.w]));
      if (ws.length && !seen.has(key)) { seen.add(key); out.push(...ws); }
    }
    return out;
  }

  const parser = () => root.ViVoiceParse;
  // מה שהוקלד, בלי כתובת, טלפון והערות: "משפחת יהל רחוב..." = יהל
  const wordsOf = who => text(who).replace(/\([^)]*\)?/g, ' ').replace(/[+\d][\d\-\s]{6,}/g, ' ').replace(/["״'׳]/g, '').replace(/^\s+/, '')
    .split(/\s-|-\s|,|\d|\n|(?:^|\s)(?:רחוב|רח|שבט|קומה|דירה|שדרות)(?=\s)/)[0].split(/[\s\-]+/).filter(w => w.length > 1 && !['משפחת', 'משפ', 'של', 'בית'].includes(w)).slice(0, 3);
  const DONE = ['שולם', 'לא רלוונטי'];
  const dayOf = v => { const d = v && new Date(v); return d && !isNaN(d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };

  // מחזיר: exact (אפשר למלא לבד), options (צריך לבחור), none (הלקוח נמצא, ואין לו רוחב)
  function lookup(who, day, db) {
    const words = wordsOf(who), P = parser(), res = { exact: null, options: [], none: '' };
    if (!words.length || !P || !P.findNames) return res;
    const pads = (db.pads || []).filter(p => !p.roman), hits = P.findNames(db.customers || [], words).map(f => ({ ...f, words: f.used.length }));
    const cand = [];
    const push = (f, o, name, parts) => {
      const exact = f.sure && f.score >= 0.9 && !(f.used.length < words.length && f.used.length < parts);
      let lens = o ? widths(o.sizes, o.fabric) : [], src = 'o', num = '';
      if (!lens.length) {
        const mine = o ? pads.filter(p => p.orderId === o.id) : f.pads;
        lens = padWidths(mine); src = 'p'; num = mine.length ? mine[0].num : '';
      }
      cand.push({ exact, score: f.score, name, id: o ? o.id : 'pad:' + num, lens, src, num, closed: o ? DONE.includes(o.status) || Boolean(o.installDone) : false, today: o ? Boolean(day) && dayOf(o.install) === day : false });
    };
    for (const f of hits) {
      const name = text(f.row.name).trim(), parts = P.nameParts(name).length;
      (db.orders || []).filter(o => o.customer === f.row.id && o.status !== 'לא רלוונטי').forEach(o => push(f, o, name, parts));
    }
    // דפים בלי הזמנה מחוברת
    const loose = {};
    pads.filter(p => p.customer && !(db.orders || []).some(o => o.id === p.orderId)).forEach(p => { (loose[text(p.customer).trim()] = loose[text(p.customer).trim()] || []).push(p); });
    P.findNames(Object.keys(loose).map(name => ({ name })), words).forEach(f => push({ ...f, pads: loose[f.row.name] }, null, f.row.name, P.nameParts(f.row.name).length));

    let sure = cand.filter(c => c.exact);
    if (sure.length) {
      const all = sure, top = Math.max(...sure.map(c => c.score)); sure = sure.filter(c => c.score >= top - 0.03);
      const full = sure.filter(c => c.lens.length);
      if (!full.length) { res.options = all.filter(c => c.lens.length).slice(0, 3); res.none = sure[0].name; return res; } // אולי הכוונה לשם דומה בכתיב אחר
      const pick = [c => c.today, c => !c.closed].reduce((l, fn) => (l.some(fn) ? l.filter(fn) : l), full);
      if (pick.length === 1) res.exact = pick[0]; else res.options = pick.slice(0, 4);
      return res;
    }
    res.options = cand.filter(c => c.lens.length && !c.closed && c.score >= 0.6).slice(0, 3);
    return res;
  }

  // מה עוד חסר, אחרי מה שכבר רשום ללקוח באותו יום
  function missing(lens, have) {
    const left = have.flatMap(x => String(x || '').match(/\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.'));
    return lens.filter(l => { const i = left.findIndex(x => Math.abs(x - l) < 0.006); if (i < 0) return true; left.splice(i, 1); return false; });
  }

  root.ViRails = { widths, windows, padWidths, lookup, missing, wordsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ViRails;
})(typeof window !== 'undefined' ? window : globalThis);
