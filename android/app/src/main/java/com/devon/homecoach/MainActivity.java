package com.devon.homecoach;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Verify OTA health BEFORE Capacitor Bridge reads persisted serverBasePath
        OtaUpdater.verifyBootHealth(this);
        registerPlugin(CoachPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Phone Back goes to the page first (it ends a workout or returns home); the app closes only from home.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge().getWebView();
                wv.evaluateJavascript("!!(window.onBack&&window.onBack())", handled -> {
                    if ("true".equals(handled)) return;
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                });
            }
        });
        // Check for pushed web/exercise OTA updates shortly after launch without blocking UI startup
        new Handler(Looper.getMainLooper()).postDelayed(
            () -> OtaUpdater.checkAndApply(this, getBridge(), true),
            1200L
        );
    }

    @Override
    public void onResume() {
        super.onResume();
        OtaUpdater.checkAndApply(this, getBridge(), false);
    }
}
