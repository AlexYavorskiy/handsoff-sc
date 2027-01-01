package local.vektor;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.WindowManager;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.content.res.AssetFileDescriptor;
import android.util.Base64;
import java.io.IOException;
import java.io.InputStream;
import org.json.JSONObject;

public final class PanelActivity extends Activity {
    private WebView panel;
    private GameLink link;
    private int generation;
    private boolean visible;
    private SpeechInput microphone;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        microphone = new SpeechInput(this, this::send);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
                             WindowManager.LayoutParams.FLAG_SECURE);
        panel = new WebView(this);
        panel.setBackgroundColor(0xff081019);
        panel.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings settings = panel.getSettings();
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        panel.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
        });
        panel.addJavascriptInterface(new Controls(), "Vektor");
        FrameLayout root = new FrameLayout(this);
        root.addView(panel);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(
                    android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout()
                    | android.view.WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        panel.loadUrl("file:///android_asset/index.html");
    }

    private void send(String event, String value) {
        panel.evaluateJavascript("window.feed && window.feed(" + JSONObject.quote(event) + ","
            + JSONObject.quote(value) + ")", null);
    }

    private void stopLink() {
        generation++;
        if (link != null) link.close();
        link = null;
    }

    public final class Controls {
        @JavascriptInterface public void connect(String ip, String phrase, boolean writable) {
            runOnUiThread(() -> {
                if (!visible || ip == null || phrase == null) return;
                stopLink();
                int current = generation;
                link = new GameLink(SystemClock::elapsedRealtime, (event, text) -> {
                    long created = SystemClock.elapsedRealtime();
                    runOnUiThread(() -> {
                        if (current != generation || !visible) return;
                        if ("frame".equals(event) && SystemClock.elapsedRealtime() - created > 500) return;
                        send(event, text);
                    });
                });
                GameLink session = link;
                new Thread(() -> session.open(ip, phrase, writable, 2942), "Telemetry").start();
            });
        }
        @JavascriptInterface public void press(String id, String ship) {
            runOnUiThread(() -> {
                if (visible && link != null && id != null) link.press(id, ship);
            });
        }
        @JavascriptInterface public String readProfiles() {
            return getSharedPreferences("layout",MODE_PRIVATE).getString("profiles", "{}");
        }
        @JavascriptInterface public boolean saveProfiles(String json) {
            return json != null && json.length() < 524288
                && getSharedPreferences("layout",MODE_PRIVATE).edit().putString("profiles", json).commit();
        }
        @JavascriptInterface public String language() {
            return getSharedPreferences("layout",MODE_PRIVATE).getString("language","");
        }
        @JavascriptInterface public boolean setLanguage(String value) {
            return value != null && value.matches("ru|en|de|zh")
                && getSharedPreferences("layout",MODE_PRIVATE).edit().putString("language",value).commit();
        }
        @JavascriptInterface public void listen(int ticket,boolean continuous) {
            runOnUiThread(() -> { if (visible) microphone.start(ticket,continuous); });
        }
        @JavascriptInterface public void cancelVoice() { runOnUiThread(microphone::cancel); }

        // Read a bounded chunk from one of three uncompressed, packaged assets only.
        @JavascriptInterface public String voiceBytes(String key, int offset) {
            if (offset < 0 || key == null) return null;
            String name;
            switch (key) {
                case "ru": name="ru.bin";break;
                case "de": name="de.bin";break;
                case "zh": name="zh.bin";break;
                case "vad": name="vad.bin";break;
                case "engine": name="engine.wasm";break;
                default: return null;
            }
            try (AssetFileDescriptor fd = getAssets().openFd("tiny/"+name);
                 InputStream stream = fd.createInputStream()) {
                long remaining = fd.getLength()-offset;
                if (remaining <= 0) return "";
                int skipped=0;
                while (skipped<offset) {
                    long n=stream.skip(offset-skipped);
                    if (n<=0) return null;
                    skipped+=n;
                }
                byte[] part = new byte[(int)Math.min(remaining, 196608L)];
                int filled=0;
                while (filled<part.length) {
                    int n=stream.read(part,filled,part.length-filled);
                    if (n<=0) return null;
                    filled+=n;
                }
                return Base64.encodeToString(part,Base64.NO_WRAP);
            } catch (IOException e) { return null; }
        }
        @JavascriptInterface public void disconnect() { runOnUiThread(PanelActivity.this::stopLink); }
    }

    @Override protected void onStart() {
        super.onStart();
        visible = true;
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == SpeechInput.REQUEST && visible) microphone.permissionResult();
    }
    @Override protected void onStop() {
        visible = false;
        microphone.cancel();
        stopLink();
        send("background", "");
        super.onStop();
    }
    @Override public void onBackPressed() {
        panel.evaluateJavascript("typeof back === 'function' && back()", result -> {
            if (!"true".equals(result)) finish();
        });
    }
    @Override protected void onDestroy() {
        microphone.destroy();
        stopLink();
        panel.removeJavascriptInterface("Vektor");
        panel.destroy();
        super.onDestroy();
    }
}
