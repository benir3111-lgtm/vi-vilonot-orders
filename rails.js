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
      if (BLIND.test(line)) blind = true; else if (CURTAIN.test(line) || /סלון|חדר|מטבח|פינת/.test(line)) blind = false;
      if (blind) continue;
      const times = /(?:^|\s)(\d)\s*(?:חלונות|וילונות|מסילות|יחידות)/.exec(line);
      // "לחלק 2.20 ו-1.20" זו חלוקה של הבד. המסילה נשארת אחת
      line = line.replace(/\+?\d[\d-]{7,}/g, ' ').replace(/(?:לחלק|מחולק|חלוקה|מתחלק).*$/, ' ')
        .replace(/-?\s*\d[\d.,]*\s*(?:₪|ש["״]?ח|אחוז|%|שקל)/g, ' ')
        .replace(/(?:ארנה|ואגס|חדר|חלון|שטייף|סיכה|מכפלת|קומה|דירה)\s*\d{1,2}(?![.,\dxX×*])/g, m => m.replace(/\d+$/, ' '));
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

  root.ViRails = { widths, padWidths, lookup, missing, wordsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ViRails;
})(typeof window !== 'undefined' ? window : globalThis);
