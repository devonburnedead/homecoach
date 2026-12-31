package com.devon.homecoach;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSObject;
import com.getcapacitor.plugin.WebView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Iterator;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

/**
 * Offline-first, SHA-256 verified incremental OTA updater for HomeCoach.
 * Fetches ota-manifest.json from GitHub Pages, reuses unchanged files locally from the
 * active bundle or APK assets, downloads only changed files, atomically swaps Capacitor's
 * serverBasePath, and auto-rolls back if a new bundle ever fails to signal otaReady().
 */
public final class OtaUpdater {
    private static final String TAG = "HomeCoachOTA";
    public static final String BASE_URL = "https://devonburnedead.github.io/homecoach/";
    public static final String MANIFEST_URL = BASE_URL + "ota-manifest.json";
    public static final String DEFAULT_APK_URL =
        "https://github.com/devonburnedead/homecoach/releases/latest/download/homecoach.apk";

    private static final String PREFS = "HomeCoachOta";
    private static final String KEY_APK_VERSION_CODE = "apk_version_code";
    private static final String KEY_ACTIVE_VERSION = "active_version";
    private static final String KEY_ACTIVE_PATH = "active_path";
    private static final String KEY_LAST_GOOD_PATH = "last_good_path";
    private static final String KEY_PENDING_BOOT = "pending_boot";
    private static final String KEY_BOOT_ATTEMPTS = "boot_attempts";
    private static final String KEY_PENDING_SWITCH_PATH = "pending_switch_path";
    private static final String KEY_NATIVE_UPDATE = "native_update";
    private static final String KEY_REMOTE_APK_URL = "remote_apk_url";
    private static final String KEY_LAST_ERROR = "last_error";

    private static final long MIN_CHECK_INTERVAL_MS = 30_000L;
    private static final ExecutorService EXEC = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean IN_FLIGHT = new AtomicBoolean(false);
    private static volatile long lastCheckMs = 0L;

    private OtaUpdater() {}

    public static long getApkVersionCode(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception e) {
            return 1L;
        }
    }

    /**
     * Runs before Bridge initialization in MainActivity.onCreate().
     * Guarantees zero-brick recovery: resets OTA on fresh APK install, validates index.html,
     * and rolls back any unconfirmed OTA bundle that failed twice to call otaReady().
     */
    public static void verifyBootHealth(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences cap = ctx.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);

        long currentApkVc = getApkVersionCode(ctx);
        long storedApkVc = p.getLong(KEY_APK_VERSION_CODE, -1L);
        if (storedApkVc != currentApkVc) {
            cap.edit().remove(WebView.CAP_SERVER_PATH).apply();
            p.edit()
                .putLong(KEY_APK_VERSION_CODE, currentApkVc)
                .remove(KEY_ACTIVE_VERSION)
                .remove(KEY_ACTIVE_PATH)
                .remove(KEY_LAST_GOOD_PATH)
                .remove(KEY_PENDING_BOOT)
                .putInt(KEY_BOOT_ATTEMPTS, 0)
                .remove(KEY_PENDING_SWITCH_PATH)
                .putBoolean(KEY_NATIVE_UPDATE, false)
                .apply();
            pruneOtaDirs(ctx, null, null);
            return;
        }

        String pending = p.getString(KEY_PENDING_BOOT, "");
        if (!pending.isEmpty()) {
            int attempts = p.getInt(KEY_BOOT_ATTEMPTS, 0) + 1;
            if (attempts >= 2) {
                Log.w(TAG, "OTA bundle failed health check twice; rolling back from " + pending);
                String lastGood = p.getString(KEY_LAST_GOOD_PATH, "");
                if (!lastGood.isEmpty() && isValidBundleDir(new File(lastGood))) {
                    cap.edit().putString(WebView.CAP_SERVER_PATH, lastGood).apply();
                } else {
                    cap.edit().remove(WebView.CAP_SERVER_PATH).apply();
                    lastGood = "";
                }
                p.edit()
                    .putString(KEY_ACTIVE_PATH, lastGood)
                    .remove(KEY_ACTIVE_VERSION)
                    .remove(KEY_PENDING_BOOT)
                    .putInt(KEY_BOOT_ATTEMPTS, 0)
                    .remove(KEY_PENDING_SWITCH_PATH)
                    .putString(KEY_LAST_ERROR, "Rolled back unhealthy OTA bundle")
                    .apply();
                deleteRecursive(new File(pending));
                return;
            } else {
                p.edit().putInt(KEY_BOOT_ATTEMPTS, attempts).apply();
            }
        }

        // Guard against missing/corrupt persisted serverBasePath
        String serverPath = cap.getString(WebView.CAP_SERVER_PATH, null);
        if (serverPath != null && !serverPath.isEmpty() && !isValidBundleDir(new File(serverPath))) {
            Log.w(TAG, "Persisted serverBasePath invalid; falling back to APK assets: " + serverPath);
            cap.edit().remove(WebView.CAP_SERVER_PATH).apply();
            p.edit().remove(KEY_ACTIVE_PATH).remove(KEY_ACTIVE_VERSION).remove(KEY_PENDING_BOOT).apply();
        }
    }

    public static void markBootHealthy(Context ctx, Bridge bridge) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String basePath = bridge != null ? bridge.getServerBasePath() : "";
        String otaRoot = getOtaRoot(ctx).getAbsolutePath();
        String goodPath = (basePath != null && basePath.startsWith(otaRoot) && isValidBundleDir(new File(basePath)))
            ? basePath
            : "";
        p.edit()
            .remove(KEY_PENDING_BOOT)
            .putInt(KEY_BOOT_ATTEMPTS, 0)
            .putString(KEY_LAST_GOOD_PATH, goodPath)
            .remove(KEY_LAST_ERROR)
            .apply();
    }

    public static JSObject getStatus(Context ctx, Bridge bridge) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject o = new JSObject();
        o.put("version", readLocalVersion(ctx, bridge));
        o.put("apkVersionCode", getApkVersionCode(ctx));
        o.put("nativeUpdateAvailable", p.getBoolean(KEY_NATIVE_UPDATE, false));
        o.put("apkUrl", p.getString(KEY_REMOTE_APK_URL, DEFAULT_APK_URL));
        o.put("pendingSwitch", !p.getString(KEY_PENDING_SWITCH_PATH, "").isEmpty());
        o.put("activePath", bridge != null ? bridge.getServerBasePath() : "");
        return o;
    }

    public static boolean applyPendingSwitch(Context ctx, Bridge bridge) {
        if (bridge == null) return false;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String path = p.getString(KEY_PENDING_SWITCH_PATH, "");
        if (path.isEmpty() || !isValidBundleDir(new File(path))) return false;
        p.edit().remove(KEY_PENDING_SWITCH_PATH).apply();
        new Handler(Looper.getMainLooper()).post(() -> bridge.setServerBasePath(path));
        return true;
    }

    public static void checkAndApply(Context ctx, Bridge bridge, boolean force) {
        if (ctx == null || bridge == null) return;
        long now = System.currentTimeMillis();
        if (!force && (now - lastCheckMs) < MIN_CHECK_INTERVAL_MS) return;
        if (!IN_FLIGHT.compareAndSet(false, true)) return;
        lastCheckMs = now;

        final Context appCtx = ctx.getApplicationContext();
        EXEC.execute(() -> {
            try {
                runSync(appCtx, bridge);
            } catch (Exception e) {
                Log.w(TAG, "OTA check skipped/failed: " + e.getMessage());
                appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putString(KEY_LAST_ERROR, String.valueOf(e.getMessage())).apply();
            } finally {
                IN_FLIGHT.set(false);
            }
        });
    }

    private static void runSync(Context ctx, Bridge bridge) throws Exception {
        String manifestText = httpGetString(MANIFEST_URL + "?t=" + System.currentTimeMillis(), 6000, 12000);
        JSONObject remote = new JSONObject(manifestText);
        String remoteVersion = remote.optString("version", "").trim();
        JSONObject remoteFiles = remote.optJSONObject("files");
        if (remoteVersion.isEmpty() || remoteFiles == null || !remoteFiles.has("index.html")) {
            throw new IOException("Invalid ota-manifest.json");
        }

        long remoteNativeVc = remote.optLong("nativeVersionCode", 0L);
        String apkUrl = remote.optString("apkUrl", DEFAULT_APK_URL);
        if (!apkUrl.startsWith("https://")) apkUrl = DEFAULT_APK_URL;
        boolean nativeUpdate = remoteNativeVc > getApkVersionCode(ctx);

        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        p.edit()
            .putBoolean(KEY_NATIVE_UPDATE, nativeUpdate)
            .putString(KEY_REMOTE_APK_URL, apkUrl)
            .apply();

        if (nativeUpdate) {
            final String finalUrl = apkUrl;
            new Handler(Looper.getMainLooper()).post(() -> {
                if (bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('hc-native-update',{detail:{url:"
                            + JSONObject.quote(finalUrl) + "}}));",
                        null
                    );
                }
            });
        }

        String localVersion = readLocalVersion(ctx, bridge);
        if (remoteVersion.equals(localVersion)) {
            return;
        }

        String shortHash = remoteVersion.replaceAll("[^a-zA-Z0-9_-]", "");
        if (shortHash.length() > 16) shortHash = shortHash.substring(0, 16);
        if (shortHash.isEmpty()) throw new IOException("Empty remote version hash");

        File otaRoot = getOtaRoot(ctx);
        if (!otaRoot.exists() && !otaRoot.mkdirs()) {
            throw new IOException("Cannot create OTA dir");
        }

        File stageDir = new File(otaRoot, "stage-" + shortHash + "-" + System.currentTimeMillis());
        if (!stageDir.mkdirs()) throw new IOException("Cannot create staging dir");

        File currentOtaDir = getCurrentOtaDir(ctx, bridge);
        int downloaded = 0;
        int reused = 0;
        try {
            Iterator<String> it = remoteFiles.keys();
            while (it.hasNext()) {
                String relPath = it.next();
                if (!isSafeRelativePath(relPath)) {
                    throw new IOException("Unsafe path in manifest: " + relPath);
                }
                JSONObject meta = remoteFiles.getJSONObject(relPath);
                String expectedSha = meta.optString("sha256", "").trim();
                if (expectedSha.length() != 64) {
                    throw new IOException("Invalid sha256 for " + relPath);
                }

                File dst = new File(stageDir, relPath);
                File parent = dst.getParentFile();
                if (parent != null && !parent.exists() && !parent.mkdirs()) {
                    throw new IOException("Cannot create parent dir for " + relPath);
                }

                // 1) Reuse from active OTA dir if hash matches
                if (currentOtaDir != null && copyIfHashMatches(new File(currentOtaDir, relPath), dst, expectedSha)) {
                    reused++;
                    continue;
                }
                // 2) Reuse from bundled APK assets/public if hash matches
                if (copyAssetIfHashMatches(ctx, "public/" + relPath, dst, expectedSha)) {
                    reused++;
                    continue;
                }
                // 3) Download from GitHub Pages with SHA-256 verification
                String fileUrl = BASE_URL + encodeUrlPath(relPath) + "?v=" + expectedSha.substring(0, 8);
                downloadAndVerify(fileUrl, dst, expectedSha);
                downloaded++;
            }

            // Persist manifest inside staged bundle
            try (FileOutputStream fos = new FileOutputStream(new File(stageDir, "ota-manifest.json"))) {
                fos.write(manifestText.getBytes(StandardCharsets.UTF_8));
            }
            if (!isValidBundleDir(stageDir)) {
                throw new IOException("Staged bundle missing valid index.html");
            }

            File bundleDir = new File(otaRoot, "bundle-" + shortHash);
            if (bundleDir.exists()) deleteRecursive(bundleDir);
            if (!stageDir.renameTo(bundleDir)) {
                throw new IOException("Failed to promote staging dir to " + bundleDir.getName());
            }

            String bundlePath = bundleDir.getAbsolutePath();
            SharedPreferences cap = ctx.getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
            cap.edit().putString(WebView.CAP_SERVER_PATH, bundlePath).apply();

            String lastGood = p.getString(KEY_LAST_GOOD_PATH, "");
            p.edit()
                .putString(KEY_ACTIVE_VERSION, remoteVersion)
                .putString(KEY_ACTIVE_PATH, bundlePath)
                .putString(KEY_PENDING_BOOT, bundlePath)
                .putInt(KEY_BOOT_ATTEMPTS, 0)
                .putString(KEY_PENDING_SWITCH_PATH, bundlePath)
                .remove(KEY_LAST_ERROR)
                .apply();

            pruneOtaDirs(ctx, bundlePath, lastGood);
            Log.i(TAG, "OTA ready v=" + remoteVersion + " (downloaded=" + downloaded + ", reused=" + reused + ")");

            // Apply immediately if user is not mid-workout; otherwise queue for when they return home
            new Handler(Looper.getMainLooper()).post(() -> {
                if (bridge.getWebView() == null) return;
                bridge.getWebView().evaluateJavascript("!!window.__hcInWorkout", val -> {
                    if ("true".equals(val)) {
                        bridge.getWebView().evaluateJavascript("window.__hcOtaPending=true;", null);
                    } else {
                        p.edit().remove(KEY_PENDING_SWITCH_PATH).apply();
                        bridge.setServerBasePath(bundlePath);
                    }
                });
            });
        } catch (Exception e) {
            deleteRecursive(stageDir);
            throw e;
        }
    }

    private static File getOtaRoot(Context ctx) {
        return new File(ctx.getFilesDir(), "ota");
    }

    private static File getCurrentOtaDir(Context ctx, Bridge bridge) {
        String basePath = bridge != null ? bridge.getServerBasePath() : null;
        if (basePath == null || basePath.isEmpty()) return null;
        String otaRoot = getOtaRoot(ctx).getAbsolutePath();
        if (!basePath.startsWith(otaRoot)) return null;
        File dir = new File(basePath);
        return dir.isDirectory() ? dir : null;
    }

    private static String readLocalVersion(Context ctx, Bridge bridge) {
        try {
            File curDir = getCurrentOtaDir(ctx, bridge);
            if (curDir != null) {
                File mf = new File(curDir, "ota-manifest.json");
                if (mf.isFile()) {
                    String s = readFileToString(mf);
                    return new JSONObject(s).optString("version", "");
                }
            }
            try (InputStream is = ctx.getAssets().open("public/ota-manifest.json")) {
                String s = readStreamToString(is);
                return new JSONObject(s).optString("version", "");
            }
        } catch (Exception e) {
            return "";
        }
    }

    private static boolean isValidBundleDir(File dir) {
        if (dir == null || !dir.isDirectory()) return false;
        File idx = new File(dir, "index.html");
        return idx.isFile() && idx.length() > 100;
    }

    public static boolean isSafeRelativePath(String rel) {
        if (rel == null || rel.isEmpty()) return false;
        if (rel.startsWith("/") || rel.contains("\\") || rel.contains("\0")) return false;
        for (String seg : rel.split("/")) {
            if (seg.isEmpty() || ".".equals(seg) || "..".equals(seg)) return false;
        }
        return true;
    }

    private static String encodeUrlPath(String rel) throws IOException {
        String[] parts = rel.split("/");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append('/');
            sb.append(URLEncoder.encode(parts[i], "UTF-8").replace("+", "%20"));
        }
        return sb.toString();
    }

    private static boolean copyIfHashMatches(File src, File dst, String expectedSha) {
        if (!src.isFile()) return false;
        try (InputStream is = new FileInputStream(src)) {
            return copyStreamAndVerify(is, dst, expectedSha);
        } catch (Exception e) {
            dst.delete();
            return false;
        }
    }

    private static boolean copyAssetIfHashMatches(Context ctx, String assetPath, File dst, String expectedSha) {
        try (InputStream is = ctx.getAssets().open(assetPath)) {
            return copyStreamAndVerify(is, dst, expectedSha);
        } catch (Exception e) {
            dst.delete();
            return false;
        }
    }

    private static boolean copyStreamAndVerify(InputStream is, File dst, String expectedSha) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[16384];
        try (FileOutputStream fos = new FileOutputStream(dst)) {
            int n;
            while ((n = is.read(buf)) != -1) {
                md.update(buf, 0, n);
                fos.write(buf, 0, n);
            }
        }
        String actual = toHex(md.digest());
        if (!actual.equalsIgnoreCase(expectedSha)) {
            dst.delete();
            return false;
        }
        return true;
    }

    private static void downloadAndVerify(String urlStr, File dst, String expectedSha) throws Exception {
        Exception lastErr = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(25000);
                conn.setRequestProperty("Cache-Control", "no-cache");
                conn.setInstanceFollowRedirects(true);
                int code = conn.getResponseCode();
                if (code != 200) throw new IOException("HTTP " + code + " for " + urlStr);
                try (InputStream is = conn.getInputStream()) {
                    if (copyStreamAndVerify(is, dst, expectedSha)) return;
                    throw new IOException("SHA-256 mismatch for " + urlStr);
                }
            } catch (Exception e) {
                lastErr = e;
                dst.delete();
                if (attempt == 0) {
                    try { Thread.sleep(500); } catch (InterruptedException ignored) {}
                }
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        throw lastErr != null ? lastErr : new IOException("Download failed: " + urlStr);
    }

    private static String httpGetString(String urlStr, int connectMs, int readMs) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        try {
            conn.setConnectTimeout(connectMs);
            conn.setReadTimeout(readMs);
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setInstanceFollowRedirects(true);
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code);
            try (InputStream is = conn.getInputStream()) {
                return readStreamToString(is);
            }
        } finally {
            conn.disconnect();
        }
    }

    private static String readFileToString(File f) throws IOException {
        try (InputStream is = new FileInputStream(f)) {
            return readStreamToString(is);
        }
    }

    private static String readStreamToString(InputStream is) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
        return bos.toString(StandardCharsets.UTF_8.name());
    }

    private static String toHex(byte[] bytes) {
        char[] hex = "0123456789abcdef".toCharArray();
        char[] out = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xFF;
            out[i * 2] = hex[v >>> 4];
            out[i * 2 + 1] = hex[v & 0x0F];
        }
        return new String(out);
    }

    private static void pruneOtaDirs(Context ctx, String keep1, String keep2) {
        File root = getOtaRoot(ctx);
        File[] children = root.listFiles();
        if (children == null) return;
        for (File f : children) {
            String p = f.getAbsolutePath();
            if (p.equals(keep1) || p.equals(keep2)) continue;
            deleteRecursive(f);
        }
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) {
                for (File k : kids) deleteRecursive(k);
            }
        }
        f.delete();
    }
}
