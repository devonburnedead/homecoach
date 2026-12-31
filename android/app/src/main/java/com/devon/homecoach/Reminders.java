package com.devon.homecoach;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Calendar;

// The coach's reminders, done natively so each one pops up on screen, shows the mascot big,
// and plays the coach's own voice line (res/raw/v_<mood>_<lang>.ogg) instead of a beep.
// The page sends the whole plan; it is kept in SharedPreferences so it survives restarts and reboots.
// Quiet hours (8:00 PM - 8:00 AM) are strictly enforced both when scheduling and when firing.
public class Reminders {
    static final String[] MOODS = {"gentle", "firm", "angry", "sad"};
    static final String[] LANGS = {"en", "hi"};
    static final int QUIET_START_HOUR = 20; // Strict cutoff: no notifications at or after 8:00 PM
    static final int QUIET_END_HOUR = 8;    // Earliest allowed reminder: 8:00 AM
    static final int TEST_ID = 999;

    static boolean isQuietTime(long millis) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(millis);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminders", Context.MODE_PRIVATE); }

    static JSONArray load(Context c) {
        try { return new JSONArray(prefs(c).getString("items", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static void replaceAll(Context c, JSONArray items) {
        JSONArray old = load(c);
        for (int i = 0; i < old.length(); i++) {
            JSONObject o = old.optJSONObject(i);
            if (o != null) cancel(c, o.optInt("id"));
        }
        JSONArray allowed = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            int id = it.optInt("id");
            long at = it.optLong("at");
            if (id != TEST_ID && isQuietTime(at)) continue;
            allowed.put(it);
        }
        prefs(c).edit().putString("items", allowed.toString()).apply();
        armAll(c);
    }

    // Sets an alarm for every reminder still in the future (also called after a reboot or app update).
    static void armAll(Context c) {
        JSONArray items = load(c);
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            int id = it.optInt("id");
            long at = it.optLong("at");
            if (at > now && (id == TEST_ID || !isQuietTime(at))) arm(c, id, at);
        }
    }

    static PendingIntent alarmIntent(Context c, int id) {
        Intent i = new Intent(c, Fire.class).putExtra("id", id);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void arm(Context c, int id, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(c, id);
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void cancel(Context c, int id) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(alarmIntent(c, id));
    }

    // One channel per mood and language, because on Android the sound belongs to the channel.
    // High importance makes the reminder pop up over whatever is on screen.
    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        for (String old : new String[]{"coach_gentle", "coach_firm", "coach_angry", "coach_sad"}) nm.deleteNotificationChannel(old);
        AudioAttributes aa = new AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).setUsage(AudioAttributes.USAGE_NOTIFICATION).build();
        for (String m : MOODS) for (String l : LANGS) {
            String id = "voice_" + m + "_" + l;
            if (nm.getNotificationChannel(id) != null) continue;
            String name = m.substring(0, 1).toUpperCase() + m.substring(1) + " coach (" + (l.equals("hi") ? "हिंदी" : "English") + ")";
            NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
            ch.setSound(Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/raw/v_" + m + "_" + l), aa);
            ch.enableVibration(true);
            ch.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }

    static void show(Context c, JSONObject it) {
        channels(c);
        int mood = Math.max(1, Math.min(5, it.optInt("mood", 1)));
        String ch = "voice_" + it.optString("ch", "gentle") + "_" + it.optString("lang", "en");
        Bitmap face = BitmapFactory.decodeResource(c.getResources(), c.getResources().getIdentifier("coach" + mood, "drawable", c.getPackageName()));
        Bitmap banner = BitmapFactory.decodeResource(c.getResources(), c.getResources().getIdentifier("banner" + mood, "drawable", c.getPackageName()));
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent tap = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.BigPictureStyle big = new NotificationCompat.BigPictureStyle()
            .bigPicture(banner).bigLargeIcon((Bitmap) null).setSummaryText(it.optString("body"));
        if (Build.VERSION.SDK_INT >= 31) big.showBigPictureWhenCollapsed(true);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, ch)
            .setSmallIcon(c.getResources().getIdentifier("ic_stat_coach", "drawable", c.getPackageName()))
            .setColor(0xff0a8f5a)
            .setContentTitle(it.optString("title"))
            .setContentText(it.optString("body"))
            .setLargeIcon(face)
            .setStyle(big)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(tap);
        try { NotificationManagerCompat.from(c).notify(it.optInt("id"), b.build()); } catch (SecurityException e) { /* notifications switched off */ }
    }

    public static class Fire extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent intent) {
            int id = intent.getIntExtra("id", -1);
            if (id != TEST_ID && isQuietTime(System.currentTimeMillis())) return;
            JSONArray items = load(c);
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i);
                if (it != null && it.optInt("id") == id) { show(c, it); return; }
            }
        }
    }

    // Alarms are wiped by a reboot, an app update or a clock change: set them again.
    public static class Restore extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent intent) { armAll(c); }
    }
}
