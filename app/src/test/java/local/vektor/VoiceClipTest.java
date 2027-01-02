package local.vektor;

import org.junit.Test;
import static org.junit.Assert.*;

public class VoiceClipTest {
    private final byte[] silence = new byte[640];
    private final byte[] tone = new byte[640];
    public VoiceClipTest(){
        for(int i=1;i<tone.length;i+=2)tone[i]=12;
    }
    @Test public void handsFreeKeepsBoundedPrerollAndCompletesAfterPause(){
        VoiceClip c=new VoiceClip(true);
        for(int i=0;i<3000;i++)assertFalse(c.push(silence,640));
        assertEquals(8000,c.size);
        for(int i=0;i<40;i++)assertFalse(c.push(tone,640));
        for(int i=0;i<30;i++)assertFalse(c.push(silence,640));
        assertTrue(c.push(silence,640));
        assertTrue(c.complete());
    }
    @Test public void speechStartStaysLatchedThroughPausesButIgnoresClicks(){
        VoiceClip c=new VoiceClip(true);
        assertFalse(c.hasSpeech());
        c.push(tone,640);
        for(int i=0;i<20;i++)c.push(silence,640);
        assertFalse(c.hasSpeech());
        for(int i=0;i<7;i++)c.push(tone,640);
        assertTrue(c.hasSpeech());
        for(int i=0;i<25;i++)c.push(silence,640);
        assertTrue(c.hasSpeech());
    }
    @Test public void neverAcceptTruncatedAudio(){
        VoiceClip c=new VoiceClip(true);
        for(int i=0;i<249;i++)assertFalse(c.push(tone,640));
        assertTrue(c.push(tone,640));
        assertFalse(c.complete());
    }
    @Test public void singleUtteranceTimesOutOnSilence(){
        VoiceClip c=new VoiceClip(false);
        for(int i=0;i<249;i++)assertFalse(c.push(silence,640));
        assertTrue(c.push(silence,640));
        assertTrue(c.complete());
    }
}
