package io.github.zhen1100.shiti;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="LocalFiles")
public class LocalFiles extends Plugin {
    @PluginMethod public void save(PluginCall call) {
        String name = call.getString("name", "shiti.txt");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(name.endsWith(".json") ? "application/json" : "text/plain")
            .putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "destination");
    }
    @ActivityCallback private void destination(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent intent = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || intent == null || intent.getData() == null) {
            call.reject("已取消保存");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(intent.getData(), "wt")) {
                if (out == null) throw new java.io.IOException();
                out.write(call.getString("text","").getBytes(StandardCharsets.UTF_8));
            } catch (Exception e) {
                call.reject("保存失败");
                return;
            }
            call.resolve();
        });
    }
}
