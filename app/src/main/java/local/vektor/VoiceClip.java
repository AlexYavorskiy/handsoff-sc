package local.vektor;

// Shared 16 kHz mono PCM16 endpoint detector. Hands-free keeps a bounded pre-roll while idle.
final class VoiceClip {
    private static final int RATE=16000, PRE=RATE/2;
    final byte[] bytes=new byte[10*RATE];
    private final boolean continuous;
    int size;
    private int loud,quiet;
    VoiceClip(boolean continuous){this.continuous=continuous;}
    boolean push(byte[] block,int n){
        n=Math.min(n,bytes.length-size);
        long energy=0;
        for(int i=0;i<n-1;i+=2){
            int s=(block[i]&255)|(block[i+1]<<8);
            energy+=(long)s*s;
        }
        System.arraycopy(block,0,bytes,size,n);
        size+=n;
        if(energy>(long)(n/2)*310*310){loud+=n/2;quiet=0;}
        else quiet=Math.min(RATE,quiet+n/2);
        if(continuous && loud<RATE/8 && quiet>RATE/5)loud=0;
        if(continuous && loud==0 && size>PRE){
            System.arraycopy(bytes,size-PRE,bytes,0,PRE);
            size=PRE;
        }
        return size==bytes.length || (loud>=RATE/8 && quiet>RATE*3/5);
    }
    // Once speech has started it stays latched until this clip is handed to TinyASR.
    boolean hasSpeech(){return loud>=RATE/8;}
    boolean complete(){return quiet>=RATE/6 && size>=RATE/2;}
}
