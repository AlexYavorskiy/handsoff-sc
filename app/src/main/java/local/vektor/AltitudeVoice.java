package local.vektor;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.util.Set;

// UI thread only. Zero prepares a local voice, -1 cancels, positive values replace speech.
// Never enqueue readings received during initialization.
final class AltitudeVoice {
    private final Context context;
    private final Runnable unavailable;
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private String language;
    private boolean ready;
    private int generation;

    AltitudeVoice(Context context, Runnable unavailable) {
        this.context = context.getApplicationContext();
        this.unavailable = unavailable;
    }

    void close() {
        generation++;
        ready = false;
        if (engine != null) {
            engine.stop();
            engine.shutdown();
            engine = null;
        }
    }

    private void fail(int token) {
        if (token != generation) return;
        close();
        unavailable.run();
    }

    private void configure(int token, int result) {
        if (token != generation) return;
        try {
            if (result == TextToSpeech.SUCCESS) {
                Set<Voice> voices = engine.getVoices();
                Voice selected = null;
                if (voices != null) for (Voice v : voices) {
                    if (v.isNetworkConnectionRequired() || !language.equals(v.getLocale().getLanguage())) continue;
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    if (selected == null || v.getLatency() < selected.getLatency()) selected = v;
                }
                if (selected != null && engine.setVoice(selected) == TextToSpeech.SUCCESS) {
                    engine.setSpeechRate(1.15f);
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        public void onStart(String id) { }
                        public void onDone(String id) { }
                        public void onError(String id) { main.post(() -> fail(token)); }
                    });
                    ready = true;
                    return;
                }
            }
        } catch (RuntimeException ignored) { }
        fail(token);
    }

    void update(String lang, int meters) {
        if (lang == null || !lang.matches("ru|en|de|zh") || meters > 500) return;
        if (meters < 0) { close(); return; }
        try {
            if (engine == null || !lang.equals(language)) {
                close();
                language = lang;
                int token = generation;
                engine = new TextToSpeech(context, result -> main.post(() -> configure(token, result)));
                main.postDelayed(() -> { if (!ready) fail(token); }, 6000);
            } else if (ready && meters > 0) {
                if (engine.speak(Integer.toString(meters), TextToSpeech.QUEUE_FLUSH, null,
                        "alt-" + meters) == TextToSpeech.ERROR) fail(generation);
            }
        } catch (RuntimeException ignored) { fail(generation); }
    }
}
