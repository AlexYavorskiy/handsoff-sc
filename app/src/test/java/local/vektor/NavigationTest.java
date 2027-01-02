package local.vektor;

import org.junit.Test;
import org.json.JSONObject;
import static org.junit.Assert.*;
import sc.game.telemetry.v1.Api.TelemetryStreamResponse;
import sc.game.telemetry.v1.Types.*;

public class NavigationTest {
    private TelemetryStreamResponse.Builder sample(int state, String... names) {
        ActorLocation.Builder loc=ActorLocation.newBuilder();
        for(String name:names) loc.addHierarchy(LocationName.newBuilder().setId("id_"+name).setDisplayName(name));
        return TelemetryStreamResponse.newBuilder().setGame(GameFrame.newBuilder().setStateValue(state))
            .setActor(ActorFrame.newBuilder().setState(ActorState.newBuilder().setPlayerName("hidden").setLocation(loc)));
    }
    @Test public void namedHierarchyOnFootWithoutShip() throws Exception {
        JSONObject out=Instruments.read(sample(3,"Stanton","Crusader","Daymar","Outpost").build());
        assertEquals(4,out.getJSONArray("location").length());
        assertEquals("id_Daymar",out.getJSONArray("location").getJSONObject(2).getString("id"));
        assertEquals("Outpost",out.getJSONArray("location").getJSONObject(3).getString("name"));
        assertFalse(out.toString().contains("hidden"));
        assertFalse(out.has("ship"));
    }
    @Test public void noPositionWhileLoadingAndEmpty() throws Exception {
        assertFalse(Instruments.read(sample(2,"Nyx").build()).has("location"));
        assertFalse(Instruments.read(sample(3).build()).has("location"));
        assertFalse(Instruments.read(TelemetryStreamResponse.getDefaultInstance()).has("location"));
    }
    @Test public void targetDoesNotReplaceCurrentLocation() throws Exception {
        VehicleState.Builder ship=VehicleState.newBuilder().setQuantumTravel(VehicleQuantumTravel.newBuilder()
            .setDestination(LocationName.newBuilder().setDisplayName("Terminus").setId("Pyro6")).setEtaSeconds(123));
        JSONObject out=Instruments.read(sample(3,"Pyro","Bloom").setVehicle(VehicleFrame.newBuilder().setState(ship)).build());
        assertEquals("Bloom",out.getJSONArray("location").getJSONObject(1).getString("name"));
        assertEquals("Pyro6",out.getString("destId"));
        assertEquals(123,out.getInt("eta"));
    }
}
