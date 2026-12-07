// בחירת לקוח בטופס הזמנה: מקלידים שם. לקוח קיים מופיע כהצעה, ולקוח חדש נוצר לבד עם ההזמנה (עם טלפון ואזור).
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const app = document.getElementById('app');
  const customers = () => h.rows.customers || [];
  const norm = s => String(s || '').trim().replace(/\s+/g, ' ');
  const findByName = name => customers().find(c => norm(c.name) === norm(name));

  const css = document.createElement('style');
  css.textContent = `
  .vi-cp{position:relative}
  .vi-cp__list{display:flex;flex-direction:column;margin-top:6px;border:1px solid var(--line,#E5E5E5);border-radius:12px;overflow:hidden;background:var(--card,#fff)}
  .vi-cp__list:empty{display:none}
  .vi-cp__list button{all:unset;cursor:pointer;padding:12px 14px;font-size:16px;display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--line,#E5E5E5)}
  .vi-cp__list button:first-child{border-top:0}
  .vi-cp__list button:hover,.vi-cp__list button:focus{background:var(--surface-2,#F4F2EE)}
  .vi-cp__list small{color:var(--muted);direction:ltr}
  .vi-cp__new{margin-top:10px;padding:12px;border-radius:12px;background:var(--surface-2,#F4F2EE);display:grid;gap:10px}
  .vi-cp__new[hidden]{display:none}
  .vi-cp__new p{margin:0;font-size:15px}
  .vi-cp__new input{width:100%}
  `;
  document.head.append(css);

  function mount(sel) {
    if (sel.dataset.viPicker) return;
    sel.dataset.viPicker = '1';
    sel.hidden = true;
    const cur = customers().find(c => c.id === sel.value);
    const box = document.createElement('div');
    box.className = 'vi-cp';
    box.innerHTML = `<input type="text" id="vi-cp-name" autocomplete="off" placeholder="מקלידים שם: לקוח קיים או חדש" value="${h.esc(cur ? cur.name : '')}">
      <div class="vi-cp__list" role="listbox"></div>
      <div class="vi-cp__new" hidden>
        <p><b>לקוח חדש.</b> הוא יישמר ברשימת הלקוחות יחד עם ההזמנה.</p>
        <input type="tel" id="vi-cp-phone" inputmode="tel" dir="ltr" placeholder="טלפון: 050-0000000" aria-label="טלפון">
        <input type="text" id="vi-cp-area" placeholder="אזור או עיר" aria-label="אזור">
      </div>`;
    sel.after(box);
    const input = box.querySelector('#vi-cp-name'), list = box.querySelector('.vi-cp__list'), neu = box.querySelector('.vi-cp__new');
    const label = sel.closest('.f') && sel.closest('.f').querySelector('label');
    if (label) label.htmlFor = 'vi-cp-name';

    const refresh = () => {
      const q = norm(input.value);
      const exact = findByName(q);
      sel.value = exact ? exact.id : '';
      neu.hidden = !q || Boolean(exact);
      const matches = q && !exact ? customers().filter(c => norm(c.name).includes(q) || String(c.phone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '§')).slice(0, 5) : [];
      list.innerHTML = matches.map(c => `<button type="button" data-cp="${h.esc(c.id)}"><span>${h.esc(c.name)}${c.area ? ' · ' + h.esc(c.area) : ''}</span><small>${h.esc(c.phone || '')}</small></button>`).join('');
    };
    input.addEventListener('input', refresh);
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-cp]');
      if (!b) return;
      const c = customers().find(x => x.id === b.dataset.cp);
      if (!c) return;
      input.value = c.name;
      refresh();
    });
  }

  const check = () => {
    const sel = document.querySelector('form[data-form="orders"] select[name="customer"]');
    if (sel) mount(sel);
  };
  new MutationObserver(check).observe(app, { childList: true, subtree: true });
  check();

  // לפני שמירת ההזמנה: אם הוקלד שם חדש, יוצרים את הלקוח ובוחרים אותו
  document.addEventListener('submit', async e => {
    const form = e.target.closest('form[data-form="orders"]');
    if (!form || form.dataset.viCpBusy) return;
    const sel = form.querySelector('select[name="customer"]');
    const input = form.querySelector('#vi-cp-name');
    if (!sel || !input || sel.value) return;
    const name = norm(input.value);
    if (!name) return; // השדה ריק: המערכת תציג "שדה חובה"
    e.preventDefault();
    e.stopImmediatePropagation();
    const exact = findByName(name);
    let id = exact && exact.id;
    if (!id) {
      try {
        const saved = await h.save('customers', { name, phone: norm(form.querySelector('#vi-cp-phone').value), area: norm(form.querySelector('#vi-cp-area').value) });
        id = saved.id;
      } catch (err) { h.toast(err.message || 'לא הצלחתי לשמור את הלקוח'); return; }
    }
    const opt = document.createElement('option');
    opt.value = id; opt.textContent = name;
    sel.append(opt);
    sel.value = id;
    // שולחים שוב את הטופס, הפעם עם הלקוח שנבחר
    form.dataset.viCpBusy = '1';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    delete form.dataset.viCpBusy;
  }, true);
})();
