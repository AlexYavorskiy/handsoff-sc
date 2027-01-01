package local.vektor;

import org.junit.Test;
import static org.junit.Assert.*;
import java.net.*;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public class ProfileWireTest {
    private static String key(){return UUID.randomUUID().toString().replace("-","").toUpperCase(java.util.Locale.US);}
    @Test public void onlyPrivateNetworks(){
        assertFalse(ProfileWire.lan("127.0.0.1"));
        assertFalse(ProfileWire.lan("host.invalid"));
        assertFalse(ProfileWire.lan("8.8.8.8"));
        assertTrue(ProfileWire.lan("172.16.0.18"));
        assertTrue(ProfileWire.lan("192.168.10.11"));
    }
    private void run(boolean sameKey)throws Exception{
        String shared=key(),body="{\"label\":\"Фары · 灯光 · Tür\"}";
        AtomicBoolean delivered=new AtomicBoolean();
        try(ServerSocket server=new ServerSocket(0,2,InetAddress.getLoopbackAddress())){
            CompletableFuture<Void> listener=CompletableFuture.runAsync(()->{
                try(Socket peer=server.accept()){
                    ProfileWire.serve(peer,shared,payload->{
                        delivered.set(true);
                        assertEquals(body,payload);
                        return "OK";
                    });
                }catch(Exception e){if(sameKey)throw new AssertionError(e);}
            });
            try(Socket client=new Socket(server.getInetAddress(),server.getLocalPort())){
                if(sameKey)assertEquals("OK",ProfileWire.exchange(client,shared,body));
                else assertThrows(Exception.class,()->ProfileWire.exchange(client,key(),body));
            }
            listener.get(10,TimeUnit.SECONDS);
            assertEquals(sameKey,delivered.get());
        }
    }
    @Test public void authorizedSync()throws Exception{run(true);}
    @Test public void unpairedDoesNotReachProfiles()throws Exception{run(false);}
}
