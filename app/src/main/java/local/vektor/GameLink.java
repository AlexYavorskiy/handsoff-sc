package local.vektor;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;
import java.util.function.LongSupplier;

import org.json.JSONArray;
import org.json.JSONException;

import io.grpc.ManagedChannel;
import io.grpc.Metadata;
import io.grpc.Status;
import io.grpc.okhttp.OkHttpChannelBuilder;
import io.grpc.stub.MetadataUtils;
import io.grpc.stub.StreamObserver;
import sc.game.telemetry.v1.Api.*;
import sc.game.telemetry.v1.GameTelemetryServiceGrpc;
import sc.game.telemetry.v1.GameTelemetryServiceGrpc.GameTelemetryServiceStub;

// Single connection, no offline queue, no replay of inputs on transport failure.
final class GameLink {
    static final Set<String> PANEL = new HashSet<>(Arrays.asList(
        "v_flightready", "v_atc_request", "v_atc_loading_area_request",
        "v_deploy_landing_system", "v_retract_landing_system", "v_vtol_on", "v_vtol_off",
        "v_lights_on", "v_lights_off", "v_invoke_ping", "v_master_mode_set_nav",
        "v_master_mode_set_scm", "v_starmap", "v_set_quantum_mode", "v_toggle_qdrive_engagement",
        "v_close_all_doors", "v_open_all_doors", "v_unlock_all_doors", "v_lock_all_doors",
        "v_power_set_thrusters_on", "v_power_set_thrusters_off",
        "v_power_set_shields_on", "v_power_set_shields_off",
        "v_ifcs_vector_decoupling_on", "v_ifcs_vector_decoupling_off",
        "v_ifcs_gsafe_on", "v_ifcs_gsafe_off", "v_ifcs_proximity_assist_on", "v_ifcs_proximity_assist_off",
        "v_ifcs_speed_limiter_on", "v_ifcs_speed_limiter_off",
        "v_set_flight_mode", "v_set_scan_mode", "v_scanning_trigger_scan",
        "v_inc_scan_focus_level", "v_dec_scan_focus_level", "v_set_mining_mode",
        "v_toggle_mining_laser_type", "v_mining_use_consumable1", "v_mining_use_consumable2",
        "v_mining_use_consumable3", "v_set_salvage_mode", "v_salvage_focus_left",
        "v_salvage_focus_right", "v_salvage_focus_all_heads", "v_salvage_reset_gimbal"
    ));
    private final Set<String> supported = new HashSet<>();
    private final LongSupplier now;
    private final BiConsumer<String,String> output;
    private ManagedChannel channel;
    private GameTelemetryServiceStub rpc;
    private boolean ended, busy, seated, received;
    private String currentShip = "";
    private long sequence, lastFrame, lastDraw = -1000, lastTap = -1000;

    GameLink(LongSupplier now, BiConsumer<String,String> output) {
        this.now = now;
        this.output = output;
    }

    static boolean privateHost(String ip) {
        if ("127.0.0.1".equals(ip)) return true;
        String[] parts = ip.split("\\.", -1);
        if (parts.length != 4) return false;
        for (String p : parts)
            if (!p.matches("0|[1-9][0-9]{0,2}") || Integer.parseInt(p) > 255) return false;
        int b = Integer.parseInt(parts[1]);
        return parts[0].equals("10") || (parts[0].equals("192") && b == 168)
            || (parts[0].equals("172") && b >= 16 && b <= 31);
    }

    synchronized void open(String ip, String phrase, boolean commands, int port) {
        if (ended || channel != null) return;
        if (!privateHost(ip) || !phrase.matches("[!-~]{1,256}")) {
            fail("Проверьте локальный IPv4 и код телеметрии");
            return;
        }
        try {
            Metadata auth = new Metadata();
            auth.put(Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER), "Bearer " + phrase);
            channel = OkHttpChannelBuilder.forAddress(ip, port).usePlaintext().disableRetry().build();
            rpc = GameTelemetryServiceGrpc.newStub(channel)
                .withInterceptors(MetadataUtils.newAttachHeadersInterceptor(auth));
            rpc.telemetryStream(TelemetryStreamRequest.getDefaultInstance(), new StreamObserver<TelemetryStreamResponse>() {
                public void onNext(TelemetryStreamResponse frame) { frameArrived(frame); }
                public void onError(Throwable t) { fail(explain(t)); }
                public void onCompleted() { fail("Игра закрыла соединение"); }
            });
            if (commands) rpc.withDeadlineAfter(6, TimeUnit.SECONDS)
                .listTriggerableActions(ListTriggerableActionsRequest.getDefaultInstance(), new StreamObserver<ListTriggerableActionsResponse>() {
                    public void onNext(ListTriggerableActionsResponse list) { catalog(list); }
                    public void onCompleted() {}
                    public void onError(Throwable t) { listFailed(t); }
                });
            else output.accept("catalog","[]");
        } catch (RuntimeException e) { fail("Не удалось запустить клиент телеметрии"); }
    }

    private synchronized void catalog(ListTriggerableActionsResponse list) {
        if (ended) return;
        for (TriggerableAction a : list.getActionsList())
            if (PANEL.contains(a.getActionName())) supported.add(a.getActionName());
        output.accept("catalog", new JSONArray(supported).toString());
    }

    private synchronized void listFailed(Throwable t) {
        if (ended) return;
        if (Status.fromThrowable(t).getCode() == Status.Code.UNAUTHENTICATED) fail(explain(t));
        else output.accept("catalog","[]");
    }

    synchronized void frameArrived(TelemetryStreamResponse f) {
        if (ended || !f.hasHeader()) return;
        long n = f.getHeader().getSequence();
        if (received && Long.compareUnsigned(n, sequence) <= 0) return;
        sequence = n;
        received = true;
        lastFrame = now.getAsLong();
        boolean wasSeated = seated;
        seated = Instruments.pilot(f);
        String identity = Instruments.shipKey(f);
        if (lastFrame - lastDraw < 95 && seated == wasSeated && currentShip.equals(identity)) return;
        currentShip = identity;
        lastDraw = lastFrame;
        try { output.accept("frame", Instruments.read(f).toString()); }
        catch (JSONException | IllegalArgumentException e) { fail("Некорректный кадр телеметрии"); }
    }

    synchronized void press(String id, String expectedShip) {
        if (ended) return;
        long time = now.getAsLong();
        if (!seated || !currentShip.equals(expectedShip) || time - lastFrame >= 1500 || !supported.contains(id)) {
            output.accept("result","Команда сейчас недоступна");
            return;
        }
        if (busy || time - lastTap < 250) {
            output.accept("result","Подождите перед следующей командой");
            return;
        }
        busy = true;
        lastTap = time;
        rpc.withDeadlineAfter(1500, TimeUnit.MILLISECONDS)
            .triggerGameAction(TriggerGameActionRequest.newBuilder().setActionName(id).build(),
                new StreamObserver<TriggerGameActionResponse>() {
                    public void onNext(TriggerGameActionResponse response) { result(response.getStatusValue()); }
                    public void onCompleted() {}
                    public void onError(Throwable t) { actionFailed(t); }
                });
    }

    private synchronized void result(int status) {
        if (ended) return;
        busy = false;
        String[] messages = {"Нет подтверждения", "Игра приняла команду", "Неизвестная команда",
            "Команда недоступна в этом режиме", "Слишком частые нажатия", "Ошибка выполнения",
            "Удержание недоступно", "Игра заблокировала команду"};
        output.accept("result", messages[status > 0 && status < messages.length ? status : 0]);
    }

    private synchronized void actionFailed(Throwable t) {
        if (ended) return;
        busy = false;
        if (Status.fromThrowable(t).getCode() == Status.Code.UNAUTHENTICATED) fail(explain(t));
        else output.accept("result","Нет подтверждения. Проверьте корабль");
    }

    private static String explain(Throwable t) {
        switch (Status.fromThrowable(t).getCode()) {
            case UNAUTHENTICATED: return "Проверьте код Game Telemetry Passphrase";
            case RESOURCE_EXHAUSTED: return "Слишком много попыток. Подождите";
            case PERMISSION_DENIED: return "Игра запретила доступ к телеметрии";
            default: return "Нет связи. Проверьте адрес ПК и Game Telemetry";
        }
    }

    private synchronized void fail(String message) {
        if (ended) return;
        close();
        output.accept("error", message);
    }

    synchronized void close() {
        ended = true;
        if (channel != null) channel.shutdownNow();
        rpc = null;
        channel = null;
        supported.clear();
    }
}
