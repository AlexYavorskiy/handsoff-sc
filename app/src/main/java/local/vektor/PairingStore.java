package local.vektor;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class PairingStore {
    private final String alias;
    private final SharedPreferences preferences;
    PairingStore(Context context){this(context,false);}
    PairingStore(Context context,boolean crew){
        alias=crew?"handsoff.crew.personal.v1":"handsoff.profile.sync.v1";
        preferences=context.getSharedPreferences(crew?"crewPersonal":"sync",Context.MODE_PRIVATE);
    }
    private SecretKey key() throws Exception{
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if(store.containsAlias(alias))return (SecretKey)store.getKey(alias,null);
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setKeySize(256)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return gen.generateKey();
    }
    String read()throws Exception{
        if(!preferences.contains("data"))return "";
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,
            Base64.decode(preferences.getString("nonce",""),Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(preferences.getString("data",""),Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    boolean save(String config)throws Exception{
        if(config.isEmpty())return preferences.edit().clear().commit();
        if(config.length()>512)return false;
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key());
        return preferences.edit().putString("nonce",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
            .putString("data",Base64.encodeToString(cipher.doFinal(config.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP)).commit();
    }
}
