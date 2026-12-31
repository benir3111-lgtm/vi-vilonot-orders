package il.co.vivilonot.wa;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** תור קטן: שורה אחת לכל איש קשר. מה שלא נשלח כי אין קליטה, נשלח לבד כשהיא חוזרת. */
final class Sender {
  static final ExecutorService POOL = Executors.newSingleThreadExecutor();
  static final int RETRY = 1, PULSE = 2;

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("wa", Context.MODE_PRIVATE); }

  static void add(Context ctx, String op, String who, String text) {
    Context c = ctx.getApplicationContext();
    if (prefs(c).getString("token", "").isEmpty()) return;
    synchronized (Sender.class) {
      try {
        JSONObject q = queue(c);
        q.remove(who); // האחרון תמיד בסוף התור
        if (q.length() < 200) q.put(who, op + (text.length() > 400 ? text.substring(0, 400) : text));
        save(c, q);
      } catch (JSONException ignored) { }
    }
    POOL.execute(() -> { if (!drain(c)) retry(c); });
  }

  /** מחזיר false אם צריך לנסות שוב מאוחר יותר. */
  static boolean drain(Context c) {
    while (true) {
      String token = prefs(c).getString("token", ""), who, v;
      if (token.isEmpty()) return true;
      synchronized (Sender.class) {
        JSONObject q = queue(c);
        if (q.length() == 0) return true;
        who = q.keys().next(); v = q.optString(who);
      }
      int r = post(c, token + " " + v.charAt(0) + "\n" + who + "\n" + v.substring(1));
      if (r < 0) return false;
      synchronized (Sender.class) {
        JSONObject q = queue(c);
        if (v.equals(q.optString(who))) { q.remove(who); save(c, q); }
      }
      SharedPreferences.Editor e = prefs(c).edit().putBoolean("bad", r == 0);
      if (r == 1) e.putLong("ok", System.currentTimeMillis());
      e.apply();
    }
  }

  /** 1 התקבל, 0 נדחה (הקוד לא תקף), ‎-1 אין קשר. */
  private static int post(Context c, String body) {
    HttpURLConnection h = null;
    try {
      String[] s = server(c);
      h = (HttpURLConnection) new URL(s[0] + "/rest/v1/rpc/wa_note").openConnection();
      h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setDoOutput(true);
      h.setRequestProperty("Content-Type", "text/plain"); h.setRequestProperty("apikey", s[1]);
      try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
      int code = h.getResponseCode();
      if (code >= 500 || code == 429 || code == 408) return -1;
      if (code != 200) return 0;
      try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) { return "true".equals(String.valueOf(r.readLine()).trim()) ? 1 : 0; }
    } catch (Exception e) { return -1; } finally { if (h != null) h.disconnect(); }
  }

  private static String[] server(Context c) throws java.io.IOException { // הכתובת קבועה בתוך האפליקציה, קישור מבחוץ לא יכול לשנות אותה
    try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getAssets().open("server.txt"), StandardCharsets.UTF_8))) { return new String[] { r.readLine().trim(), r.readLine().trim() }; }
  }

  private static JSONObject queue(Context c) { try { return new JSONObject(prefs(c).getString("queue", "{}")); } catch (JSONException e) { return new JSONObject(); } }
  private static void save(Context c, JSONObject q) { prefs(c).edit().putString("queue", q.toString()).commit(); }
  static int waiting(Context c) { synchronized (Sender.class) { return queue(c).length(); } }

  static void retry(Context c) {
    c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(RETRY, new ComponentName(c, Retry.class))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
  }

  /** פעם ב-6 שעות מדווחים שהחיבור חי, גם אם לא הגיעה אף הודעה. */
  static void schedule(Context c) {
    JobScheduler j = c.getSystemService(JobScheduler.class);
    if (j.getPendingJob(PULSE) == null) j.schedule(new JobInfo.Builder(PULSE, new ComponentName(c, Retry.class))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(6 * 3600_000L).setPersisted(true).build());
  }

  private Sender() { }
}
