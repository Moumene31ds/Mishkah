package app.mishkah.spiritual;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.UiModeManager;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.content.pm.Signature;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.service.quicksettings.TileService;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.os.LocaleListCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final int LIVE_NOTIFICATION_ID = MishkahAlarmReceiver.LIVE_NOTIFICATION_ID;
    private static final int ALARM_REQUEST_BASE = 8800;
    private static final int MAX_OTA_ZIP_ENTRIES = 2000;
    private static final long MAX_OTA_EXTRACTED_BYTES = 50L * 1024L * 1024L;

    static final String DND_PREFS_NAME = "mishkah_dnd_state";
    static final String KEY_DND_ACTIVE = "dnd_active";
    static final String KEY_PREVIOUS_DND_FILTER = "previous_interruption_filter";
    private static final String EXTRA_INTERNAL_TRUST_TOKEN = "app.mishkah.spiritual.EXTRA_INTERNAL_TRUST_TOKEN";
    private static final String KEY_INTERNAL_TRUST_SECRET = "internal_intent_trust_secret";

    private static volatile String cachedInternalTrustSecret = null;

    private static String getOrCreateInternalTrustSecret(Context context) {
        if (cachedInternalTrustSecret != null) return cachedInternalTrustSecret;
        synchronized (MainActivity.class) {
            if (cachedInternalTrustSecret != null) return cachedInternalTrustSecret;
            SharedPreferences prefs = context.getApplicationContext().getSharedPreferences(
                DND_PREFS_NAME,
                Context.MODE_PRIVATE
            );
            String existing = prefs.getString(KEY_INTERNAL_TRUST_SECRET, null);
            if (existing != null && existing.length() >= 32) {
                cachedInternalTrustSecret = existing;
                return existing;
            }
            byte[] bytes = new byte[24];
            new java.security.SecureRandom().nextBytes(bytes);
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format(Locale.US, "%02x", b & 0xff));
            }
            String generated = sb.toString();
            prefs.edit().putString(KEY_INTERNAL_TRUST_SECRET, generated).apply();
            cachedInternalTrustSecret = generated;
            return generated;
        }
    }

    static void markInternalTrustedIntent(Context context, Intent intent) {
        if (context == null || intent == null) return;
        try {
            intent.setPackage(context.getPackageName());
            intent.putExtra(EXTRA_INTERNAL_TRUST_TOKEN, getOrCreateInternalTrustSecret(context));
        } catch (Throwable ignored) {
            // Safe fallback
        }
    }

    static boolean isInternalTrustedIntent(Context context, Intent intent) {
        if (context == null || intent == null) return false;
        try {
            String supplied = intent.getStringExtra(EXTRA_INTERNAL_TRUST_TOKEN);
            if (supplied == null || supplied.isEmpty()) return false;
            String expected = getOrCreateInternalTrustSecret(context);
            return MessageDigest.isEqual(
                supplied.getBytes(StandardCharsets.UTF_8),
                expected.getBytes(StandardCharsets.UTF_8)
            );
        } catch (Throwable ignored) {
            return false;
        }
    }

    private volatile String pendingDeepLinkSheet = null;
    private volatile String pendingDeepLinkJson = null;
    private volatile boolean webBridgeReady = false;
    private volatile boolean lightStatusBarIcons = false;
    private volatile int previousInterruptionFilter = NotificationManager.INTERRUPTION_FILTER_ALL;
    private volatile float lastSafeTopDp = 0f;
    private volatile float lastSafeRightDp = 0f;
    private volatile float lastSafeBottomDp = 0f;
    private volatile float lastSafeLeftDp = 0f;

    private Object screenCaptureCallbackObj = null;
    private volatile QiblaSensorHandler qiblaSensorHandler = null;
    private ConnectivityManager.NetworkCallback networkCallback = null;
    private ActivityResultLauncher<Intent> ringtonePickerLauncher = null;
    private ActivityResultLauncher<Intent> googleSignInLauncher = null;
    private volatile String pendingGoogleAuthReqId = null;
    private volatile String lastGoogleWebClientId = null;
    private volatile Ringtone activePreviewRingtone = null;
    private final ExecutorService updateDownloadExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean updateDownloadInProgress = new AtomicBoolean(false);
    private final AtomicBoolean updateDownloadCancelled = new AtomicBoolean(false);
    private volatile String lastVerifiedApkSha256 = "";
    private volatile String stagedOtaDirPath = "";
    private volatile String stagedOtaVersion = "";
    private static final String OTA_PREFS_NAME = "mishkah_ota_prefs_v1";
    private static final int PARALLEL_APK_STREAMS = 6;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        supportRequestWindowFeature(Window.FEATURE_NO_TITLE);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.TRANSPARENT),
            SystemBarStyle.dark(Color.TRANSPARENT)
        );
        super.onCreate(savedInstanceState);
        applyActiveOtaBasePathIfHealthy();
        registerRingtonePickerLauncher();
        registerGoogleSignInLauncher();
        captureDeepLinkFromIntent(getIntent());
        configureDisplayCutoutAndWindow();
        configureMobileWebView();
        ensureLiveNotificationChannel();
        registerNetworkObserver();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureDeepLinkFromIntent(intent);
        if (webBridgeReady) {
            dispatchPendingDeepLinkToWeb();
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            registerScreenCaptureDetectionApi34();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        enforceTransparentSystemBars();
        if (qiblaSensorHandler != null && qiblaSensorHandler.isRequestedActive()) {
            qiblaSensorHandler.resumeListening();
        }
        Window window = getWindow();
        if (window != null) {
            ViewCompat.requestApplyInsets(window.getDecorView());
        }
    }

    @Override
    public void onPause() {
        QiblaSensorHandler qh = qiblaSensorHandler;
        if (qh != null) {
            qh.pauseListening();
        }
        Ringtone rt = activePreviewRingtone;
        if (rt != null) {
            try {
                if (rt.isPlaying()) rt.stop();
            } catch (Throwable ignored) {}
            activePreviewRingtone = null;
        }
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enforceTransparentSystemBars();
        }
    }

    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        enforceTransparentSystemBars();
        Window window = getWindow();
        if (window != null) {
            ViewCompat.requestApplyInsets(window.getDecorView());
        }
        dispatchFoldableMetricsToWeb();
    }

    @Override
    public void onStop() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            unregisterScreenCaptureDetectionApi34();
        }
        super.onStop();
    }

    @Override
    public void onDestroy() {
        updateDownloadCancelled.set(true);
        updateDownloadExecutor.shutdownNow();
        unregisterNetworkObserver();
        Ringtone rt = activePreviewRingtone;
        if (rt != null) {
            try {
                if (rt.isPlaying()) rt.stop();
            } catch (Throwable ignored) {}
            activePreviewRingtone = null;
        }
        QiblaSensorHandler qh = qiblaSensorHandler;
        if (qh != null) {
            qh.stop();
            qiblaSensorHandler = null;
        }
        super.onDestroy();
    }

    private void registerNetworkObserver() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return;
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return;
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(@NonNull Network network) {
                    dispatchNetworkStateToWeb(true);
                }

                @Override
                public void onLost(@NonNull Network network) {
                    dispatchNetworkStateToWeb(isNetworkCurrentlyOnline());
                }
            };
            cm.registerDefaultNetworkCallback(networkCallback);
        } catch (Throwable ignored) {
            // Safe fallback
        }
    }

    private void unregisterNetworkObserver() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || networkCallback == null) return;
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm != null) {
                cm.unregisterNetworkCallback(networkCallback);
            }
        } catch (Throwable ignored) {
            // Safe cleanup
        } finally {
            networkCallback = null;
        }
    }

    private boolean isNetworkCurrentlyOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Network active = cm.getActiveNetwork();
                if (active == null) return false;
                NetworkCapabilities caps = cm.getNetworkCapabilities(active);
                return caps != null && (
                    caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
                        || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
                );
            }
            return true;
        } catch (Throwable ignored) {
            return true;
        }
    }

    private void dispatchNetworkStateToWeb(final boolean online) {
        runOnUiThread(() -> {
            if (bridge == null) return;
            WebView webView = bridge.getWebView();
            if (webView != null) {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('mishkah-network-change',{detail:{online:"
                        + (online ? "true" : "false")
                        + "}}));",
                    null
                );
            }
        });
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private void registerScreenCaptureDetectionApi34() {
        try {
            if (screenCaptureCallbackObj == null) {
                screenCaptureCallbackObj = (ScreenCaptureCallback) () -> runOnUiThread(() -> {
                    if (bridge == null) return;
                    WebView webView = bridge.getWebView();
                    if (webView != null) {
                        webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('mishkah-screen-capture'));",
                            null
                        );
                    }
                });
            }
            registerScreenCaptureCallback(
                getMainExecutor(),
                (ScreenCaptureCallback) screenCaptureCallbackObj
            );
        } catch (Throwable ignored) {
            // Device policy or OS build may restrict screen capture callback
        }
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private void unregisterScreenCaptureDetectionApi34() {
        try {
            if (screenCaptureCallbackObj != null) {
                unregisterScreenCaptureCallback((ScreenCaptureCallback) screenCaptureCallbackObj);
            }
        } catch (Throwable ignored) {
            // Safe cleanup
        }
    }

    private void captureDeepLinkFromIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        try {
            JSONObject obj = new JSONObject();
            String sheet = data.getQueryParameter("sheet");
            if (sheet != null && !sheet.isEmpty() && !"none".equals(sheet)) {
                String cleanSheet = sheet.replaceAll("[^a-zA-Z0-9_-]", "");
                pendingDeepLinkSheet = cleanSheet;
                obj.put("sheet", cleanSheet);
            }
            String action = data.getQueryParameter("action");
            if (action != null && !action.isEmpty()) {
                obj.put("action", action.replaceAll("[^a-zA-Z0-9_-]", ""));
            }
            String prayer = data.getQueryParameter("prayer");
            if (prayer != null && !prayer.isEmpty()) {
                obj.put("prayer", prayer.replaceAll("[^a-zA-Z0-9_-]", ""));
            }
            String room = data.getQueryParameter("room");
            if (room != null && !room.isEmpty()) {
                obj.put("room", room.replaceAll("[^a-zA-Z0-9_-]", ""));
            }
            String athkar = data.getQueryParameter("athkar");
            if (athkar != null && !athkar.isEmpty()) {
                obj.put("athkar", athkar.replaceAll("[^a-zA-Z0-9_-]", ""));
            }
            String minutes = data.getQueryParameter("minutes");
            if (minutes != null && !minutes.isEmpty()) {
                try {
                    int mVal = Integer.parseInt(minutes.replaceAll("[^0-9]", ""));
                    if (mVal >= 1 && mVal <= 180) {
                        obj.put("minutes", mVal);
                    }
                } catch (NumberFormatException ignored) {
                    // Ignore invalid minutes
                }
            }
            String surah = data.getQueryParameter("surah");
            if (surah != null && !surah.isEmpty()) {
                try {
                    int sNum = Integer.parseInt(surah.replaceAll("[^0-9]", ""));
                    if (sNum >= 1 && sNum <= 114) {
                        obj.put("surah", sNum);
                    }
                } catch (NumberFormatException ignored) {
                    // Ignore invalid surah number
                }
            }
            if (obj.length() > 0) {
                pendingDeepLinkJson = obj.toString();
            }
        } catch (Throwable ignored) {
            // Safe fallback
        } finally {
            intent.setData(null);
        }
    }

    private void dispatchPendingDeepLinkToWeb() {
        final String json = pendingDeepLinkJson;
        final String sheet = pendingDeepLinkSheet;
        if ((json == null || json.isEmpty()) && (sheet == null || sheet.isEmpty())) return;
        if (bridge == null) return;
        WebView webView = bridge.getWebView();
        if (webView == null) return;
        pendingDeepLinkJson = null;
        pendingDeepLinkSheet = null;
        final String detailExpr =
            (json != null && !json.isEmpty())
                ? json
                : ("{sheet:" + JSONObject.quote(sheet) + "}");
        runOnUiThread(() ->
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('mishkah-native-deeplink',{detail:"
                    + detailExpr
                    + "}));",
                null
            )
        );
    }

    private void enforceTransparentSystemBars() {
        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }
        if (getActionBar() != null) {
            getActionBar().hide();
        }
        Window window = getWindow();
        if (window == null) return;

        WindowCompat.setDecorFitsSystemWindows(window, false);

        if (Build.VERSION.SDK_INT < 35) {
            applyLegacyTransparentBars(window);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams lp = window.getAttributes();
            if (lp.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS) {
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
                window.setAttributes(lp);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            if (lp.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) {
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
        }

        View decorView = window.getDecorView();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(lightStatusBarIcons);
            controller.setAppearanceLightNavigationBars(lightStatusBarIcons);
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }

    @SuppressWarnings("deprecation")
    private static void applyLegacyTransparentBars(Window window) {
        window.clearFlags(
            WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
                | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
        );
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
    }

    private void injectSafeAreaCssToWebView() {
        runOnUiThread(() -> {
            if (bridge == null) return;
            WebView webView = bridge.getWebView();
            if (webView == null) return;
            String script = String.format(
                Locale.US,
                "(function(){var s=document.documentElement.style;"
                    + "s.setProperty('--safe-area-inset-top','%.2fpx');"
                    + "s.setProperty('--safe-area-inset-right','%.2fpx');"
                    + "s.setProperty('--safe-area-inset-bottom','%.2fpx');"
                    + "s.setProperty('--safe-area-inset-left','%.2fpx');"
                    + "})();",
                lastSafeTopDp,
                lastSafeRightDp,
                lastSafeBottomDp,
                lastSafeLeftDp
            );
            webView.evaluateJavascript(script, null);
        });
    }

    private void configureDisplayCutoutAndWindow() {
        Window window = getWindow();
        if (window == null) return;

        enforceTransparentSystemBars();

        View decorView = window.getDecorView();
        decorView.setPadding(0, 0, 0, 0);
        decorView.setBackgroundColor(Color.parseColor("#05070e"));

        ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, insets) -> {
            Insets bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());

            int softInputMode = window.getAttributes().softInputMode
                & WindowManager.LayoutParams.SOFT_INPUT_MASK_ADJUST;
            boolean keyboardOverlaysWebView =
                softInputMode == WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING;
            boolean keyboardVisible =
                !keyboardOverlaysWebView && insets.isVisible(WindowInsetsCompat.Type.ime());

            v.setPadding(0, 0, 0, keyboardVisible ? ime.bottom : 0);

            float density = getResources().getDisplayMetrics().density;
            if (density <= 0f) density = 1f;
            lastSafeTopDp = bars.top / density;
            lastSafeRightDp = bars.right / density;
            lastSafeBottomDp = keyboardVisible
                ? Math.max(0f, bars.bottom - ime.bottom) / density
                : bars.bottom / density;
            lastSafeLeftDp = bars.left / density;

            injectSafeAreaCssToWebView();

            WindowInsetsCompat.Builder builder = new WindowInsetsCompat.Builder(insets).setInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(),
                Insets.of(0, 0, 0, 0)
            );
            if (keyboardOverlaysWebView) {
                builder.setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                    .setVisible(WindowInsetsCompat.Type.ime(), false);
            }
            return builder.build();
        });

        ViewCompat.requestApplyInsets(decorView);
    }

    private void configureMobileWebView() {
        if (bridge == null) return;
        WebView webView = bridge.getWebView();
        if (webView == null) return;

        webView.setFitsSystemWindows(false);
        webView.setBackgroundColor(Color.parseColor("#05070e"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }

        WebSettings settings = webView.getSettings();
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);

        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setGeolocationEnabled(false);
        settings.setSaveFormData(false);

        webView.addJavascriptInterface(new MishkahSecurityBridge(), "MishkahNativeSecurity");
        webView.addJavascriptInterface(new MishkahOSBridge(), "MishkahNativeOS");
    }

    private void ensureLiveNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        // Remove legacy duplicate channel; MishkahAlarmReceiver owns the canonical live channel
        try {
            nm.deleteNotificationChannel("mishkah_live_prayer_v1");
        } catch (Throwable ignored) {}
    }

    private boolean isBiometricAvailableNative() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            BiometricManager bm = getSystemService(BiometricManager.class);
            if (bm == null) return false;
            int status = bm.canAuthenticate(
                BiometricManager.Authenticators.BIOMETRIC_STRONG
                    | BiometricManager.Authenticators.BIOMETRIC_WEAK
                    | BiometricManager.Authenticators.DEVICE_CREDENTIAL
            );
            return status == BiometricManager.BIOMETRIC_SUCCESS;
        }
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
    }

    private int getPrayerAlarmCode(String prayerKey) {
        if (prayerKey == null) return ALARM_REQUEST_BASE;
        switch (prayerKey.toLowerCase(Locale.US)) {
            case "fajr":
                return ALARM_REQUEST_BASE + 1;
            case "sunrise":
            case "shuruq":
                return ALARM_REQUEST_BASE + 2;
            case "dhuhr":
                return ALARM_REQUEST_BASE + 3;
            case "asr":
                return ALARM_REQUEST_BASE + 4;
            case "maghrib":
                return ALARM_REQUEST_BASE + 5;
            case "isha":
                return ALARM_REQUEST_BASE + 6;
            default:
                return ALARM_REQUEST_BASE + Math.abs(prayerKey.hashCode() % 90);
        }
    }

    private void postLivePrayerUpdateNotification(
        String city,
        String nextName,
        String nextTime,
        String hijri,
        String strip,
        String shortChip,
        long nextEpochMs,
        int progressPermille,
        String locale
    ) {
        MishkahAlarmReceiver.postLivePrayerNotification(
            this,
            city,
            nextName,
            nextTime,
            hijri,
            strip,
            shortChip,
            nextEpochMs,
            progressPermille,
            locale
        );
    }

    private void resolveBiometricJs(final String requestId, final boolean success, final String error) {
        runOnUiThread(() -> {
            if (bridge == null) return;
            WebView webView = bridge.getWebView();
            if (webView == null) return;
            String js = "window.__mishkahBiometricResult && window.__mishkahBiometricResult("
                + JSONObject.quote(requestId)
                + ","
                + (success ? "true" : "false")
                + ","
                + JSONObject.quote(error == null ? "" : error)
                + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private class QiblaSensorHandler implements SensorEventListener {
        private final SensorManager sensorManager;
        private final Sensor rotationSensor;
        private final float[] rotationMatrix = new float[9];
        private final float[] remappedMatrix = new float[9];
        private final float[] orientationAngles = new float[3];
        private boolean requestedActive = false;
        private boolean listening = false;
        private float declinationDeg = 0f;
        private float smoothedAzimuth = -1f;
        private int lastAccuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
        private long lastDispatchMs = 0L;

        QiblaSensorHandler(Context context) {
            sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
            Sensor rot = null;
            if (sensorManager != null) {
                rot = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
                if (rot == null) {
                    rot = sensorManager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
                }
            }
            rotationSensor = rot;
        }

        boolean isSupported() {
            return sensorManager != null && rotationSensor != null;
        }

        boolean isRequestedActive() {
            return requestedActive;
        }

        void start(double latitude, double longitude, double altitude) {
            if (!isSupported()) return;
            try {
                GeomagneticField geoField = new GeomagneticField(
                    (float) latitude,
                    (float) longitude,
                    (float) altitude,
                    System.currentTimeMillis()
                );
                declinationDeg = geoField.getDeclination();
            } catch (Throwable ignored) {
                declinationDeg = 0f;
            }
            requestedActive = true;
            resumeListening();
        }

        void resumeListening() {
            if (!isSupported() || listening) return;
            sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_UI);
            listening = true;
        }

        void pauseListening() {
            if (!listening || sensorManager == null) return;
            sensorManager.unregisterListener(this);
            listening = false;
        }

        void stop() {
            requestedActive = false;
            smoothedAzimuth = -1f;
            pauseListening();
        }

        @Override
        public void onSensorChanged(SensorEvent event) {
            if (event == null || event.values == null) return;
            long now = System.currentTimeMillis();
            if (now - lastDispatchMs < 33L) return; // Cap at ~30fps for smooth UI without CPU drain
            lastDispatchMs = now;

            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
            SensorManager.getOrientation(rotationMatrix, orientationAngles);
            float pitchDeg = (float) Math.toDegrees(orientationAngles[1]);
            float rollDeg = (float) Math.toDegrees(orientationAngles[2]);

            // Remap to camera optical axis when phone is held upright (>45 deg tilt for AR Qibla)
            if (Math.abs(orientationAngles[1]) > 0.7854f) {
                SensorManager.remapCoordinateSystem(
                    rotationMatrix,
                    SensorManager.AXIS_X,
                    SensorManager.AXIS_Z,
                    remappedMatrix
                );
                SensorManager.getOrientation(remappedMatrix, orientationAngles);
            }

            float rawAzimuth = (float) Math.toDegrees(orientationAngles[0]);
            float trueAzimuth = (rawAzimuth + declinationDeg + 360f) % 360f;

            if (smoothedAzimuth < 0f) {
                smoothedAzimuth = trueAzimuth;
            } else {
                float delta = trueAzimuth - smoothedAzimuth;
                if (delta > 180f) delta -= 360f;
                if (delta < -180f) delta += 360f;
                smoothedAzimuth = (smoothedAzimuth + 0.18f * delta + 360f) % 360f;
            }

            final float finalAzimuth = smoothedAzimuth;
            final float finalPitch = pitchDeg;
            final float finalRoll = rollDeg;
            final int finalAccuracy = lastAccuracy;
            runOnUiThread(() -> {
                if (bridge == null) return;
                WebView webView = bridge.getWebView();
                if (webView == null) return;
                String js = String.format(
                    Locale.US,
                    "window.dispatchEvent(new CustomEvent('mishkah-compass-update',{detail:{azimuth:%.2f,pitch:%.2f,roll:%.2f,accuracy:%d}}));",
                    finalAzimuth,
                    finalPitch,
                    finalRoll,
                    finalAccuracy
                );
                webView.evaluateJavascript(js, null);
            });
        }

        @Override
        public void onAccuracyChanged(Sensor sensor, int accuracy) {
            lastAccuracy = accuracy;
        }
    }

    private class MishkahSecurityBridge {
        @JavascriptInterface
        public void setScreenSecure(final boolean enabled) {
            runOnUiThread(() -> {
                Window window = getWindow();
                if (window == null) return;
                if (enabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                }
            });
        }
    }

    private class MishkahOSBridge {

        @JavascriptInterface
        public String getCapabilitiesJson() {
            JSONObject obj = new JSONObject();
            try {
                AppWidgetManager awm = AppWidgetManager.getInstance(MainActivity.this);
                boolean supportsPinWidget = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && awm != null
                    && awm.isRequestPinAppWidgetSupported();

                Configuration cfg = getResources().getConfiguration();
                boolean isLargeOrFoldable = cfg.smallestScreenWidthDp >= 600;
                if (qiblaSensorHandler == null) {
                    qiblaSensorHandler = new QiblaSensorHandler(MainActivity.this);
                }

                String manufacturer = Build.MANUFACTURER != null ? Build.MANUFACTURER : "";
                String model = Build.MODEL != null ? Build.MODEL : "";
                boolean isSamsung = manufacturer.toLowerCase(Locale.US).contains("samsung");
                boolean isSamsungDeX = false;
                try {
                    Class<?> cfgClass = cfg.getClass();
                    int dexEnabled = cfgClass.getField("SEM_DESKTOP_MODE_ENABLED").getInt(null);
                    int dexState = cfgClass.getField("semDesktopModeEnabled").getInt(cfg);
                    isSamsungDeX = (dexState == dexEnabled);
                } catch (Throwable ignored) {
                    // Non-Samsung or standard mode
                }

                obj.put("platform", "android");
                obj.put("sdkInt", Build.VERSION.SDK_INT);
                obj.put("release", Build.VERSION.RELEASE != null ? Build.VERSION.RELEASE : "");
                obj.put("manufacturer", manufacturer);
                obj.put("model", model);
                obj.put("isSamsung", isSamsung);
                obj.put("isSamsungDeX", isSamsungDeX);
                obj.put("supportsNowBar", isSamsung && Build.VERSION.SDK_INT >= 35);
                obj.put("supportsEdgeLighting", isSamsung);
                obj.put("supportsLiveUpdates", Build.VERSION.SDK_INT >= 35);
                obj.put("supportsOngoingCountdown", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N);
                obj.put("supportsBiometrics", isBiometricAvailableNative());
                obj.put("supportsPinWidget", supportsPinWidget);
                obj.put("supportsPerAppLanguage", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU);
                obj.put("supportsScreenCaptureDetection", Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE);
                obj.put("supportsQuickTile", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N);
                obj.put("supportsEdgeToEdge", true);
                obj.put("supportsPredictiveBack", Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE);
                obj.put("supportsMaterialYouIcon", Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU);
                obj.put("supportsExactAlarms", canScheduleExactAlarms());
                obj.put("supportsNativeCompass", qiblaSensorHandler.isSupported());
                obj.put("supportsDndControl", Build.VERSION.SDK_INT >= Build.VERSION_CODES.M);
                obj.put("hasDndPolicyAccess", hasDndPolicyAccess());
                obj.put("isIgnoringBatteryOptimizations", isIgnoringBatteryOptimizations());
                obj.put("isOnline", isNetworkCurrentlyOnline());
                obj.put("isLargeScreenOrFoldable", isLargeOrFoldable || isSamsungDeX);
            } catch (Throwable ignored) {
                // Return partial JSON
            }
            return obj.toString();
        }

        // 1. Exact Native Adhan Alarm Scheduling
        @JavascriptInterface
        public boolean canScheduleExactAlarms() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            return am != null && am.canScheduleExactAlarms();
        }

        @JavascriptInterface
        public boolean scheduleExactPrayerAlarm(
            final String prayerKey,
            final long triggerEpochMs
        ) {
            return MishkahAlarmReceiver.scheduleAndPersistExactAlarm(
                MainActivity.this,
                prayerKey,
                triggerEpochMs,
                "",
                "",
                "",
                false
            );
        }

        @JavascriptInterface
        public boolean scheduleExactPrayerAlarmRich(
            final String prayerKey,
            final long triggerEpochMs,
            final String soundRaw,
            final String title,
            final String body,
            final boolean autoDnd
        ) {
            return MishkahAlarmReceiver.scheduleAndPersistExactAlarm(
                MainActivity.this,
                prayerKey,
                triggerEpochMs,
                soundRaw,
                title,
                body,
                autoDnd
            );
        }

        @JavascriptInterface
        public boolean scheduleExactPrayerAlarmPro(
            final String prayerKey,
            final long triggerEpochMs,
            final String soundRaw,
            final String title,
            final String body,
            final boolean autoDnd,
            final boolean useAlarmStream,
            final String vibrationPattern,
            final boolean galaxyWatchBridge
        ) {
            return MishkahAlarmReceiver.scheduleAndPersistExactAlarmPro(
                MainActivity.this,
                prayerKey,
                triggerEpochMs,
                soundRaw,
                title,
                body,
                autoDnd,
                useAlarmStream,
                vibrationPattern,
                galaxyWatchBridge
            );
        }

        @JavascriptInterface
        public boolean scheduleExactPrayerAlarmUltra(
            final String prayerKey,
            final long triggerEpochMs,
            final String soundRaw,
            final String title,
            final String body,
            final boolean autoDnd,
            final boolean useAlarmStream,
            final String vibrationPattern,
            final boolean galaxyWatchBridge,
            final int snoozeMinutes,
            final boolean fullScreenWake
        ) {
            return MishkahAlarmReceiver.scheduleAndPersistExactAlarmUltra(
                MainActivity.this,
                prayerKey,
                triggerEpochMs,
                soundRaw,
                title,
                body,
                autoDnd,
                useAlarmStream,
                vibrationPattern,
                galaxyWatchBridge,
                snoozeMinutes,
                fullScreenWake
            );
        }

        @JavascriptInterface
        public String getFoldableMetricsJson() {
            return buildFoldableMetricsJson();
        }

        @JavascriptInterface
        public String getScreenIntelligenceJson() {
            JSONObject obj = new JSONObject();
            try {
                UiModeManager uiModeManager = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
                boolean isAndroidTv = uiModeManager != null
                    && uiModeManager.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
                PackageManager pm = getPackageManager();
                boolean hasLeanback = pm != null && pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK);
                boolean hasTouchscreen = pm == null || pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);

                Configuration cfg = getResources().getConfiguration();
                boolean isSamsungDeX = false;
                try {
                    Class<?> cfgClass = cfg.getClass();
                    int dexEnabled = cfgClass.getField("SEM_DESKTOP_MODE_ENABLED").getInt(null);
                    int dexState = cfgClass.getField("semDesktopModeEnabled").getInt(cfg);
                    isSamsungDeX = (dexState == dexEnabled);
                } catch (Throwable ignored) {
                    // Non-Samsung or standard mode
                }

                DisplayMetrics dm = getResources().getDisplayMetrics();
                double widthInches = dm.xdpi > 0 ? (dm.widthPixels / (double) dm.xdpi) : 0.0;
                double heightInches = dm.ydpi > 0 ? (dm.heightPixels / (double) dm.ydpi) : 0.0;
                double diagonalInches = Math.sqrt(widthInches * widthInches + heightInches * heightInches);

                obj.put("isAndroidTv", isAndroidTv);
                obj.put("hasLeanback", hasLeanback);
                obj.put("hasTouchscreen", hasTouchscreen);
                obj.put("isSamsungDeX", isSamsungDeX);
                obj.put("diagonalInches", Math.round(diagonalInches * 10.0) / 10.0);
                obj.put("densityDpi", dm.densityDpi);
                obj.put("screenWidthDp", cfg.screenWidthDp);
                obj.put("screenHeightDp", cfg.screenHeightDp);
                obj.put("smallestScreenWidthDp", cfg.smallestScreenWidthDp);
                obj.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
                obj.put("model", Build.MODEL != null ? Build.MODEL : "");
            } catch (Throwable ignored) {
                // Safe fallback
            }
            return obj.toString();
        }

        @JavascriptInterface
        public void signInWithGoogle(
            final String requestId,
            final String webClientId,
            final boolean forceAccountPicker
        ) {
            launchNativeGoogleSignIn(requestId, webClientId, forceAccountPicker);
        }

        @JavascriptInterface
        public void signOutGoogleNative() {
            performNativeGoogleSignOut();
        }

        @JavascriptInterface
        public String getAppSha1Fingerprint() {
            return computeAppSha1Hex();
        }

        @JavascriptInterface
        public void cancelPrayerAlarm(final String prayerKey) {
            MishkahAlarmReceiver.cancelPersistedPrayerAlarm(MainActivity.this, prayerKey);
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                String cleanKey = (prayerKey != null && !prayerKey.isEmpty())
                    ? prayerKey.replaceAll("[^a-zA-Z0-9_-]", "")
                    : "prayer";
                int reqCode = getPrayerAlarmCode(cleanKey);

                Intent alarmIntent = new Intent(MainActivity.this, MainActivity.class);
                alarmIntent.setAction(Intent.ACTION_VIEW);
                alarmIntent.setData(
                    Uri.parse("mishkah://open?action=adhan_alarm&prayer=" + cleanKey)
                );
                PendingIntent operation = PendingIntent.getActivity(
                    MainActivity.this,
                    reqCode,
                    alarmIntent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (operation != null) {
                    am.cancel(operation);
                    operation.cancel();
                }
            } catch (Throwable ignored) {
                // Safe cancel
            }
        }

        // 2. Native Qibla Compass & AR Tilt Sensor Fusion
        @JavascriptInterface
        public boolean startQiblaSensor(
            final double latitude,
            final double longitude,
            final double altitude
        ) {
            if (qiblaSensorHandler == null) {
                qiblaSensorHandler = new QiblaSensorHandler(MainActivity.this);
            }
            if (!qiblaSensorHandler.isSupported()) return false;
            runOnUiThread(() -> qiblaSensorHandler.start(latitude, longitude, altitude));
            return true;
        }

        @JavascriptInterface
        public void stopQiblaSensor() {
            if (qiblaSensorHandler != null) {
                runOnUiThread(() -> qiblaSensorHandler.stop());
            }
        }

        // 3. Tactile Tasbih Haptic Engine
        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void triggerHaptic(final String pattern) {
            try {
                Vibrator vibrator;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    vibrator = vm != null ? vm.getDefaultVibrator() : null;
                } else {
                    vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (vibrator == null || !vibrator.hasVibrator()) return;

                String mode = pattern != null ? pattern.toLowerCase(Locale.US) : "tick";
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    int effectId;
                    switch (mode) {
                        case "click":
                            effectId = VibrationEffect.EFFECT_CLICK;
                            break;
                        case "heavy":
                            effectId = VibrationEffect.EFFECT_HEAVY_CLICK;
                            break;
                        case "double":
                        case "milestone":
                            effectId = VibrationEffect.EFFECT_DOUBLE_CLICK;
                            break;
                        case "tick":
                        default:
                            effectId = VibrationEffect.EFFECT_TICK;
                            break;
                    }
                    vibrator.vibrate(VibrationEffect.createPredefined(effectId));
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    long durationMs = "milestone".equals(mode) ? 65L : ("heavy".equals(mode) ? 35L : 15L);
                    vibrator.vibrate(
                        VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE)
                    );
                } else {
                    vibrator.vibrate("milestone".equals(mode) ? 65L : 15L);
                }
            } catch (Throwable ignored) {
                // Ignore if device lacks vibrator hardware
            }
        }

        // 4. Keep Screen Awake for Quran / Athkar Reading
        @JavascriptInterface
        public void setKeepScreenOn(final boolean keepOn) {
            runOnUiThread(() -> {
                Window window = getWindow();
                if (window == null) return;
                if (keepOn) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        // 5. Auto Do-Not-Disturb during Prayer
        @JavascriptInterface
        public boolean hasDndPolicyAccess() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        }

        @JavascriptInterface
        public void requestDndPolicyAccess() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Throwable ignored) {
                    // Settings unavailable
                }
            });
        }

        @JavascriptInterface
        public boolean setPrayerDndMode(final boolean enableSilence) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null || !nm.isNotificationPolicyAccessGranted()) return false;
                SharedPreferences dndPrefs = getSharedPreferences(DND_PREFS_NAME, Context.MODE_PRIVATE);
                if (enableSilence) {
                    int current = nm.getCurrentInterruptionFilter();
                    if (!dndPrefs.getBoolean(KEY_DND_ACTIVE, false)) {
                        previousInterruptionFilter = current;
                        dndPrefs.edit()
                            .putInt(KEY_PREVIOUS_DND_FILTER, current)
                            .putBoolean(KEY_DND_ACTIVE, true)
                            .apply();
                    }
                    if (current != NotificationManager.INTERRUPTION_FILTER_ALARMS) {
                        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
                    }
                } else {
                    int restoreFilter = dndPrefs.getInt(KEY_PREVIOUS_DND_FILTER, previousInterruptionFilter);
                    dndPrefs.edit().putBoolean(KEY_DND_ACTIVE, false).apply();
                    nm.setInterruptionFilter(restoreFilter);
                }
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        // 6. Battery Optimization Check (Prevents OEM Adhan Killing)
        @JavascriptInterface
        public boolean isIgnoringBatteryOptimizations() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        }

        @JavascriptInterface
        public void openBatteryOptimizationSettings() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Throwable ignored) {
                    openSystemAppSettings();
                }
            });
        }

        // 7. Dynamic Status Bar Icons & Network Check
        @JavascriptInterface
        public void setStatusBarLightIcons(final boolean lightIcons) {
            lightStatusBarIcons = lightIcons;
            runOnUiThread(MainActivity.this::enforceTransparentSystemBars);
        }

        @JavascriptInterface
        public boolean isOnline() {
            return isNetworkCurrentlyOnline();
        }

        // 8. Dynamic Home Screen App Shortcuts & Encrypted/JSON Backup Export
        @JavascriptInterface
        public void updateDynamicShortcuts(
            final String nextPrayerTitle,
            final String lastSurahName,
            final int lastSurahNumber
        ) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N_MR1) return;
            try {
                ShortcutManager sm = getSystemService(ShortcutManager.class);
                if (sm == null) return;
                List<ShortcutInfo> shortcuts = new ArrayList<>();

                if (nextPrayerTitle != null && !nextPrayerTitle.isEmpty()) {
                    Intent prayerIntent = new Intent(MainActivity.this, MainActivity.class);
                    prayerIntent.setAction(Intent.ACTION_VIEW);
                    prayerIntent.setData(Uri.parse("mishkah://open?sheet=prayer"));
                    shortcuts.add(
                        new ShortcutInfo.Builder(MainActivity.this, "shortcut_next_prayer")
                            .setShortLabel(nextPrayerTitle)
                            .setLongLabel(nextPrayerTitle)
                            .setIcon(Icon.createWithResource(MainActivity.this, R.mipmap.ic_launcher))
                            .setIntent(prayerIntent)
                            .build()
                    );
                }

                if (lastSurahNumber >= 1 && lastSurahNumber <= 114 && lastSurahName != null && !lastSurahName.isEmpty()) {
                    Intent quranIntent = new Intent(MainActivity.this, MainActivity.class);
                    quranIntent.setAction(Intent.ACTION_VIEW);
                    quranIntent.setData(Uri.parse("mishkah://open?sheet=quran&surah=" + lastSurahNumber));
                    shortcuts.add(
                        new ShortcutInfo.Builder(MainActivity.this, "shortcut_last_surah")
                            .setShortLabel(lastSurahName)
                            .setLongLabel("متابعة القراءة · " + lastSurahName)
                            .setIcon(Icon.createWithResource(MainActivity.this, R.mipmap.ic_launcher))
                            .setIntent(quranIntent)
                            .build()
                    );
                }

                if (!shortcuts.isEmpty()) {
                    sm.setDynamicShortcuts(shortcuts);
                }
            } catch (Throwable ignored) {
                // Safe fallback on OEM launchers
            }
        }

        @JavascriptInterface
        public boolean exportJsonBackup(final String jsonContent, final String fileName) {
            if (jsonContent == null || jsonContent.isEmpty() || jsonContent.length() > 8 * 1024 * 1024) {
                return false;
            }
            try {
                File dir = new File(getCacheDir(), "backups");
                if (!dir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                }
                String safeName = (fileName != null && !fileName.isEmpty()
                    ? fileName.replaceAll("[^a-zA-Z0-9._-]", "")
                    : "mishkah-backup.json");
                if (!safeName.endsWith(".json")) {
                    safeName = safeName + ".json";
                }
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(jsonContent.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                }
                Uri contentUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    outFile
                );
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType("application/json");
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.putExtra(Intent.EXTRA_SUBJECT, "نسخة احتياطية — مِشكاة");
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(shareIntent, "حفظ النسخة الاحتياطية");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(chooser);
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void updateLivePrayerState(final String payloadJson) {
            if (payloadJson == null || payloadJson.length() > 65536) return;
            try {
                JSONObject data = new JSONObject(payloadJson);
                String city = data.optString("city", "مِشكاة");
                String hijri = data.optString("hijri", "");
                String nextLabel = data.optString("nextLabel", "الصلاة القادمة");
                String nextName = data.optString("nextName", "--");
                String nextTime = data.optString("nextTime", "--:--");
                String strip = data.optString("strip", "");
                String shortChip = data.optString("shortChip", nextTime);
                String locale = data.optString("locale", "ar");
                long nextEpochMs = data.optLong("nextEpochMs", 0L);
                long prevEpochMs = data.optLong("prevEpochMs", 0L);
                int progressPermille = data.optInt("progressPermille", 0);
                int activeIndex = data.optInt("activeIndex", -1);
                boolean liveUpdateEnabled = data.optBoolean("liveUpdateEnabled", false);
                boolean autoPrayerDnd = data.optBoolean("autoPrayerDnd", false);
                org.json.JSONArray upcomingArr = data.optJSONArray("upcomingPrayers");
                org.json.JSONArray fiveArr = data.optJSONArray("fivePrayers");

                SharedPreferences prefs = getSharedPreferences(
                    MishkahPrayerWidgetProvider.PREFS_NAME,
                    Context.MODE_PRIVATE
                );
                SharedPreferences.Editor ed = prefs.edit()
                    .putString("city", city)
                    .putString("hijri", hijri)
                    .putString("nextLabel", nextLabel)
                    .putString("nextName", nextName)
                    .putString("nextTime", nextTime)
                    .putString("strip", strip)
                    .putString("locale", locale)
                    .putLong("nextEpochMs", nextEpochMs)
                    .putLong("prevEpochMs", prevEpochMs)
                    .putInt("progressPermille", progressPermille)
                    .putInt("activeIndex", activeIndex)
                    .putBoolean("liveUpdateEnabled", liveUpdateEnabled)
                    .putBoolean("autoPrayerDnd", autoPrayerDnd);
                if (upcomingArr != null) {
                    ed.putString("upcomingJson", upcomingArr.toString());
                }
                if (fiveArr != null) {
                    ed.putString("fivePrayersJson", fiveArr.toString());
                }
                ed.apply();

                MishkahPrayerWidgetProvider.refreshAllWidgets(MainActivity.this);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    try {
                        TileService.requestListeningState(
                            MainActivity.this,
                            new ComponentName(MainActivity.this, MishkahQuickTileService.class)
                        );
                    } catch (Throwable ignored) {
                        // Tile not added yet by user
                    }
                }

                if (liveUpdateEnabled) {
                    postLivePrayerUpdateNotification(
                        city,
                        nextName,
                        nextTime,
                        hijri,
                        strip,
                        shortChip,
                        nextEpochMs,
                        progressPermille,
                        locale
                    );
                } else {
                    NotificationManager nm = (NotificationManager) getSystemService(
                        Context.NOTIFICATION_SERVICE
                    );
                    if (nm != null) {
                        nm.cancel(LIVE_NOTIFICATION_ID);
                    }
                }
            } catch (Throwable ignored) {
                // Malformed JSON ignored safely
            }
        }

        @JavascriptInterface
        public void stopLiveUpdateNotification() {
            SharedPreferences prefs = getSharedPreferences(
                MishkahPrayerWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            prefs.edit().putBoolean("liveUpdateEnabled", false).apply();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(LIVE_NOTIFICATION_ID);
            }
        }

        @JavascriptInterface
        public boolean requestPinPrayerWidget() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
            AppWidgetManager awm = AppWidgetManager.getInstance(MainActivity.this);
            if (awm == null || !awm.isRequestPinAppWidgetSupported()) return false;
            ComponentName provider = new ComponentName(
                MainActivity.this,
                MishkahPrayerWidgetProvider.class
            );
            return awm.requestPinAppWidget(provider, null, null);
        }

        @JavascriptInterface
        public boolean requestPinCompactWidget() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
            AppWidgetManager awm = AppWidgetManager.getInstance(MainActivity.this);
            if (awm == null || !awm.isRequestPinAppWidgetSupported()) return false;
            ComponentName provider = new ComponentName(
                MainActivity.this,
                MishkahCompactWidgetProvider.class
            );
            return awm.requestPinAppWidget(provider, null, null);
        }

        @JavascriptInterface
        public void setAppLanguage(final String langTag) {
            if (langTag == null) return;
            final String raw = langTag.trim().toLowerCase(Locale.US);
            final String safeTag;
            if (raw.equals("fr") || raw.equals("en") || raw.equals("tr") || raw.equals("id") || raw.equals("ur") || raw.equals("ar")) {
                safeTag = raw;
            } else {
                safeTag = "ar";
            }
            runOnUiThread(() -> {
                try {
                    LocaleListCompat locales = LocaleListCompat.forLanguageTags(safeTag);
                    if (!locales.equals(AppCompatDelegate.getApplicationLocales())) {
                        AppCompatDelegate.setApplicationLocales(locales);
                    }
                } catch (Throwable ignored) {
                    // Safe fallback
                }
            });
        }

        @JavascriptInterface
        public void authenticateBiometric(
            final String requestId,
            final String title,
            final String subtitle
        ) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
                resolveBiometricJs(requestId, false, "unsupported");
                return;
            }
            runOnUiThread(() -> {
                try {
                    BiometricPrompt.Builder builder = new BiometricPrompt.Builder(MainActivity.this)
                        .setTitle(title != null && !title.isEmpty() ? title : "مِشكاة")
                        .setSubtitle(subtitle != null ? subtitle : "");

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        builder.setAllowedAuthenticators(
                            BiometricManager.Authenticators.BIOMETRIC_STRONG
                                | BiometricManager.Authenticators.BIOMETRIC_WEAK
                                | BiometricManager.Authenticators.DEVICE_CREDENTIAL
                        );
                    } else if (Build.VERSION.SDK_INT == Build.VERSION_CODES.Q) {
                        configureApi29Credential(builder);
                    } else {
                        builder.setNegativeButton(
                            getString(android.R.string.cancel),
                            getMainExecutor(),
                            (dialog, which) -> resolveBiometricJs(requestId, false, "cancelled")
                        );
                    }

                    BiometricPrompt prompt = builder.build();
                    CancellationSignal cancellationSignal = new CancellationSignal();
                    prompt.authenticate(
                        cancellationSignal,
                        getMainExecutor(),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(
                                @NonNull BiometricPrompt.AuthenticationResult result
                            ) {
                                resolveBiometricJs(requestId, true, "");
                            }

                            @Override
                            public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                                resolveBiometricJs(requestId, false, errString.toString());
                            }

                            @Override
                            public void onAuthenticationFailed() {
                                // Let system retry until user cancels or succeeds
                            }
                        }
                    );
                } catch (Throwable t) {
                    resolveBiometricJs(requestId, false, t.getMessage());
                }
            });
        }

        @JavascriptInterface
        public String consumePendingDeepLink() {
            webBridgeReady = true;
            injectSafeAreaCssToWebView();
            String sheet = pendingDeepLinkSheet;
            pendingDeepLinkSheet = null;
            return sheet != null ? sheet : "";
        }

        @JavascriptInterface
        public String consumePendingDeepLinkJson() {
            webBridgeReady = true;
            injectSafeAreaCssToWebView();
            String json = pendingDeepLinkJson;
            pendingDeepLinkJson = null;
            pendingDeepLinkSheet = null;
            return json != null ? json : "";
        }

        @JavascriptInterface
        public boolean shareImageBase64(
            final String base64Png,
            final String fileName,
            final String title,
            final String text
        ) {
            if (base64Png == null || base64Png.isEmpty() || base64Png.length() > 16 * 1024 * 1024) {
                return false;
            }
            try {
                byte[] decoded = Base64.decode(base64Png, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "shared_cards");
                if (!dir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                }
                String safeName = (fileName != null && !fileName.isEmpty()
                    ? fileName.replaceAll("[^a-zA-Z0-9._-]", "")
                    : "mishkah-card.png");
                if (!safeName.endsWith(".png")) {
                    safeName = safeName + ".png";
                }
                File outFile = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(decoded);
                    fos.flush();
                }
                Uri contentUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    outFile
                );
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType("image/png");
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                if (title != null && !title.isEmpty()) {
                    shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                }
                if (text != null && !text.isEmpty()) {
                    shareIntent.putExtra(Intent.EXTRA_TEXT, text);
                }
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(
                    shareIntent,
                    title != null && !title.isEmpty() ? title : "مِشكاة"
                );
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(chooser);
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public String getSafeAreaInsetsJson() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("top", lastSafeTopDp);
                obj.put("right", lastSafeRightDp);
                obj.put("bottom", lastSafeBottomDp);
                obj.put("left", lastSafeLeftDp);
            } catch (Throwable ignored) {
                // Return partial JSON
            }
            return obj.toString();
        }

        @JavascriptInterface
        public void openSystemAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    intent.setData(Uri.fromParts("package", getPackageName(), null));
                    startActivity(intent);
                } catch (Throwable ignored) {
                    // Ignore if settings unavailable
                }
            });
        }

        @JavascriptInterface
        public void pickSystemRingtone(final String currentUriStr) {
            runOnUiThread(() -> {
                try {
                    if (ringtonePickerLauncher == null) return;
                    Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
                    intent.putExtra(
                        RingtoneManager.EXTRA_RINGTONE_TYPE,
                        RingtoneManager.TYPE_NOTIFICATION
                            | RingtoneManager.TYPE_ALARM
                            | RingtoneManager.TYPE_RINGTONE
                    );
                    intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
                    intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
                    intent.putExtra(
                        RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI,
                        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    );
                    if (currentUriStr != null && currentUriStr.startsWith("content://")) {
                        intent.putExtra(
                            RingtoneManager.EXTRA_RINGTONE_EXISTING_URI,
                            Uri.parse(currentUriStr)
                        );
                    }
                    ringtonePickerLauncher.launch(intent);
                } catch (Throwable ignored) {
                    // Ignore if OEM lacks ringtone picker
                }
            });
        }

        @JavascriptInterface
        public String ensureCustomToneChannel(
            final String baseChannelKey,
            final String channelName,
            final String soundSpec,
            final int importanceLevel
        ) {
            String safeBase = (baseChannelKey != null && !baseChannelKey.isEmpty())
                ? baseChannelKey.replaceAll("[^a-zA-Z0-9_]", "_")
                : "mishkah_custom_tone";
            String spec = soundSpec != null ? soundSpec.trim() : "device_default";
            String channelId = safeBase + "_" + Math.abs(spec.hashCode() % 1000000);
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                return channelId;
            }
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return channelId;
                Uri soundUri;
                if (spec.startsWith("content://") || spec.startsWith("android.resource://")) {
                    soundUri = Uri.parse(spec);
                } else if ("device_default".equals(spec)) {
                    soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                } else {
                    String cleanRaw = spec.replace(".mp3", "").replace(".wav", "").replaceAll("[^a-z0-9_]", "");
                    int resId = getResources().getIdentifier(cleanRaw, "raw", getPackageName());
                    soundUri = resId != 0
                        ? Uri.parse("android.resource://" + getPackageName() + "/" + resId)
                        : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                }
                int imp = Math.max(
                    NotificationManager.IMPORTANCE_DEFAULT,
                    Math.min(NotificationManager.IMPORTANCE_HIGH, importanceLevel)
                );
                NotificationChannel ch = new NotificationChannel(
                    channelId,
                    (channelName != null && !channelName.isEmpty()) ? channelName : "نغمة مِشكاة المخصصة",
                    imp
                );
                ch.enableVibration(true);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                if (soundUri != null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                    ch.setSound(soundUri, attrs);
                }
                nm.createNotificationChannel(ch);
            } catch (Throwable ignored) {
                // Safe fallback
            }
            return channelId;
        }

        @JavascriptInterface
        public void previewSystemRingtone(final String soundSpec) {
            runOnUiThread(() -> {
                try {
                    if (activePreviewRingtone != null && activePreviewRingtone.isPlaying()) {
                        activePreviewRingtone.stop();
                    }
                    Uri targetUri;
                    if (soundSpec != null && soundSpec.startsWith("content://")) {
                        targetUri = Uri.parse(soundSpec);
                    } else {
                        targetUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                    }
                    activePreviewRingtone = RingtoneManager.getRingtone(MainActivity.this, targetUri);
                    if (activePreviewRingtone != null) {
                        activePreviewRingtone.play();
                    }
                } catch (Throwable ignored) {
                    // Ignore playback errors
                }
            });
        }

        @JavascriptInterface
        public void stopSystemRingtone() {
            runOnUiThread(() -> {
                try {
                    if (activePreviewRingtone != null && activePreviewRingtone.isPlaying()) {
                        activePreviewRingtone.stop();
                    }
                } catch (Throwable ignored) {
                    // Ignore
                }
            });
        }

        @JavascriptInterface
        public String getAppVersionInfoJson() {
            JSONObject obj = new JSONObject();
            try {
                PackageInfo pkgInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                long vCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? pkgInfo.getLongVersionCode()
                    : pkgInfo.versionCode;
                File cachedApk = getCachedUpdateApkFile();
                obj.put("versionName", pkgInfo.versionName != null ? pkgInfo.versionName : BuildConfig.VERSION_NAME);
                obj.put("versionCode", vCode);
                obj.put("packageName", getPackageName());
                obj.put("canInstallPackages", canRequestPackageInstallsInternal());
                String persistedSha = (lastVerifiedApkSha256 != null && !lastVerifiedApkSha256.isEmpty())
                    ? lastVerifiedApkSha256
                    : getSharedPreferences(OTA_PREFS_NAME, MODE_PRIVATE).getString("last_verified_apk_sha256", "");
                if ((lastVerifiedApkSha256 == null || lastVerifiedApkSha256.isEmpty()) && persistedSha != null && persistedSha.matches("^[0-9a-f]{64}$")) {
                    lastVerifiedApkSha256 = persistedSha;
                }
                obj.put("cachedApkReady", cachedApk.exists() && cachedApk.length() > 0L && persistedSha != null && persistedSha.matches("^[0-9a-f]{64}$"));
                obj.put("cachedApkSize", cachedApk.exists() ? cachedApk.length() : 0L);
                obj.put("cachedApkSha256", persistedSha != null ? persistedSha : "");
                obj.put("otaSupported", true);
                obj.put("parallelApkStreams", PARALLEL_APK_STREAMS);
                obj.put("activeOtaVersion", getActiveOtaVersionInternal());
            } catch (Throwable ignored) {
                // Fallback
            }
            return obj.toString();
        }

        @JavascriptInterface
        public boolean canRequestPackageInstallsNative() {
            return canRequestPackageInstallsInternal();
        }

        @JavascriptInterface
        public void openInstallPackagesSettings() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        Intent intent = new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())
                        );
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    } else {
                        openSystemAppSettings();
                    }
                } catch (Throwable ignored) {
                    openSystemAppSettings();
                }
            });
        }

        @JavascriptInterface
        public boolean startNativeApkUpdate(
            final String apkUrl,
            final String expectedSha256,
            final String targetVersion
        ) {
            final String trimmedUrl = apkUrl != null ? apkUrl.trim() : "";
            final String trimmedSha = expectedSha256 != null ? expectedSha256.trim().toLowerCase(Locale.US) : "";
            if (!isTrustedUpdateHttpsUrl(trimmedUrl)) {
                dispatchUpdateProgressEvent("error", 0, 0L, 0L, 0L, -1, "", false, false, "untrusted_apk_url");
                return false;
            }
            if (!trimmedSha.matches("^[0-9a-f]{64}$")) {
                dispatchUpdateProgressEvent("error", 0, 0L, 0L, 0L, -1, "", false, false, "missing_sha256");
                return false;
            }
            if (!updateDownloadInProgress.compareAndSet(false, true)) {
                return false;
            }
            updateDownloadCancelled.set(false);
            updateDownloadExecutor.execute(() ->
                performNativeApkDownloadAndVerify(
                    trimmedUrl,
                    trimmedSha,
                    targetVersion != null ? targetVersion.trim() : ""
                )
            );
            return true;
        }

        @JavascriptInterface
        public void cancelNativeApkUpdate() {
            updateDownloadCancelled.set(true);
        }

        @JavascriptInterface
        public boolean installDownloadedApk() {
            final File apkFile = getCachedUpdateApkFile();
            if (!apkFile.exists() || apkFile.length() <= 0L) {
                return false;
            }
            if (lastVerifiedApkSha256 == null || !lastVerifiedApkSha256.matches("^[0-9a-f]{64}$")) {
                String savedSha = getSharedPreferences(OTA_PREFS_NAME, MODE_PRIVATE).getString("last_verified_apk_sha256", "");
                if (savedSha != null && savedSha.matches("^[0-9a-f]{64}$")) {
                    lastVerifiedApkSha256 = savedSha;
                } else {
                    return false;
                }
            }
            if (!canRequestPackageInstallsInternal()) {
                openInstallPackagesSettings();
                return false;
            }
            runOnUiThread(() -> {
                try {
                    Uri contentUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        apkFile
                    );
                    Intent installIntent = new Intent(Intent.ACTION_VIEW);
                    installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
                    installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(installIntent);
                } catch (Throwable err) {
                    dispatchUpdateProgressEvent(
                        "error",
                        100,
                        apkFile.length(),
                        apkFile.length(),
                        0L,
                        0,
                        lastVerifiedApkSha256,
                        true,
                        true,
                        err.getMessage() != null ? err.getMessage() : "installer_launch_failed"
                    );
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean startNativeOtaWebUpdate(
            final String bundleUrl,
            final String expectedSha256,
            final String targetVersion
        ) {
            final String trimmedUrl = bundleUrl != null ? bundleUrl.trim() : "";
            final String trimmedSha = expectedSha256 != null ? expectedSha256.trim().toLowerCase(Locale.US) : "";
            if (!isTrustedUpdateHttpsUrl(trimmedUrl)) {
                dispatchUpdateProgressEvent("error", 0, 0L, 0L, 0L, -1, "", false, false, "untrusted_ota_url");
                return false;
            }
            if (!trimmedSha.matches("^[0-9a-f]{64}$")) {
                dispatchUpdateProgressEvent("error", 0, 0L, 0L, 0L, -1, "", false, false, "missing_ota_sha256");
                return false;
            }
            if (!updateDownloadInProgress.compareAndSet(false, true)) {
                return false;
            }
            updateDownloadCancelled.set(false);
            updateDownloadExecutor.execute(() ->
                performNativeOtaWebDownloadAndExtract(
                    trimmedUrl,
                    trimmedSha,
                    targetVersion != null ? targetVersion.trim() : ""
                )
            );
            return true;
        }

        @JavascriptInterface
        public boolean applyDownloadedOtaUpdate() {
            final String dirPath = stagedOtaDirPath;
            final String ver = stagedOtaVersion;
            if (dirPath == null || dirPath.isEmpty()) return false;
            File indexFile = new File(dirPath, "index.html");
            if (!indexFile.exists() || indexFile.length() <= 0L) return false;
            try {
                SharedPreferences prefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString("activeOtaDir", dirPath)
                    .putString("activeOtaVersion", ver != null ? ver : "")
                    .putLong("activeOtaNativeCode", getCurrentVersionCodeInternal())
                    .putInt("otaBootStrikes", 0)
                    .apply();
                runOnUiThread(() -> {
                    if (bridge != null) {
                        bridge.setServerBasePath(dirPath);
                    }
                });
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void confirmOtaBundleHealthy() {
            try {
                SharedPreferences prefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
                if (prefs.getInt("otaBootStrikes", 0) > 0) {
                    prefs.edit().putInt("otaBootStrikes", 0).apply();
                }
            } catch (Throwable ignored) {
                // Ignore
            }
        }

        @JavascriptInterface
        public boolean clearOtaUpdate() {
            try {
                SharedPreferences prefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().clear().apply();
                stagedOtaDirPath = "";
                stagedOtaVersion = "";
                deleteRecursive(new File(getFilesDir(), "mishkah_ota"));
                runOnUiThread(() -> {
                    if (bridge != null) {
                        bridge.setServerAssetPath("public");
                    }
                });
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean clearCachedUpdateApk() {
            try {
                File dir = new File(getCacheDir(), "updates");
                if (dir.exists() && dir.isDirectory()) {
                    File[] files = dir.listFiles();
                    if (files != null) {
                        for (File f : files) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }
                lastVerifiedApkSha256 = "";
                getSharedPreferences(OTA_PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .remove("last_verified_apk_sha256")
                    .apply();
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }
    }

    private File getCachedUpdateApkFile() {
        File updatesDir = new File(getCacheDir(), "updates");
        if (!updatesDir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            updatesDir.mkdirs();
        }
        return new File(updatesDir, "mishkah-update.apk");
    }

    private boolean canRequestPackageInstallsInternal() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                return getPackageManager().canRequestPackageInstalls();
            } catch (Throwable ignored) {
                return false;
            }
        }
        return true;
    }

    private void dispatchUpdateProgressEvent(
        final String phase,
        final int percent,
        final long downloadedBytes,
        final long totalBytes,
        final long speedBps,
        final int etaSec,
        final String sha256,
        final boolean sha256Matched,
        final boolean packageVerified,
        final String error
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("phase", phase);
            obj.put("percent", percent);
            obj.put("downloadedBytes", downloadedBytes);
            obj.put("totalBytes", totalBytes);
            obj.put("speedBps", speedBps);
            obj.put("etaSec", etaSec);
            obj.put("sha256", sha256 != null ? sha256 : "");
            obj.put("sha256Matched", sha256Matched);
            obj.put("packageVerified", packageVerified);
            obj.put("error", error != null ? error : "");
            final String js = "window.dispatchEvent(new CustomEvent('mishkah-app-update-progress',{detail:"
                + obj.toString()
                + "}));";
            runOnUiThread(() -> {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(js, null);
                }
            });
        } catch (Throwable ignored) {
            // Ignore dispatch failure
        }
    }

    private long getCurrentVersionCodeInternal() {
        try {
            PackageInfo pkg = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return pkg.getLongVersionCode();
            }
            //noinspection deprecation
            return pkg.versionCode;
        } catch (Throwable ignored) {
            return 0L;
        }
    }

    private String getActiveOtaVersionInternal() {
        try {
            SharedPreferences prefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
            String dirPath = prefs.getString("activeOtaDir", "");
            long nativeCode = prefs.getLong("activeOtaNativeCode", -1L);
            if (dirPath != null && !dirPath.isEmpty() && nativeCode == getCurrentVersionCodeInternal()) {
                File idx = new File(dirPath, "index.html");
                if (idx.exists() && idx.length() > 0L) {
                    return prefs.getString("activeOtaVersion", "");
                }
            }
        } catch (Throwable ignored) {
            // Ignore
        }
        return "";
    }

    private void applyActiveOtaBasePathIfHealthy() {
        try {
            SharedPreferences prefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
            String dirPath = prefs.getString("activeOtaDir", "");
            if (dirPath == null || dirPath.isEmpty()) return;

            long savedNativeCode = prefs.getLong("activeOtaNativeCode", -1L);
            long currentNativeCode = getCurrentVersionCodeInternal();
            int strikes = prefs.getInt("otaBootStrikes", 0);
            File idx = new File(dirPath, "index.html");

            // Auto-clear OTA if native APK was upgraded or if previous boot crashed twice before JS confirmed healthy
            if (savedNativeCode != currentNativeCode || strikes >= 2 || !idx.exists() || idx.length() <= 0L) {
                prefs.edit().clear().apply();
                deleteRecursive(new File(getFilesDir(), "mishkah_ota"));
                return;
            }

            prefs.edit().putInt("otaBootStrikes", strikes + 1).apply();
            if (bridge != null) {
                bridge.setServerBasePath(dirPath);
            }
        } catch (Throwable ignored) {
            // Fallback safely to bundled APK assets
        }
    }

    private void deleteRecursive(File target) {
        if (target == null || !target.exists()) return;
        if (target.isDirectory()) {
            File[] children = target.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        target.delete();
    }

    private void copyAssetTreeToDir(AssetManager am, String assetPath, File destDir) throws Exception {
        String[] entries = am.list(assetPath);
        if (entries == null || entries.length == 0) {
            // Single file
            File parent = destDir.getParentFile();
            if (parent != null && !parent.exists()) {
                //noinspection ResultOfMethodCallIgnored
                parent.mkdirs();
            }
            byte[] buf = new byte[65536];
            try (InputStream in = am.open(assetPath); FileOutputStream out = new FileOutputStream(destDir)) {
                int r;
                while ((r = in.read(buf)) != -1) {
                    out.write(buf, 0, r);
                }
            }
            return;
        }
        if (!destDir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            destDir.mkdirs();
        }
        for (String name : entries) {
            copyAssetTreeToDir(am, assetPath + "/" + name, new File(destDir, name));
        }
    }

    private static final class ResolvedDownloadTarget {
        final String finalUrl;
        final long totalBytes;
        final boolean supportsRange;

        ResolvedDownloadTarget(String finalUrl, long totalBytes, boolean supportsRange) {
            this.finalUrl = finalUrl;
            this.totalBytes = totalBytes;
            this.supportsRange = supportsRange;
        }
    }

    private ResolvedDownloadTarget resolveHttpsDownloadTarget(String initialUrl, String userAgent) throws Exception {
        String currentUrl = initialUrl;
        for (int redirects = 0; redirects < 6; redirects++) {
            if (!currentUrl.startsWith("https://")) {
                throw new SecurityException("insecure_redirect_url");
            }
            HttpURLConnection probe = (HttpURLConnection) new URL(currentUrl).openConnection();
            try {
                probe.setInstanceFollowRedirects(false);
                probe.setConnectTimeout(15000);
                probe.setReadTimeout(20000);
                probe.setRequestProperty("User-Agent", userAgent);
                probe.setRequestProperty("Accept-Encoding", "identity");
                probe.setRequestProperty("Range", "bytes=0-0");
                probe.connect();

                int code = probe.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                    String location = probe.getHeaderField("Location");
                    if (location == null || location.trim().isEmpty()) {
                        throw new IllegalStateException("empty_redirect_location");
                    }
                    currentUrl = new URL(new URL(currentUrl), location).toString();
                    continue;
                }

                if (code == HttpURLConnection.HTTP_PARTIAL) {
                    String contentRange = probe.getHeaderField("Content-Range");
                    long total = -1L;
                    if (contentRange != null) {
                        int slash = contentRange.lastIndexOf('/');
                        if (slash > 0 && slash + 1 < contentRange.length()) {
                            String totalStr = contentRange.substring(slash + 1).trim();
                            if (!"*".equals(totalStr)) {
                                total = Long.parseLong(totalStr);
                            }
                        }
                    }
                    return new ResolvedDownloadTarget(currentUrl, total, total > 0L);
                }

                if (code == HttpURLConnection.HTTP_OK) {
                    long total = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                        ? probe.getContentLengthLong()
                        : probe.getContentLength();
                    String acceptRanges = probe.getHeaderField("Accept-Ranges");
                    boolean supportsRange = acceptRanges != null && acceptRanges.toLowerCase(Locale.US).contains("bytes") && total > 0L;
                    return new ResolvedDownloadTarget(currentUrl, total, supportsRange);
                }

                throw new IllegalStateException("http_" + code);
            } finally {
                try {
                    probe.disconnect();
                } catch (Throwable ignored) {
                    // Ignore
                }
            }
        }
        throw new IllegalStateException("too_many_redirects");
    }

    private void downloadChunkWithRetry(
        final String finalUrl,
        final String userAgent,
        final File chunkFile,
        final long rangeStart,
        final long rangeEnd,
        final AtomicLong globalDownloaded,
        final long totalBytes,
        final long startMs,
        final AtomicLong lastEmitMsRef
    ) throws Exception {
        final long expectedLen = (rangeEnd - rangeStart) + 1L;
        for (int attempt = 0; attempt < 3; attempt++) {
            if (updateDownloadCancelled.get() || Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("cancelled");
            }
            long existing = chunkFile.exists() ? chunkFile.length() : 0L;
            if (existing == expectedLen) {
                return;
            }
            if (existing > expectedLen) {
                //noinspection ResultOfMethodCallIgnored
                chunkFile.delete();
                existing = 0L;
            }
            long resumeFrom = rangeStart + existing;
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(finalUrl).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(25000);
                conn.setRequestProperty("User-Agent", userAgent);
                conn.setRequestProperty("Accept-Encoding", "identity");
                conn.setRequestProperty("Range", "bytes=" + resumeFrom + "-" + rangeEnd);
                conn.connect();

                int code = conn.getResponseCode();
                if (code != HttpURLConnection.HTTP_PARTIAL && code != HttpURLConnection.HTTP_OK) {
                    throw new IllegalStateException("chunk_http_" + code);
                }
                boolean append = (code == HttpURLConnection.HTTP_PARTIAL && existing > 0L);
                if (!append && existing > 0L) {
                    globalDownloaded.addAndGet(-existing);
                    existing = 0L;
                }

                byte[] buf = new byte[131072];
                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream(), 262144);
                    java.io.BufferedOutputStream out = new java.io.BufferedOutputStream(
                        new FileOutputStream(chunkFile, append),
                        262144
                    )
                ) {
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        if (updateDownloadCancelled.get() || Thread.currentThread().isInterrupted()) {
                            throw new InterruptedException("cancelled");
                        }
                        out.write(buf, 0, read);
                        long totalDone = globalDownloaded.addAndGet(read);
                        long nowMs = System.currentTimeMillis();
                        long prevEmit = lastEmitMsRef.get();
                        if (nowMs - prevEmit >= 200L && lastEmitMsRef.compareAndSet(prevEmit, nowMs)) {
                            long elapsedMs = Math.max(1L, nowMs - startMs);
                            long speedBps = (totalDone * 1000L) / elapsedMs;
                            int percent = totalBytes > 0L
                                ? (int) Math.min(99L, (totalDone * 100L) / totalBytes)
                                : 0;
                            int etaSec = (totalBytes > 0L && speedBps > 0L)
                                ? (int) Math.max(0L, (totalBytes - totalDone) / speedBps)
                                : -1;
                            dispatchUpdateProgressEvent(
                                "downloading",
                                percent,
                                totalDone,
                                totalBytes,
                                speedBps,
                                etaSec,
                                "",
                                false,
                                false,
                                ""
                            );
                        }
                    }
                    out.flush();
                }

                if (chunkFile.length() == expectedLen) {
                    return;
                }
            } catch (InterruptedException ie) {
                throw ie;
            } catch (Throwable err) {
                if (attempt >= 2) throw err;
                Thread.sleep(600L * (attempt + 1));
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Throwable ignored) {
                        // Ignore
                    }
                }
            }
        }
    }

    private void performNativeApkDownloadAndVerify(
        final String apkUrl,
        final String expectedSha256,
        final String targetVersion
    ) {
        HttpURLConnection conn = null;
        File finalApk = getCachedUpdateApkFile();
        File partApk = new File(finalApk.getParentFile(), "mishkah-update.apk.part");
        File chunksDir = new File(finalApk.getParentFile(), "chunks");
        final String userAgent = "Mishkah-Android-Updater/" + targetVersion;
        ExecutorService chunkPool = null;
        try {
            ResolvedDownloadTarget target = resolveHttpsDownloadTarget(apkUrl, userAgent);
            long totalBytes = target.totalBytes;
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long downloaded = 0L;

            // Use 6-stream parallel HTTP Range download with resume for >= 2 MB files
            if (target.supportsRange && totalBytes >= 2L * 1024L * 1024L) {
                if (!chunksDir.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    chunksDir.mkdirs();
                }
                File metaFile = new File(chunksDir, "meta.json");
                boolean canResumeChunks = false;
                if (metaFile.exists()) {
                    try (FileInputStream fis = new FileInputStream(metaFile)) {
                        byte[] raw = new byte[(int) Math.min(4096L, metaFile.length())];
                        int n = fis.read(raw);
                        if (n > 0) {
                            JSONObject m = new JSONObject(new String(raw, 0, n, StandardCharsets.UTF_8));
                            canResumeChunks =
                                apkUrl.equals(m.optString("apkUrl", ""))
                                && totalBytes == m.optLong("totalBytes", -1L)
                                && PARALLEL_APK_STREAMS == m.optInt("streams", -1);
                        }
                    } catch (Throwable ignored) {
                        canResumeChunks = false;
                    }
                }
                if (!canResumeChunks) {
                    deleteRecursive(chunksDir);
                    //noinspection ResultOfMethodCallIgnored
                    chunksDir.mkdirs();
                    JSONObject m = new JSONObject();
                    m.put("apkUrl", apkUrl);
                    m.put("totalBytes", totalBytes);
                    m.put("streams", PARALLEL_APK_STREAMS);
                    try (FileOutputStream fos = new FileOutputStream(metaFile)) {
                        fos.write(m.toString().getBytes(StandardCharsets.UTF_8));
                    }
                }

                long chunkSize = (totalBytes + PARALLEL_APK_STREAMS - 1L) / PARALLEL_APK_STREAMS;
                File[] chunkFiles = new File[PARALLEL_APK_STREAMS];
                long alreadyDone = 0L;
                for (int i = 0; i < PARALLEL_APK_STREAMS; i++) {
                    long start = i * chunkSize;
                    long end = Math.min(totalBytes - 1L, start + chunkSize - 1L);
                    long expectedLen = (end - start) + 1L;
                    chunkFiles[i] = new File(chunksDir, "chunk_" + i + ".part");
                    if (chunkFiles[i].exists()) {
                        long len = chunkFiles[i].length();
                        if (len <= expectedLen) {
                            alreadyDone += len;
                        } else {
                            //noinspection ResultOfMethodCallIgnored
                            chunkFiles[i].delete();
                        }
                    }
                }

                final AtomicLong globalDownloaded = new AtomicLong(alreadyDone);
                final AtomicLong lastEmitMsRef = new AtomicLong(0L);
                final long startMs = System.currentTimeMillis();

                chunkPool = Executors.newFixedThreadPool(PARALLEL_APK_STREAMS);
                List<Future<?>> futures = new ArrayList<>();
                for (int i = 0; i < PARALLEL_APK_STREAMS; i++) {
                    final int idx = i;
                    final long rangeStart = idx * chunkSize;
                    final long rangeEnd = Math.min(totalBytes - 1L, rangeStart + chunkSize - 1L);
                    if (rangeStart > rangeEnd) continue;
                    futures.add(chunkPool.submit(() -> {
                        try {
                            downloadChunkWithRetry(
                                target.finalUrl,
                                userAgent,
                                chunkFiles[idx],
                                rangeStart,
                                rangeEnd,
                                globalDownloaded,
                                totalBytes,
                                startMs,
                                lastEmitMsRef
                            );
                        } catch (Exception e) {
                            throw new RuntimeException(e);
                        }
                    }));
                }

                for (Future<?> f : futures) {
                    try {
                        f.get();
                    } catch (java.util.concurrent.ExecutionException ee) {
                        Throwable cause = ee.getCause();
                        if (cause instanceof RuntimeException && cause.getCause() != null) {
                            cause = cause.getCause();
                        }
                        if (cause instanceof InterruptedException) {
                            throw (InterruptedException) cause;
                        }
                        throw cause != null ? cause : ee;
                    }
                }

                // Merge chunks into partApk while computing SHA-256
                dispatchUpdateProgressEvent("verifying", 100, totalBytes, totalBytes, 0L, 0, "", false, false, "");
                if (partApk.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    partApk.delete();
                }
                byte[] mergeBuf = new byte[262144];
                try (java.io.BufferedOutputStream out = new java.io.BufferedOutputStream(new FileOutputStream(partApk), 262144)) {
                    for (File cf : chunkFiles) {
                        if (cf == null || !cf.exists()) continue;
                        try (InputStream in = new BufferedInputStream(new FileInputStream(cf), 262144)) {
                            int r;
                            while ((r = in.read(mergeBuf)) != -1) {
                                out.write(mergeBuf, 0, r);
                                digest.update(mergeBuf, 0, r);
                                downloaded += r;
                            }
                        }
                    }
                    out.flush();
                }
                deleteRecursive(chunksDir);
            } else {
                // Fallback single-stream download (with resume if server supports it)
                if (partApk.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    partApk.delete();
                }
                conn = (HttpURLConnection) new URL(target.finalUrl).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("User-Agent", userAgent);
                conn.setRequestProperty("Accept-Encoding", "identity");
                conn.connect();
                int code = conn.getResponseCode();
                if (code != HttpURLConnection.HTTP_OK) {
                    throw new IllegalStateException("http_" + code);
                }

                long startMs = System.currentTimeMillis();
                long lastEmitMs = 0L;
                byte[] buffer = new byte[131072];
                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream(), 262144);
                    java.io.BufferedOutputStream out = new java.io.BufferedOutputStream(new FileOutputStream(partApk), 262144)
                ) {
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        if (updateDownloadCancelled.get() || Thread.currentThread().isInterrupted()) {
                            throw new InterruptedException("cancelled");
                        }
                        out.write(buffer, 0, read);
                        digest.update(buffer, 0, read);
                        downloaded += read;

                        long nowMs = System.currentTimeMillis();
                        if (nowMs - lastEmitMs >= 200L) {
                            lastEmitMs = nowMs;
                            long elapsedMs = Math.max(1L, nowMs - startMs);
                            long speedBps = (downloaded * 1000L) / elapsedMs;
                            int percent = totalBytes > 0L
                                ? (int) Math.min(99L, (downloaded * 100L) / totalBytes)
                                : 0;
                            int etaSec = (totalBytes > 0L && speedBps > 0L)
                                ? (int) Math.max(0L, (totalBytes - downloaded) / speedBps)
                                : -1;
                            dispatchUpdateProgressEvent(
                                "downloading",
                                percent,
                                downloaded,
                                totalBytes,
                                speedBps,
                                etaSec,
                                "",
                                false,
                                false,
                                ""
                            );
                        }
                    }
                    out.flush();
                }

                dispatchUpdateProgressEvent(
                    "verifying",
                    100,
                    downloaded,
                    totalBytes > 0L ? totalBytes : downloaded,
                    0L,
                    0,
                    "",
                    false,
                    false,
                    ""
                );
            }

            byte[] hashBytes = digest.digest();
            StringBuilder hex = new StringBuilder(hashBytes.length * 2);
            for (byte b : hashBytes) {
                hex.append(String.format(Locale.US, "%02x", b));
            }
            String computedSha256 = hex.toString();

            boolean shaMatched = expectedSha256 != null
                && expectedSha256.matches("^[0-9a-f]{64}$")
                && expectedSha256.equalsIgnoreCase(computedSha256);
            if (!shaMatched) {
                //noinspection ResultOfMethodCallIgnored
                partApk.delete();
                dispatchUpdateProgressEvent(
                    "error",
                    0,
                    0L,
                    0L,
                    0L,
                    -1,
                    computedSha256,
                    false,
                    false,
                    "sha256_mismatch"
                );
                return;
            }

            if (finalApk.exists()) {
                //noinspection ResultOfMethodCallIgnored
                finalApk.delete();
            }
            if (!partApk.renameTo(finalApk)) {
                throw new IllegalStateException("apk_rename_failed");
            }

            // Verify APK archive package identity & prevent downgrade before allowing installation
            PackageInfo archiveInfo = getPackageManager().getPackageArchiveInfo(finalApk.getAbsolutePath(), 0);
            long archiveVerCode = 0L;
            if (archiveInfo != null) {
                archiveVerCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? archiveInfo.getLongVersionCode()
                    : archiveInfo.versionCode;
            }
            boolean pkgVerified = archiveInfo != null
                && getPackageName().equals(archiveInfo.packageName)
                && archiveVerCode >= getCurrentVersionCodeInternal();
            if (!pkgVerified) {
                //noinspection ResultOfMethodCallIgnored
                finalApk.delete();
                dispatchUpdateProgressEvent(
                    "error",
                    0,
                    0L,
                    0L,
                    0L,
                    -1,
                    computedSha256,
                    true,
                    false,
                    "package_identity_mismatch"
                );
                return;
            }

            lastVerifiedApkSha256 = computedSha256;
            getSharedPreferences(OTA_PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString("last_verified_apk_sha256", computedSha256)
                .apply();
            dispatchUpdateProgressEvent(
                "ready",
                100,
                finalApk.length(),
                finalApk.length(),
                0L,
                0,
                computedSha256,
                true,
                true,
                ""
            );
        } catch (InterruptedException cancelled) {
            // Keep chunksDir so user can seamlessly resume download later!
            dispatchUpdateProgressEvent("cancelled", 0, 0L, 0L, 0L, -1, "", false, false, "");
        } catch (Throwable err) {
            dispatchUpdateProgressEvent(
                "error",
                0,
                0L,
                0L,
                0L,
                -1,
                "",
                false,
                false,
                err.getMessage() != null ? err.getMessage() : "download_failed"
            );
        } finally {
            if (chunkPool != null) {
                try {
                    chunkPool.shutdownNow();
                } catch (Throwable ignored) {
                    // Ignore
                }
            }
            if (conn != null) {
                try {
                    conn.disconnect();
                } catch (Throwable ignored) {
                    // Ignore
                }
            }
            updateDownloadInProgress.set(false);
        }
    }

    private boolean isTrustedUpdateHttpsUrl(String urlStr) {
        if (urlStr == null || !urlStr.startsWith("https://")) return false;
        try {
            Uri uri = Uri.parse(urlStr);
            String host = uri.getHost();
            if (host == null) return false;
            String h = host.toLowerCase(Locale.US);
            return h.equals("mishkah-six.vercel.app")
                || h.equals("github.com")
                || h.equals("raw.githubusercontent.com")
                || h.equals("objects.githubusercontent.com")
                || h.equals("release-assets.githubusercontent.com")
                || h.equals("firebasestorage.googleapis.com");
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void performNativeOtaWebDownloadAndExtract(
        final String bundleUrl,
        final String expectedSha256,
        final String targetVersion
    ) {
        HttpURLConnection conn = null;
        File otaRoot = new File(getFilesDir(), "mishkah_ota");
        File zipFile = new File(getCacheDir(), "mishkah-ota-bundle.zip.part");
        String safeVer = targetVersion.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeVer.isEmpty()) safeVer = "ota";
        File targetDir = new File(otaRoot, "v_" + safeVer + "_" + System.currentTimeMillis());
        try {
            if (zipFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                zipFile.delete();
            }
            String userAgent = "Mishkah-Android-OTA/" + targetVersion;
            ResolvedDownloadTarget target = resolveHttpsDownloadTarget(bundleUrl, userAgent);

            conn = (HttpURLConnection) new URL(target.finalUrl).openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(25000);
            conn.setRequestProperty("User-Agent", userAgent);
            conn.setRequestProperty("Accept-Encoding", "identity");
            conn.connect();

            int code = conn.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) {
                throw new IllegalStateException("ota_http_" + code);
            }

            long totalBytes = target.totalBytes > 0L
                ? target.totalBytes
                : (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N ? conn.getContentLengthLong() : conn.getContentLength());

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long downloaded = 0L;
            long startMs = System.currentTimeMillis();
            long lastEmitMs = 0L;
            byte[] buf = new byte[65536];

            try (
                InputStream in = new BufferedInputStream(conn.getInputStream(), 131072);
                java.io.BufferedOutputStream out = new java.io.BufferedOutputStream(new FileOutputStream(zipFile), 131072)
            ) {
                int r;
                while ((r = in.read(buf)) != -1) {
                    if (updateDownloadCancelled.get() || Thread.currentThread().isInterrupted()) {
                        throw new InterruptedException("cancelled");
                    }
                    out.write(buf, 0, r);
                    digest.update(buf, 0, r);
                    downloaded += r;
                    long nowMs = System.currentTimeMillis();
                    if (nowMs - lastEmitMs >= 150L) {
                        lastEmitMs = nowMs;
                        long elapsedMs = Math.max(1L, nowMs - startMs);
                        long speedBps = (downloaded * 1000L) / elapsedMs;
                        int percent = totalBytes > 0L ? (int) Math.min(95L, (downloaded * 95L) / totalBytes) : 50;
                        int etaSec = (totalBytes > 0L && speedBps > 0L)
                            ? (int) Math.max(0L, (totalBytes - downloaded) / speedBps)
                            : -1;
                        dispatchUpdateProgressEvent("downloading", percent, downloaded, totalBytes, speedBps, etaSec, "", false, false, "");
                    }
                }
                out.flush();
            }

            dispatchUpdateProgressEvent("verifying", 97, downloaded, totalBytes > 0L ? totalBytes : downloaded, 0L, 0, "", false, false, "");
            byte[] hashBytes = digest.digest();
            StringBuilder hex = new StringBuilder(hashBytes.length * 2);
            for (byte b : hashBytes) {
                hex.append(String.format(Locale.US, "%02x", b));
            }
            String computedSha256 = hex.toString();
            if (expectedSha256 == null || !expectedSha256.matches("^[0-9a-f]{64}$") || !expectedSha256.equalsIgnoreCase(computedSha256)) {
                //noinspection ResultOfMethodCallIgnored
                zipFile.delete();
                dispatchUpdateProgressEvent("error", 0, 0L, 0L, 0L, -1, computedSha256, false, false, "ota_sha256_mismatch");
                return;
            }

            // Prepare clean extraction folder & hydrate heavy local static assets (audio/, data/, icons/) from APK (0 network bytes!)
            deleteRecursive(targetDir);
            if (!targetDir.mkdirs()) {
                throw new IllegalStateException("ota_mkdir_failed");
            }
            AssetManager am = getAssets();
            copyAssetTreeToDir(am, "public/audio", new File(targetDir, "audio"));
            copyAssetTreeToDir(am, "public/backdrops", new File(targetDir, "backdrops"));
            copyAssetTreeToDir(am, "public/data", new File(targetDir, "data"));
            copyAssetTreeToDir(am, "public/icons", new File(targetDir, "icons"));

            // Extract OTA zip with strict zip-slip & zip-bomb bounds
            String canonicalTarget = targetDir.getCanonicalPath() + File.separator;
            int entryCount = 0;
            long totalExtractedBytes = 0L;
            try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile), 131072))) {
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (updateDownloadCancelled.get()) {
                        throw new InterruptedException("cancelled");
                    }
                    entryCount += 1;
                    if (entryCount > MAX_OTA_ZIP_ENTRIES) {
                        throw new SecurityException("zip_bomb_entry_limit");
                    }
                    File outFile = new File(targetDir, entry.getName());
                    if (!outFile.getCanonicalPath().startsWith(canonicalTarget)) {
                        throw new SecurityException("zip_slip_blocked");
                    }
                    if (entry.isDirectory()) {
                        //noinspection ResultOfMethodCallIgnored
                        outFile.mkdirs();
                    } else {
                        File parent = outFile.getParentFile();
                        if (parent != null && !parent.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            parent.mkdirs();
                        }
                        try (java.io.BufferedOutputStream fos = new java.io.BufferedOutputStream(new FileOutputStream(outFile), 65536)) {
                            int r;
                            while ((r = zis.read(buf)) != -1) {
                                totalExtractedBytes += r;
                                if (totalExtractedBytes > MAX_OTA_EXTRACTED_BYTES) {
                                    throw new SecurityException("zip_bomb_size_limit");
                                }
                                fos.write(buf, 0, r);
                            }
                            fos.flush();
                        }
                    }
                    zis.closeEntry();
                }
            }
            //noinspection ResultOfMethodCallIgnored
            zipFile.delete();

            File indexFile = new File(targetDir, "index.html");
            if (!indexFile.exists() || indexFile.length() <= 0L) {
                deleteRecursive(targetDir);
                throw new IllegalStateException("ota_missing_index_html");
            }

            // Cleanup older OTA versions to save storage (NEVER delete the currently active OTA dir!)
            SharedPreferences otaPrefs = getSharedPreferences(OTA_PREFS_NAME, Context.MODE_PRIVATE);
            String activeOtaDir = otaPrefs.getString("activeOtaDir", "");
            File[] siblings = otaRoot.listFiles();
            if (siblings != null) {
                for (File sib : siblings) {
                    String sibPath = sib.getAbsolutePath();
                    if (!sibPath.equals(targetDir.getAbsolutePath()) && !sibPath.equals(activeOtaDir)) {
                        deleteRecursive(sib);
                    }
                }
            }

            stagedOtaDirPath = targetDir.getAbsolutePath();
            stagedOtaVersion = targetVersion;

            dispatchUpdateProgressEvent(
                "ota-ready",
                100,
                downloaded,
                totalBytes > 0L ? totalBytes : downloaded,
                0L,
                0,
                computedSha256,
                true,
                true,
                ""
            );
        } catch (InterruptedException cancelled) {
            //noinspection ResultOfMethodCallIgnored
            zipFile.delete();
            dispatchUpdateProgressEvent("cancelled", 0, 0L, 0L, 0L, -1, "", false, false, "");
        } catch (Throwable err) {
            //noinspection ResultOfMethodCallIgnored
            zipFile.delete();
            dispatchUpdateProgressEvent(
                "error",
                0,
                0L,
                0L,
                0L,
                -1,
                "",
                false,
                false,
                err.getMessage() != null ? err.getMessage() : "ota_download_failed"
            );
        } finally {
            if (conn != null) {
                try {
                    conn.disconnect();
                } catch (Throwable ignored) {
                    // Ignore
                }
            }
            updateDownloadInProgress.set(false);
        }
    }

    private String buildFoldableMetricsJson() {
        JSONObject obj = new JSONObject();
        try {
            Configuration cfg = getResources().getConfiguration();
            int sw = cfg.smallestScreenWidthDp;
            int wDp = cfg.screenWidthDp;
            int hDp = cfg.screenHeightDp;
            double aspect = (double) wDp / Math.max(1.0, (double) hDp);
            boolean isMultiWindow = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInMultiWindowMode();
            boolean isCoverCompact = (wDp <= 368 && hDp >= 650 && aspect < 0.49) || (Math.max(wDp, hDp) <= 460 && Math.min(wDp, hDp) >= 240);
            boolean isBookLayout = sw >= 580 && wDp >= 580 && (aspect >= 0.72 && aspect <= 1.48);
            boolean isFoldableSize = sw >= 580 || isCoverCompact;

            obj.put("screenWidthDp", wDp);
            obj.put("screenHeightDp", hDp);
            obj.put("smallestScreenWidthDp", sw);
            obj.put("isInMultiWindow", isMultiWindow);
            obj.put("isFoldableSize", isFoldableSize);
            obj.put("isBookLayout", isBookLayout);
            obj.put("isCoverCompact", isCoverCompact);
            obj.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
            obj.put("model", Build.MODEL != null ? Build.MODEL : "");
        } catch (Throwable ignored) {
            // Partial JSON fallback
        }
        return obj.toString();
    }

    private void dispatchFoldableMetricsToWeb() {
        final String metricsJson = buildFoldableMetricsJson();
        runOnUiThread(() -> {
            if (bridge == null) return;
            WebView webView = bridge.getWebView();
            if (webView != null) {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('mishkah-foldable-change',{detail:"
                        + metricsJson
                        + "}));",
                    null
                );
            }
        });
    }

    private String resolveEffectiveGoogleWebClientId(String candidate) {
        if (candidate != null && !candidate.trim().isEmpty()) {
            return candidate.trim();
        }
        try {
            int resId = getResources().getIdentifier("default_web_client_id", "string", getPackageName());
            if (resId != 0) {
                String resVal = getString(resId);
                if (resVal != null && !resVal.trim().isEmpty()) {
                    return resVal.trim();
                }
            }
        } catch (Throwable ignored) {
            // Fallback
        }
        return "";
    }

    @SuppressWarnings("deprecation")
    private String computeAppSha1Hex() {
        try {
            PackageInfo pkgInfo;
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pkgInfo = getPackageManager().getPackageInfo(
                    getPackageName(),
                    PackageManager.GET_SIGNING_CERTIFICATES
                );
                sigs = pkgInfo.signingInfo != null ? pkgInfo.signingInfo.getApkContentsSigners() : null;
            } else {
                pkgInfo = getPackageManager().getPackageInfo(
                    getPackageName(),
                    PackageManager.GET_SIGNATURES
                );
                sigs = pkgInfo.signatures;
            }
            if (sigs == null || sigs.length == 0) return "";
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(sigs[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(':');
                sb.append(String.format(Locale.US, "%02X", digest[i]));
            }
            return sb.toString();
        } catch (Throwable ignored) {
            return "";
        }
    }

    private void resolveGoogleAuthJs(
        final String requestId,
        final boolean success,
        final JSONObject payload,
        final String errorCode
    ) {
        runOnUiThread(() -> {
            if (bridge == null) return;
            WebView webView = bridge.getWebView();
            if (webView == null) return;
            String payloadStr = payload != null ? payload.toString() : "{}";
            String js = "window.__mishkahGoogleAuthResult && window.__mishkahGoogleAuthResult("
                + JSONObject.quote(requestId != null ? requestId : "")
                + ","
                + (success ? "true" : "false")
                + ","
                + JSONObject.quote(payloadStr)
                + ","
                + JSONObject.quote(errorCode != null ? errorCode : "")
                + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void launchNativeGoogleSignIn(
        final String requestId,
        final String rawWebClientId,
        final boolean forceAccountPicker
    ) {
        final String clientId = resolveEffectiveGoogleWebClientId(rawWebClientId);
        if (clientId.isEmpty()) {
            resolveGoogleAuthJs(requestId, false, null, "missing_web_client_id");
            return;
        }
        lastGoogleWebClientId = clientId;
        pendingGoogleAuthReqId = requestId;

        runOnUiThread(() -> {
            try {
                CredentialManager cm = CredentialManager.create(MainActivity.this);
                GetCredentialRequest.Builder reqBuilder = new GetCredentialRequest.Builder();
                if (forceAccountPicker) {
                    GetSignInWithGoogleOption signInOpt = new GetSignInWithGoogleOption.Builder(clientId)
                        .build();
                    reqBuilder.addCredentialOption(signInOpt);
                } else {
                    GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                        .setFilterByAuthorizedAccounts(false)
                        .setServerClientId(clientId)
                        .setAutoSelectEnabled(false)
                        .build();
                    reqBuilder.addCredentialOption(googleIdOption);
                }

                cm.getCredentialAsync(
                    MainActivity.this,
                    reqBuilder.build(),
                    null,
                    getMainExecutor(),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse response) {
                            try {
                                Credential cred = response.getCredential();
                                if (cred instanceof CustomCredential &&
                                    GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(cred.getType())) {
                                    GoogleIdTokenCredential googleCred =
                                        GoogleIdTokenCredential.createFrom(cred.getData());
                                    JSONObject out = new JSONObject();
                                    out.put("idToken", googleCred.getIdToken());
                                    out.put("email", googleCred.getId() != null ? googleCred.getId() : "");
                                    out.put("displayName", googleCred.getDisplayName() != null ? googleCred.getDisplayName() : "");
                                    out.put("photoUrl", googleCred.getProfilePictureUri() != null ? googleCred.getProfilePictureUri().toString() : "");
                                    resolveGoogleAuthJs(requestId, true, out, "");
                                    return;
                                }
                                launchLegacyGoogleSignInFallback(requestId, clientId);
                            } catch (Throwable t) {
                                launchLegacyGoogleSignInFallback(requestId, clientId);
                            }
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException e) {
                            String msg = e.getMessage() != null ? e.getMessage().toLowerCase(Locale.US) : "";
                            String cls = e.getClass().getSimpleName().toLowerCase(Locale.US);
                            if (cls.contains("cancel") || msg.contains("cancel")) {
                                resolveGoogleAuthJs(requestId, false, null, "cancelled");
                                return;
                            }
                            launchLegacyGoogleSignInFallback(requestId, clientId);
                        }
                    }
                );
            } catch (Throwable t) {
                launchLegacyGoogleSignInFallback(requestId, clientId);
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void launchLegacyGoogleSignInFallback(final String requestId, final String clientId) {
        if (googleSignInLauncher == null) {
            resolveGoogleAuthJs(requestId, false, null, "launcher_unavailable");
            return;
        }
        try {
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(clientId)
                .requestEmail()
                .requestProfile()
                .build();
            GoogleSignInClient client = GoogleSignIn.getClient(MainActivity.this, gso);
            client.signOut().addOnCompleteListener(task -> {
                try {
                    pendingGoogleAuthReqId = requestId;
                    googleSignInLauncher.launch(client.getSignInIntent());
                } catch (Throwable err) {
                    resolveGoogleAuthJs(requestId, false, null, err.getMessage() != null ? err.getMessage() : "google_signin_failed");
                }
            });
        } catch (Throwable t) {
            resolveGoogleAuthJs(requestId, false, null, t.getMessage() != null ? t.getMessage() : "google_signin_failed");
        }
    }

    @SuppressWarnings("deprecation")
    private void registerGoogleSignInLauncher() {
        googleSignInLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                String reqId = pendingGoogleAuthReqId != null ? pendingGoogleAuthReqId : "";
                pendingGoogleAuthReqId = null;
                if (result.getData() == null) {
                    resolveGoogleAuthJs(reqId, false, null, "cancelled");
                    return;
                }
                try {
                    Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(result.getData());
                    GoogleSignInAccount account = task.getResult(ApiException.class);
                    if (account != null && account.getIdToken() != null && !account.getIdToken().isEmpty()) {
                        JSONObject out = new JSONObject();
                        out.put("idToken", account.getIdToken());
                        out.put("email", account.getEmail() != null ? account.getEmail() : "");
                        out.put("displayName", account.getDisplayName() != null ? account.getDisplayName() : "");
                        out.put("photoUrl", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
                        resolveGoogleAuthJs(reqId, true, out, "");
                    } else {
                        resolveGoogleAuthJs(reqId, false, null, "missing_id_token");
                    }
                } catch (ApiException apiEx) {
                    int code = apiEx.getStatusCode();
                    String errKey = (code == 12501) ? "cancelled" : ("api_error_" + code);
                    resolveGoogleAuthJs(reqId, false, null, errKey);
                } catch (Throwable t) {
                    resolveGoogleAuthJs(reqId, false, null, t.getMessage() != null ? t.getMessage() : "google_signin_failed");
                }
            }
        );
    }

    @SuppressWarnings("deprecation")
    private void performNativeGoogleSignOut() {
        runOnUiThread(() -> {
            try {
                CredentialManager cm = CredentialManager.create(MainActivity.this);
                cm.clearCredentialStateAsync(
                    new ClearCredentialStateRequest(),
                    null,
                    getMainExecutor(),
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override
                        public void onResult(Void unused) {
                            // Cleared
                        }

                        @Override
                        public void onError(@NonNull ClearCredentialException e) {
                            // Ignore
                        }
                    }
                );
            } catch (Throwable ignored) {
                // Ignore
            }
            try {
                String cid = resolveEffectiveGoogleWebClientId(lastGoogleWebClientId);
                if (!cid.isEmpty()) {
                    GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                        .requestIdToken(cid)
                        .requestEmail()
                        .build();
                    GoogleSignIn.getClient(MainActivity.this, gso).signOut();
                }
            } catch (Throwable ignored) {
                // Ignore
            }
        });
    }

    @SuppressWarnings("deprecation")
    private void registerRingtonePickerLauncher() {
        ringtonePickerLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() != RESULT_OK || result.getData() == null) return;
                try {
                    Intent data = result.getData();
                    Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        ? data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri.class)
                        : data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
                    if (uri == null) return;
                    String title = "نغمة الهاتف المخصصة";
                    try {
                        Ringtone r = RingtoneManager.getRingtone(MainActivity.this, uri);
                        if (r != null) {
                            String resolved = r.getTitle(MainActivity.this);
                            if (resolved != null && !resolved.isEmpty()) {
                                title = resolved;
                            }
                        }
                    } catch (Throwable ignored) {
                        // Keep default label
                    }
                    JSONObject detail = new JSONObject();
                    detail.put("uri", uri.toString());
                    detail.put("title", title);
                    final String js = "window.dispatchEvent(new CustomEvent('mishkah-ringtone-picked',{detail:"
                        + detail.toString()
                        + "}));";
                    runOnUiThread(() -> {
                        if (bridge != null && bridge.getWebView() != null) {
                            bridge.getWebView().evaluateJavascript(js, null);
                        }
                    });
                } catch (Throwable ignored) {
                    // Ignore malformed result
                }
            }
        );
    }

    @SuppressWarnings("deprecation")
    @RequiresApi(Build.VERSION_CODES.Q)
    private static void configureApi29Credential(BiometricPrompt.Builder builder) {
        builder.setDeviceCredentialAllowed(true);
    }
}
