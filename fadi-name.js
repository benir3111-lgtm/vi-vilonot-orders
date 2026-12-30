// השם של פאדי מוצג באנגלית בכל המסכים (בקשת בני). רק התצוגה משתנה:
// בנתונים, בזיהוי הדיבור ובסנכרון לגיליון השם נשאר בעברית, כדי ששום חיבור לא יישבר.
(function () {
  'use strict';
  const RE = /(^|[^א-ת])([ולבמהש]{0,3})פאדי(?![א-ת])/g;
  const en = s => String(s).replace(RE, (_, before, pre) => `${before}${pre ? pre + '-' : ''}Fadi`);
  const SKIP = 'script,style,textarea,[contenteditable]';
  const ATTRS = ['aria-label', 'placeholder', 'title'];
  function text(n) { if (n.data.includes('פאדי') && !(n.parentElement && n.parentElement.closest(SKIP))) { const v = en(n.data); if (v !== n.data) n.data = v; } }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || !root.textContent && !root.children.length) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) text(w.currentNode);
    [root, ...root.querySelectorAll('[aria-label],[placeholder],[title]')].forEach(el => ATTRS.forEach(a => {
      const v = el.getAttribute(a); if (v && v.includes('פאדי')) el.setAttribute(a, en(v));
    }));
  }
  walk(document.documentElement);
  new MutationObserver(list => list.forEach(m => { if (m.type === 'characterData') text(m.target); else m.addedNodes.forEach(walk); }))
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  const ask = window.confirm; window.confirm = m => ask.call(window, en(m == null ? '' : m));
  window.ViFadiName = { en };
})();
