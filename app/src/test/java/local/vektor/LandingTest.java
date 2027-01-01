package local.vektor;

import org.junit.Test;
import org.json.JSONObject;
import static org.junit.Assert.*;
import sc.game.telemetry.v1.Api.TelemetryStreamResponse;
import sc.game.telemetry.v1.Types.*;

public class LandingTest {
    private JSONObject read(float radar, boolean landed, float vsi) throws Exception {
        VehicleFlightInstruments.Builder gauges = VehicleFlightInstruments.newBuilder()
            .setAltitude(1800).setRadarAltitude(radar).setVerticalSpeedIndicator(vsi);
        VehicleState.Builder ship = VehicleState.newBuilder().setTypeValue(1).setName("Test ship")
            .setAnnunciators(VehicleAnnunciator.newBuilder().setProxValue(5))
            .setFlight(VehicleFlight.newBuilder().setInstruments(gauges)
                .setState(VehicleFlightState.newBuilder().setIsLanded(landed)));
        return Instruments.read(TelemetryStreamResponse.newBuilder()
            .setGame(GameFrame.newBuilder().setStateValue(3))
            .setActor(ActorFrame.newBuilder().setState(ActorState.newBuilder().setCrewRoleValue(1)))
            .setVehicle(VehicleFrame.newBuilder().setState(ship)).build());
    }

    @Test public void radarIsSeparateFromSeaLevelAndProximityAssist() throws Exception {
        JSONObject frame = read(3.75f, false, -1.5f);
        assertEquals(3.75, frame.getDouble("radar"), 0);
        assertEquals(1800, frame.getDouble("alt"), 0);
        assertEquals(-1.5, frame.getDouble("vsi"), 0);
        assertEquals(5, frame.getInt("proximity"));
        assertFalse(frame.has("prox"));
        assertFalse(frame.getBoolean("landed"));
    }

    @Test public void absentOrBadReadingIsNotTouchdown() throws Exception {
        for (float value : new float[]{0, -1, Float.NaN, Float.POSITIVE_INFINITY}) {
            JSONObject frame = read(value, false, Float.NaN);
            assertFalse(frame.has("radar"));
            assertFalse(frame.has("vsi"));
            assertFalse(frame.getBoolean("landed"));
        }
        assertTrue(read(0,true,0).getBoolean("landed"));
    }
}
