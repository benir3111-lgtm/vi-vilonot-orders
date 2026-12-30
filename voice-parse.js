// הבנת דיבור: מקבל משפט בעברית ואת הנתונים, ומחזיר רשימת פעולות מוכנות לאישור.
// לא שומר כלום ולא מצייר כלום. הכל קורה בטלפון, בלי שירות בתשלום.
(function (root) {
  'use strict';

  // ---------- מספרים במילים ----------
  const U = { 'אפס': 0, 'אחת': 1, 'אחד': 1, 'שתיים': 2, 'שתים': 2, 'שתי': 2, 'שניים': 2, 'שנים': 2, 'שלוש': 3, 'שלושה': 3, 'שלושת': 3, 'ארבע': 4, 'ארבעה': 4, 'ארבעת': 4, 'חמש': 5, 'חמישה': 5, 'חמשה': 5, 'חמשת': 5, 'שש': 6, 'שישה': 6, 'ששה': 6, 'ששת': 6, 'שבע': 7, 'שבעה': 7, 'שבעת': 7, 'שמונה': 8, 'שמונת': 8, 'תשע': 9, 'תשעה': 9, 'תשעת': 9 };
  const TEN = { 'עשר': 10, 'עשרה': 10, 'עשרת': 10 };
  const TENS = { 'עשרים': 20, 'שלושים': 30, 'ארבעים': 40, 'חמישים': 50, 'שישים': 60, 'ששים': 60, 'שבעים': 70, 'שמונים': 80, 'תשעים': 90 };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isDigits = w => /^\d+(\.\d+)?$/.test(w || '');
  const numWord = w => has(U, w) || has(TEN, w) || has(TENS, w) || ['מאה', 'מאתיים', 'אלף', 'אלפיים'].includes(w);

  // קורא מספר אחד שמתחיל במקום i. מחזיר [ערך, כמה מילים] או null
  function readNumber(w, i) {
    let total = 0, last = 9, n = 0;
    const at = k => { const x = w[i + k] || ''; return n && /^ו/.test(x) && (numWord(x.slice(1)) || isDigits(x.slice(1))) ? x.slice(1) : x; };
    for (;;) {
      const a = at(n), b = w[i + n + 1] || '';
      let v, mag, used = 1;
      const small = has(U, a) ? U[a] : has(TEN, a) ? 10 : isDigits(a) && !n ? +a : null;
      if (a === 'אלפיים') { v = 2000; mag = 4; }
      else if (small !== null && (b === 'אלפים' || (b === 'אלף' && isDigits(a)))) { v = small * 1000; mag = 4; used = 2; }
      else if (a === 'אלף') { v = 1000; mag = 4; }
      else if (a === 'מאתיים') { v = 200; mag = 3; }
      else if (small !== null && b === 'מאות') { v = small * 100; mag = 3; used = 2; }
      else if (a === 'מאה') { v = 100; mag = 3; }
      else if (has(TENS, a)) { v = TENS[a]; mag = 2; }
      else if (has(U, a) && U[a] && has(TEN, b)) { v = U[a] + 10; mag = 1; used = 2; }
      else if (has(U, a)) { v = U[a]; mag = 1; }
      else if (has(TEN, a)) { v = 10; mag = 1; }
      else if (isDigits(a) && !n) { v = +a; mag = 1; }
      else break;
      if (mag >= last) break;
      total += v; last = mag; n += used;
    }
    if (!n) return null;
    const nx = w[i + n];
    if (nx === 'וחצי') { total += last === 4 ? 500 : 0.5; n++; }
    else if (nx === 'ורבע') { total += last === 4 ? 250 : 0.25; n++; }
    else if (nx === 'נקודה' && Number.isInteger(total)) {
      let k = i + n + 1, zeros = '';
      while (w[k] === 'אפס') { zeros += '0'; k++; }
      const f = readNumber(w, k);
      if (f && Number.isInteger(f[0])) { total = parseFloat(`${total}.${zeros}${f[0]}`); n = k - i + f[1]; }
    }
    return [Math.round(total * 100) / 100, n];
  }

  function toDigits(text) {
    const w = text.split(' ').filter(Boolean), out = [];
    for (let i = 0; i < w.length;) {
      let pre = '', word = w[i];
      if (!numWord(word) && !isDigits(word)) {
        const m = /^([בלוכ])[-־]?(.+)$/.exec(word);
        if (m && (numWord(m[2]) || isDigits(m[2]))) { pre = m[1]; word = m[2]; }
      }
      if (numWord(word) || isDigits(word)) {
        const copy = w.slice(); copy[i] = word;
        const r = readNumber(copy, i);
        if (r) { if (pre) out.push(pre); out.push(r[1] === 1 && isDigits(word) ? word : String(r[0])); i += r[1]; continue; }
      }
      out.push(w[i]); i++;
    }
    return out.join(' ');
  }

  // ---------- ניקוי ----------
  function clean(s) {
    return (' ' + String(s || '') + ' ')
      .replace(/([א-ת]?)-?fadi(?![a-z])/gi, '$1פאדי')
      .replace(/[\u0591-\u05C7\u200e\u200f]/g, '')
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
      .replace(/\sצ[׳'’]?ק(?=[\s.,])|\sשיק(?=[\s.,])|\sהמחאה(?=[\s.,])/g, ' צק').replace(/\sבצ[׳'’]?ק(?=[\s.,])|\sבשיק(?=[\s.,])/g, ' בצק')
      .replace(/ש["״”]?ח(?=[\s.,]|$)|שקלים|שקל|₪/g, ' ₪ ')
      .replace(/["״”“'׳’`]/g, '')
      .replace(/[?!;:](?!\d)/g, ' ').replace(/[־–—-]/g, ' ')
      .replace(/באר שבע/g, 'באר_שבע').replace(/קרי?ית ארבע/g, 'קרית_ארבע')
      .replace(/([א-ת])(\d)/g, '$1 $2').replace(/(\d)([א-ת])/g, '$1 $2')
      .replace(/[ \t]+/g, ' ');
  }

  // ---------- שמות ----------
  const FINAL = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ', 'ט': 'ת', 'ק': 'כ', 'ע': 'א', 'ס': 'ש' };
  const phon = s => String(s || '').replace(/[^א-תa-z]/gi, '').replace(/[םןץףךטקעס]/g, c => FINAL[c]).replace(/יי+/g, 'י').replace(/וו+/g, 'ו');
  const bones = s => s[0] + s.slice(1).replace(/[ויאה]/g, '');
  function dist(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  }
  const STOP = new Set(('של את עם על אל לי לך לו לה לנו היום מחר אתמול מחרתיים שלשום יום בשעה שעה בבוקר בערב בצהריים הצהריים אחר תוסיף תוסיפי תרשום תרשמי תכניס תמחק מחק תוריד תבטל תסיר הסר תפתח פתח תראה תקבע קבע שילם שילמה שילמו שילמתי שילמנו קיבלתי קיבלנו קיבל קיבלה העביר העבירה העברתי נתן נתנה נתתי קניתי קנינו קנייה קניה הזמנתי הזמנה ההזמנה הזמנות לקוח לקוחה הלקוח חדש חדשה מסילה מסילות המסילה המסילות התקנה התקנות ההתקנה להתקין להתקנה ביקור מדידה מדידות מחיר המחיר סכום הסכום תשלום התשלום מקדמה הערה מזומן במזומן בהעברה העברה בנקאית ביט בביט אשראי באשראי צק בצק מטר מטרים כמה מה מי מתי איפה חייב חייבת חייבים נשאר טלפון הטלפון כתובת הכתובת רחוב ברחוב עולה עלה דף הדף תפירה בתפירה בד ספק הספק ספקים לספקים מוכן מוכנה הותקן התקנו סיימנו עוד גם וגם אחרי לפני הכל כל זה בסך סך שולם חודש החודש רווח מכירות קרפ פשתן רומאי זברה גלילה וניציאני עבור בשביל בקומה קומה דירה צריך צריכה רוצה יש לתאריך בתאריך תאריך').split(' '));

  function wordScore(name, w) {
    const one = (x, strip) => {
      if (STOP.has(w) && x !== name) return 0;
      if (x === name) return 1 - strip;
      const a = phon(name), b = phon(x);
      if (a.length < 2 || b.length < 2) return 0;
      if (a === b) return 0.95 - strip;
      if (STOP.has(w) || a[0] !== b[0]) return 0;
      if (a.length >= 4 && b.length >= 3 && bones(a).length >= 3 && bones(a) === bones(b)) return 0.82 - strip;
      const d = dist(a, b), len = Math.min(a.length, b.length);
      if (d === 1 && len >= 4) return 0.75 - strip;
      if (d === 2 && len >= 6) return 0.64 - strip;
      return 0;
    };
    let best = one(w, 0);
    if (/^[לבמוהש]..+/.test(w)) best = Math.max(best, one(w.slice(1), 0.04));
    if (/^ו[לבמהש]..+/.test(w)) best = Math.max(best, one(w.slice(2), 0.05));
    return best;
  }
  const nameParts = n => String(n || '').replace(/\([^)]*\)?/g, ' ').replace(/["״'׳]/g, '').split(/[\s\-,]+/).filter(x => x.length > 1 && !['משפחת', 'משפ', 'חתן', 'בית', 'של'].includes(x));
  // מוצא ברשימה את מי שהשם שלו נאמר. מחזיר מהמתאים ביותר והלאה
  function findNames(list, words, skip) {
    const out = [];
    for (const row of list) {
      const parts = nameParts(row.name);
      if (!parts.length) continue;
      let sum = 0, hits = 0, best = 0; const used = [];
      for (const p of parts) {
        let b = 0, at = -1;
        words.forEach((w, i) => { if ((skip && skip.has(i)) || used.includes(i) || /^\d/.test(w)) return; const s = wordScore(p, w); if (s > b) { b = s; at = i; } });
        if (b >= 0.58) { hits++; sum += b; used.push(at); best = Math.max(best, b); }
      }
      if (hits) out.push({ row, used, score: best + 0.3 * (hits - 1) - 0.02 * (parts.length - hits), sure: sum / hits >= 0.8 });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  // ---------- תאריך ושעה ----------
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = (d, n) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
  // past: פעולה שכבר קרתה ("שילם ביום ראשון"), אז הולכים אחורה ולא קדימה
  function takeDate(t, now, past, dots) {
    let date = '';
    const cut = (re, fn) => { if (date) return; const m = re.exec(t); if (!m) return; const d = fn(m); if (d && !isNaN(d)) { date = ymd(d); t = t.replace(m[0], ' '); } };
    const dm = (d, m, y) => {
      if (m < 1 || m > 12 || d < 1 || d > 31) return null;
      const x = new Date(y ? (y < 100 ? 2000 + y : y) : now.getFullYear(), m - 1, d);
      if (!y) { const diff = (x - now) / 864e5; if (!past && diff < -60) x.setFullYear(x.getFullYear() + 1); if (past && diff > 60) x.setFullYear(x.getFullYear() - 1); }
      return x;
    };
    cut(/ [לבמ]?מחרתיים(?= )/, () => plus(now, 2));
    cut(/ [לבמ]?מחר(?= )/, () => plus(now, 1));
    cut(/ [לבמ]?היום(?= )/, () => plus(now, 0));
    cut(/ [מ]?אתמול(?= )/, () => plus(now, -1));
    cut(/ [מ]?שלשום(?= )/, () => plus(now, -2));
    cut(new RegExp(` (?:[לב] )?(\\d{1,2}) [בל]?(${MONTHS.join('|')})(?: (20\\d\\d))?(?= )`), m => dm(+m[1], MONTHS.indexOf(m[2]) + 1, +m[3] || 0));
    cut(/ (?:[לב]?תאריך )?(?:[לב] )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?= )/, m => dm(+m[1], +m[2], +m[3] || 0));
    cut(dots ? / (?:[לב]?תאריך )?(?:[לב] )?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?= )/ : / [לב]?תאריך (?:[לב] )?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?= )/, m => dm(+m[1], +m[2], +m[3] || 0));
    cut(new RegExp(` [לב]?יום (${DAYS.join('|')})(?: ה?(בא|קרוב))?(?= )`), m => {
      const diff = (DAYS.indexOf(m[1]) - now.getDay() + 7) % 7;
      return past ? plus(now, diff ? diff - 7 : 0) : plus(now, diff || 7);
    });
    return [date, t];
  }
  function takeTime(t, bare) {
    let time = '';
    const part = / (?:אחר הצהריים|אחרי הצהריים|אחהצ|בצהריים|בערב|בלילה)(?= )/.exec(t), morning = / בבוקר(?= )/.exec(t);
    const set = (h, m) => {
      if (h > 23 || m > 59) return false;
      if (h < 12 && !morning && (part || h < 7) && !(h === 0)) h += 12;
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; return true;
    };
    const tries = [/ (?:[בל] ?)?(?:[בל]?שעה )?(\d{1,2}):(\d\d)(?= )/, / [בל]?שעה (\d{1,2}) (\d\d)(?= )/, / [בל]?שעה (\d{1,2})(\.5|\.25|\.[0-5]\d)?(?= )/];
    if (part || morning) tries.push(/ (?:ב )?(\d{1,2})(\.5|\.25)?(?= (?:אחר|אחהצ|בצהריים|בערב|בלילה|בבוקר))/);
    if (bare) tries.push(/ ב (\d{1,2})(\.5|\.25)?(?= )(?! (?:₪|מטר))/);
    for (const re of tries) {
      const m = re.exec(t);
      if (!m) continue;
      const mm = !m[2] ? 0 : m[2] === '.5' ? 30 : m[2] === '.25' ? 15 : +m[2].replace('.', '');
      if (set(+m[1], mm)) { t = t.replace(m[0], ' '); break; }
    }
    if (time) t = t.replace(/ (?:אחר הצהריים|אחרי הצהריים|אחהצ|בצהריים|בערב|בלילה|בבוקר)(?= )/, ' ');
    return [time, t];
  }
  function takePhone(t) {
    const m = / (?:(\+?972)|0)(?: ?\d){8,9}(?= )/.exec(t);
    if (!m) {
      const w = / אפס(?: (?:אפס|אחת|שתיים|שתים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע)){8,9}(?= )/.exec(t);
      return w ? [w[0].trim().split(' ').map(x => U[x]).join(''), t.replace(w[0], ' ')] : ['', t];
    }
    let d = m[0].replace(/\D/g, ''); if (d.startsWith('972')) d = '0' + d.slice(3);
    return [d, t.replace(m[0], ' ')];
  }

  const METHODS = [['מזומן', / ב?מזומן(?= )/], ['העברה', / ב?העברה(?: בנקאית)?(?= )/], ['ביט', / ב?ביט(?= )/], ['צ׳ק', / ב?צק(?= )/], ['אשראי', / ב?(?:כרטיס )?אשראי(?= )/]];
  const takeMethod = t => { for (const [v, re] of METHODS) if (re.test(t)) return [v, t.replace(re, ' ')]; return ['', t]; };
  const FABRICS = ['קרפ', 'פשתן', 'רומאי', 'זברה', 'גלילה', 'וניציאני'];
  const fabricOf = t => FABRICS.find(f => new RegExp(` [בהומ]?${f}(?= )`).test(t)) || (/ קרפ?ה(?= )/.test(t) ? 'קרפ' : '');
  const CITIES = ['ירושלים', 'בני ברק', 'תל אביב', 'פתח תקווה', 'פתח תקוה', 'ביתר עילית', 'ביתר', 'בית שמש', 'מודיעין עילית', 'מודיעין', 'קרית ספר', 'אלעד', 'אשדוד', 'אשקלון', 'נתניה', 'חיפה', 'רכסים', 'צפת', 'טבריה', 'רחובות', 'רמת גן', 'גבעתיים', 'חולון', 'בת ים', 'ראשון לציון', 'לוד', 'רמלה', 'באר_שבע', 'נתיבות', 'אופקים', 'הרצליה', 'רעננה', 'כפר סבא', 'הוד השרון', 'כפר חבד', 'עפולה', 'חדרה', 'גבעת שמואל', 'רמת השרון', 'קרית גת', 'קרית מלאכי', 'יבנה', 'נס ציונה', 'עמנואל', 'חריש', 'כרמיאל', 'נהריה', 'עכו', 'אריאל', 'מירון', 'תפרח', 'קוממיות', 'קרית_ארבע', 'גבעת זאב', 'טלז סטון', 'מגדל העמק', 'בני עיש'];
  function takeCity(t) {
    for (const c of CITIES) { const m = new RegExp(` (?:העיר |עיר )?[מבל]?${c}(?= )`).exec(t); if (m) return [c.replace('_', ' '), t.replace(m[0], ' ')]; }
    return ['', t];
  }
  // הסכום במשפט: קודם מה שלידו "שקל", אחר כך מה שאחרי ב-, ואחר כך הגדול ביותר. לא מטרים ולא חלונות
  function amountOf(t) {
    t = t.replace(/ ו?(?:נשאר|נשארו|יישאר|מתוך|עוד חייב|חייב)(?= ).*$/, ' ');
    const all = [...t.matchAll(/ (ב |של )?(\d+(?:\.\d+)?)(?= (₪)?)(?! (?:מטר|מטרים|חלונות|יחידות|וילונות|מסילות))/g)].map(m => ({ b: Boolean(m[1]), v: +m[2], s: Boolean(m[3]) }));
    const pick = all.find(x => x.s) || all.filter(x => x.b).pop() || all.slice().sort((a, b) => b.v - a.v)[0];
    return pick ? pick.v : '';
  }

  // ---------- מה רצו לעשות ----------
  const RE = {
    ask: /^ (?:ו?(?:כמה|מה|מי|מתי|איפה|איזה|אילו|האם)|תגיד לי|תגידי לי)(?= )/,
    del: / ו?(?:תמחק|תמחקי|מחק|למחוק|תוריד|תורידי|להוריד|תבטל|תבטלי|לבטל|תסיר|תסירי|הסר|תוציא|תוציאי)(?= )/,
    newCust: / ל?לקוח(?:ה)? חדש(?:ה)?(?= )/,
    newOrder: / ל?הזמנה חדשה(?= )| (?:תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תפתח|תפתחי)(?: לי)? הזמנה(?= )/,
    open: / (?:תפתח|תפתחי|פתח|תראה|תראי|תציג|תעבור|תיכנס|תכנס)(?= )/,
    note: / (?:הערה|תעיר)(?= )/,
    buy: / ו?ה?(?:קניתי|קנינו|קנייה|קניה|הזמנתי|לקחתי|חשבונית|תפר|תפרה|תפרו)(?= )/,
    iPaid: / ו?(?:שילמתי|שילמנו|העברתי|העברנו|נתתי|נתנו)(?= )/,
    theyPaid: / ו?(?:שילם|שילמה|שילמו|שלם|קיבלתי|קיבלנו|העביר|העבירה|העבירו|נתן|נתנה|מקדמה|תשלום|התשלום|מהתשלום|לתשלום)(?= )/,
    rail: / ו?[הלב]?(?:מסילה|מסילות|מסילת)(?= )/,
    install: / ו?[הלב]?(?:התקנה|התקנות|התקין|תתקין|מתקינים)(?= )/,
    visit: / ו?[הלב]?(?:ביקור|פגישה|מדידה|מדידות|למדוד|מודדים)(?= )/,
    price: / ו?[הלב]?(?:מחיר|מכירה|מכרתי|מכרנו)(?= )/,
    page: / ו?[הל]?(?:דף|מתפרה|תפירה)(?= )/,
    phone: / ה?(?:טלפון|נייד|מספר)(?= )/,
    address: / ו?ה?(?:כתובת|גר|גרה|גרים)(?= )/
  };
  const statusOf = t => {
    if (/ (?:הותקן|הותקנה|התקנו|התקנתי|סיימנו|סיימתי|הותקנו)(?= )/.test(t)) return 'הותקן, מחכה לתשלום';
    if (/ מוכנ?ן?(?:ה|ים)?(?: להתקנה)?(?= )/.test(t)) return 'מוכן להתקנה';
    if (/ (?:בתפירה|לתפירה)(?= )/.test(t)) return 'בתפירה';
    if (/ ל?הצעת מחיר(?= )/.test(t)) return 'הצעת מחיר';
    if (/ לא רלוונטי(?:ת)?(?= )/.test(t)) return 'לא רלוונטי';
    return '';
  };

  // ---------- ביקורים להצעת מחיר ----------
  // "הצעת מחיר לכהן לוי ופרידמן מחר": כל משפחה נרשמת בנפרד, כי בלו״ז הזה כותבים רק שם משפחה
  const QUOTE = / ו?[הלב]{0,2}(?:הצעת|הצעות)(?: ה?מחיר(?:ים)?)?(?= )/;
  const VAV = /^(?:וסרמן|וסרמאן|וי?יס[א-ת]*|וי?יץ|וולף|ולף|ויזל|ויזניץ|וינ[א-ת]+|ויינ[א-ת]+|ורנר|וקסלר|וקנין|ועקנין|וקס|וקסמן|ורהפטיג|ורטהיימר|וידר|וידברג|ויטמן|ולדמן|ולנר|ויסמן|וגשל|ורדי|ושדי)$/;
  const LAM = /^(?:לוי|לוין|לוינ[א-ת]+|לב|לביא|לנדא|לנדאו|לנדמן|לנג|לנגר|לרנר|ליבר|ליברמן|ליפשיץ|ליפשיצ|ליפמן|ליפקין|לייב[א-ת]+|ליב[א-ת]{2,}|ליכט[א-ת]*|לופו[א-ת]*|לסקר|לסרי|לזר|לחמן|לדרמן|לדרר|למברגר|לוריא|לוסטיג|לוק|לוגסי|להב|ליטמן|לינדר|לונדון|לאופר|לאו|ליס|לוטן)$/;
  const JOINER = /^(?:בן|בר|בת|אבו|אבן|דה|הר|אל|משה|יוסף|יוסי|דוד|אברהם|יצחק|יעקב|חיים|שלמה|מאיר|שמעון|אהרן|אליהו|מרדכי|מנחם|ישראל|שרה|רבקה|רחל|לאה|רותי|רות|אסתר|מרים|חנה|יהודית|מיכל|מלכי|שרי|רחלי|שירה|נחמה|דבורה|ציפי|גיטי)$/;
  const VFILL = /^(?:תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תקבע|תקבעי|קבע|תכתוב|תשים|לי|לנו|לוז|ללוז|בלוז|הלוז|לו|של|את|אצל|אל|עם|גם|עוד|יש|אני|אנחנו|צריך|נוסע|הולך|בא|מגיע|ל|ב|ו|ביקור|ביקורים|הביקור|הביקורים|לביקור|פגישה|פגישות|מדידה|למדוד|טלפון|הטלפון|נייד|מספר|כתובת|לקוח|לקוחות|הלקוח|הלקוחות|הבאים|הבאות|שם|שמות|ויום|יום|תאריך|בשביל|עבור|נשארה?|בבקשה|אחרי|לפני|זה|שתי|שני|שלוש|ארבע|חמש)$/;
  function quoteVisits(t, db, now, phone, ctx) {
    let date, time, more; const whole = t;
    [date, t] = takeDate(t, now, false, true);
    [more] = takeDate(t, now, false, true);
    if (date && more) { // "כהן ביום שני ולוי ביום שלישי": כל חלק עם התאריך שלו
      const parts = whole.split(/ ו(?=[א-ת]{2})/).map(x => ` ${x.trim()} `), out = []; let wait = [];
      if (parts.length > 1) {
        for (const p of parts) { const r = quoteVisits(p, db, now, '', ctx) || [], own = takeDate(p, now, false, true)[0]; if (own) { wait.forEach(x => { x.v.date = own; x.warn = ''; x.auto = false; }); wait = []; } else wait.push(...r); out.push(...r); }
        const last = [...out].reverse().find(x => !x.auto); if (last) wait.forEach(x => { x.v.date = last.v.date; x.warn = ''; x.auto = false; });
        return out.length ? out : null;
      }
    }
    [time, t] = takeTime(t, true);
    t = t.replace(QUOTE, ' ');
    const list = []; let cur = null;
    const end = () => { cur = null; };
    for (const c of CITIES) t = t.replace(new RegExp(` [מב]${c}(?= )`), ` @${c.replace(/ /g, '_')} `);
    for (let w of t.trim().split(/ +/)) {
      if (/^@/.test(w)) { if (list.length) list[list.length - 1].city = w.slice(1).replace(/_/g, ' '); end(); continue; }
      if (/^ו?[הל]?(?:משפחת|משפחה|משפחות|משפ)$/.test(w)) { end(); continue; }
      if (!/^[א-ת]{2,}$/.test(w) || VFILL.test(w)) continue;
      if (/^ו/.test(w) && !VAV.test(w)) { w = w.slice(1); end(); if (VFILL.test(w)) continue; }
      if (/^ל/.test(w) && !LAM.test(w) && w.length > 2) { w = w.slice(1); end(); }
      if (w.length < 2) continue;
      if (cur && JOINER.test(cur.last)) { cur.name += ' ' + w; cur.last = w; } else { cur = { name: w, last: w, city: '' }; list.push(cur); }
    }
    if (!list.length || list.length > 12) return null;
    // לקוח קיים עם שם של כמה מילים, למשל "משפחת אבן חיים": לא מפצלים אותו
    for (let i = 0; i + 1 < list.length; i++) {
      const two = `${list[i].name} ${list[i + 1].name}`;
      if ((db.customers || []).some(c => nameParts(c.name).join(' ') === two)) { list[i].name = two; list[i].city = list[i].city || list[i + 1].city; list.splice(i + 1, 1); }
    }
    const one = list.length === 1, auto = !date && !(ctx && ctx.day);
    const day = date || (ctx && ctx.day) || ymd(now.getDay() === 6 ? plus(now, 1) : now);
    return list.map(x => ({ kind: 'quoteVisit', auto: !date, v: { name: x.name, date: day, time: one ? time : '', phone: one ? phone || '' : '', address: x.city },
      warn: [auto ? 'לא אמרת לאיזה יום. תבדוק את התאריך' : '', !one && time ? 'שמעתי גם שעה. אפשר למלא אותה אצל המשפחה הנכונה' : ''].filter(Boolean).join('. ') }));
  }

  function parseOne(raw, db, now, ctx) {
    let t = ' ' + raw.trim() + ' ';
    let phone; [phone, t] = takePhone(t);
    t = ' ' + toDigits(t) + ' ';
    const kind0 = k => RE[k].test(t);
    const words = () => t.trim().split(' ').filter(Boolean);
    const sup = () => findNames((db.suppliers || []).concat((db.suppliers || []).filter(s => /פאדי/.test(s.name)).map(s => ({ ...s, name: 'המתפרה' })), (db.suppliers || []).filter(s => /פאדי/.test(s.name)).map(s => ({ ...s, name: 'למתפרה' }))), words()).filter(x => x.score >= 0.75);
    const cust = skip => {
      const f = findNames(db.customers || [], words(), skip);
      const top = f[0];
      return { id: top ? top.row.id : '', row: top && top.row, sure: Boolean(top && top.sure), many: f.filter(x => top && top.score - x.score < 0.03).length > 1, ids: f.slice(0, 6).map(x => x.row.id) };
    };
    // ההזמנה של הלקוח: קודם פתוחות, ומתוכן החדשה ביותר
    const ordersFor = (ids, good) => {
      const rank = o => (good(o) ? 0 : 1);
      return (db.orders || []).filter(o => ids.includes(o.customer) && o.status !== 'לא רלוונטי')
        .sort((a, b) => ids.indexOf(a.customer) - ids.indexOf(b.customer) || rank(a) - rank(b) || String(b.orderDate || b.created_at || '').localeCompare(String(a.orderDate || a.created_at || '')));
    };
    const left = o => Math.max(0, (+o.price || 0) - (+o.paid || 0));
    const openO = o => !['שולם', 'לא רלוונטי'].includes(o.status);
    const pickOrder = (good, skip) => {
      const c = cust(skip); const list = ordersFor(c.ids, good || openO);
      const mine = list.filter(o => o.customer === c.id);
      return { order: mine[0] || null, c, warn: !c.id ? 'לא מצאתי את הלקוח. תבחר מהרשימה' : !mine.length ? `אין הזמנה פתוחה ל${c.row.name}` : c.many ? 'יש כמה לקוחות עם שם דומה. תבדוק שזה הנכון' : !c.sure ? 'לא בטוח ששמעתי את השם נכון. תבדוק' : mine.filter(good || openO).length > 1 ? 'ללקוח הזה יש כמה הזמנות. תבדוק שזאת הנכונה' : '' };
    };

    // שאלות
    if (RE.ask.test(t) || / כמה $/.test(t) || / לא (?:שילם|שילמה|שילמו|נתן|נתנה|העביר|העבירה)(?= )/.test(t)) {
      const s = sup()[0], c = cust(s && new Set(s.used));
      let day; [day] = takeDate(t, now, false, true);
      const mon = MONTHS.findIndex(m => new RegExp(` [בל]?${m}(?= )`).test(t));
      const q = / (?:רווח|הרווחתי|הרווחנו|מכרתי|מכרנו|מכירות|ההכנסות|הכנסות|הרווח)(?= )/.test(t) ? 'month'
        : /^ ו?מי /.test(t) && / (?:חייב|חייבים|שילם|שילמו)(?= )/.test(t) ? 'debtors'
        : / מתי /.test(t) && c.id ? 'when'
        : / ה?טלפון(?= )/.test(t) && c.id ? 'contact' : / ה?כתובת(?= )| גר | גרה /.test(t) && c.id ? 'contact'
        : / (?:חייב|חייבת|חייבים|נשאר|לשלם|לגבות|שילם|שילמה)(?= )/.test(t) ? (s && (!c.id || s.score >= 0.9) ? 'supplier' : c.id ? 'left' : / (?:אני|אנחנו|ספקים|לספקים|למתפרה)(?= )/.test(t) ? 'suppliers' : 'debtors')
        : c.id ? 'state' : 'day';
      return [{ kind: 'ask', v: { q, customer: ['month', 'debtors', 'suppliers', 'day'].includes(q) ? '' : c.id, supplier: s ? s.row.id : '', date: day || ymd(now), month: mon >= 0 ? mon : null, lastMonth: / (?:חודש שעבר|בחודש שעבר|חודש הקודם)(?= )/.test(t) }, warn: c.id && !c.sure && ['when', 'contact', 'left', 'state'].includes(q) ? 'לא בטוח ששמעתי את השם נכון' : '' }];
    }

    // ביקורים להצעת מחיר. "יהל הצעת מחיר" ו"תעביר להצעת מחיר" נשארים שינוי שלב
    if (ctx && ctx.visit) { const r = quoteVisits(t, db, now, phone, ctx); if (r) return r; }
    if (QUOTE.test(t) && !kind0('del') && !kind0('open') && !kind0('note') && !kind0('newCust') && !kind0('newOrder') && !SEND.test(t) && !/ (?:תעביר|תעבירי|תשנה|תעדכן|לשלב|בשלב|שלב|שלחתי|שלחנו|קיבל|קיבלה|₪)(?= )/.test(t)
      && (/ (?:תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תקבע|תקבעי|תכתוב|תשים|לוז|ללוז|בלוז|הלוז)(?= )/.test(t) || takeDate(t, now, false, true)[0] || /(?:הצעת|הצעות)(?: ה?מחיר(?:ים)?)? (?:ל|אצל |של |משפחת )/.test(t))) {
      const rest = takeTime(takeDate(t, now, false, true)[1], true)[1];
      if (!/ \d{3,}(?= )/.test(rest)) { const r = quoteVisits(t, db, now, phone, { day: db.visitDay }); if (r) return r; }
    }

    const isNewC = kind0('newCust'), isNewO = kind0('newOrder');
    if (isNewC || isNewO) {
      let method, city, date, address = '', name = '', paid = '';
      [method, t] = takeMethod(t); [city, t] = takeCity(t); [date, t] = takeDate(t, now, true, false);
      const pm = / ו?(?:שילם|שילמה|שילמו|מקדמה|נתן|נתנה)(?: מקדמה)?(?: של)? (\d+(?:\.\d+)?)(?: ₪)?(?= )/.exec(t);
      if (pm) { paid = +pm[1]; t = t.replace(pm[0], ' '); }
      const am = / (?:ב?רחוב|ב?כתובת|גר ב|גרה ב|גר|גרה) ((?:(?!טלפון|מחיר|קרפ|פשתן|זברה|רומאי|גלילה|וניציאני)[^\s]+ ){1,4}?\d{1,3}|(?:(?!טלפון|מחיר|קרפ|פשתן)[^\s\d]+ ?){1,3})(?= |$)/.exec(t);
      if (am) { address = am[1].trim(); t = t.replace(am[0], ' '); }
      const price = amountOf(t), fabric = fabricOf(t);
      const c = isNewC ? { id: '' } : cust();
      if (!c.id) {
        const rest = isNewC ? t.slice(RE.newCust.exec(t).index + RE.newCust.exec(t)[0].length) + ' ' : t.slice(RE.newOrder.exec(t).index + RE.newOrder.exec(t)[0].length) + ' ';
        name = (' ' + rest).split(/ (?:ה?טלפון|ה?נייד|ה?מספר|ב?מחיר|ב?סכום|ב|\d[\d.]*|₪|וה?טלפון|סוג|בד)(?= )/)[0]
          .replace(new RegExp(` [בהו]?(?:${FABRICS.join('|')})(?= |$)`, 'g'), ' ').replace(/ (?:בשם|שם|שקוראים לו|שקוראים לה|קוראים לו|קוראים לה|של|עבור|את|וילונות|וילון)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
        if (!isNewC) name = name.replace(/^ל/, '');
        name = name.replace(/_/g, ' ');
        const same = name && findNames(db.customers || [], name.split(' ')).find(x => x.score >= 0.95 && nameParts(x.row.name).length === name.split(' ').length);
        return [{ kind: 'newCustomer', v: { name, phone, area: city, address, withOrder: 'כן', fabric, price, paid, method }, warn: same ? `שים לב: כבר יש לקוח בשם ${same.row.name}` : '' }];
      }
      return [{ kind: 'newOrder', v: { customer: c.id, fabric, price, paid, method, date: date || ymd(now) }, warn: c.many ? 'יש כמה לקוחות עם שם דומה. תבדוק שזה הנכון' : c.sure ? '' : 'לא בטוח ששמעתי את השם נכון. תבדוק' }];
    }

    // הערה: כל מה שאחרי שם הלקוח
    if (kind0('note')) {
      const o = pickOrder();
      const w = words(), hit = findNames(db.customers || [], w)[0];
      const from = hit ? Math.max(...hit.used) + 1 : w.findIndex(x => /הערה|תעיר/.test(x)) + 1;
      return [{ kind: 'note', v: { order: o.order ? o.order.id : '', note: w.slice(from).join(' ').replace(/^ש(?=[א-ת]{3})/, '').replace(/_/g, ' ') }, warn: o.warn }];
    }

    // מרסל היא מתפרה אחרת, עם פנקס משלה: פותחים דף חדש, או את הדף הקיים של הלקוח
    const maker = MARCEL.test(t) ? 'marcel' : / [הלבמשו]{0,2}(?:פאדי|מתפרה)(?= )/.test(t) ? '' : null;
    const padsOf = m => (db.pads || []).filter(p => m === null || (p.maker || '') === m).sort((a, b) => (+b.num || 0) - (+a.num || 0));
    if (maker === 'marcel' && / (?:ה?דף|ה?פנקס|הזמנת עבודה)(?= )/.test(t) && !RE.del.test(t) && !RE.ask.test(t) && !PRICE.test(t)) {
      const w = words(), c = cust(new Set(w.flatMap((x, i) => (/מרסל$/.test(x) ? [i] : [])))), num = (/ דף (?:מספר |מס )?(\d{1,4})(?= )/.exec(t) || [])[1];
      const old = SEND.test(t) || num || / (?:תפתח|תפתחי|תראה|תראי|ה?פנקס)(?= )/.test(t);
      const p = old && padsOf('marcel').find(x => (num ? +x.num === +num : c.id && ((db.orders || []).some(o => o.id === x.orderId && o.customer === c.id) || x.customer === c.row.name)));
      const o = c.id && ordersFor([c.id], openO)[0];
      return [{ kind: 'open', v: { hash: p ? '#/x/marcel?id=' + p.id : old ? '#/x/marcel' : '#/x/marcel?new=1' + (o ? '&order=' + o.id : '') } }];
    }

    // שליחה: הלו״ז למתקין, או דף קיים לפאדי
    if (SEND.test(t)) {
      if (/ [הלב]*(?:דף|פאדי|מתפרה)(?= )/.test(t)) {
        const w = words(), pads = padsOf('');
        const c = cust(), num = (/ (\d{4})(?= )/.exec(t) || [])[1];
        const p = pads.find(x => num && String(x.num) === num) || (c.id && pads.find(x => { const o = (db.orders || []).find(y => y.id === x.orderId); return o && o.customer === c.id; })) || pads.find(x => { const f = findNames([{ name: x.customer || '' }], w)[0]; return f && f.score >= 0.75; });
        return [{ kind: 'open', v: { hash: p ? '#/x/fadi?id=' + p.id : '#/x/fadi' } }];
      }
      if (/ [הלבוא]*(?:לוז|לו ז|מתקין|מתקינים|מסילות|התקנות|קבוצה|קבוצת)(?= )/.test(t)) {
        const [d] = takeDate(t, now, false, true);
        return [{ kind: 'send', auto: !d, v: { date: d || ymd(now.getDay() === 6 ? plus(now, 1) : now), group: / [הל]?קבוצ[הת](?= )/.test(t) ? 'קבוצה' : '' } }];
      }
      return null;
    }

    // מחיקה וביטול
    if (kind0('del')) {
      const what = / ה?(?:דף|דפים)(?= )/.test(t) ? 'page' : QUOTE.test(t) || kind0('visit') ? 'visit' : kind0('rail') ? 'rail' : kind0('install') ? 'install' : kind0('buy') ? 'purchase' : / ה?(?:הזמנה|ההזמנה)(?= )/.test(t) ? 'order' : kind0('theyPaid') || / מה?(?:תשלום|חוב)/.test(t) ? 'pay' : '';
      const s = sup()[0], w = words();
      if (what === 'pay' && !s) {
        const o = pickOrder(x => +x.paid > 0), a = amountOf(t);
        return [{ kind: 'payment', v: { order: o.order ? o.order.id : '', amount: a ? -a : o.order ? -(+o.order.paid || 0) : '', method: '' }, warn: o.warn }];
      }
      const c = cust(s && new Set(s.used));
      let date; [date] = takeDate(t, now, false, false);
      const lens = [...t.matchAll(/ (\d+(?:\.\d+)?)(?= )/g)].map(m => +m[1]);
      let cand = [];
      const rails = (db.rails || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const nameHit = n => { const f = findNames([{ name: n || '' }], w)[0]; return f ? f.score : 0; };
      const amt = amountOf(t);
      if (what === 'rail' || !what) cand = cand.concat(rails.filter(r => (!date || r.date === date)).map(r => ({ key: 'rail_prep:' + r.id, s: nameHit(r.who) + (lens.includes(+r.len) ? 0.5 : 0) })));
      if (what === 'install' || !what) {
        cand = cand.concat((db.jobs || []).filter(j => !date || j.date === date).map(j => ({ key: 'install_jobs:' + j.id, s: nameHit(j.name) })));
        if (what === 'install') cand = cand.concat((db.orders || []).filter(o => o.install && !o.installDone && o.customer === c.id).map(o => ({ key: 'install:' + o.id, s: 0.9 })));
      }
      if (what === 'visit' || !what) {
        const vd = date || takeDate(t, now, false, true)[0];
        cand = cand.concat((db.visits || []).filter(x => !vd || x.date === vd).sort((a, b) => (a.date === db.visitDay ? 0 : 1) - (b.date === db.visitDay ? 0 : 1) || String(b.date).localeCompare(String(a.date))).map(x => ({ key: 'visits:' + x.id, s: nameHit(x.name) + (db.visitDay && x.date === db.visitDay ? 0.3 : 0) })).filter(x => x.s >= 0.58));
      }
      if (what === 'purchase') cand = cand.concat((db.purchases || []).map(p => { const o = (db.orders || []).find(x => x.id === p.order); return { key: 'purchases:' + p.id, s: (s && s.row.id === p.supplier ? 0.5 : 0) + (o && o.customer === c.id ? 0.5 : 0) + (amt && +p.amount === amt ? 0.5 : 0) }; }));
      if (what === 'pay' && s) cand = cand.concat((db.supplierPayments || []).filter(p => p.supplier === s.row.id).map(p => ({ key: 'supplierPayments:' + p.id, s: 0.5 + (amt && +p.amount === amt ? 0.5 : 0) })));
      if (what === 'page') cand = (db.pads || []).slice().sort((a, b) => (+b.num || 0) - (+a.num || 0)).map(p => ({ key: 'fadi_pad:' + p.id, s: Math.max(nameHit(p.customer), lens.includes(+p.num) ? 1 : 0) }));
      if (what === 'order') cand = cand.concat((db.orders || []).filter(o => o.customer === c.id).map(o => ({ key: 'orders:' + o.id, s: 0.9 })));
      cand = cand.filter(x => x.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, 12);
      return [{ kind: 'remove', v: { target: cand.length ? cand[0].key : '' }, options: cand.map(x => x.key), warn: !cand.length ? 'לא מצאתי מה למחוק. תגיד מה, ושל מי. למשל: תמחק את המסילה של יהל' : cand.length > 1 && cand[1].s === cand[0].s ? 'יש כמה כאלה. תבחר את הנכון' : '' }];
    }

    // מסילות והתקנות: מה שנאמר קודם קובע
    const posOf = k => { const m = RE[k].exec(t); return m ? m.index : 1e9; };
    const st = statusOf(t);
    const s0 = sup()[0];
    const buying = kind0('buy') && !(/ הזמנתי /.test(t) && !s0);

    if (!buying && !kind0('iPaid') && kind0('rail') && posOf('rail') < posOf('install') && !/ (?:שילם|שילמה|שילמו)(?= )/.test(t)) {
      let date; [date, t] = takeDate(t, now, false, false);
      const day = date || ymd(now.getDay() === 6 ? plus(now, 1) : now);
      let x = t.replace(/ \d(?= מסילות )/, ' ').replace(/ (?:ו?[הלב]?(?:מסילה|מסילות|מסילת)|תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תכין|להכין|לחתוך|להכנה|עוד|אחת|מטר|מטרים|ס?מ|סנטימטר|באורך|אורך|של|את|עם|גם|הלוז|ללוז|לוז|למתקין|לי|ו|ל|ב|על|עבור|בשביל)(?= )/g, ' ').replace(/ (?:של|מטר|ו|ב|ל|עם|אורך)(?= )/g, ' ').replace(/ +/g, ' ');
      const list = []; let buf = [];
      const toks = x.trim().split(' ').filter(Boolean);
      const first = toks.length && /^\d/.test(toks[0]);
      for (let i = 0; i < toks.length; i++) {
        const w = toks[i];
        if (/^\d/.test(w)) {
          let v = +w;
          // "שלוש עשרים ושתיים" = 3.22, "3 5" לא מחברים
          const nx = toks[i + 1];
          if (Number.isInteger(v) && v < 10 && /^\d\d$/.test(nx || '')) { v = +(v + '.' + nx); i++; }
          else if (Number.isInteger(v) && v >= 30) v = v / 100;
          list.push({ who: first ? '' : buf.join(' '), len: v.toFixed(2) }); buf = [];
        } else { buf.push(w); if (first && list.length) { let k = list.length - 1; const nx = toks[i + 1]; if (!nx || /^\d/.test(nx)) { const n = buf.join(' '); while (k >= 0 && !list[k].who) list[k--].who = n; buf = []; } } }
      }
      if (!list.length && buf.length) list.push({ who: buf.join(' '), len: '' });
      if (!list.length) list.push({ who: '', len: '' });
      let prev = '';
      return list.map(r => {
        let who = r.who || prev, warn = '';
        if (r.who) {
          const f = findNames(db.customers || [], r.who.split(' '))[0];
          if (f) { who = nameParts(f.row.name).join(' '); if (!f.sure) warn = `שמעתי "${r.who}". הכוונה ל${who}?`; }
          else who = r.who.replace(/^ול(?=..)|^ל(?=..)/, '');
          prev = who;
        }
        return { kind: 'rail', v: { who: who.replace(/_/g, ' '), len: r.len, date: day }, warn: warn || (!r.len ? 'לא שמעתי אורך' : '') };
      });
    }

    if (!buying && !kind0('iPaid') && !/ מוכנ?ן?ה? /.test(t) && (kind0('install') || (kind0('visit') && !/ (?:שילם|שילמה)(?= )/.test(t)))) {
      const visit = !kind0('install');
      let date, time, city; [date, t] = takeDate(t, now, false, true); [time, t] = takeTime(t, true);
      const o = pickOrder();
      // אין הזמנה על השם הזה, או שלא נאמרה שעה: רושמים בלו״ז להצעת מחיר
      if (visit && !(o.order && o.c.sure)) { const r = quoteVisits(` ${raw.trim()} `, db, now, phone, { day: db.visitDay }); if (r) return r; }
      if (visit) return [{ kind: 'visit', v: { order: o.order ? o.order.id : '', date: date || ymd(now), time }, warn: o.warn || (!date ? 'לא אמרת לאיזה יום. שמתי היום' : '') }];
      const w = words(), hit = o.c.row && findNames(db.customers || [], w)[0];
      let task = '';
      const tm = / (להתקין .+)$/.exec(t.trimEnd()); if (tm) task = tm[1].replace(/ (?:אצל|ל|ב) ?$/, '').trim();
      if (hit && task && hit.used.some(i => task.split(' ').includes(w[i]))) task = '';
      let name = '';
      if (!hit) { [city, t] = takeCity(t); const m = / (?:אצל |ל)([א-ת]{2,}(?: [א-ת]{2,})?)(?= )/.exec(t.replace(RE.install, ' ').replace(/ להתקין .+$/, ' ')); name = m ? m[1] : ''; }
      return [{ kind: 'install', v: { order: o.order ? o.order.id : '', name: o.order ? '' : hit ? hit.row.name : name, city: city || '', date: date || ymd(now), time, task }, warn: (o.c.id && o.warn && o.order ? o.warn : !o.order ? 'לא מצאתי הזמנה פתוחה, אז זה ייכנס ללו״ז כמשימה' : '') || (!date ? 'לא אמרת לאיזה יום. שמתי היום' : '') }];
    }

    // כסף
    if (buying) {
      let date, method; [date, t] = takeDate(t, now, true, false); [method, t] = takeMethod(t);
      const s = sup()[0], o = pickOrder(null, s && new Set(s.used)), amount = amountOf(t);
      const page = s && /פאדי/.test(s.row.name || '') || (s && s.row.name === 'המתפרה') || (s && /מרסל/.test(s.row.name) && / ו?(?:תפר|תפרה|תפרו|ל?תפירה)(?= )/.test(t)) ? padsOf(/מרסל/.test(s.row.name) ? 'marcel' : '').find(p => o.order && p.orderId === o.order.id && !+p.cost) : null;
      if (page) return [{ kind: 'pageCost', v: { page: page.id, cost: amount }, warn: o.warn }];
      const w = words(), out = new Set([...(s ? s.used : []), ...((findNames(db.customers || [], w, s && new Set(s.used))[0] || {}).used || [])]);
      const what = w.filter((x, i) => !out.has(i) && !/^(?:ו?(?:קניתי|קנינו|קנייה|קניה|הזמנתי|לקחתי|חשבונית|תפר|תפרה|תפרו)|₪|ב|של|ל|מ|את|עבור|בשביל|תוסיף|תרשום|תכניס|לי|על|סך|בסך|חדשה)$/.test(x) && x !== String(amount)).join(' ').replace(/_/g, ' ');
      return [{ kind: 'purchase', v: { order: o.order ? o.order.id : '', supplier: s ? s.row.id : '', what: what || 'קנייה', amount, date: date || ymd(now) }, warn: (!s ? 'לא שמעתי מאיזה ספק. ' : '') + o.warn }];
    }
    const supGot = s0 && s0.score >= 0.9 && / (?:קיבל|קיבלה)(?= )/.test(t);
    if (kind0('iPaid') || supGot || (kind0('theyPaid') && s0 && s0.score >= 0.9 && !cust(new Set(s0.used)).id && !/ (?:שילם|שילמה|קיבלתי)(?= )/.test(t))) {
      let date, method; [date, t] = takeDate(t, now, true, false); [method, t] = takeMethod(t);
      const s = sup()[0];
      const w = / (?:על|עבור) (.+?)(?= \d| ₪|$)/.exec(t.trimEnd());
      return [{ kind: 'supplierPay', v: { supplier: s ? s.row.id : '', amount: amountOf(t), method: method === 'אשראי' ? '' : method, what: w ? w[1].trim() : 'תשלום', date: date || ymd(now) }, warn: s ? '' : 'לא שמעתי לאיזה ספק. תבחר מהרשימה' }];
    }
    if (kind0('theyPaid') || / שולם(?= )/.test(t)) {
      let method, date; [method, t] = takeMethod(t); [date, t] = takeDate(t, now, true, false);
      const o = pickOrder(x => left(x) > 0), all = / (?:הכל|הכול|את הכל|מלא|היתרה|את היתרה|את השאר|השאר)(?= )/.test(t) || !/\d/.test(t) && / שולם(?= )/.test(t);
      const amount = all && o.order ? left(o.order) : amountOf(t);
      return [{ kind: 'payment', v: { order: o.order ? o.order.id : '', amount, method }, warn: o.warn }];
    }

    if (kind0('open')) {
      const c = cust(), o = c.id && ordersFor([c.id], openO)[0];
      const screens = [[/ [הלב]{0,2}(?:הצעת|הצעות)(?: מחיר(?:ים)?)?(?= )/, '#/x/visits'], [/ [הלב]?(?:כסף|רווחים|חובות)(?= )/, '#/x/money'], [/ [הלב]?(?:לוז|לו ז|התקנות|יומן)(?= )/, '#/x/install'], [/ [הלב]?(?:אביזרים|מלאי)(?= )/, '#/x/parts'], [/ [הלב]?(?:מוכן|מוכנים|מוכנות)(?= )/, '#/x/ready'], [/ [הלב]?(?:לקוחות)(?= )/, '#/t/customers'], [/ [הלב]?(?:הזמנות)(?= )/, '#/t/orders'], [/ [הלב]?(?:ספקים)(?= )/, '#/t/suppliers'], [/ [הלב]?(?:דפים|מתפרה|דף לפאדי|פאדי)(?= )/, '#/x/fadi'], [/ [הלב]?(?:הגדרות)(?= )/, '#/settings'], [/ [הלב]?(?:בית)(?= )/, '#/']];
      const scr = screens.find(x => x[0].test(t));
      const hash = o ? '#/t/orders/' + o.id : c.id ? '#/t/customers/' + c.id : scr ? scr[1] : '';
      if (hash) return [{ kind: 'open', v: { hash } }];
    }
    if (phone || (kind0('address') && cust().id)) {
      const c = cust(); let city, address = ''; [city, t] = takeCity(t);
      if (kind0('address')) {
        const w = words(), h = findNames(db.customers || [], w)[0];
        address = w.filter((x, i) => !(h && h.used.includes(i)) && !/^(?:ו?ה?(?:כתובת|גר|גרה|גרים|טלפון)|של|ב|היא|זה|רחוב|ברחוב|תוסיף|תרשום|תעדכן|את)$/.test(x)).join(' ').replace(/^ב(?=[א-ת]{3})/, '').replace(/_/g, ' ');
      }
      return [{ kind: 'contact', v: { customer: c.id, phone, address, area: city }, warn: c.id ? (c.sure ? '' : 'לא בטוח ששמעתי את השם נכון. תבדוק') : 'לא מצאתי את הלקוח. תבחר מהרשימה' }];
    }
    const amount = amountOf(t);
    if (amount && (/ (?:הדף|דף)(?= )/.test(t) || (kind0('page') && !st) || (kind0('page') && s0))) {
      const o = pickOrder(null, s0 && new Set(s0.used)), num = (/ דף (?:מספר |מס )?(\d{4})(?= )/.exec(t) || [])[1];
      const cn = o.c.row ? nameParts(o.c.row.name).join(' ') : '';
      const pool = padsOf(maker), page = pool.find(p => num && String(p.num) === num) || pool.find(p => o.order && p.orderId === o.order.id) || (cn && pool.find(p => findNames([{ name: p.customer }], cn.split(' '))[0]));
      return [{ kind: 'pageCost', v: { page: page ? page.id : '', cost: num ? amountOf(t.replace(num, ' ')) : amount }, warn: page ? '' : 'לא מצאתי את הדף. תבחר מהרשימה' }];
    }
    if (st && !(amount && kind0('price'))) { const o = pickOrder(); return [{ kind: 'status', v: { order: o.order ? o.order.id : '', status: st }, warn: o.warn }]; }
    if (amount && (kind0('price') || / (?:עולה|יעלה|סגרנו|סגרתי)(?= )/.test(t))) { const o = pickOrder(); return [{ kind: 'price', v: { order: o.order ? o.order.id : '', price: amount }, warn: o.warn }]; }
    if (ctx && ctx.prefix) return null;
    // במסך של הלו״ז להצעת מחיר מספיק להגיד את השמות
    if (db.visitDay && !st && !amount && !Object.values(RE).some(re => re.test(t))) { const r = quoteVisits(t, db, now, phone, { day: db.visitDay }); if (r) return r; }
    const c = cust();
    if (c.id && c.sure && words().length <= 3) { const o = ordersFor([c.id], openO)[0]; return [{ kind: 'open', v: { hash: o ? '#/t/orders/' + o.id : '#/t/customers/' + c.id } }]; }
    return null;
  }

  // ---------- דף לפאדי ----------
  const MARCEL = / ו?[לבשמ]{0,2}מרסל(?= )/;
  const PADKEY = / [ובהל]{0,2}(?:גובה|רוחב|קפל|שטייף|שטיף|סטייף|סטיף|שטאיף|סיכה|סיכות|סיקה|מכפלת|מחפלת|פי|חצי|חלון|אמריקאי|אמריקאית|בננה|שטוח|שטוחה|כיווץ|קיווץ|פרוס|פרוסה|כמות|סוג)(?= )/;
  const OTHER = / ו?(?:שילם|שילמה|שילמו|שילמתי|קיבלתי|העברתי|קניתי|ה?מסילה|ה?מסילות|תמחק|תבטל|ה?התקנה|לקוח חדש|לקוחה חדשה|הזמנה חדשה|כמה|תפתח את|הערה|תשלח|תשלחי|שלח)(?= )/;
  const SEND = / ו?(?:תשלח|תשלחי|שלח|לשלוח|שליחה)(?= |$)/;
  const PRICE = / (?:עולה|עלה|מחיר|המחיר|₪)(?= )/;
  const padStart = (seg, rest) => !MARCEL.test(seg) && / (?:ה?דף|הזמנת עבודה)(?= )/.test(seg) && !PRICE.test(seg) && !RE.del.test(seg) && !RE.ask.test(seg) && !SEND.test(seg)
    && (/ (?:דף|הזמנת עבודה)(?: עבודה)?(?: חדש)? (?:לפאדי|לפדי|למתפרה|חדש)(?= )/.test(seg) || PADKEY.test(seg) || seg.trim().split(' ').some(roomOf) || / גובה | רוחב /.test(rest));
  const ROOM1 = ['סלון', 'מטבח', 'מרפסת', 'משרד', 'כניסה', 'ממד', 'הורים', 'ילדים', 'שינה', 'בנות', 'בנים', 'אמבטיה', 'מקלחת', 'סוכה', 'לימוד', 'אורחים', 'מסדרון', 'יחידה', 'גלריה', 'ויטרינה'];
  const roomOf = w => ROOM1.find(r => w === r || (/^[בהלו]/.test(w) && w.slice(1) === r) || (/^[ול][בהל]/.test(w) && w.slice(2) === r));
  const PLEAT = [['אמריקאי', / (?:ה?קפל )?[בו]?ה?אמריקאית?(?= )/], ['בננה', / (?:ה?קפל )?[בו]?ה?בננ(?:ה|ות)(?= )/], ['שטוח', / (?:ה?קפל )?[בו]?ה?שטוחה?(?= )/], ['כיווץ', / (?:ה?קפל )?[בו]?ה?[כק]יוו?ץ(?= )/], ['פרוס', / (?:ה?קפל )?[בו]?ה?פרוסה?(?= )/]];
  // cont: ממשיכים דף שכבר פתוח על המסך
  function parsePad(raw, db, now, cont) {
    let t = ' ' + toDigits(' ' + raw.trim() + ' ') + ' ';
    const v = { order: '', customer: '', date: '', pleat: '', steif: '', p: '', s: '', m: '', qty: '', fabricType: '', rows: [] }, warn = [];
    const cut = (re, k, fn) => { const m = re.exec(t); if (m) { v[k] = fn ? fn(m) : m[1]; t = t.replace(m[0], ' | '); } };
    // שם הלקוח: מה שנאמר לפני המידות והקפל
    if (!cont || / (?:שם הלקוח|הלקוח|ללקוח|לקוח)(?= )/.test(t)) {
      const from = cont ? / (?:שם הלקוח|הלקוח|ללקוח|לקוח)(?= )/.exec(t).index : 0;
      const w = t.slice(from).trim().split(' ');
      let end = w.findIndex((x, i) => i && (/^\d|\|/.test(x) || PADKEY.test(` ${x} `) || roomOf(x) || /^(?:היום|מחר|אתמול|בתאריך|תאריך|מידות|ה?בד|חדר|פינת)$/.test(x) || FABRICS.includes(x.replace(/^[בהו]/, ''))));
      if (end < 0) end = w.length;
      const FILL = /^(?:ה?דף|חדש|לפאדי|לפדי|פאדי|למרסל|מרסל|למתפרה|הזמנת|עבודה|תוסיף|תוסיפי|תמלא|תמלאי|תפתח|תעשה|תכין|תרשום|תרשמי|תכניס|לי|של|עבור|בשביל|ללקוח|הלקוח|לקוח|ללקוחה|שם|בשם|זה|הוא|עם|את|ו)$/;
      const head = w.slice(0, end), names = head.filter(x => !FILL.test(x));
      const f = findNames(db.customers || [], names), top = f[0];
      if (top) {
        v.customer = String(top.row.name).trim();
        const os = (db.orders || []).filter(o => o.customer === top.row.id && o.status !== 'לא רלוונטי').sort((a, b) => (a.status === 'שולם') - (b.status === 'שולם') || String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
        if (os[0]) { v.order = os[0].id; if (FABRICS.includes(os[0].fabric)) v.fabricType = os[0].fabric; }
        if (f.length > 1 && top.score - f[1].score < 0.03) warn.push('יש כמה לקוחות עם שם דומה. תבדוק שזה הנכון');
        else if (!top.sure) warn.push('לא בטוח ששמעתי את השם נכון. תבדוק');
      } else v.customer = names.join(' ').replace(/^ל(?=[א-ת]{2})/, '').replace(/_/g, ' ');
      t = t.slice(0, from) + ' ' + w.slice(end).join(' ') + ' ';
    }
    for (const [name, re] of PLEAT) if (re.test(t)) { v.pleat = name; t = t.replace(re, ' | '); break; }
    cut(/ [ובהע]{0,2}[שס]טא?יי?פ?ף (?:של |הוא )?(\d+)(?= )/, 'steif');
    if (v.steif && !['20', '15', '12', '10'].includes(v.steif)) { warn.push(`שמעתי שטייף ${v.steif}, ואין כזה. יש 10, 12, 15 או 20`); v.steif = ''; }
    cut(/ ו?ב?פיי? (\d+(?:\.\d+)?)(?= )/, 'p');
    cut(/ ו?ה?סי[כק](?:ה|ות) (?:של )?(\d+(?:\.\d+)?)(?= )/, 's');
    cut(/ ו?ה?מ[כח]פו?לת (?:של )?(\d+(?:\.\d+)?)(?= )/, 'm');
    cut(/ ו?ה?כמות(?: ה?בד| של בד)?(?: היא| של)? (\d+(?:\.\d+)?)(?: מטרי?ם?)?(?= )/, 'qty', m => m[1] + ' מטר');
    cut(/ (\d+(?:\.\d+)?) מטרי?ם? (?:של )?(?=(?:בד|קרפ|פשתן|רומאי|זברה|גלילה|וניציאני) )/, 'qty', m => m[1] + ' מטר');
    const fb = fabricOf(t);
    if (fb) { v.fabricType = fb; t = t.replace(new RegExp(` (?:ו?סוג )?(?:ה?בד )?(?:הוא )?[בהו]?${fb}(?= )`), ' | '); }
    else cut(/ ו?(?:סוג ה?בד|ה?בד)(?: הוא)? ((?!לא |כן |חצי )[א-ת]{2,})(?= )/, 'fabricType');
    let date; [date, t] = takeDate(t, now, false, false); v.date = date;

    // המידות: עוברים מילה מילה, וכל חדר, "חלון" או מידה חוזרת פותחים חלון חדש
    const label0 = x => /^[ובה]{0,2}(?:גובה|רוחב)$/.test(x || '');
    t = t.replace(/ \d+ (?=חלונות )/, ' ');
    const cm = x => (x < 10 ? Math.round(x * 1000) / 10 : x);
    const w = t.replace(/ [xX×*](?= )/g, ' על ').replace(/ ו?(?:סמ|סנטימטר|סנטימטרים|מטר|מטרים|סנטים)(?= )/g, ' ').trim().split(/ +/).filter(Boolean);
    // "260 גובה 320 רוחב": כשהמספר נאמר לפני המילה
    const fl = w.findIndex(label0), after = fl > 0 && /^\d/.test(w[fl - 1]) && !/^\d/.test(w[w.length - 1]) && !label0(w[fl - 2]);
    const rows = [], lost = []; let cur = {}, want = '', all = '';
    const full = () => cur.h || cur.w;
    const next = () => { if (full() || cur.room) rows.push(cur); cur = {}; want = ''; };
    const label = x => (/^[ובה]{0,2}גובה$/.test(x || '') ? 'h' : /^[ובה]{0,2}רוחב$/.test(x || '') ? 'w' : '');
    for (let i = 0; i < w.length; i++) {
      const x = w[i], lb = label(x);
      if (x === '|') { want = ''; continue; }
      if (lb) { if (cur[lb]) next(); want = lb; continue; }
      if (/^\d+(?:\.\d+)?$/.test(x)) {
        let n = +x;
        if (Number.isInteger(n) && n < 10 && /^\d\d$/.test(w[i + 1] || '')) n = n * 100 + +w[++i]; else n = cm(n);
        let k = want;
        if (!k && label(w[i + 1]) && (after || !/^\d/.test(w[i + 2] || ''))) { k = label(w[++i]); if (cur[k]) next(); }
        if (!k) { if (cur.h && cur.w) next(); k = cur.w ? 'h' : 'w'; } // בלי לומר מה מה: קודם רוחב ואז גובה, ככה בני אומר
        cur[k] = String(n); want = ''; continue;
      }
      if (/^ו?ב?חצי$/.test(x)) {
        const nx = w[i + 1], pv = w[i - 1] || '';
        const val = nx === 'לא' || /^ו?(?:בלי|ללא|אין|לא)$/.test(pv) ? 'לא' : 'כן';
        if (nx === 'לא' || nx === 'כן') i++;
        if (/^(?:לכולם|בכולם|בכל|לכל)$/.test(w[i + 1] || '') || /^(?:כולם|הכל|לכולם|בכולם|החלונות)$/.test(pv)) all = val; else (full() || cur.room || !rows.length ? cur : rows[rows.length - 1]).half = val;
        continue;
      }
      if (/^(?:כנל|זהה)$/.test(x) || (x === 'אותו' && w[i + 1] === 'דבר') || (x === 'אותה' && w[i + 1] === 'מידה')) {
        if (/^אות/.test(x)) i++;
        const last = full() ? null : rows[rows.length - 1]; if (last) { cur.h = last.h; cur.w = last.w; cur.half = cur.half || last.half; } continue;
      }
      let room = '';
      if (/^[ובלה]{0,2}חדר$/.test(x)) { const nx = w[i + 1] || ''; if (nx && !/^\d|\|/.test(nx) && !label(nx) && !/^ו?חצי$/.test(nx)) { room = 'חדר ' + nx; i++; } else room = 'חדר'; }
      else if (/^[ובלה]{0,2}פינת$/.test(x) && w[i + 1]) room = 'פינת ' + w[++i];
      else if (roomOf(x)) { room = roomOf(x); }
      if (room) { if (full() || cur.room) next(); cur.room = room; continue; }
      if (/^ו?ה?חלון$/.test(x)) {
        if (full()) next();
        if (/^(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שביעי|אחד|נוסף|אחרון)$/.test(w[i + 1] || '') || (/^[1-7]$/.test(w[i + 1] || '') && (label(w[i + 2]) || roomOf(w[i + 2] || '') || +w[i + 2] >= 30))) i++;
        continue;
      }
      if (/^(?:ה?חלונות|כל)$/.test(x)) continue;
      if (/^\|$|^ו?(?:על|של|עם|בלי|ללא|אין|לא|כן|את|הוא|היא|זה|יש|גם|אז|עוד|אחד|ל|ב|ו|מידות|המידות|קפל|הקפל|סוג|בד|הבד|לכולם|בכולם|כולם|בכל|לכל|הכל|תוסיף|תוסיפי|תשנה|תכתוב|תרשום|תמלא|לי|וילון|וילונות|הדף|דף|הזה|לדף|ה?פלוס|ס|מ|אמ+|אה+)$/.test(x)) continue;
      lost.push(x);
    }
    if (full() || cur.room || (cur.half && !rows.length && cont)) rows.push(cur);
    // "גובה 260, סלון רוחב 320, מטבח רוחב 180": הגובה שנאמר פעם אחת שייך לכולם
    if (rows.length > 1 && !rows[0].room && rows[0].h && !rows[0].w && rows.slice(1).every(r => !r.h)) { const h0 = rows.shift().h; rows.forEach(r => { r.h = h0; }); }
    if (all) rows.forEach(r => { r.half = all; });
    v.rows = rows.map(r => ({ room: (r.room || '').replace(/_/g, ' '), h: r.h || '', w: r.w || '', half: r.half || '' }));
    if (all && !rows.length) v.halfAll = all;
    if (rows.some(r => [r.h, r.w].some(x => x && (+x < 30 || +x > 1000)))) warn.push('יש מידה חריגה. תבדוק את המספרים');
    if (lost.length) warn.push(`לא שיבצתי בדף: "${lost.join(' ').replace(/_/g, ' ')}"`);
    const empty = !v.rows.length && !v.halfAll && !['pleat', 'steif', 'p', 's', 'm', 'qty', 'date', 'fabricType', 'customer'].some(k => v[k]);
    if (empty && !cont) return { kind: 'open', v: { hash: '#/x/fadi?new=1' } };
    return { kind: 'pad', cont: Boolean(cont), v, warn: warn.join('. ') };
  }

  // ---------- דף למרסל: אותו זיהוי, עם מה שיש בדף שלו (אורך, חלוקה, רומי, הערות). כל חלון הוא דף ----------
  const MKEY = / [ובהל]{0,2}(?:אורך|לחלק|מחולק|רומאי|רומי|חלקים)(?= )/;
  const NOTE = / ו?ה?הער(?:ה|ות)(?= )/;
  const marcelStart = seg => MARCEL.test(seg) && / (?:ה?דף|הזמנת עבודה)(?= )/.test(seg) && !PRICE.test(seg) && !RE.del.test(seg) && !RE.ask.test(seg) && !SEND.test(seg) && !/ (?:תפתח|תפתחי|תראה|תראי)(?= )/.test(seg) && !/ דף (?:מספר |מס )\d/.test(seg);
  function parseMarcel(raw, db, now, cont) {
    let t = ' ' + raw.trim() + ' ', roman = '', notes = '', parts = '';
    t = t.replace(/ ו?ה?הער(?:ה|ות) ([^|]+)/, (_, x) => { notes = x.trim().replace(/_/g, ' '); return ' | '; });
    t = ' ' + toDigits(t) + ' ';
    t = t.replace(/ ו?(?:ה?וילון )?(?:רומאי|רומי)(?: הוא)? (רך|קשיח)(?= )/, (_, x) => { roman = x; return ' | '; });
    t = t.replace(/ ו?(?:לא לחלק|בלי חלוקה|בלי לחלק|(?:ב?חלק|חתיכה) (?:אחד|אחת|1))(?= )/g, ' חצי לא ')
      .replace(/ ו?(?:לחלק|מחולק|חלוקה)(?: אותו| אותה)?(?: ל[ -]?(\d+)| (\d)(?= חלקים)|( לשניים| לשנים| לשתיים| לשתים))?(?: חלקים)?(?= )/g, (_, a, b, c) => { parts = a || b || (c ? '2' : '') || parts; return ' חצי כן '; })
      .replace(/ ([ובה]{0,2})אורך(?= )/g, ' $1גובה');
    const r = parsePad(t.trim(), db, now, cont), v = r.kind === 'pad' ? r.v : { rows: [] };
    const m = x => (x ? (n => (n.toFixed(3).endsWith('0') ? n.toFixed(2) : n.toFixed(3)))(+x / 100) : '');
    v.rows = v.rows.map(x => ({ ...x, h: m(x.h), w: m(x.w) }));
    if (v.halfAll && !v.rows.length && cont) v.rows = [{ room: '', h: '', w: '', half: v.halfAll }];
    // מה שאין לו מקום בדף של מרסל נכנס להערות
    const extra = [['steif', 'שטייף'], ['s', 'סיכה'], ['qty', 'כמות הבד:']].filter(([k]) => v[k]).map(([k, l]) => `${l} ${v[k]}`);
    if (['אמריקאי', 'פרוס'].includes(v.pleat)) { extra.unshift('קפל ' + v.pleat); v.pleat = ''; }
    const out = { order: v.order || '', customer: v.customer || '', date: v.date || '', fabricType: v.fabricType || '', rows: v.rows, parts, p: v.p || '', m: v.m || '', pleat: v.pleat || '', roman, notes: [...extra, notes].filter(Boolean).join('. ') };
    if (!cont && !out.rows.length && !['parts', 'p', 'm', 'pleat', 'roman', 'notes'].some(k => out[k])) return { kind: 'open', v: { hash: '#/x/marcel?new=1' + (out.order ? '&order=' + out.order : '') } };
    return { kind: 'marcelPad', cont: Boolean(cont), v: out, warn: r.warn || '' };
  }

  // המשך של אותו סוג פעולה: "מסילה ליהל 3.55, לשינפלד 3.22"
  const CARRY = { rail: 'מסילה', payment: 'שילם', purchase: 'קניתי', supplierPay: 'שילמתי', install: 'התקנה', status: '' };
  function parse(text, db, today) {
    const now = today ? new Date(today) : new Date(); now.setHours(0, 0, 0, 0);
    const verbs = 'תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תמחק|תוריד|תבטל|קניתי|שילמתי|קיבלתי|העברתי|נתתי|תפתח|תקבע|תעדכן|תשלח|תשלחי|לקוח חדש|לקוחה חדשה|הזמנה חדשה';
    const segs = clean(text).split(new RegExp(`\\n|\\.(?=\\s)|,(?!\\d)| ו?אחר כך (?=)| ואז (?=)| וגם (?=)| ו(?=(?:${verbs}) )| ו(?=[א-ת_]+(?: [א-ת_]+)? (?:שילם|שילמה|שילמו|נתן|נתנה|העביר|העבירה|מוכן|מוכנה) )`)).map(s => ' ' + s.replace(/[,.](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() + ' ').filter(s => s.trim())
      .flatMap(s => { const p = s.split(/(?= דף (?:חדש )?(?:לפאדי|למתפרה|למרסל)(?= ))/); return p.length > 1 && /\d/.test(p[0]) ? p.map(x => x + ' ') : p.length > 2 ? [p[0] + p[1]].concat(p.slice(2)).map(x => x + ' ') : [s]; });
    const out = [], missed = [];
    let last = null;
    let pad = null;
    const flush = () => { if (pad) { const a = (pad.mar ? parseMarcel : parsePad)(pad.text, db, now, pad.cont); out.push(a); last = null; pad = null; } };
    for (let si = 0; si < segs.length; si++) {
      const seg = segs[si];
      if (padStart(seg, segs.slice(si).join(' '))) { flush(); pad = { text: seg, cont: false }; continue; }
      if (marcelStart(seg)) { flush(); pad = { text: seg, cont: false, mar: true }; continue; }
      if (pad && (!OTHER.test(seg) || (pad.mar && NOTE.test(seg)))) { pad.text += ' | ' + seg; continue; }
      if (!pad && db.pad && PADKEY.test(seg) && !OTHER.test(seg) && !PRICE.test(seg)) { pad = { text: seg, cont: true }; continue; }
      if (!pad && db.mpad && (PADKEY.test(seg) || MKEY.test(seg) || NOTE.test(seg)) && (!OTHER.test(seg) || NOTE.test(seg)) && !PRICE.test(seg)) { pad = { text: seg, cont: true, mar: true }; continue; }
      flush();
      // "...ותשלח לו" אחרי מילוי דף: הדף נפתח אחרי האישור, ושם כפתור השליחה
      if (out.length && ['pad', 'marcelPad'].includes(out[out.length - 1].kind) && SEND.test(seg) && !/ [הלבוא]*(?:לוז|מתקין)(?= )/.test(seg)) continue;
      let r = parseOne(seg, db, now, { prefix: Boolean(last && (CARRY[last.kind] || last.kind === 'quoteVisit')) });
      // המשך הרשימה: "הצעת מחיר לכהן, לוי, פרידמן מחר"
      if (last && last.kind === 'quoteVisit') {
        if (!r) r = parseOne(seg, db, now, { visit: true, day: last.auto && !db.visitDay ? '' : last.v.date });
        if (r && r[0].kind === 'quoteVisit' && !r[0].auto) for (let i = out.length - 1; i >= 0 && out[i].kind === 'quoteVisit' && out[i].auto; i--) { out[i].v.date = r[0].v.date; out[i].auto = false; out[i].warn = ''; }
        else if (r && r[0].kind === 'quoteVisit' && !last.auto) r.forEach(x => { x.v.date = last.v.date; x.auto = false; x.warn = ''; });
      }
      if (last && ['rail', 'install'].includes(last.kind) && SEND.test(seg)) {
        if (!r) r = parseOne(' תשלח למתקין ', db, now, null);
        if (r[0].auto) r[0].v.date = last.v.date;
      }
      if (!r && last && CARRY[last.kind]) {
        r = parseOne(` ${CARRY[last.kind]}${seg}`, db, now, null);
        if (r && last.v.date) r.forEach(x => { if (x.kind === last.kind) x.v.date = last.v.date; });
      }
      // פרטים של לקוח חדש שנאמרו אחרי פסיק: טלפון, עיר, כתובת, מחיר
      if (last && ['newCustomer', 'newOrder'].includes(last.kind) && !RE.newCust.test(seg) && (!r || ['contact', 'price', 'payment'].includes(r[0].kind))) {
        const add = parseOne(` לקוח חדש${seg}`, db, now, null)[0].v;
        ['phone', 'area', 'address', 'fabric', 'price', 'paid', 'method'].forEach(k => { if (add[k] && !last.v[k]) last.v[k] = add[k]; });
        continue;
      }
      // מספר שנאמר ולא נכנס לשום שדה: לא מתעלמים בשקט
      if (r && r.length === 1 && ['payment', 'supplierPay', 'purchase', 'pageCost', 'price'].includes(r[0].kind)) {
        const v = r[0].v, got = [v.amount, v.cost, v.price].filter(x => x !== undefined && x !== '').map(x => Math.abs(+x));
        const extra = [...` ${toDigits(seg)} `.matchAll(/ (\d+(?:\.\d+)?)(?= )(?! (?:מטר|מטרים|חלונות|יחידות|וילונות|מסילות|ב?(?:ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)))/g)].map(m => +m[1]).filter(n => !got.includes(n) && !(db.pads || []).some(p => +p.num === n));
        if (extra.length) r[0].warn = [r[0].warn, `שמעתי גם ${extra.join(', ')}. תבדוק שהסכום נכון`].filter(Boolean).join('. ');
      }
      if (r) { out.push(...r); last = r[r.length - 1]; } else missed.push(seg.trim().replace(/_/g, ' '));
    }
    flush();
    return { actions: out, missed };
  }

  root.ViVoiceParse = { findNames, nameParts, parse, isPad: (text, db) => { const c = clean(text); return padStart(c, c) || marcelStart(c) || Boolean((db.pad || db.mpad) && PADKEY.test(c)) || Boolean(db.mpad && (MKEY.test(c) || NOTE.test(c))); }, toDigits: s => toDigits(clean(s).trim()), ymd };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ViVoiceParse;
})(typeof window !== 'undefined' ? window : globalThis);
