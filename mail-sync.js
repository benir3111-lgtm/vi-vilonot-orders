// הגדרות > חיבור למייל ולוואטסאפ של העסק: מכין את מה שמדביקים פעם אחת בחשבון גוגל ובאפליקציה MacroDroid.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers, C = window.APP_CONFIG || {};
  if (!h || !h.saveSettings) return;
  let tpl = '';
  const load = async () => { if (!tpl) { const r = await fetch('mail-script.txt?v=115'); if (!r.ok) throw new Error('no script'); tpl = await r.text(); } return tpl; };
  const row = () => (h.rows.agent_mail || [])[0];
  const ago = at => { const m = Math.max(0, Math.round((Date.now() - new Date(at)) / 60000)); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דקות` : m < 1440 ? `לפני ${Math.round(m / 60)} שעות` : `לפני ${Math.round(m / 1440)} ימים`; };
  const base = () => String(C.supabaseUrl || '').replace(/\/$/, '');
  async function token(key) { // הקוד הסודי נוצר פעם אחת, ורק בעל העסק יכול לשמור אותו
    let tok = h.settings[key];
    if (!tok) {
      tok = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
      await h.saveSettings({ [key]: tok });
      if (h.sb && h.ws) { const { data } = await h.sb.from('workspaces').select('settings').eq('id', h.ws.id).single(); if (!data || (data.settings || {})[key] !== tok) { delete h.settings[key]; throw new Error('owner'); } }
    }
    return tok;
  }
  const WA = {
    url: async () => `${base()}/rest/v1/rpc/wa_note?apikey=${C.supabaseKey || ''}`,
    new: async () => `${await token('waToken')} +\n{not_title}\n{notification}`,
    off: async () => `${await token('waToken')} -\n{not_title}`
  };
  // נפתח רק באפליקציה שלנו, לפי השם המדויק שלה
  const deep = tok => `intent://connect?k=${tok}#Intent;scheme=viwa;package=il.co.vivilonot.wa;S.browser_fallback_url=${encodeURIComponent(location.href.split('#')[0] + '#/settings')};end`;
  // קובץ מוכן ל-MacroDroid, באותו מבנה שהאפליקציה עצמה מייצאת. off = התראה שנסגרה
  async function macro(off) {
    const id = () => '-' + (1 + Math.floor(Math.random() * 8)) + Array.from({ length: 18 }, () => Math.floor(Math.random() * 10)).join('');
    const common = { disableLogging: false, m_comment: '', m_constraintList: [], m_isDisabled: false, m_isOrCondition: false };
    const trigger = { enableRegex: false, ignoreCase: true, m_applicationNameList: ['WhatsApp Business'], m_exactMatch: false, m_excludeApps: false, m_excludes: false, m_ignoreOngoing: true, m_option: off ? 1 : 0, m_packageNameList: ['com.whatsapp.w4b'], m_soundOption: 0, m_supressMultiples: true, m_textContent: '', matchOptionMessage: 0, matchOptionTitle: 0, separateTitleAndMessage: false, m_SIGUID: '#ID#', m_classType: 'NotificationTrigger', ...common };
    const requestConfig = { allFilesAccessPath: '', allowAnyCertificate: false, basicAuthEnabled: false, basicAuthPassword: '', basicAuthUsername: '', blockNextAction: false, clientCertEnabled: false, clientCertKeyStoreDisplayName: '', clientCertKeyStoreUri: '', clientCertPassword: '', contentBodyDynamicFileName: '', contentBodyFileDisplayName: '', contentBodyFileUri: '', contentBodyFolderDisplayName: '', contentBodyFolderUri: '', contentBodySource: 0, contentBodyText: await WA[off ? 'off' : 'new'](), contentType: 'text/plain', followRedirects: true, headerParams: [], localFileUri: '', maxTotalDurationSeconds: 120, prettifyJson: false, proxyEnabled: false, proxyHost: '', proxyPort: 8080, proxyType: 0, queryParams: [], requestTimeOutSeconds: 30, requestType: 1, saveResponseAllFilesAccessPath: '', saveResponseFileName: '', saveResponseFolderPathDisplayName: '', saveResponseFolderPathUri: '', saveResponseType: 0, saveResponseUseAllFilesAccess: false, saveReturnCodeToVariable: false, saveReturnHeadersToVariable: false, urlToOpen: await WA.url(), useAllFilesAccess: false, useLocalFileUri: false, useStaticContentBodyFile: true };
    const m = { aiGenerated: 0, breakpoints: [], disabledTimestamp: 0, exportedActionBlocks: [], forceEvenIfNotEnabledTimestamp: 0, isActionBlock: false, isExtra: false, isFavourite: false, lastEditedTimestamp: Date.now(), localVariables: [], localVarsAlphabetical: true, m_GUID: '#ID#', m_actionList: [{ requestConfig, m_SIGUID: '#ID#', m_classType: 'HttpRequestAction', ...common }], m_category: 'Uncategorized', m_completed: true, m_constraintList: [], m_description: '', m_descriptionOpen: false, m_enabled: true, m_excludeLog: false, m_headingColor: 0, m_isOrCondition: false, m_name: off ? 'וי וילונות 2: הודעה שנפתחה' : 'וי וילונות 1: הודעה חדשה', m_triggerList: [trigger] };
    return JSON.stringify({ globalVariables: [], macro: m, macroExportVersion: 1 }).replace(/"#ID#"/g, id); // מספרים ארוכים מדי ל-JavaScript, לכן נכנסים כטקסט
  }
  async function code() {
    const t = await load(), tok = await token('mailToken');
    return t.replace('__URL__', base).replace('__KEY__', () => C.supabaseKey || '').replace('__TOKEN__', () => tok);
  }
  function paint(sec) {
    const s = row(), fresh = s && Date.now() - new Date(s.at) < 72e5;
    sec.innerHTML = `<h3>חיבור למייל של העסק</h3>
      <p class="muted">${s ? `<b style="color:var(--c-${fresh ? 'green' : 'red'})">${fresh ? 'מחובר' : 'החיבור נעצר'}</b> לחשבון <bdi dir="ltr">${h.esc(s.account)}</bdi>. נבדק ${h.esc(ago(s.at))}, ${(s.items || []).length} מיילים מחכים לתשובה.` : '<b style="color:var(--c-red)">עוד לא מחובר.</b> אחרי החיבור הסוכן יראה כל מייל שמחכה לתשובה שלך. הוא רק קורא, ולא שולח ולא מוחק.'}</p>
      <details ${s ? '' : 'open'}><summary style="font-weight:700;cursor:pointer;padding:8px 0">${s ? 'חיבור מחדש' : 'איך מחברים (פעם אחת, מהמחשב)'}</summary>
        <ol style="margin:8px 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>לוחצים כאן על "העתקת הקוד".</li>
          <li>פותחים את <a href="https://script.google.com/create" target="_blank" rel="noopener">הדף הזה של גוגל</a>, ובודקים למעלה שזה החשבון של המייל של העסק.</li>
          <li>מוחקים את מה שכתוב שם, מדביקים, ולוחצים על סמל השמירה.</li>
          <li>למעלה בוחרים connect ולוחצים "הפעלה" (Run).</li>
          <li>גוגל מבקש אישור: בוחרים את החשבון של העסק ומאשרים. אם כתוב "Google hasn't verified this app", זה בגלל שהקוד פרטי שלך: לוחצים Advanced, ואז Go to, ומאשרים.</li>
        </ol>
        <button type="button" class="btn btn--primary btn--sm" data-mail-copy>${h.icon('file')}העתקת הקוד</button>
        <p class="muted" style="margin:10px 0 0">גוגל מציג הרשאה רחבה למייל, כי אין לו הרשאה קטנה יותר לקוד כזה. הקוד עצמו רק קורא. הוא סודי, לא שולחים אותו לאף אחד.</p></details>`;
  }
  function paintWa(sec) {
    const s = (h.rows.agent_wa_state || [])[0], b = (k, l) => `<button type="button" class="btn btn--primary btn--sm" style="margin:6px 0 10px" data-wa-copy="${k}">${h.icon('file')}${l}</button>`, f = (n, l) => `<button type="button" class="btn btn--primary btn--sm" style="margin:6px 0 4px" data-wa-file="${n}">${h.icon('file')}${l}</button>`, en = t => `<b><bdi dir="ltr">${t}</bdi></b>`;
    sec.innerHTML = `<h3>חיבור לוואטסאפ של העסק</h3>
      <p class="muted">${s ? `<b style="color:var(--c-green)">מחובר.</b> הטלפון דיווח ${h.esc(ago(s.at))}. ${(h.rows.agent_wa || []).length} הודעות שעוד לא נפתחו.` : '<b style="color:var(--c-red)">עוד לא מחובר.</b> אחרי החיבור הסוכן יזכיר לך מי כתב ועוד לא קיבל תשובה. הוא רק קורא את ההתראות, ולא שולח כלום.'}</p>
      <details ${s ? '' : 'open'}><summary style="font-weight:700;cursor:pointer;padding:8px 0">${s ? 'חיבור מחדש' : 'איך מחברים (פעם אחת, מהטלפון)'}</summary>
        <p style="margin:6px 0"><b>האפליקציה שלנו: "סוכן וואטסאפ"</b></p>
        <p class="muted">בלי פרסומות. קוראת רק את ההתראות של וואטסאפ עסקי.</p>
        <ol style="margin:0 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>מורידים בטלפון שיש בו וואטסאפ עסקי:<br><a class="btn btn--primary btn--sm" style="margin:6px 0 10px" href="vi-whatsapp.apk" download>${h.icon('file')}הורדת האפליקציה</a></li>
          <li>פותחים את הקובץ שירד ומתקינים. היא לא מחנות גוגל, לכן הטלפון ישאל אם לאשר התקנה מהדפדפן. אחרי ההתקנה כדאי לבטל את האישור הזה.</li>
          <li>חוזרים לכאן ולוחצים:<br>${h.settings.waToken ? `<a class="btn btn--primary btn--sm" style="margin:6px 0 10px" href="${h.esc(deep(h.settings.waToken))}">${h.icon('check')}חיבור הטלפון</a>` : `<button type="button" class="btn btn--primary btn--sm" style="margin:6px 0 10px" data-wa-link>${h.icon('check')}חיבור הטלפון</button>`}<br>האפליקציה נפתחת ושואלת אם לחבר. מאשרים.</li>
          <li>באפליקציה לוחצים "לאשר גישה להתראות" ומפעילים את "סוכן וואטסאפ". אם כתוב שההגדרה מוגבלת, ההסבר מופיע שם במסך.</li>
        </ol>
        <details><summary style="font-weight:700;cursor:pointer;padding:8px 0">חיבור דרך MacroDroid במקום</summary>
        <p class="muted">מספיק אחד מהם. אם עוברים לאפליקציה שלנו, מכבים את MacroDroid.</p>
        <ol style="margin:0 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>מתקינים מחנות גוגל את <a href="https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid" target="_blank" rel="noopener">MacroDroid</a>, ופותחים אותה פעם אחת. בגרסה החינמית לוחצים מדי כמה ימים על "ימים חינם" בתחתית המסך, אחרת היא נעצרת.</li>
          <li>מורידים מכאן שני קבצים מוכנים:<br>${f(1, 'קובץ 1: הודעה חדשה')}<br>${f(2, 'קובץ 2: הודעה שנפתחה')}</li>
          <li>ב-MacroDroid, במסך הבית, לוחצים על המשבצת הכתומה <b>ייצוא/ייבוא</b>, בוחרים בייבוא, ובוחרים את הקובץ מההורדות. כך עם כל אחד משני הקבצים.</li>
          <li>שומרים, ומאשרים ל-MacroDroid גישה להתראות כשהטלפון מבקש.</li>
          <li>אחרי ששני הקבצים נטענו, מוחקים אותם מההורדות. יש בהם קוד סודי.</li>
        </ol>
        <details><summary style="font-weight:700;cursor:pointer;padding:8px 0">קובצי MacroDroid לא נטענו? מחברים ידנית</summary>
        <p style="margin:6px 0"><b>חלק א: הודעה חדשה</b></p>
        <ol style="margin:0 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>מתקינים מחנות גוגל את <a href="https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid" target="_blank" rel="noopener">MacroDroid</a>, ופותחים. בגרסה החינמית לוחצים מדי כמה ימים על "ימים חינם" בתחתית המסך, אחרת היא נעצרת.</li>
          <li>לוחצים ${en('Add Macro')}. במשבצת ${en('Triggers')} לוחצים על הפלוס, מחפשים ${en('Notification')}, ובוחרים ${en('Notification Received')}.</li>
          <li>בוחרים ${en('Select Applications')}, מסמנים רק את WhatsApp Business, ואז ${en('Any text')}. הטלפון יבקש גישה להתראות, ואתה מאשר ל-MacroDroid.</li>
          <li>במשבצת ${en('Actions')} לוחצים על הפלוס, מחפשים ${en('HTTP Request')}, ובוחרים למעלה ${en('POST')}.</li>
          <li>מדביקים בשדה ${en('URL')} את הקישור:<br>${b('url', 'העתקת הקישור')}</li>
          <li>עוברים ל-${en('Content Body')}, בסוג התוכן בוחרים או כותבים ${en('text/plain')}, ובשדה הטקסט מדביקים:<br>${b('new', 'העתקת הטקסט')}</li>
          <li>מאשרים, נותנים שם (למשל "וואטסאפ חדש"), ושומרים.</li>
        </ol>
        <p style="margin:6px 0"><b>חלק ב: הודעה שכבר פתחת</b></p>
        <p class="muted">כדי שהתזכורת תיעלם לבד כשפותחים את השיחה. בלי זה לוחצים "עניתי" על כל הודעה.</p>
        <ol style="margin:0 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>עושים עוד אחד בדיוק אותו דבר, עם שני הבדלים: בשלב 2 בוחרים ${en('Notification Cleared')}, ובשלב 6 מדביקים את הטקסט הזה:<br>${b('off', 'העתקת הטקסט השני')}</li>
        </ol></details></details>
        <p class="muted" style="margin:10px 0 0">נשמרים שם השולח ותחילת ההודעה האחרונה, ל-14 יום. קבוצות לא נשמרות. כל מי שמחובר לעסק באפליקציה יכול לראות אותן. הטקסט שמעתיקים סודי, לא שולחים אותו לאף אחד.</p></details>`;
  }
  const app = document.getElementById('app');
  const place = () => {
    const root = app.querySelector('.app');
    if (!root || !location.hash.startsWith('#/settings') || root.querySelector('.vi-mail-card')) return;
    const sec = document.createElement('section'); sec.className = 'card set vi-mail-card';
    const after = root.querySelector('.vi-push-card') || root.querySelector('.card.set');
    if (after) after.after(sec); else root.append(sec);
    paint(sec); load().catch(() => {});
    const wa = document.createElement('section'); wa.className = 'card set vi-wa-card'; sec.after(wa); paintWa(wa);
  };
  new MutationObserver(place).observe(app, { childList: true, subtree: true }); place();
  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-mail-copy],[data-wa-copy],[data-wa-file],[data-wa-link]'); if (!b) return; b.disabled = true; const w = b.dataset.waCopy, n = b.dataset.waFile;
    try {
      if (b.hasAttribute('data-wa-link')) {
        location.href = deep(await token('waToken')); h.toast('האפליקציה נפתחת. לא קרה כלום? קודם מתקינים אותה');
        b.disabled = false; return;
      }
      if (n) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await macro(n === '2')], { type: 'application/octet-stream' })); a.download = `vi-whatsapp-${n}.macro`;
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
        h.toast('הקובץ ירד. עכשיו פותחים אותו עם MacroDroid'); b.disabled = false; return;
      }
      const text = w ? await WA[w]() : await code(); let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(ta); ta.focus({ preventScroll: true }); ta.select(); ok = document.execCommand('copy'); ta.remove();
      }
      h.toast(ok ? (w ? 'הועתק. עכשיו מדביקים ב-MacroDroid' : 'הקוד הועתק. עכשיו פותחים את הדף של גוגל') : 'ההעתקה נכשלה. לוחצים שוב');
    } catch (err) { h.toast(err.message === 'owner' ? 'רק בעל העסק יכול לחבר. נכנסים עם המייל הראשי' : 'לא הצליח. בודקים את החיבור לאינטרנט ומנסים שוב'); }
    b.disabled = false;
  });
})();
