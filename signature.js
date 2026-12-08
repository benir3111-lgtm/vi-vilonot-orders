// חתימת לקוח על ההזמנה: הלקוח חותם באצבע על המסך, והחתימה נשמרת בהזמנה ומופיעה בקובץ ה-PDF.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;

  const css = document.createElement('style');
  css.textContent = `
  .vi-sign{position:fixed;inset:0;z-index:950;background:var(--bg,#fff);display:flex;flex-direction:column;gap:14px;padding:calc(18px + env(safe-area-inset-top)) 18px calc(18px + env(safe-area-inset-bottom))}
  .vi-sign h2{margin:0;font-size:24px;font-weight:800}
  .vi-sign p{margin:0;font-size:16px;line-height:1.55}
  .vi-sign__pad{position:relative;flex:1;min-height:220px;max-height:420px;border:2px dashed var(--line,#DDD);border-radius:16px;background:#fff;touch-action:none}
  .vi-sign__pad canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:14px}
  .vi-sign__pad i{position:absolute;right:24px;left:24px;bottom:54px;border-bottom:2px solid #E7E2D8;pointer-events:none}
  .vi-sign__pad span{position:absolute;right:24px;bottom:22px;color:var(--muted,#888);font-size:14px;pointer-events:none}
  .vi-sign .btn-row{margin:0;display:flex;gap:10px;flex-wrap:wrap}
  .vi-sign .btn-row .btn{flex:1}
  `;
  document.head.append(css);

  function open(o, c) {
    const V = window.ViOrder;
    const el = document.createElement('div');
    el.className = 'vi-sign';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'חתימת הלקוח');
    const price = +o.price || 0;
    el.innerHTML = `<h2>חתימת הלקוח</h2>
      <p>אני${c && c.name ? ', <b>' + h.esc(c.name) + '</b>,' : ''} מאשר/ת את ${o.num ? 'הזמנה מס׳ ' + o.num : 'ההזמנה'} של וי וילונות${o.fabric ? ' (' + h.esc(o.fabric) + ')' : ''}${price ? ', בסך <b class="ltr">' + h.esc(V.money(price)) + '</b>' : ''}.</p>
      <div class="vi-sign__pad"><canvas></canvas><i></i><span>חותמים כאן באצבע</span></div>
      <div class="btn-row">
        <button type="button" class="btn btn--ghost" data-x="clear">ניקוי</button>
        <button type="button" class="btn btn--ghost" data-x="cancel">ביטול</button>
        <button type="button" class="btn btn--primary" data-x="save">${h.icon('check')}שמירת החתימה</button>
      </div>`;
    document.body.append(el);
    const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d');
    let drawn = false, last = null, box = null;
    const grow = q => { box = box ? { x0: Math.min(box.x0, q.x), y0: Math.min(box.y0, q.y), x1: Math.max(box.x1, q.x), y1: Math.max(box.y1, q.y) } : { x0: q.x, y0: q.y, x1: q.x, y1: q.y }; };
    const fit = () => {
      const r = canvas.getBoundingClientRect(), k = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1A1A1F';
      drawn = false; box = null;
    };
    fit();
    const pt = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); last = pt(e); grow(last); ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, 7); ctx.fillStyle = '#1A1A1F'; ctx.fill(); drawn = true; e.preventDefault(); });
    canvas.addEventListener('pointermove', e => {
      if (!last) return;
      const p = pt(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p; grow(p); e.preventDefault();
    });
    const up = () => { last = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    const close = () => el.remove();

    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'cancel') return close();
      if (b.dataset.x === 'clear') return fit();
      if (!drawn) { h.toast('צריך לחתום קודם'); return; }
      b.disabled = true;
      try {
        // רקע לבן, כדי שהחתימה תיראה טוב גם כשהתמונה נשמרת כ-JPG
        const out = document.createElement('canvas');
        // חותכים את השוליים הריקים, כדי שהחתימה תהיה גדולה וברורה בקובץ
        const k = canvas.width / canvas.getBoundingClientRect().width, pad = 12;
        const sx = Math.max(0, (box.x0 - pad) * k), sy = Math.max(0, (box.y0 - pad) * k);
        const sw = Math.min(canvas.width - sx, (box.x1 - box.x0 + 2 * pad) * k), sh = Math.min(canvas.height - sy, (box.y1 - box.y0 + 2 * pad) * k);
        out.width = Math.max(1, Math.round(sw)); out.height = Math.max(1, Math.round(sh));
        const octx = out.getContext('2d');
        octx.fillStyle = '#fff'; octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
        const blob = await new Promise(r => out.toBlob(r, 'image/png'));
        const url = await h.upload(new File([blob], 'signature.png', { type: 'image/png' }));
        const fresh = (h.rows.orders || []).find(x => x.id === o.id) || o;
        await h.save('orders', { ...fresh, signature: url, signedAt: new Date().toISOString() });
        close();
        h.render();
        h.toast('החתימה נשמרה. היא תופיע בקובץ ה-PDF.');
      } catch (err) { b.disabled = false; h.toast(err.message || 'שמירת החתימה נכשלה'); }
    });
  }

  window.ViSign = { open };
})();
