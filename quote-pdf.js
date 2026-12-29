// הצעת מחיר ואישור הזמנה כקובץ PDF עם הלוגו, ותנאים קבועים שנערכים בהגדרות.
// הקובץ נבנה בטלפון עצמו (בלי שירות חיצוני): מציירים את הדף, ושומרים אותו כ-PDF של עמוד אחד.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TABLE = 'app_texts';
  const DEFAULT_TERMS = 'זמן הספקה: עד 21 יום מאישור ההזמנה';
  const BIZ = { name: 'וי וילונות', slogan: 'מלבישים לך בית', phone: '053-3778895', email: 'Vilonot7@gmail.com' };
  const C = { ink: '#1A1A1F', gold: '#C9A04E', muted: '#6B6B73', soft: '#F6F3EC', line: '#E7E2D8' };

  const textRow = () => (h.rows[TABLE] || [])[0];
  const terms = () => { const r = textRow(); return r && typeof r.terms === 'string' ? r.terms : DEFAULT_TERMS; };
  const termLines = () => terms().split('\n').map(s => s.trim()).filter(Boolean);
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

  // ---------- ציור הדף ----------
  const W = 1240, A4H = 1754, M = 100;
  let logoImg = null;
  function loadLogo() {
    if (logoImg) return Promise.resolve(logoImg);
    return new Promise(res => { const i = new Image(); i.onload = () => { logoImg = i; res(i); }; i.onerror = () => res(null); i.src = 'assets/logo.png'; });
  }
  function wrap(ctx, text, maxW) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let cur = '';
      for (const w of para.split(/\s+/)) {
        const t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
      }
      out.push(cur);
    }
    return out;
  }

  function drawBody(ctx, kind, o, c, logo, font, sig) {
    const V = window.ViOrder;
    const R = W - M;
    const F = (size, weight) => { ctx.font = `${weight || 400} ${size}px ${font}`; };
    const txt = (s, x, y, color, align) => { ctx.fillStyle = color || C.ink; ctx.textAlign = align || 'right'; ctx.fillText(s, x, y); };
    ctx.direction = 'rtl';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, ctx.canvas.height);
    ctx.fillStyle = C.gold; ctx.fillRect(0, 0, W, 16);

    // ראש הדף: לוגו מימין, כותרת ותאריך משמאל
    if (logo) { const lh = 170, lw = lh * logo.width / logo.height; ctx.drawImage(logo, R - lw, 64, lw, lh); }
    else { F(56, 800); txt(BIZ.name, R, 150); }
    F(64, 800); txt(kind === 'quote' ? 'הצעת מחיר' : 'אישור הזמנה', M, 140, C.ink, 'left');
    const today = new Date();
    F(26); txt(`${o.num ? 'מס׳ ' + o.num + ' · ' : ''}${today.toLocaleDateString('he-IL')} · ${V.hebDate(today)}`, M, 188, C.muted, 'left');

    let y = 290;
    ctx.fillStyle = C.gold; ctx.fillRect(M, y, W - 2 * M, 4);

    // לכבוד
    y += 70; F(24, 600); txt('לכבוד', R, y, C.muted);
    y += 52; F(40, 800); txt((c && c.name) || '', R, y);
    const contact = [c && c.phone, c && (c.address ? `${c.address}${c.area ? ', ' + c.area : ''}` : c.area)].filter(Boolean).join(' · ');
    if (contact) { y += 44; F(26); txt(contact, R, y, C.muted); }

    // פרטי ההזמנה
    y += 90; F(32, 800); txt('פרטי ההזמנה', R, y);
    ctx.fillStyle = C.gold; ctx.fillRect(R - 70, y + 16, 70, 4);
    y += 30;
    const LABEL_W = 230, VAL_X = R - LABEL_W, VAL_W = VAL_X - M;
    const row = (label, lines) => {
      if (!lines.length) return;
      y += 30;
      F(26, 600); txt(label, R, y + 30, C.muted);
      F(28, 500);
      lines.forEach((ln, i) => wrap(ctx, ln, VAL_W).forEach((part, j) => { y += j || i ? 42 : 30; txt(part, VAL_X, y, C.ink); }));
      y += 22;
      ctx.fillStyle = C.line; ctx.fillRect(M, y, W - 2 * M, 2);
    };
    if (o.fabric) row('סוג בד', [o.fabric]);
    const sizes = V.sizeLines(o);
    if (sizes.length) row('מידות', sizes.map(s => `• ${s}`));
    if (kind === 'order') {
      if (o.orderDate) row('תאריך ההזמנה', [V.fmtDay(o.orderDate)]);
      row('התקנה', [o.install ? `${V.fmtDay(o.install)}${V.fmtTime(o.install)}` : 'נתאם איתך בהמשך']);
    }

    // מחיר
    const price = +o.price || 0, paid = +o.paid || 0;
    if (price) {
      y += 60;
      const lines = [['סה״כ לתשלום', V.money(price), true]];
      if (paid) lines.push([o.payMethod ? `שולם · ${o.payMethod}` : 'שולם', V.money(paid)], ['נשאר לתשלום', V.money(V.leftOf(o)), true]);
      const boxH = 70 + lines.length * 64;
      ctx.fillStyle = C.ink; roundRect(ctx, M, y, W - 2 * M, boxH, 28); ctx.fill();
      let ly = y + 30;
      lines.forEach(([label, val, strong]) => {
        ly += 64;
        F(30, 600); txt(label, R - 44, ly - 6, '#fff');
        F(strong ? 50 : 34, 800); txt(val, M + 44, ly, strong ? C.gold : '#fff', 'left');
      });
      y += boxH;
    }

    // תנאים
    const tl = termLines();
    if (tl.length) {
      y += 80; F(30, 800); txt('תנאים', R, y);
      F(26);
      tl.forEach(t => wrap(ctx, `• ${t}`, W - 2 * M).forEach(part => { y += 44; txt(part, R, y, C.ink); }));
    }

    // חתימת הלקוח: אם חתם במערכת, החתימה עצמה. אם לא, מקום לחתום ביד
    y += 90; F(30, 800); txt('אישור הלקוח', R, y);
    const SW = 440, SH = 150;
    y += 20;
    if (sig) {
      const k = Math.min(SW / sig.width, SH / sig.height);
      ctx.drawImage(sig, R - sig.width * k, y, sig.width * k, sig.height * k);
    }
    y += SH;
    ctx.fillStyle = C.ink; ctx.fillRect(R - SW, y, SW, 2); ctx.fillRect(M, y, 360, 2);
    if (o.signature && o.signedAt) { F(28, 600); txt(new Date(o.signedAt).toLocaleDateString('he-IL'), M + 180, y - 14, C.ink, 'center'); }
    y += 36; F(22, 600);
    txt(`חתימה${c && c.name ? ' · ' + c.name : ''}`, R, y, C.muted);
    txt('תאריך', M + 180, y, C.muted, 'center');

    // סגירה
    y += 70;
    ctx.fillStyle = C.soft; roundRect(ctx, M, y, W - 2 * M, 100, 22); ctx.fill();
    F(28, 700);
    txt(kind === 'quote' ? `לאישור ההזמנה: משיבים להודעה, או מתקשרים ל-${BIZ.phone}` : 'תודה שבחרת בוי וילונות!', W / 2, y + 60, C.ink, 'center');
    return y + 100;
  }
  function drawFooter(ctx, font, H) {
    const y = H - 150;
    ctx.direction = 'rtl';
    ctx.fillStyle = C.gold; ctx.fillRect(M, y, W - 2 * M, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.ink; ctx.font = `800 30px ${font}`; ctx.fillText(`${BIZ.name} · ${BIZ.slogan}`, W / 2, y + 58);
    ctx.fillStyle = C.muted; ctx.font = `400 26px ${font}`; ctx.fillText(`${BIZ.phone}  ·  ${BIZ.email}`, W / 2, y + 102);
  }
  function roundRect(ctx, x, y, w, hh, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  async function renderCanvas(kind, o, c) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const logo = await loadLogo();
    const sig = o.signature ? await new Promise(res => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = o.signature; }) : null;
    const draft = document.createElement('canvas'); draft.width = W; draft.height = 4200;
    const end = drawBody(draft.getContext("2d"), kind, o, c, logo, font, sig);
    const H = Math.max(A4H, end + 260);
    const page = document.createElement('canvas'); page.width = W; page.height = H;
    const ctx = page.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(draft, 0, 0, W, end + 20, 0, 0, W, end + 20);
    drawFooter(ctx, font, H);
    return page;
  }

  // ---------- PDF של עמוד אחד, עם התמונה של הדף ----------
  async function canvasToPdf(canvas) {
    const jpg = new Uint8Array(await (await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    const pw = 595.28, ph = +(pw * canvas.height / canvas.width).toFixed(2);
    const enc = new TextEncoder(), parts = [], offs = [];
    let pos = 0;
    const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
    add('%PDF-1.4\n'); add(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    const obj = (n, body) => { offs[n] = pos; add(`${n} 0 obj\n${body}\nendobj\n`); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    offs[5] = pos;
    add(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    add(jpg); add('\nendstream\nendobj\n');
    const xref = pos;
    add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join(''));
    add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  async function sendPdf(kind, o, c) {
    const blob = await canvasToPdf(await renderCanvas(kind, o, c));
    const title = kind === 'quote' ? 'הצעת מחיר' : 'אישור הזמנה';
    const name = `${title}${o.num ? " " + o.num : ""} - ${BIZ.name}${c && c.name ? ' - ' + c.name : ''}.pdf`.replace(/[\\/:*?"<>|]/g, '');
    const file = new File([blob], name, { type: 'application/pdf' });
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    h.toast('הקובץ ירד למחשב. אפשר לצרף אותו לוואטסאפ או למייל.');
  }

  window.ViQuote = { termLines, sendPdf, renderCanvas, canvasToPdf };

  // ---------- הגדרות: התנאים הקבועים, ורמז בשדה המידות ----------
  const app = document.getElementById('app');
  const decorate = () => {
    const root = app.querySelector('.app');
    if (!root) return;
    if (location.hash.startsWith('#/settings') && !root.querySelector('.vi-terms-card')) {
      const sec = document.createElement('section');
      sec.className = 'card set vi-terms-card';
      sec.innerHTML = `<h3>תנאים בהצעת מחיר</h3>
        <p class="muted">שורה לכל תנאי. הם יופיעו בכל הצעת מחיר, בהודעה ובקובץ ה-PDF.</p>
        <div class="f"><label for="vi-terms">התנאים שלך</label><textarea id="vi-terms" rows="5" placeholder="למשל: מקדמה של 30% באישור ההזמנה">${h.esc(terms())}</textarea></div>
        <div class="btn-row" style="margin:0"><button class="btn btn--primary btn--sm" data-vi-terms-save>${h.icon('check')}שמירת התנאים</button></div>`;
      const pin = root.querySelector('.vi-pin-card'), first = root.querySelector('.card.set');
      if (pin) pin.after(sec); else if (first) first.after(sec); else root.append(sec);
    }
    const sz = document.getElementById('f-sizes');
    const cn = document.querySelector('form[data-form="orders"] textarea[name="chosenNote"]');
    if (cn && !cn.placeholder) cn.placeholder = 'למשל: האם הבד קיים במלאי? מה המחיר?';
    if (sz && !sz.placeholder) { sz.placeholder = 'סלון: 3.20 על 2.60\nחדר שינה: 1.80 על 2.40'; sz.rows = 4; }
  };
  new MutationObserver(decorate).observe(app, { childList: true });
  decorate();
  app.addEventListener('click', async e => {
    if (!e.target.closest('[data-vi-terms-save]')) return;
    const val = document.getElementById('vi-terms').value.trim();
    try {
      await h.save(TABLE, { ...(textRow() || { id: uuid() }), terms: val });
      h.toast('התנאים נשמרו');
    } catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
  });
})();
