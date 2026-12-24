package io.github.zhen1100.shiti;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name="ApiVault")
public final class ApiVault extends Plugin {
    private static final String PROVIDER = "AndroidKeyStore";

    @PluginMethod public void save(PluginCall call) { run(call, "save"); }
    @PluginMethod public void read(PluginCall call) { run(call, "read"); }
    @PluginMethod public void clear(PluginCall call) { run(call, "clear"); }

    private void run(PluginCall call, String action) {
        getBridge().execute(() -> {
            try {
                String id = call.getString("id", "");
                if (!id.matches("[0-9a-f-]{36}")) throw new IllegalArgumentException();
                String alias = "shiti.api." + id;
                SharedPreferences prefs = getContext().getSharedPreferences("api-vault", 0);
                KeyStore store = KeyStore.getInstance(PROVIDER);
                store.load(null);
                JSObject result = new JSObject();
                if ("clear".equals(action)) {
                    if (store.containsAlias(alias)) store.deleteEntry(alias);
                    if (!prefs.edit().remove(id).commit()) throw new java.io.IOException();
                } else if ("save".equals(action)) {
                    SecretKey key = (SecretKey)store.getKey(alias, null);
                    if (key == null) {
                        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
                        gen.init(new KeyGenParameterSpec.Builder(alias,
                            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                            .setKeySize(256).build());
                        key = gen.generateKey();
                    }
                    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                    cipher.init(Cipher.ENCRYPT_MODE, key);
                    byte[] data = cipher.doFinal(call.getString("value","").getBytes(StandardCharsets.UTF_8));
                    String record = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" +
                        Base64.encodeToString(data, Base64.NO_WRAP);
                    if (!prefs.edit().putString(id, record).commit()) throw new java.io.IOException();
                } else if (prefs.contains(id)) {
                    String[] parts = prefs.getString(id, "").split(":");
                    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                    cipher.init(Cipher.DECRYPT_MODE, store.getKey(alias,null),
                        new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
                    result.put("value", new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)),
                        StandardCharsets.UTF_8));
                }
                call.resolve(result);
            } catch (Exception e) {
                call.reject("无法访问安全存储，请重新配置 API。");
            }
        });
    }
}
