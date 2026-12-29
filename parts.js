// אביזרים למסילות: רשימה קבועה של אביזר, חברה ומחיר. כותבים כמה צריך, שולחים הזמנה לחברה בוואטסאפ,
// ואחרי "הוזמן" העלות נרשמת בקניות: נכנסת לחוב לספק ולרווח של החודש.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const T = 'rail_parts', esc = h.esc;
  const rows = id => h.rows[id] || [];
  const num = v => { const n = parseFloat(String(v || '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
  const m$ = n => h.money(Math.round(n * 100) / 100) || '₪0';
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const same = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e"״'׳]/g, '').replace(/\s+/g, ' ').trim();
  const list = () => rows(T).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const find = id => rows(T).find(x => x.id === id);
  const supplierOf = firm => rows('suppliers').find(s => same(s.name) === same(firm));
  const waNum = p => { const n = String(p || '').replace(/\D/g, ''); return n.startsWith('0') ? '972' + n.slice(1) : n; };

  // ---------- שמירה: מה שהוקלד בזמן ששמירה קודמת בדרך לא נדרס ----------
  const edits = {}, queue = {};
  function edit(x, patch) { Object.assign(x, patch); edits[x.id] = { ...edits[x.id], ...patch }; }
  function save(id) {
    return queue[id] = (queue[id] || Promise.resolve()).then(async () => {
      const x = find(id), sent = { ...edits[id] };
      if (!x || !Object.keys(sent).length) return;
      try {
        await h.save(T, { ...x, ...sent });
        Object.keys(sent).forEach(k => { if (edits[id][k] === sent[k]) delete edits[id][k]; });
        const now = find(id); if (now) Object.assign(now, edits[id]);
      } catch (_) { h.toast('האביזר לא נשמר. בדוק את הקליטה ונסה שוב'); }
    });
  }
  async function supplierFor(firm, patch) {
    const s = supplierOf(firm);
    if (s) return patch ? h.save('suppliers', { ...s, ...patch }) : s;
    return h.save('suppliers', { id: uuid(), name: same(firm), phone: '', supplies: 'אביזרים למסילות', notes: '', ...patch });
  }

  // ---------- ההזמנה לכל חברה ----------
  function groups() {
    const g = {};
    list().filter(x => num(x.qty) > 0).forEach(x => { const k = same(x.firm); (g[k] = g[k] || []).push(x); });
    return Object.entries(g).map(([firm, items]) => ({ firm, items, total: items.reduce((a, x) => a + num(x.qty) * num(x.price), 0), noPrice: items.filter(x => !num(x.price)) }));
  }
  const nameOf = x => same(x.what) || 'אביזר בלי שם';
  const message = g => ['שלום, כאן וי וילונות.', 'אשמח להזמין:', ...g.items.map(x => `• ${nameOf(x)}: ${num(x.qty)}`), '', 'תודה!'].join('\n');
  function ordersHtml() {
    return groups().map(g => {
      if (!g.firm) return `<div class="po"><b>צריך לכתוב מאיזו חברה</b><p class="muted">${g.items.map(x => esc(nameOf(x))).join(', ')}</p></div>`;
      const s = supplierOf(g.firm), phone = (s && s.phone) || '';
      return `<div class="po" data-po="${esc(g.firm)}"><h4>להזמין מ${esc(g.firm)}<span class="ltr">${esc(m$(g.total))}</span></h4>
        ${g.items.map(x => `<div class="po__line"><span>${esc(nameOf(x))} × ${num(x.qty)}</span><span class="ltr">${num(x.price) ? esc(m$(num(x.qty) * num(x.price))) : 'חסר מחיר'}</span></div>`).join('')}
        <label class="po__ph"><span>הטלפון של ${esc(g.firm)}</span><input type="tel" inputmode="tel" dir="ltr" data-po-phone value="${esc(phone)}" placeholder="05X-XXXXXXX"></label>
        <button type="button" class="btn btn--primary" data-po-send>${h.icon('chat')}שליחת הזמנה בוואטסאפ</button>
        <button type="button" class="btn btn--ghost" data-po-done>${h.icon('check')}הוזמן, לרשום בקניות</button></div>`;
    }).join('');
  }
  function drawOrders() { const el = document.querySelector('[data-part-orders]'); if (el) el.innerHTML = ordersHtml(); }

  function card() {
    const ps = list();
    const firms = [...new Set(ps.map(x => same(x.firm)).concat(rows('suppliers').map(x => same(x.name))).filter(Boolean))];
    return `<style>
        .part{border:1.5px solid var(--line);border-radius:14px;padding:10px;margin:0 0 10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 24px;gap:8px 6px;align-items:end}
        .part label,.part__q{min-width:0}.part label>span,.part__q>span,.po__ph span{display:block;font-size:14px;font-weight:700;color:var(--muted);margin:0 0 3px}
        .part input,.po input{width:100%;min-width:0;min-height:46px;padding:6px 10px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px}
        .part input:focus,.po input:focus{border-color:var(--accent);outline:none}
        .part__q{grid-column:span 2}.part__qty{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;gap:4px}.part__qty input{text-align:center;padding:6px 2px}
        .part__qty button{border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:22px;color:var(--text);cursor:pointer}
        .po{background:var(--surface-2,#F4F2EE);border-radius:14px;padding:14px;margin:12px 0 0}.po p{margin:4px 0 0}
        .po h4{display:flex;justify-content:space-between;gap:10px;margin:0 0 8px;font-size:17px}
        .po__line{display:flex;justify-content:space-between;gap:10px;padding:4px 0;font-size:16px}
        .po__ph{display:block;margin:10px 0}.po .btn{width:100%;margin:0 0 8px}
      </style><section class="card set rails">
      <h3>אביזרים למסילות</h3>
      ${ps.length ? ps.map(x => `<div class="part" data-part="${esc(x.id)}">
        <label><span>אביזר</span><input data-p="what" value="${esc(x.what || '')}" placeholder="גלגלים"></label>
        <label><span>מאיזו חברה</span><input data-p="firm" list="part-firms" value="${esc(x.firm || '')}" placeholder="שם החברה"></label>
        <button type="button" class="rail__rm" data-part-rm aria-label="מחיקת האביזר">×</button>
        <label><span>מחיר ליחידה (₪)</span><input data-p="price" inputmode="decimal" dir="ltr" value="${esc(x.price || '')}" placeholder="0"></label>
        <div class="part__q"><span>כמה להזמין</span><div class="part__qty"><button type="button" data-part-step="1" aria-label="עוד אחד">+</button><input data-p="qty" inputmode="decimal" dir="ltr" value="${esc(x.qty || '')}" placeholder="0" aria-label="כמה להזמין"><button type="button" data-part-step="-1" aria-label="אחד פחות">−</button></div></div>
      </div>`).join('') + `<datalist id="part-firms">${firms.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : '<p class="muted" style="margin:0 0 10px">כותבים פעם אחת כל אביזר, מאיזו חברה ובכמה, וזה נשאר כאן קבוע. כשצריך להזמין, כותבים רק כמה.</p>'}
      <button type="button" class="btn btn--ghost btn--sm" data-part-add>${h.icon('plus')}עוד אביזר</button>
      <div data-part-orders>${ordersHtml()}</div>
    </section>`;
  }

  // ---------- פעולות ----------
  const app = document.getElementById('app');
  const on = () => location.hash.startsWith('#/x/install');
  const partOf = el => find(el.closest('[data-part]').dataset.part);
  // ציור מחדש של כל המסך, בלי לאבד מסילות שבאמצע הקלדה
  function redraw() {
    const y = window.scrollY, add = document.querySelector('[data-rail-add]');
    if (add && window.ViInstall && ViInstall.flush) ViInstall.flush(add.dataset.railAdd);
    h.render(); window.scrollTo(0, y);
  }
  app.addEventListener('input', e => {
    const el = on() && e.target.closest('[data-part] [data-p]'), x = el && partOf(el);
    if (x) { edit(x, { [el.dataset.p]: el.value }); drawOrders(); }
  });
  app.addEventListener('change', async e => {
    if (!on()) return;
    const el = e.target.closest('[data-part] [data-p]');
    if (el) { const x = partOf(el); if (x) { edit(x, { [el.dataset.p]: el.value.trim() }); save(x.id); } return; }
    const ph = e.target.closest('[data-po-phone]');
    if (ph) { try { await supplierFor(ph.closest('[data-po]').dataset.po, { phone: ph.value.trim() }); h.toast('הטלפון נשמר'); } catch (_) { h.toast('הטלפון לא נשמר. בדוק את הקליטה ונסה שוב'); } }
  });
  app.addEventListener('click', async e => {
    if (!on()) return;
    const t = e.target, step = t.closest('[data-part-step]');
    if (step) {
      e.preventDefault();
      const x = partOf(step); if (!x) return;
      const n = Math.max(0, num(x.qty) + +step.dataset.partStep), v = n ? String(n) : '';
      step.parentElement.querySelector('input').value = v; edit(x, { qty: v }); drawOrders(); save(x.id); return;
    }
    if (t.closest('[data-part-add]')) {
      try { await h.save(T, { id: uuid(), what: '', firm: '', price: '', qty: '', order: Date.now() }); } catch (_) { h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); return; }
      redraw(); [...document.querySelectorAll('[data-p="what"]')].pop()?.focus(); return;
    }
    const rm = t.closest('[data-part-rm]');
    if (rm) {
      const x = partOf(rm);
      if (!x || ((x.what || x.firm) && !confirm(`למחוק את ${x.what || x.firm} מהאביזרים?`))) return;
      try { await h.remove(T, x.id); } catch (_) { h.toast('המחיקה נכשלה'); return; }
      redraw(); return;
    }
    const po = t.closest('[data-po]'), g = po && groups().find(x => x.firm === po.dataset.po);
    if (!g) return;
    if (t.closest('[data-po-send]')) {
      window.open(`https://wa.me/${waNum(po.querySelector('[data-po-phone]').value)}?text=${encodeURIComponent(message(g))}`, '_blank', 'noopener'); return;
    }
    const done = t.closest('[data-po-done]');
    if (!done || done.disabled) return;
    if (g.noPrice.length) { h.toast(`חסר מחיר ל${nameOf(g.noPrice[0])}. בלעדיו העלות לא תהיה נכונה`); return; }
    done.disabled = true;
    const was = g.items.map(x => [x.id, x.qty]);
    try {
      const s = await supplierFor(g.firm);
      const p = await h.save('purchases', { id: uuid(), order: '', supplier: s.id, what: 'אביזרים למסילות: ' + g.items.map(x => `${nameOf(x)} × ${num(x.qty)}`).join(', '), amount: Math.round(g.total * 100) / 100, date: today() });
      g.items.forEach(x => { edit(x, { qty: '' }); save(x.id); });
      redraw();
      h.toast(`נרשמה קנייה של ${m$(g.total)} מ${g.firm}`, async () => {
        try {
          await h.remove('purchases', p.id);
          was.forEach(([id, qty]) => { const x = find(id); if (x) { edit(x, { qty }); save(id); } });
          redraw(); h.toast('הקנייה בוטלה');
        } catch (_) { h.toast('הביטול נכשל'); }
      });
    } catch (_) { h.toast('הקנייה לא נרשמה. בדוק את הקליטה ונסה שוב'); done.disabled = false; }
  });

  window.ViParts = { card, groups, message };
})();
