package local.vektor;

import org.junit.Test;
import static org.junit.Assert.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public class CrewLinkTest {
    @Test public void onlyLocalOrOverlayAddresses() {
        for(String ip:new String[]{"192.168.3.4","172.30.0.2","10.9.9.1","100.64.0.2","100.127.255.8"})
            assertTrue(ip,CrewLink.allowed(ip));
        for(String ip:new String[]{"127.0.0.1","0.0.0.0","9.9.9.9","100.63.99.1","100.128.0.1",
                "10.0.0.999","010.1.1.1","localhost","172.32.0.1","10.0.0.1:2942"})
            assertFalse(ip,CrewLink.allowed(ip));
        assertNotEquals(ProfileWire.PORT,CrewLink.PORT);
    }

    @Test public void crewAndProfileChannelsRemainSeparate() throws Exception {
        String key="0123456789ABCDEF0123456789ABCDEF";
        try(ServerSocket server=new ServerSocket(0,4,InetAddress.getLoopbackAddress())){
            CompletableFuture<Integer> handled=CompletableFuture.supplyAsync(()->{
                int count=0;
                for(int i=0;i<2;i++)try(Socket s=server.accept()){
                    ProfileWire.serve(s,key,body -> "crew-"+body,true);
                    count++;
                }catch(Exception ignored){}
                return count;
            });
            try(Socket client=new Socket(server.getInetAddress(),server.getLocalPort())){
                assertEquals("crew-Экипаж",ProfileWire.exchange(client,key,"Экипаж",true));
            }
            try(Socket client=new Socket(server.getInetAddress(),server.getLocalPort())){
                ProfileWire.exchange(client,key,"profile");
                fail("Wrong channel accepted");
            }catch(java.io.IOException expected){}
            assertEquals(Integer.valueOf(1),handled.get(6,TimeUnit.SECONDS));
        }
    }

    @Test public void rejectsPublicDestinationWithoutSending() throws Exception {
        BlockingQueue<String> events=new LinkedBlockingQueue<>();
        CrewLink link=new CrewLink(events::add);
        try{
            link.dispatch(new JSONObject().put("op","call").put("ip","example.invalid")
                .put("id",9).put("body","{}").toString());
            JSONObject response=new JSONObject(events.poll(2,TimeUnit.SECONDS));
            assertEquals("response",response.getString("kind"));
            assertEquals(9,response.getInt("id"));
            assertFalse(response.has("value"));
        }finally{link.close();}
    }
}
