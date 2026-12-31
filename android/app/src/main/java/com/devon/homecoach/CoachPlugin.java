package com.devon.homecoach;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Native bridge helpers: notification settings, battery exemption, exact reminders, and OTA auto-updates.
@CapacitorPlugin(name = "Coach")
public class CoachPlugin extends Plugin {
    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void batteryFree(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        JSObject r = new JSObject();
        r.put("free", pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        call.resolve(r);
    }

    @PluginMethod
    public void askBatteryFree(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            // Some phones block this screen: fall back to the battery settings list.
            getContext().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    // Replaces every scheduled reminder with this plan: {items:[{id, at (ms), title, body, mood 1-5, ch, lang}]}.
    @PluginMethod
    public void schedule(PluginCall call) {
        try {
            JSArray items = call.getArray("items", new JSArray());
            Reminders.channels(getContext());
            Reminders.replaceAll(getContext(), items);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    // Confirms the currently loaded OTA bundle rendered cleanly so rollback guard marks it healthy.
    @PluginMethod
    public void otaReady(PluginCall call) {
        OtaUpdater.markBootHealthy(getContext(), getBridge());
        call.resolve(OtaUpdater.getStatus(getContext(), getBridge()));
    }

    // Triggers a background check and returns current OTA / native update status.
    @PluginMethod
    public void checkOta(PluginCall call) {
        OtaUpdater.checkAndApply(getContext(), getBridge(), true);
        call.resolve(OtaUpdater.getStatus(getContext(), getBridge()));
    }

    // Applies a downloaded OTA bundle that waited for an active workout to finish.
    @PluginMethod
    public void applyPendingOta(PluginCall call) {
        JSObject r = new JSObject();
        r.put("applied", OtaUpdater.applyPendingSwitch(getContext(), getBridge()));
        call.resolve(r);
    }

    // Opens the latest GitHub Release APK URL when a native Java update is available.
    @PluginMethod
    public void openApkUpdate(PluginCall call) {
        String url = call.getString("url", OtaUpdater.DEFAULT_APK_URL);
        if (url == null || !url.startsWith("https://")) url = OtaUpdater.DEFAULT_APK_URL;
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }
}
