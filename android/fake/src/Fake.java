package com.whatsapp.w4b;

import android.app.*;
import android.content.Intent;
import android.os.Bundle;
import java.util.*;

public class Fake extends Activity {
  static final Map<String, List<String[]>> CHATS = new HashMap<>();
  @Override protected void onCreate(Bundle b) { super.onCreate(b); go(getIntent()); }
  @Override protected void onNewIntent(Intent i) { go(i); }
  void go(Intent i) {
    String mode = i.getStringExtra("mode"), who = i.getStringExtra("who"), text = i.getStringExtra("text");
    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel("c", "c", NotificationManager.IMPORTANCE_DEFAULT));
    Notification.Builder n = new Notification.Builder(this, "c").setSmallIcon(android.R.drawable.ic_dialog_email).setGroup("g");
    if ("cancel".equals(mode)) { nm.cancel(who, 1); CHATS.remove(who); return; }
    if ("summary".equals(mode)) { nm.notify("sum", 2, n.setGroupSummary(true).setContentTitle("WhatsApp Business").setContentText("3 messages from 2 chats").build()); return; }
    if ("call".equals(mode)) { nm.notify("call", 3, n.setCategory(Notification.CATEGORY_CALL).setContentTitle(who).setContentText("incoming").build()); return; }
    List<String[]> m = CHATS.computeIfAbsent(who, k -> new ArrayList<>()); m.add(new String[] { text, "reply".equals(mode) ? null : who });
    Notification.MessagingStyle s = new Notification.MessagingStyle(new Person.Builder().setName("me").build());
    if ("group".equals(mode)) s.setConversationTitle(who).setGroupConversation(true);
    for (String[] x : m) s.addMessage(x[0], System.currentTimeMillis(), x[1] == null ? null : new Person.Builder().setName(x[1]).build());
    nm.notify(who, 1, n.setStyle(s).setContentTitle(who).setContentText(text).build());
  }
}
