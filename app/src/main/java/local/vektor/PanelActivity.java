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
    private volatile boolean visible;
    private volatile boolean stopped;
    private final java.util.concurrent.ExecutorService profileIO=java.util.concurrent.Executors.newSingleThreadExecutor();
    private SpeechInput microphone;
    private AltitudeVoice altitude, replies;
    private CrewLink crew;
    private android.webkit.ValueCallback<android.net.Uri[]> mapPicker;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        crew = new CrewLink(value -> runOnUiThread(() -> {
            if (!stopped) send("crew",value);
        }));
        altitude = new AltitudeVoice(this, () -> {
            if (visible && !stopped) send("altitudeError", "");
        });
        replies = new AltitudeVoice(this, null, id -> {
            if (visible && !stopped) send("uttered", Integer.toString(id));
        });
        microphone = new SpeechInput(this, this::send);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
                             WindowManager.LayoutParams.FLAG_SECURE);
        panel = new WebView(this);
        panel.setBackgroundColor(0xff081019);
        panel.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings settings = panel.getSettings();
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        // Crew needs outbound WebSocket signaling. The asset CSP permits only PeerServer and the Crew service.
        // Leave Android file and content access disabled. Never load a remote document.
        settings.setJavaScriptEnabled(true);
        panel.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                String scheme=r.getUrl().getScheme();
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    return new android.webkit.WebResourceResponse("text/plain","utf-8",null);
                }
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
        });
        panel.setWebChromeClient(new android.webkit.WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,
                    android.webkit.ValueCallback<android.net.Uri[]> callback, FileChooserParams params) {
                if (!visible || mapPicker != null) return false;
                android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(android.content.Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");
                intent.putExtra(android.content.Intent.EXTRA_MIME_TYPES, new String[]{"image/png","image/jpeg","image/webp"});
                try {
                    mapPicker=callback;
                    startActivityForResult(intent, 873);
                    return true;
                } catch (android.content.ActivityNotFoundException ex) { mapPicker=null; return false; }
            }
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

    @Override protected void onActivityResult(int requestCode,int resultCode,android.content.Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if (requestCode==873 && mapPicker!=null) {
            android.net.Uri uri=resultCode==RESULT_OK && data!=null ? data.getData() : null;
            mapPicker.onReceiveValue(uri!=null && "content".equals(uri.getScheme()) ? new android.net.Uri[]{uri} : null);
            mapPicker=null;
        }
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
        @JavascriptInterface public String readDisplay() {
            return getSharedPreferences("layout",MODE_PRIVATE).getString("display", "{}");
        }
        @JavascriptInterface public boolean saveDisplay(String json) {
            return json != null && json.length() < 256 &&
                getSharedPreferences("layout",MODE_PRIVATE).edit().putString("display",json).commit();
        }
        @JavascriptInterface public void narrate(String language, String line, int ticket) {
            runOnUiThread(() -> {
                if (visible && !stopped) replies.reply(language, line, ticket);
            });
        }
        @JavascriptInterface public void altitude(String lang, int meters) {
            long created = SystemClock.elapsedRealtime();
            runOnUiThread(() -> {
                if (visible && !stopped && (meters <= 0 || SystemClock.elapsedRealtime()-created < 450))
                    altitude.update(lang, meters);
            });
        }
        @JavascriptInterface public String readProfiles() {
            return getSharedPreferences("layout",MODE_PRIVATE).getString("profiles", "{}");
        }
        @JavascriptInterface public boolean saveProfiles(String json) {
            return json != null && json.length() < 524288
                && getSharedPreferences("layout",MODE_PRIVATE).edit().putString("profiles", json).commit();
        }
        @JavascriptInterface public String readSyncBase() {
            return getSharedPreferences("sync",MODE_PRIVATE).getString("base","");
        }
        @JavascriptInterface public boolean saveSyncBase(String json) {
            return json!=null && json.length()<530000 &&
                getSharedPreferences("sync",MODE_PRIVATE).edit().putString("base",json).commit();
        }
        @JavascriptInterface public void openUEX(String url) {
            if (url==null || url.length()>1024 ||
                !url.matches("https://uexcorp[.]space/(?:(?:commodities|items)/info/name/[a-z0-9-]+/|commodities/|search[?]q=[A-Za-z0-9%._~!*'()-]+)")) return;
            runOnUiThread(()->{
                if (!visible || stopped) return;
                try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))); }
                catch (android.content.ActivityNotFoundException ignored) {}
            });
        }
        @JavascriptInterface public void crew(String message) {
            if(!stopped && message!=null && message.length()<=65536) crew.dispatch(message);
        }
        @JavascriptInterface public void cloudKey(String value) {
            if(stopped)return;
            profileIO.execute(()->{
                try{
                    PairingStore vault=new PairingStore(PanelActivity.this,true);
                    if(value==null){
                        String stored=vault.read();
                        runOnUiThread(()->{if(!stopped)send("cloudKey",stored);});
                    }else if(!value.matches("(?:[A-F0-9]{32})?") || !vault.save(value))throw new IOException();
                }catch(Exception e){
                    runOnUiThread(()->{if(!stopped)send("cloudFailed","");});
                }
            });
        }
        @JavascriptInterface public void sync(String encoded) {
            if(stopped||encoded==null||encoded.length()>3000000)return;
            profileIO.execute(()->{
                try{
                    JSONObject job=new JSONObject(encoded);
                    String op=job.getString("op");
                    if("call".equals(op)){
                        if(!visible)return;
                        String value=ProfileWire.call(job);
                        runOnUiThread(()->{if(!stopped)send("sync",value);});
                    }else if("load".equals(op)){
                        String value=new PairingStore(PanelActivity.this).read();
                        runOnUiThread(()->{if(!stopped)send("syncLoad",value);});
                    }else if("save".equals(op)){
                        if(!new PairingStore(PanelActivity.this).save(job.getString("value")))throw new IOException();
                    }
                }catch(Exception e){
                    runOnUiThread(()->{if(!stopped)send("syncFailed","");});
                }
            });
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
        send("foreground", "");
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == SpeechInput.REQUEST && visible) microphone.permissionResult();
    }
    @Override protected void onStop() {
        visible = false;
        altitude.close();
        replies.close();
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
        stopped=true;
        if (mapPicker!=null) { mapPicker.onReceiveValue(null); mapPicker=null; }
        crew.close();
        profileIO.shutdown();
        altitude.close();
        replies.close();
        microphone.destroy();
        stopLink();
        panel.removeJavascriptInterface("Vektor");
        panel.destroy();
        super.onDestroy();
    }
}
