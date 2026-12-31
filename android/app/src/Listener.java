package il.co.vivilonot.wa;

import android.app.Notification;
import android.content.ComponentName;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** מקשיב רק להתראות של וואטסאפ עסקי. כל אפליקציה אחרת נזרקת בשורה הראשונה, בלי לקרוא את התוכן. */
public class Listener extends NotificationListenerService {
  static final String WA = "com.whatsapp.w4b";

  @Override public void onListenerConnected() {
    Sender.schedule(this);
    Sender.add(this, "+", "", "");
    try { for (StatusBarNotification n : getActiveNotifications()) onNotificationPosted(n); } catch (RuntimeException ignored) { }
  }

  @Override public void onListenerDisconnected() { requestRebind(new ComponentName(this, Listener.class)); }

  @Override public void onNotificationPosted(StatusBarNotification s) {
    if (!WA.equals(s.getPackageName())) return;
    String who = chat(s.getNotification());
    if (who == null) return;
    Bundle x = s.getNotification().extras;
    CharSequence text = x.getCharSequence(Notification.EXTRA_TEXT);
    if (answered(x)) Sender.add(this, "-", who, ""); // ענו מתוך ההתראה עצמה
    else if (text != null && text.length() > 0) Sender.add(this, "+", who, text.toString());
  }

  @Override public void onNotificationRemoved(StatusBarNotification s, RankingMap r, int reason) {
    if (!WA.equals(s.getPackageName())) return;
    // רק כשפתחו את השיחה. התראה שהחליקו הצידה עוד לא נענתה, ולכן התזכורת נשארת
    if (reason != REASON_CLICK && reason != REASON_APP_CANCEL && reason != REASON_APP_CANCEL_ALL) return;
    String who = chat(s.getNotification());
    if (who != null) Sender.add(this, "-", who, "");
  }

  /** שם איש הקשר, או כלום אם זו קבוצה, סיכום, שיחה פעילה או הודעת מערכת. */
  private static String chat(Notification n) {
    if ((n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) != 0) return null;
    String c = n.category;
    if (Notification.CATEGORY_CALL.equals(c) || Notification.CATEGORY_PROGRESS.equals(c) || Notification.CATEGORY_SERVICE.equals(c)) return null;
    if (n.extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)) return null;
    CharSequence t = n.extras.getCharSequence(Notification.EXTRA_TITLE);
    String s = t == null ? "" : t.toString().replaceAll("[\\r\\n]+", " ").trim();
    return s.isEmpty() ? null : s;
  }

  /** בהתראת שיחה, הודעה אחרונה בלי שולח היא שלנו. סומכים על זה רק אם להודעה אחרת כן יש שולח. */
  private static boolean answered(Bundle x) {
    Parcelable[] m = x.getParcelableArray(Notification.EXTRA_MESSAGES);
    if (m == null || m.length < 2 || sender(m[m.length - 1])) return false;
    for (Parcelable p : m) if (sender(p)) return true;
    return false;
  }

  private static boolean sender(Parcelable p) {
    return p instanceof Bundle && (((Bundle) p).get("sender") != null || ((Bundle) p).get("sender_person") != null);
  }
}
