package local.vektor;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.util.Set;
import java.util.function.IntConsumer;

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
    // A separate instance handles spoken replies. Only one utterance can be outstanding.
    private int ticket;
    private String answer;
    private final IntConsumer completion;

    AltitudeVoice(Context context, Runnable unavailable) {
        this(context, unavailable, null);
    }

    AltitudeVoice(Context context, Runnable unavailable, IntConsumer completion) {
        this.context = context.getApplicationContext();
        this.completion = completion;
        this.unavailable = unavailable;
    }

    void close() {
        generation++;
        ticket = 0;
        answer = null;
        ready = false;
        if (engine != null) {
            engine.stop();
            engine.shutdown();
            engine = null;
        }
    }

    private void fail(int token) {
        if (token != generation) return;
        int id = ticket;
        close();
        if (completion == null) unavailable.run();
        else if (id > 0) completion.accept(-id);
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
                        public void onDone(String id) { main.post(() -> finished(token, id, true)); }
                        public void onError(String id) { main.post(() -> finished(token, id, false)); }
                        public void onStop(String id, boolean interrupted) { if (completion != null) onError(id); }
                    });
                    ready = true;
                    if (ticket > 0) speakAnswer();
                    return;
                }
            }
        } catch (RuntimeException ignored) { }
        fail(token);
    }

    private void finished(int token, String id, boolean ok) {
        if (token != generation) return;
        if (completion == null) {
            if (!ok && id.startsWith("alt-")) fail(token);
        } else if (ticket > 0 && Integer.toString(ticket).equals(id)) {
            int done = ticket;
            ticket = 0;
            completion.accept(ok ? done : -done);
        }
    }

    void reply(String lang, String text, int id) {
        if (id <= 0) { close(); return; }
        if (text == null || text.isEmpty() || text.length() > 3500 ||
                lang == null || !lang.matches("ru|en|de|zh")) {
            completion.accept(-id);
            return;
        }
        update(lang, 0);
        if (engine == null) { completion.accept(-id); return; }
        answer = text;
        ticket = id;
        if (ready) speakAnswer();
    }

    private void speakAnswer() {
        String text = answer;
        answer = null;
        try {
            if (engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, Integer.toString(ticket))
                    == TextToSpeech.ERROR) fail(generation);
        } catch (RuntimeException ignored) { fail(generation); }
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
