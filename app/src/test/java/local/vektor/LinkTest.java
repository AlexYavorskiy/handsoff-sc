package local.vektor;

import org.junit.*;
import org.json.JSONObject;
import static org.junit.Assert.*;
import io.grpc.*;
import io.grpc.stub.StreamObserver;
import io.grpc.netty.shaded.io.grpc.netty.NettyServerBuilder;
import java.net.InetSocketAddress;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import sc.game.telemetry.v1.Api.*;
import sc.game.telemetry.v1.Types.*;
import sc.game.telemetry.v1.GameTelemetryServiceGrpc;

public class LinkTest {
    private final AtomicLong clock = new AtomicLong(10000);
    private final BlockingQueue<String> results = new LinkedBlockingQueue<>();
    private final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
    private final BlockingQueue<String> catalogs = new LinkedBlockingQueue<>();
    private final BlockingQueue<String> errors = new LinkedBlockingQueue<>();
    private final AtomicInteger actions = new AtomicInteger();
    private final GameLink link = new GameLink(clock::get, (k,v) -> {
        switch(k) {
            case "frame": frames.add(v); break;
            case "catalog": catalogs.add(v); break;
            case "result": results.add(v); break;
            case "error": errors.add(v); break;
        }
    });
    private Server server;

    private static TelemetryStreamResponse sample(long seq) {
        return TelemetryStreamResponse.newBuilder()
            .setHeader(FrameHeader.newBuilder().setSequence(seq))
            .setGame(GameFrame.newBuilder().setStateValue(3))
            .setVehicle(VehicleFrame.newBuilder().setState(VehicleState.newBuilder()
                .setName("Test ship").setTypeValue(1).setHealth(0)
                .setFlight(VehicleFlight.newBuilder().setState(VehicleFlightState.newBuilder().setGearValue(2))
                    .setInstruments(VehicleFlightInstruments.newBuilder().setQuantumFuel(0)))))
            .setActor(ActorFrame.newBuilder().setState(ActorState.newBuilder()
                .setCrewRoleValue(1).setPlayerName("PRIVATE"))).build();
    }

    private void connect(String phrase, boolean writable) throws Exception {
        server = NettyServerBuilder.forAddress(new InetSocketAddress("127.0.0.1",0))
            .intercept(new ServerInterceptor() {
                public <Req,Resp> ServerCall.Listener<Req> interceptCall(ServerCall<Req,Resp> call, Metadata headers,
                      ServerCallHandler<Req,Resp> next) {
                    if ("Bearer test-only".equals(headers.get(Metadata.Key.of("authorization",Metadata.ASCII_STRING_MARSHALLER))))
                        return next.startCall(call, headers);
                    call.close(Status.UNAUTHENTICATED, new Metadata());
                    return new ServerCall.Listener<Req>() {};
                }
            }).addService(new GameTelemetryServiceGrpc.GameTelemetryServiceImplBase() {
                public void telemetryStream(TelemetryStreamRequest request, StreamObserver<TelemetryStreamResponse> out) {
                    out.onNext(sample(10));
                }
                public void listTriggerableActions(ListTriggerableActionsRequest r, StreamObserver<ListTriggerableActionsResponse> out) {
                    out.onNext(ListTriggerableActionsResponse.newBuilder()
                        .addActions(TriggerableAction.newBuilder().setActionName("v_atc_request"))
                        .addActions(TriggerableAction.newBuilder().setActionName("v_self_destruct")).build());
                    out.onCompleted();
                }
                public void triggerGameAction(TriggerGameActionRequest r, StreamObserver<TriggerGameActionResponse> out) {
                    actions.incrementAndGet();
                    out.onNext(TriggerGameActionResponse.newBuilder().setStatusValue(
                        r.getActionName().equals("v_atc_request") && !r.hasHoldMs() ? 1 : 2).build());
                    out.onCompleted();
                }
            }).build().start();
        link.open("127.0.0.1",phrase,writable,server.getPort());
    }
    @After public void close() {
        link.close();
        if (server != null) server.shutdownNow();
    }
    @Test public void stableShipClassAndServerStats() throws Exception {
        TelemetryStreamResponse f = sample(10);
        assertEquals("name:Test ship", Instruments.shipKey(f));
        VehicleState v = f.getVehicle().getState().toBuilder().setClassName("AEGS_Avenger_Titan").build();
        f=f.toBuilder().setVehicle(VehicleFrame.newBuilder().setState(v)).build();
        assertEquals("class:AEGS_Avenger_Titan",Instruments.read(f).getString("shipKey"));
        assertFalse(Instruments.read(f).has("debug"));
        GameDebugInfo.Builder d=GameDebugInfo.newBuilder().setFps(84).setShardName("EU")
            .setNetwork(NetworkStats.newBuilder().setPingMs(65).setPacketLossPercent(0));
        assertFalse(Instruments.diagnostic(d.build()).has("server"));
        d.setServer(ServerPerformance.newBuilder().setFps(17.5f).setMinFrameTimeMs(21).setMaxFrameTimeMs(77).setHitchCount(4));
        JSONObject j = Instruments.read(f.toBuilder().clearVehicle().setGame(GameFrame.newBuilder()
            .setStateValue(3).setDebug(d)).build()).getJSONObject("debug");
        assertEquals(17.5,j.getDouble("server"),0.01);
        assertEquals(84,j.getInt("fps"));
        assertEquals(0,j.getInt("loss"));
        assertEquals(65,j.getInt("ping"));
        assertEquals(4,j.getInt("hitches"));
        assertFalse(j.has("gpu"));
    }
    @Test public void changedShipRejectsPreviousCommand() throws Exception {
        connect("test-only",true);
        assertNotNull(frames.poll(5,TimeUnit.SECONDS));
        assertNotNull(catalogs.poll(5,TimeUnit.SECONDS));
        link.press("v_atc_request","class:OTHER");
        assertTrue(results.remove().contains("недоступна"));
        assertEquals(0, actions.get());
    }
    @Test public void restrictEndpoints() {
        for (String host : new String[]{"127.0.0.1","10.1.1.3","172.16.0.1","172.31.255.3","192.168.10.11"})
            assertTrue(GameLink.privateHost(host));
        for (String host : new String[]{"172.15.0.1","172.32.0.1","10.10.0.300","127.1","10.01.3.2","1.1.1.1","10.1.2.3.test","host"})
            assertFalse(GameLink.privateHost(host));
    }
    @Test public void missingIsNotZero() throws Exception {
        JSONObject j = Instruments.read(sample(7));
        assertEquals(2, j.getInt("gear"));
        assertEquals(0, j.getInt("qt"));
        assertEquals(0, j.getInt("hull"));
        assertFalse(j.has("alt"));
        assertFalse(j.has("shield"));
        assertFalse(j.toString().contains("PRIVATE"));
        assertFalse(Instruments.pilot(sample(7).toBuilder().clearActor().build()));
    }
    @Test public void oneTapOneCommand() throws Exception {
        connect("test-only",true);
        assertNotNull(frames.poll(5,TimeUnit.SECONDS));
        assertEquals("[\"v_atc_request\"]",catalogs.poll(5,TimeUnit.SECONDS));
        assertEquals(0,actions.get());
        link.press("v_atc_request","name:Test ship");
        assertEquals("Игра приняла команду",results.poll(3,TimeUnit.SECONDS));
        link.press("v_atc_request","name:Test ship");
        assertTrue(results.remove().contains("Подождите"));
        clock.addAndGet(300);
        link.press("v_self_destruct","name:Test ship");
        link.press("v_lights_on","name:Test ship");
        assertEquals(2,results.size());
        clock.addAndGet(1500);
        link.frameArrived(sample(10));
        assertTrue(frames.isEmpty());
        link.press("v_atc_request","name:Test ship");
        link.frameArrived(sample(11).toBuilder().setGame(GameFrame.newBuilder()
            .setStateValue(3).setMenuOpen(true)).build());
        link.press("v_atc_request","name:Test ship");
        assertEquals(4,results.size());
        assertEquals(1,actions.get());
    }
    @Test public void badCode() throws Exception {
        connect("wrong",false);
        assertTrue(errors.poll(5,TimeUnit.SECONDS).contains("Passphrase"));
        assertTrue(frames.isEmpty());
    }
    @Test public void readOnly() throws Exception {
        connect("test-only", false);
        assertNotNull(frames.poll(5,TimeUnit.SECONDS));
        assertEquals("[]",catalogs.remove());
        link.press("v_atc_request","name:Test ship");
        assertTrue(results.remove().contains("недоступна"));
        assertEquals(0,actions.get());
    }
}
