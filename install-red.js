// מה נצבע באדום בלו"ז למתקין: שם המשפחה, וכל מה שהוא לא התקנה רגילה (תוספת, תיקון, להחליף...).
// משותף למסך הלו"ז, לדף המתקין, לתמונה ולהודעה, כדי שכולם יסמנו אותו דבר.
(function (root) {
  'use strict';
  // "משפחת מאיר": רק "מאיר" אדום. לפעמים כל הפרטים כתובים בשורה אחת ("050... משפחת ישראלי רחוב הדוגמה 1"),
  // ואז צובעים רק את השם, בלי הטלפון והכתובת
  const FAM = /(?:^|[^א-ת])(?:משפחת|משפחה|משפ['׳]?|מש['׳])\s+/;
  const STREET = /^(?:רחוב|רח['׳]?|שבט|שבטי|שד['׳]?|שדרות|סמטת|דרך|קומה|דירה|בניין|כניסה|יחד|טלפון|טל['׳]?|נייד)$/;
  const PART = /^(?:בן|בר|אבן|אבו|דה|די|הרב|הרבנית|מר|גברת|גב['׳]?|ד["״]ר)$/;
  function name(s) {
    s = String(s || '');
    const f = FAM.exec(s), from = f ? f.index + f[0].length : 0, rest = s.slice(from);
    if (!/\d/.test(s)) return [[s.slice(0, from), false], [rest, true]].filter(p => p[0]);
    let start = -1, end = 0, n = 0; const re = /[א-ת][א-ת'׳"״-]*/g; let m;
    while ((m = re.exec(rest))) {
      if (start >= 0 && !/^ $/.test(rest.slice(end, m.index))) break; // רווח כפול, מספר או פסיק: השם נגמר
      if (STREET.test(m[0])) { if (start >= 0) break; continue; }
      if (start < 0) start = m.index;
      end = m.index + m[0].length;
      if (!PART.test(m[0]) && ++n >= (f ? 1 : 2)) break;
    }
    if (start < 0) return [[s, false]];
    return [[s.slice(0, from + start), false], [s.slice(from + start, from + end), true], [s.slice(from + end), false]].filter(p => p[0]);
  }
  const SPECIAL = /(תוספ|תוסיף|להוסיף|תיקו|לתקן|מתקנ|החלפ|להחליף|פירוק|לפרק|מדיד|למדוד|קיצור|לקצר|הארכה|להאריך|אחריות|תקלה|תקול|שבור|נפל|נקרע|ביקור|בדיקה|לבדוק|איסוף|לאסוף|להחזיר|החזרה|למסור|מסירה|משלוח|כביסה|ניקוי|לנקות|להוריד|הורדה|להזיז|הזזה|להרים|לגבות|גבייה|חסר|להשלים|השלמה|דחוף|שים לב)/;
  const INSTALL = /(?:^|[\s"׳'(])ו?(?:ב|ה|ל)?(?:התקנ[הת]|התקנות|התקין|להתקין|תתקין|מתקינים|לתלות|תלייה)(?=$|[^א-ת])/;
  const PLACE = /^ו?ל(?:סלון|חדר|חדרי|מטבח|מרפסת|פינת|משרד|יחידה|קומה|דלת|חלון|חלונות|ילדים|הורים|וילון|וילונות)(?=$|[^א-ת])/;
  const GOODS = /(מסיל|וילון|וילונות|רומאי|גלילה|זברה|ונציאני|פליסה|סלון|חדר|מטבח|מרפסת|פינת|שינה|ילדים|הורים|חלון|דלת|קרניז|כיווץ|מטר|ס"מ|בד )/;
  function special(seg, order) {
    const t = seg.trim();
    if (!/[א-ת]/.test(t)) return false;
    if (SPECIAL.test(t)) return true;
    if (INSTALL.test(t)) return false;
    if (/^ו?ל[א-ת]{3,}/.test(t) && !PLACE.test(t)) return true; // פעולה אחרת: "לגהץ", "להביא"
    return !order && !/\d/.test(t) && !GOODS.test(t);
  }
  // בהתקנה רגילה המילה "התקנה" ירוקה
  const WORD = /(^|[\s"׳'(])(ו?(?:ב|ה|ל)?(?:התקנות|התקנ[הת]|התקין|תתקין))(?=$|[^א-ת])/g;
  function green(text) {
    const out = []; let at = 0, m; WORD.lastIndex = 0;
    while ((m = WORD.exec(text))) { const i = m.index + m[1].length; if (i > at) out.push([text.slice(at, i), false]); out.push([m[2], 'green']); at = i + m[2].length; }
    if (at < text.length) out.push([text.slice(at), false]);
    return out;
  }
  // מחזיר חלקים [טקסט, true לאדום / 'green' לירוק / false]. חיבור כל החלקים נותן בדיוק את הטקסט המקורי
  function task(s, order) {
    const out = [];
    String(s || '').split(/(\n|[,;]\s*|\.\s+|\s+\+\s+|\s+וגם\s+|\s+(?=ול[א-ת]{3,}))/).forEach((p, i) => {
      if (!p) return;
      const red = i % 2 === 0 && special(p, order), last = out[out.length - 1];
      if (last && last[1] === red) last[0] += p; else out.push([p, red]);
    });
    // שני חלקים אדומים שרק רווח או "וגם" ביניהם הם סימון אחד
    for (let i = out.length - 2; i > 0; i--) if (!out[i][1] && out[i - 1][1] && out[i + 1][1] && !out[i][0].includes('\n')) out.splice(i - 1, 3, [out[i - 1][0] + out[i][0] + out[i + 1][0], true]);
    return out.reduce((a, x) => a.concat(x[1] ? [x] : green(x[0])), []);
  }
  const html = (parts, esc) => parts.map(p => p[1] ? `<span class="${p[1] === 'green' ? 'green' : 'red'}">${esc(p[0])}</span>` : esc(p[0])).join('');
  // בהודעת וואטסאפ אין צבע לטקסט, אז חלק צבוע מקבל עיגול בצבע שלו ואותיות מודגשות
  const wa = parts => parts.map(p => !p[1] ? p[0] : p[0].split('\n').map(x => { const t = x.trim(); return t ? x.replace(t, () => `${p[1] === 'green' ? '🟢' : '🔴'} *${t}*`) : x; }).join('\n')).join('');

  // ---------- הלו"ז כתמונה, עם אדום אמיתי ----------
  function picture(o) { // {title, jobs:[{name,time,where,phones,task,order}], rails:[..]}
    const W = 1080, P = 48, RED = '#D11A2A', GREEN = '#12803C', INK = '#1A1A1F', MUTED = '#6B6B73', F = 'Heebo, Rubik, Arial, sans-serif';
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    // שורות של מילים צבועות, מימין לשמאל, עם ירידת שורה
    const flow = (parts, size, weight, x, y, w, color, paint) => {
      c.font = `${weight} ${size}px ${F}`; c.textAlign = 'right'; c.direction = 'rtl'; c.textBaseline = 'alphabetic';
      const lh = Math.round(size * 1.42), sp = c.measureText(' ').width; let cx = x, ly = y + size;
      parts.forEach(p => String(p[0]).split(/(\n|\s+)/).forEach(t => {
        if (!t) return;
        if (t.includes('\n')) { cx = x; ly += lh; return; }
        if (/^\s+$/.test(t)) { cx -= sp; return; }
        const tw = c.measureText(t).width;
        if (cx - tw < x - w && cx < x) { cx = x; ly += lh; }
        if (paint) { c.fillStyle = p[1] === 'green' ? GREEN : p[1] ? RED : color; c.fillText(t, cx, ly); }
        cx -= tw;
      }));
      return ly + lh - size;
    };
    const box = (y, hh, r, fill) => { c.fillStyle = fill; c.beginPath(); if (c.roundRect) c.roundRect(P / 2, y, W - P, hh, r); else c.rect(P / 2, y, W - P, hh); c.fill(); };
    const job = (j, n, y, paint) => {
      const x = W - P - 12, w = W - 2 * P - 24;
      y = flow([[`${n}. `, false], ...name(j.name), ...(j.time ? [[` · ${j.time}`, false]] : [])], 46, 800, x, y + 26, w, INK, paint);
      if (j.where) y = flow([[j.where, false]], 34, 500, x, y, w, MUTED, paint);
      if (j.phones && j.phones.length) y = flow([[j.phones.join('  ·  '), false]], 34, 500, x, y, w, MUTED, paint);
      if (j.task) y = flow(task(j.task, j.order), 40, 700, x, y + 10, w, INK, paint);
      return y + 14;
    };
    const run = paint => {
      let y = 0;
      if (paint) { c.fillStyle = '#F6F3EC'; c.fillRect(0, 0, W, cv.height); c.fillStyle = INK; c.fillRect(0, 0, W, 130); }
      flow([[o.title, false]], 52, 800, W - P, 28, W - 2 * P, '#FFFFFF', paint); y = 154;
      o.jobs.forEach((j, i) => { const end = job(j, i + 1, y, false); if (paint) { box(y, end - y, 28, '#FFFFFF'); job(j, i + 1, y, true); } y = end + 22; });
      if (o.rails.length) {
        const all = [['מסילות להכין:\n', false], [o.rails.join('\n'), false]], end = flow(all, 40, 700, W - P - 12, y + 24, W - 2 * P - 24, INK, false) + 14;
        if (paint) { box(y, end - y, 28, '#FFFFFF'); flow(all, 40, 700, W - P - 12, y + 24, W - 2 * P - 24, INK, true); }
        y = end + 22;
      }
      return y;
    };
    cv.width = W; cv.height = 10; cv.height = Math.ceil(run(false)) + 10; run(true);
    return cv;
  }
  const api = { name, task, html, wa, picture };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ViRed = api;
})(typeof window !== 'undefined' ? window : globalThis);
