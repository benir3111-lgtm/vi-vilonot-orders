package il.co.vivilonot.wa;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class Main extends Activity {
  private static final int INK = 0xFF1B1B20, GOLD = 0xFF8A6420, GREEN = 0xFF1B7F3B, RED = 0xFFB3261E, MUTED = 0xFF5E5E68;
  private final Handler ui = new Handler(Looper.getMainLooper());
  private final Runnable tick = new Runnable() { public void run() { paint(); ui.postDelayed(this, 2000); } };
  private String shown = "";

  @Override protected void onCreate(Bundle b) { super.onCreate(b); getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR); getWindow().setStatusBarColor(0xFFF6F5F2); if (b == null) link(getIntent()); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); link(i); }
  @Override protected void onResume() { super.onResume(); shown = ""; ui.post(tick); }
  @Override protected void onPause() { super.onPause(); ui.removeCallbacks(tick); }

  /** הקישור מהגדרות האפליקציה של העסק מביא את הקוד. תמיד שואלים לפני שמחברים. */
  private void link(Intent i) {
    Uri u = i == null ? null : i.getData();
    if (u == null || !"viwa".equals(u.getScheme())) return;
    String k = u.isHierarchical() ? u.getQueryParameter("k") : null;
    if (k == null || !k.matches("[0-9a-f]{32,128}")) { new AlertDialog.Builder(this).setMessage("הקישור לא תקין. לוחצים שוב על \"חיבור\" בהגדרות של וי וילונות.").setPositiveButton("סגירה", null).show(); return; }
    new AlertDialog.Builder(this).setTitle("לחבר את הטלפון הזה?")
        .setMessage("שם השולח ותחילת כל הודעה בוואטסאפ עסקי יישלחו לסוכן של וי וילונות. מאשרים רק אם לחצת עכשיו על \"חיבור\" בהגדרות של וי וילונות.")
        .setNegativeButton("ביטול", null)
        .setPositiveButton("חיבור", (d, w) -> {
          Sender.prefs(this).edit().putString("token", k).remove("queue").remove("ok").putBoolean("bad", false).commit();
          Sender.schedule(this); Sender.add(this, "+", "", "");
          if (allowed()) NotificationListenerService.requestRebind(new ComponentName(this, Listener.class));
          shown = ""; paint();
        }).show();
  }

  private boolean allowed() {
    String s = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
    return s != null && s.contains(getPackageName() + "/");
  }

  private void paint() {
    SharedPreferences p = Sender.prefs(this);
    boolean linked = !p.getString("token", "").isEmpty(), access = allowed(), bad = p.getBoolean("bad", false);
    long ok = p.getLong("ok", 0); int wait = Sender.waiting(this);
    String key = linked + "" + access + bad + wait + ok / 60000 + System.currentTimeMillis() / 60000;
    if (key.equals(shown)) return; shown = key;

    LinearLayout v = new LinearLayout(this); v.setOrientation(LinearLayout.VERTICAL); v.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    int g = dp(20); v.setPadding(g, dp(28), g, g);
    text(v, "סוכן וואטסאפ", 28, INK, true);
    text(v, "מזכיר לך מי כתב לוואטסאפ של וי וילונות ועוד לא קיבל תשובה.", 17, MUTED, false);
    boolean live = linked && access && !bad && ok > 0;
    text(v, live ? "הכול מחובר ועובד" : bad ? "החיבור לא תקף. מחברים שוב מההגדרות של וי וילונות" : "עוד לא הכול מחובר", 20, live ? GREEN : RED, true);
    if (ok > 0) text(v, "דיווח אחרון: " + ago(ok), 16, MUTED, false);
    if (wait > 0) text(v, "מחכים לקליטה: " + wait, 16, MUTED, false);

    step(v, linked && !bad, "1. חיבור לעסק", linked ? "הטלפון מחובר לוי וילונות." : "פותחים את וי וילונות, נכנסים להגדרות, ובכרטיס הוואטסאפ לוחצים \"חיבור\".");
    step(v, access, "2. גישה להתראות", access ? "יש גישה. האפליקציה מסתכלת רק על וואטסאפ עסקי." : "בלי זה אי אפשר לדעת מי כתב.");
    if (!access) {
      button(v, "לאשר גישה להתראות", () -> open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
      text(v, "הטלפון כותב שההגדרה מוגבלת? לוחצים על הכפתור הבא, אחר כך על שלוש הנקודות למעלה, ובוחרים \"אישור הגדרות מוגבלות\". ואז חוזרים לכאן.", 16, MUTED, false);
      button(v, "פרטי האפליקציה", () -> open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
    }
    if (linked) button(v, "לנתק את הטלפון הזה", () -> new AlertDialog.Builder(this).setMessage("לנתק? הסוכן יפסיק לקבל הודעות מהטלפון הזה.").setNegativeButton("ביטול", null)
        .setPositiveButton("ניתוק", (d, w) -> { Sender.prefs(this).edit().clear().commit(); shown = ""; paint(); }).show());
    text(v, "האפליקציה רק קוראת. היא לא שולחת הודעות, ולא קוראת קבוצות או אפליקציות אחרות.", 16, MUTED, false);
    ScrollView s = new ScrollView(this); s.setBackgroundColor(0xFFF6F5F2); s.setFillViewport(true); s.addView(v); setContentView(s);
  }

  private static String ago(long at) {
    long m = Math.max(0, (System.currentTimeMillis() - at) / 60000);
    return m < 1 ? "עכשיו" : m == 1 ? "לפני דקה" : m < 60 ? "לפני " + m + " דקות" : m < 120 ? "לפני שעה" : m < 1440 ? "לפני " + m / 60 + " שעות" : m < 2880 ? "אתמול" : "לפני " + m / 1440 + " ימים";
  }

  private void open(Intent i) { try { startActivity(i); } catch (RuntimeException e) { startActivity(new Intent(Settings.ACTION_SETTINGS)); } }
  private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

  private TextView text(LinearLayout v, String s, int size, int color, boolean bold) {
    TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); t.setTextDirection(View.TEXT_DIRECTION_RTL); t.setLineSpacing(0, 1.15f);
    if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
    LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.bottomMargin = dp(10); v.addView(t, l); return t;
  }
  private void step(LinearLayout v, boolean done, String title, String sub) {
    LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(16), dp(14), dp(16), dp(4));
    GradientDrawable d = new GradientDrawable(); d.setColor(Color.WHITE); d.setCornerRadius(dp(16)); c.setBackground(d);
    text(c, title + (done ? "  ✓" : ""), 19, done ? GREEN : INK, true); text(c, sub, 16, MUTED, false);
    LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.topMargin = dp(6); l.bottomMargin = dp(10); v.addView(c, l);
  }
  private void button(LinearLayout v, String s, Runnable r) {
    Button b = new Button(this); b.setText(s); b.setTextSize(17); b.setTextColor(Color.WHITE); b.setAllCaps(false); b.setTypeface(Typeface.DEFAULT_BOLD); b.setMinHeight(dp(52));
    GradientDrawable d = new GradientDrawable(); d.setColor(GOLD); d.setCornerRadius(dp(26)); b.setBackground(d); b.setOnClickListener(x -> r.run());
    LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.bottomMargin = dp(12); v.addView(b, l);
  }
}
