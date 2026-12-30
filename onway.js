// "בדרך": לחיצה אחת פותחת וואטסאפ ללקוח עם הודעה מוכנה שהמתקין יצא אליו, והשעה נשמרת.
// משמש גם את האפליקציה וגם את הדף שהמתקין מקבל.
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TEXT = 'שלום, כאן וי וילונות.\nהמתקין יצא לדרך ובקרוב יגיע אליכם.';
  // כל מספרי הנייד של הלקוח, בכתיב שוואטסאפ מבין. לקווי אי אפשר לשלוח
  function mobiles(j) {
    const out = [];
    [j.phone, j.phone2].forEach(p => (String(p || '').replace(/[^\d/,;]/g, '').match(/(?:972|0)5\d{8}/g) || []).forEach(x => { const n = x.replace(/^0/, '972'); if (!out.includes(n)) out.push(n); }));
    return out;
  }
  const local = n => n.replace(/^972(\d\d)/, '0$1-');
  // "10:20" אם זה היום, ואחרת עם התאריך
  function at(v) {
    const d = v ? new Date(v) : null; if (!d || isNaN(d)) return null;
    const t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), today = d.toDateString() === new Date().toDateString();
    return { today, text: today ? t : `${d.getDate()}.${d.getMonth() + 1} ב-${t}` };
  }
  const CAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 16V7h11v9M14 10h4l3 3.5V16h-2M3 16h2M9 16h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
  if (root.document && !document.getElementById('way-css')) {
    const st = document.createElement('style'); st.id = 'way-css';
    st.textContent = `.way{margin-top:12px}.way a{display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:6px 10px;border-radius:16px;background:#1A1A1F;color:#fff;font-size:17px;font-weight:800;text-decoration:none;text-align:center}
      .way a+a{margin-top:8px}.way a.on{background:#fff;color:#12803C;border:2px solid #16A34A}.way svg{width:22px;height:22px;flex:none}.way p{margin:0;font-size:15px;color:#6B6B73}`;
    document.head.appendChild(st);
  }
  // attrs: מה שמזהה את המשימה, כדי שהדף ידע איפה לשמור
  function html(j, attrs) {
    if (j.done) return '';
    const nums = mobiles(j), w = at(j.wayAt), on = w && w.today;
    if (!nums.length) return `<div class="way"><p>${j.phone || j.phone2 ? 'אין מספר נייד, אז אי אפשר לשלוח "בדרך" בוואטסאפ. אפשר לחייג.' : 'אין טלפון ללקוח, אז אי אפשר לשלוח "בדרך".'}</p></div>`;
    return `<div class="way">${nums.map((n, i) => `<a class="${on ? 'on' : ''}" target="_blank" rel="noopener" data-way ${attrs} href="https://wa.me/${n}?text=${encodeURIComponent(TEXT)}">${CAR}<span>${i ? `בדרך, גם ל-<bdi dir="ltr">${esc(local(n))}</bdi>` : on ? `בדרך מ-${w.text} · לשלוח שוב` : 'בדרך · הודעה ללקוח'}</span></a>`).join('')}${w && !on ? `<p style="margin-top:6px">נלחץ "בדרך" ב-${w.text}</p>` : ''}</div>`;
  }
  root.ViWay = { html, mobiles, at, TEXT };
  if (typeof module !== 'undefined') module.exports = root.ViWay;
})(typeof window !== 'undefined' ? window : globalThis);
