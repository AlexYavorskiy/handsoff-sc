package local.vektor;

import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;
import org.json.JSONObject;
import org.json.JSONArray;

// Windows host. Only authenticated profile messages reach the single UI writer.
final class ProfileHub {
    private final Consumer<String> send;
    private final AtomicLong ids=new AtomicLong();
    private final ConcurrentMap<Long,CompletableFuture<String>> requests=new ConcurrentHashMap<>();
    private final Semaphore slots=new Semaphore(6);
    private volatile ServerSocket listener;
    private final Set<Socket> clients=ConcurrentHashMap.newKeySet();

    ProfileHub(Consumer<String> send){this.send=send;}
    private Set<String> addresses() throws Exception {
        Set<String> ips=new LinkedHashSet<>();
        for(NetworkInterface network:Collections.list(NetworkInterface.getNetworkInterfaces())){
            if(!network.isUp()||network.isLoopback())continue;
            for(InetAddress addr:Collections.list(network.getInetAddresses())){
                if(addr instanceof Inet4Address && ProfileWire.lan(addr.getHostAddress()))ips.add(addr.getHostAddress());
            }
        }
        return ips;
    }
    void dispatch(JSONObject job){
        switch(job.getString("op")){
            case "ips":
                Thread.startVirtualThread(()->{
                    try{send.accept(new JSONObject().put("kind","ips").put("ips",new JSONArray(addresses())).toString());}
                    catch(Exception e){send.accept("{\"kind\":\"ips\",\"ips\":[]}");}
                });
                break;
            case "listen":
                close();
                try{
                    String ip=job.getString("ip"),key=job.getString("key");
                    if(!addresses().contains(ip)||!key.matches("[A-F0-9]{32}"))throw new IllegalArgumentException();
                    ServerSocket server=new ServerSocket(ProfileWire.PORT,6,InetAddress.getByName(ip));
                    listener=server;
                    send.accept("{\"kind\":\"host\",\"ok\":true}");
                    Thread.ofPlatform().daemon().name("Profile hub").start(()->accept(server,key));
                }catch(Exception e){send.accept("{\"kind\":\"host\",\"ok\":false}");}
                break;
            case "close":close();break;
            case "call":Thread.startVirtualThread(()->send.accept(ProfileWire.call(job)));break;
            case "reply":
                CompletableFuture<String> future=requests.remove(job.getLong("id"));
                if(future!=null)future.complete(job.getString("body"));
                break;
        }
    }
    private void accept(ServerSocket server,String key){
        try{
            while(listener==server){
                Socket socket=server.accept();
                if(!ProfileWire.lan(socket.getInetAddress().getHostAddress())||!slots.tryAcquire()){
                    socket.close();
                    continue;
                }
                clients.add(socket);
                Thread.startVirtualThread(()->{
                    try(socket){
                        ProfileWire.serve(socket,key,body->request(server,body));
                    }catch(Exception ignored){/* no details on authentication failures */}
                    finally{clients.remove(socket);slots.release();}
                });
            }
        }catch(Exception e){
            if(listener==server)send.accept("{\"kind\":\"host\",\"ok\":false}");
        }
    }
    private String request(ServerSocket server,String body){
        long id=ids.incrementAndGet();
        CompletableFuture<String> result=new CompletableFuture<>();
        requests.put(id,result);
        try{
            synchronized(this){
                if(listener!=server)return "{}";
                send.accept(new JSONObject().put("kind","request").put("id",id).put("body",body).toString());
            }
            return result.get(4,TimeUnit.SECONDS);
        }catch(Exception e){return "{}";}
        finally{requests.remove(id);}
    }
    synchronized void close(){
        ServerSocket server=listener;
        listener=null;
        if(server!=null)try{server.close();}catch(Exception ignored){}
        for(Socket socket:clients)try{socket.close();}catch(Exception ignored){}
        for(CompletableFuture<String> pending:requests.values())pending.cancel(false);
        requests.clear();
    }
}
