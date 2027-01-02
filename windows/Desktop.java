package local.vektor;

import java.io.*;
import java.util.Base64;
import java.nio.charset.StandardCharsets;
import javax.sound.sampled.*;
import org.json.JSONArray;

// Game credentials stay on inherited pipes. Optional profile sync has a separate listener.
public final class Desktop {
    private static volatile int ticket;
    private static volatile long generation;
    private static GameLink link;
    private static final CrewLink crew=new CrewLink(value->send("crew",value));
    private static final ProfileHub hub=new ProfileHub(value->send("sync",value));
    private static final PrintWriter output=new PrintWriter(new OutputStreamWriter(System.out,StandardCharsets.UTF_8),true);
    private static synchronized void send(String event,String data){
        output.println(new JSONArray().put(event).put(data));
    }
    private static void close(){
        generation++;
        if(link!=null)link.close();
        link=null;
    }
    private static void record(int id,boolean continuous){
        AudioFormat format=new AudioFormat(16000f,16,1,true,false);
        try(TargetDataLine line=AudioSystem.getTargetDataLine(format)){
            if(ticket!=id)return;
            line.open(format,12800);
            line.start();
            send("listening",id+"|");
            byte[] block=new byte[640];
            VoiceClip clip=new VoiceClip(continuous);
            boolean started=false;
            while(ticket==id){
                int n=line.read(block,0,block.length);
                if(n<=0)throw new IOException();
                if(clip.push(block,n))break;
                if(continuous&&!started&&clip.hasSpeech()){
                    started=true;
                    send("voiceStart",id+"|");
                }
            }
            if(ticket!=id)return;
            if(!clip.complete())send(continuous?"retry":"micError",id+"|Не слышно конца фразы. Повторите команду в тишине.");
            else send("pcm",id+"|"+Base64.getEncoder().encodeToString(java.util.Arrays.copyOf(clip.bytes,clip.size)));
        }catch(Exception e){
            if(ticket==id)send("micError",id+"|Проверьте микрофон по умолчанию и доступ к нему в Windows.");
        }
    }
    private static void dispatch(JSONArray msg){
        switch(msg.getString(0)){
            case "crew":crew.dispatch(msg.getString(1));break;
            case "sync":hub.dispatch(new org.json.JSONObject(msg.getString(1)));break;
            case "connect":
                close();
                long session=generation;
                link=new GameLink(()->System.nanoTime()/1000000L,(event,value)->{
                    if(session==generation)send(event,value);
                });
                link.open(msg.getString(1),msg.getString(2),msg.getBoolean(3),2942);
                break;
            case "press":
                if(link!=null)link.press(msg.getString(1),msg.getString(2));
                break;
            case "disconnect": close();break;
            case "listen":
                int id=msg.getInt(1);
                boolean continuous=msg.getBoolean(2);
                ticket=id;
                Thread.ofPlatform().daemon().name("Voice").start(()->record(id,continuous));
                break;
            case "cancel": ticket=0;break;
        }
    }
    public static void main(String[] args)throws Exception{
        BufferedReader in=new BufferedReader(new InputStreamReader(System.in,StandardCharsets.UTF_8));
        try{
            send("ready","");
            for(String line;(line=in.readLine())!=null;){
                if(line.length()>4000000)continue;
                try{dispatch(new JSONArray(line));}
                catch(RuntimeException e){send("error","Ошибка подключения");}
            }
        }finally{ticket=0;crew.close();hub.close();close();}
    }
}
