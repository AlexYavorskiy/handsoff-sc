package local.vektor;

import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.function.Function;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONObject;

// Bounded single-request local channels. Profiles and crew have separate keys, ports and protocol labels.
final class ProfileWire {
    static final int PORT = 2943;
    private static final int LIMIT = 2097152;
    private static final SecureRandom rng = new SecureRandom();

    static boolean lan(String address) {
        return address!=null && GameLink.privateHost(address) && !"127.0.0.1".equals(address);
    }
    private static byte[] random(int count) {
        byte[] bytes=new byte[count];
        rng.nextBytes(bytes);
        return bytes;
    }
    private static SecretKeySpec secret(String hex) throws IOException {
        if(!hex.matches("[A-F0-9]{32}"))throw new IOException();
        byte[] bytes=new byte[16];
        for(int i=0;i<16;i++)bytes[i]=(byte)Integer.parseInt(hex.substring(i*2,i*2+2),16);
        return new SecretKeySpec(bytes,"AES");
    }

    private final String protocol;
    private final int limit;
    private final DataInputStream input;
    private final DataOutputStream output;
    private final SecretKeySpec key;
    private final byte[] client,server;
    private ProfileWire(Socket socket,String hex,boolean accepting,boolean crew) throws Exception {
        protocol=crew?"HandsoffSC/crew/1":"HandsoffSC/profiles/1";
        limit=crew?32768:LIMIT;
        socket.setSoTimeout(crew?3500:5500);
        key=secret(hex);
        input=new DataInputStream(socket.getInputStream());
        output=new DataOutputStream(socket.getOutputStream());
        if(accepting){
            client=read(16);server=random(16);output.write(server);
        }else{
            client=random(16);output.write(client);server=read(16);
        }
    }
    private byte[] read(int length) throws IOException {
        byte[] bytes=new byte[length];
        input.readFully(bytes);
        return bytes;
    }
    private Cipher cipher(int mode,byte[] iv,int direction) throws Exception {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(mode,key,new GCMParameterSpec(128,iv));
        c.updateAAD(protocol.getBytes(StandardCharsets.US_ASCII));
        c.updateAAD(client);
        c.updateAAD(server);
        c.updateAAD(new byte[]{(byte)direction});
        return c;
    }
    private void write(String body,int direction) throws Exception {
        byte[] payload=body.getBytes(StandardCharsets.UTF_8);
        if(payload.length>limit)throw new IOException();
        byte[] iv=random(12);
        byte[] encrypted=cipher(Cipher.ENCRYPT_MODE,iv,direction).doFinal(payload);
        output.writeInt(encrypted.length);
        output.write(iv);
        output.write(encrypted);
        output.flush();
    }
    private String receive(int direction) throws Exception {
        int n=input.readInt();
        if(n<16||n>limit+16)throw new IOException();
        byte[] iv=read(12);
        byte[] decoded=cipher(Cipher.DECRYPT_MODE,iv,direction).doFinal(read(n));
        return new String(decoded,StandardCharsets.UTF_8);
    }

    static void serve(Socket socket,String secret,Function<String,String> handle) throws Exception {
        serve(socket,secret,handle,false);
    }
    static void serve(Socket socket,String secret,Function<String,String> handle,boolean crew) throws Exception {
        ProfileWire channel=new ProfileWire(socket,secret,true,crew);
        String reply=handle.apply(channel.receive(1));
        channel.write(reply,2);
    }
    static String exchange(Socket socket,String secret,String body) throws Exception {
        return exchange(socket,secret,body,false);
    }
    static String exchange(Socket socket,String secret,String body,boolean crew) throws Exception {
        ProfileWire channel=new ProfileWire(socket,secret,false,crew);
        channel.write(body,1);
        return channel.receive(2);
    }

    static String call(JSONObject job) {
        int id=job.optInt("id",0);
        String ip=job.optString("ip","");
        try(Socket socket=new Socket()){
            if(!lan(ip))throw new IOException();
            socket.connect(new InetSocketAddress(ip,PORT),2500);
            String reply=exchange(socket,job.getString("key"),job.getString("body"));
            return new JSONObject().put("kind","reply").put("id",id).put("body",reply).toString();
        }catch(Exception e){
            return "{\"kind\":\"reply\",\"id\":"+id+"}";
        }
    }
}
