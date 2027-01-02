package local.vektor;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.SystemClock;
import android.util.Base64;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiConsumer;

// One foreground request per utterance. Keep only the current clip, in memory.
final class SpeechInput {
    static final int REQUEST = 61;
    private static final int RATE = 16000, CHUNK = RATE / 50;
    private final Activity owner;
    private final BiConsumer<String,String> send;
    private final ExecutorService input = Executors.newSingleThreadExecutor();
    private volatile int active;
    private boolean continuous;

    SpeechInput(Activity owner, BiConsumer<String,String> send) {
        this.owner = owner;
        this.send = send;
    }
    void cancel() { active = 0; }
    void destroy() { cancel(); input.shutdownNow(); }

    void start(int id,boolean handsFree) {
        if (id <= 0 || active != 0) return;
        active = id;
        continuous = handsFree;
        if (owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            owner.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST);
        } else input.execute(() -> record(id,continuous));
    }

    void permissionResult() {
        if (active == 0) return;
        int id = active;
        if (owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
            finish(id, "micError", "Нет доступа к микрофону. Проверьте разрешение в настройках Android.");
        else input.execute(() -> record(id,continuous));
    }

    private void finish(int id, String event, String value) {
        owner.runOnUiThread(() -> {
            if (active != id) return;
            active = 0;
            send.accept(event, id + "|" + value);
        });
    }

    private void record(int id, boolean handsFree) {
        if (active != id) return;
        if (owner.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            finish(id, "micError", "Нет доступа к микрофону"); return;
        }
        AudioRecord recorder = null;
        try {
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            recorder = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, CHUNK * 8));
            if (active != id) return;
            recorder.startRecording();
            if (recorder.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IllegalStateException();
            owner.runOnUiThread(() -> { if (active == id) send.accept("listening", id + "|"); });
            VoiceClip clip=new VoiceClip(handsFree);
            byte[] block=new byte[CHUNK*2];
            boolean started=false;
            while(active==id){
                int n=recorder.read(block,0,block.length,AudioRecord.READ_NON_BLOCKING);
                if(n<0)throw new IllegalStateException();
                if(n==0){SystemClock.sleep(10);continue;}
                if(clip.push(block,n))break;
                if(handsFree&&!started&&clip.hasSpeech()){
                    started=true;
                    owner.runOnUiThread(() -> { if(active==id)send.accept("voiceStart",id+"|"); });
                }
            }
            if(active!=id)return;
            if(!clip.complete())finish(id,handsFree?"retry":"micError","Не слышно конца фразы. Повторите команду в тишине.");
            else finish(id, "pcm", Base64.encodeToString(clip.bytes,0,clip.size,Base64.NO_WRAP));
        } catch (RuntimeException problem) {
            finish(id, "micError", "Микрофон недоступен. Закройте другие приложения записи.");
        } finally {
            if (recorder != null) recorder.release();
        }
    }
}
