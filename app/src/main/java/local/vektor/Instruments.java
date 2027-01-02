package local.vektor;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONArray;

import sc.game.telemetry.v1.Api.TelemetryStreamResponse;
import sc.game.telemetry.v1.Types.*;

// Keep missing values distinct from real zeros. Never forward the full player record.
final class Instruments {
    static String shipKey(TelemetryStreamResponse frame) {
        VehicleState v = frame.getVehicle().getState();
        if (v.getTypeValue() != 1) return "";
        if (!v.getClassName().trim().isEmpty()) return "class:" + v.getClassName().trim();
        return v.getName().trim().isEmpty() ? "" : "name:" + v.getName().trim();
    }

    static JSONObject diagnostic(GameDebugInfo d) throws JSONException {
        JSONObject o = new JSONObject();
        o.put("fps", d.getFps()).put("frame", d.getFrameTimeMs())
            .put("main", d.getMainThreadMs()).put("render", d.getRenderThreadMs());
        if (d.hasGpuMs()) o.put("gpu", d.getGpuMs());
        if (d.hasVram()) o.put("vram", d.getVram().getUsedMb()).put("budget", d.getVram().getBudgetMb());
        if (d.hasShardName()) o.put("shard", d.getShardName());
        if (d.hasShardId()) o.put("shardId", d.getShardId());
        if (d.hasNetwork()) {
            NetworkStats n = d.getNetwork();
            o.put("ping", n.getPingMs()).put("loss", n.getPacketLossPercent())
             .put("incoming", Integer.toUnsignedLong(n.getBitsPerSecondIn()))
             .put("outgoing", Integer.toUnsignedLong(n.getBitsPerSecondOut()));
        }
        if (d.hasServer()) {
            ServerPerformance s = d.getServer();
            o.put("server", s.getFps()).put("min", s.getMinFrameTimeMs())
             .put("max", s.getMaxFrameTimeMs()).put("hitches", Integer.toUnsignedLong(s.getHitchCount()));
        }
        return o;
    }

    static boolean pilot(TelemetryStreamResponse f) {
        return f.getGame().getStateValue() == 3 && !f.getGame().getMenuOpen()
            && f.getActor().getState().getCrewRoleValue() == 1
            && f.getVehicle().getState().getTypeValue() == 1;
    }

    private static void flag(JSONObject j, String key, Availability a) throws JSONException {
        j.put(key, a.getActive()).put(key + "Enabled", a.getEnabled());
    }

    static JSONObject read(TelemetryStreamResponse f) throws JSONException {
        JSONObject j = new JSONObject();
        GameFrame g = f.getGame();
        if (g.hasDebug()) {
            try { j.put("debug", diagnostic(g.getDebug())); }
            catch (JSONException | IllegalArgumentException ignored) { /* Invalid stats must not interrupt flight. */ }
        }
        // Named hierarchy is for this player's display only, including on foot and in EVA.
        ActorState actor = f.getActor().getState();
        if (g.getStateValue() == 3 && actor.hasLocation()) {
            JSONArray places = new JSONArray();
            for (LocationName p : actor.getLocation().getHierarchyList()) {
                if (p.getId().isEmpty() && p.getDisplayName().isEmpty()) continue;
                places.put(new JSONObject().put("id",p.getId()).put("name",p.getDisplayName()));
            }
            if (places.length() > 0) j.put("location",places);
        }
        j.put("shipKey", shipKey(f));
        String note = g.getStateValue() == 2 ? "Загрузка игры" :
            g.getStateValue() != 3 ? "Войдите в игру" :
            g.getMenuOpen() ? "Открыто меню игры" :
            !pilot(f) ? "Займите кресло пилота корабля" : "";
        j.put("note", note);
        if (!f.getVehicle().hasState()) return j;
        VehicleState v = f.getVehicle().getState();
        String name = v.getName().isEmpty() ? v.getClassName() : v.getName();
        j.put("ship", name).put("lights", v.getLightsEnabled());
        j.put("op", f.getActor().getState().getOperatorModeValue());
        if (v.hasMasterMode()) {
            j.put("mode", v.getMasterMode().getModeValue());
            j.put("ready", v.getMasterMode().getSpooled());
        }
        if (v.hasHealth()) j.put("hull", v.getHealth());
        if (v.hasShields()) {
            j.put("shield", v.getShields().getLevel());
            j.put("faces", new JSONArray(v.getShields().getFacesList()));
        }
        if (v.hasDoors()) {
            j.put("doors", v.getDoors().getOpenStateValue());
            j.put("locks", v.getDoors().getLockStateValue());
        }
        if (v.hasPower()) {
            VehiclePowerState p = v.getPower();
            j.put("power", p.getPowerplants()).put("engines", p.getEngines())
             .put("generators", p.getShieldGenerators()).put("weapons", p.getWeapons());
        }
        VehicleFlight flight = v.getFlight();
        if (flight.hasState()) {
            VehicleFlightState s = flight.getState();
            j.put("landed", s.getIsLanded());
            if (s.hasGear()) j.put("gear", s.getGearValue());
            if (s.hasVtol()) j.put("vtol", s.getVtolValue());
        }
        if (flight.hasSettings()) {
            VehicleFlightSettings s = flight.getSettings();
            if (s.hasIfcsCoupled()) flag(j, "coupled", s.getIfcsCoupled());
            if (s.hasIfcsGSafe()) flag(j, "gsafe", s.getIfcsGSafe());
            if (s.hasIfcsProximityAssist()) flag(j, "prox", s.getIfcsProximityAssist());
            if (s.hasIfcsSpeedLimiter()) flag(j, "limit", s.getIfcsSpeedLimiter());
        }
        if (flight.hasInstruments()) {
            VehicleFlightInstruments i = flight.getInstruments();
            j.put("speed", i.getSpeed()).put("h2", i.getHydrogenFuel())
             .put("heading", i.getHeading());
            if (Float.isFinite(i.getVerticalSpeedIndicator())) j.put("vsi", i.getVerticalSpeedIndicator());
            // Non-optional proto3 float: a default zero is not proof of touchdown.
            float radar = i.getRadarAltitude();
            if (radar > 0 && Float.isFinite(radar)) j.put("radar", radar);
            if (i.hasAltitude()) j.put("alt", i.getAltitude());
            if (i.hasQuantumFuel()) j.put("qt", i.getQuantumFuel());
            if (i.hasBoost()) j.put("boost", i.getBoost().getReserves());
        }
        if (v.hasQuantumTravel()) {
            VehicleQuantumTravel q = v.getQuantumTravel();
            j.put("drive", q.getStateValue()).put("spool", q.getSpoolRatio())
             .put("cal", q.getCalibrationRatio());
            if (q.hasDestination()) j.put("dest", q.getDestination().getDisplayName()).put("destId",q.getDestination().getId());
            if (q.hasEtaSeconds()) j.put("eta", q.getEtaSeconds());
            if (q.hasRemainingDistanceM()) j.put("distance", q.getRemainingDistanceM());
        }
        if (v.hasAnnunciators()) {
            VehicleAnnunciator a = v.getAnnunciators();
            j.put("proximity", a.getProxValue());
            int[] codes = { a.getMislValue(), a.getProxValue(), a.getHitValue(), a.getPwrValue(),
                a.getThrValue(), a.getCoolValue(), a.getShldValue(), a.getQdrvValue(),
                a.getRadrValue(), a.getWpnValue() };
            String[] labels = { "Ракета", "Препятствие", "Попадание", "Питание", "Тяга",
                "Охлаждение", "Щиты", "Квантовый привод", "Радар", "Оружие" };
            JSONArray alerts = new JSONArray();
            for (int min : new int[]{5, 3}) {
                for (int k = 0; k < codes.length; k++)
                    if (codes[k] >= min && codes[k] < min + 2) alerts.put(labels[k]);
            }
            j.put("alerts", alerts);
        }
        return j;
    }
}
