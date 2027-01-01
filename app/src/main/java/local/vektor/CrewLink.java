package local.vektor;

import java.io.IOException;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONObject;

// Explicit opt-in room on one private interface. A peer can only submit a room
// message to the host. It cannot reach dispatch(), game transport or profile APIs.
final class CrewLink {
    static final int PORT = 2944;
    private final Consumer<String> send;
    private final ExecutorService control = Executors.newSingleThreadExecutor();
    private final ExecutorService peers = Executors.newFixedThreadPool(8);
    private final ExecutorService caller = Executors.newSingleThreadExecutor();
    private final Semaphore slots = new Semaphore(8);
    private final Map<Integer, CompletableFuture<String>> requests = new ConcurrentHashMap<>();
    private final Set<Socket> clients = ConcurrentHashMap.newKeySet();
    private final AtomicInteger ids = new AtomicInteger();
    private volatile ServerSocket listener;
    private volatile boolean closed;

    CrewLink(Consumer<String> send) { this.send = send; }

    static boolean allowed(String ip) {
        if (ip == null || !ip.matches("(0|[1-9][0-9]{0,2})(\\.(0|[1-9][0-9]{0,2})){3}")) return false;
        String[] parts = ip.split("\\.");
        for (String p : parts) if (Integer.parseInt(p)>255) return false;
        int a=Integer.parseInt(parts[0]), b=Integer.parseInt(parts[1]);
        return a==10 || a==192 && b==168 || a==172 && b>=16 && b<=31 || a==100 && b>=64 && b<=127;
    }

    private Set<String> addresses() throws Exception {
        Set<String> result = new LinkedHashSet<>();
        for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!net.isUp() || net.isLoopback()) continue;
            for (InetAddress a : Collections.list(net.getInetAddresses()))
                if (a instanceof Inet4Address && allowed(a.getHostAddress())) result.add(a.getHostAddress());
        }
        return result;
    }

    private void emit(String kind,int id,Object value) {
        try {
            if (!closed) send.accept(new JSONObject().put("kind",kind).put("id",id).put("value",value).toString());
        } catch (Exception ignored) {}
    }

    void dispatch(String encoded) {
        if (closed || encoded==null || encoded.length()>65536) return;
        try {
            JSONObject job = new JSONObject(encoded);
            int id = job.optInt("id",0);
            switch (job.getString("op")) {
                case "ips":
                    control.execute(() -> {
                        try { emit("ips",id,new JSONArray(addresses())); }
                        catch (Exception e) { emit("ips",id,new JSONArray()); }
                    });
                    break;
                case "listen": control.execute(() -> listen(job,id)); break;
                case "stop": control.execute(this::stop); break;
                case "call": caller.execute(() -> call(job,id)); break;
                case "answer":
                    CompletableFuture<String> request = requests.get(id);
                    if (request!=null) request.complete(job.getString("body"));
                    break;
            }
        } catch (Exception ignored) {}
    }

    private synchronized void listen(JSONObject job,int id) {
        stop();
        if (closed) return;
        try {
            String ip=job.getString("ip"), key=job.getString("key");
            if (!addresses().contains(ip) || !key.matches("[A-F0-9]{32}")) throw new IOException();
            ServerSocket server=new ServerSocket(PORT,8,InetAddress.getByName(ip));
            listener=server;
            Thread t=new Thread(() -> accept(server,key,id),"Crew room");
            t.setDaemon(true);
            t.start();
            emit("listening",id,true);
        } catch (Exception e) { emit("listening",id,false); }
    }

    private void accept(ServerSocket server,String key,int owner) {
        try {
            while (listener==server) {
                Socket s=server.accept();
                if (listener!=server || !allowed(s.getInetAddress().getHostAddress()) || !slots.tryAcquire()) {
                    s.close();
                    continue;
                }
                clients.add(s);
                try {
                    peers.execute(() -> {
                        try (Socket client=s) {
                            ProfileWire.serve(client,key,body -> query(server,body,owner),true);
                        } catch (Exception ignored) {
                            // Failed authentication and expired connections are not UI events.
                        } finally { clients.remove(s); slots.release(); }
                    });
                } catch (RejectedExecutionException e) {
                    slots.release();clients.remove(s);s.close();
                }
            }
        } catch (IOException e) {
            if (listener==server) emit("listening",owner,false);
        }
    }

    private String query(ServerSocket server,String body,int owner) {
        if (body.length()>1024) return "{}";
        int id=ids.incrementAndGet();
        CompletableFuture<String> reply=new CompletableFuture<>();
        requests.put(id,reply);
        try {
            if (listener!=server) return "{}";
            emit("request",id,new JSONObject().put("owner",owner).put("body",body));
            return reply.get(2400,TimeUnit.MILLISECONDS);
        } catch (Exception e) { return "{}"; }
        finally { requests.remove(id); }
    }

    private void call(JSONObject job,int id) {
        try (Socket s=new Socket()) {
            String ip=job.getString("ip"),body=job.getString("body");
            if (!allowed(ip) || body.length()>1024) throw new IOException();
            s.connect(new InetSocketAddress(ip,PORT),2200);
            emit("response",id,ProfileWire.exchange(s,job.getString("key"),body,true));
        } catch (Exception e) { emit("response",id,null); }
    }

    private synchronized void stop() {
        ServerSocket server=listener;
        listener=null;
        if (server!=null) try { server.close(); } catch (IOException ignored) {}
        for (Socket s : clients) try { s.close(); } catch (IOException ignored) {}
        for (CompletableFuture<String> f : requests.values()) f.cancel(false);
        requests.clear();
    }

    void close() {
        closed=true;
        stop();
        control.shutdownNow();caller.shutdownNow();peers.shutdownNow();
    }
}
