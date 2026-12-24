package io.github.zhen1100.shiti;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name="AnswerStream")
public class AnswerStream extends Plugin {
    private final ConcurrentHashMap<String, HttpsURLConnection> jobs = new ConcurrentHashMap<>();

    @PluginMethod public void cancel(PluginCall call) {
        HttpsURLConnection job = jobs.remove(call.getString("id",""));
        if (job != null) new Thread(job::disconnect).start();
        call.resolve();
    }

    @Override protected void handleOnDestroy() {
        for (HttpsURLConnection job : jobs.values()) new Thread(job::disconnect).start();
        jobs.clear();
    }

    @PluginMethod public void start(PluginCall call) {
        String id = call.getString("id","");
        try {
            URL url = new URL(call.getString("url",""));
            if (!url.getProtocol().equals("https") || url.getUserInfo()!=null || id.isEmpty()) {
                call.reject("Invalid endpoint");
                return;
            }
            HttpsURLConnection http = (HttpsURLConnection)url.openConnection();
            http.setInstanceFollowRedirects(false);
            http.setConnectTimeout(15000);
            http.setReadTimeout(60000);
            http.setRequestMethod("POST");
            http.setRequestProperty("Content-Type","application/json");
            http.setRequestProperty("Authorization",call.getString("auth",""));
            http.setDoOutput(true);
            jobs.put(id,http);
            new Thread(() -> request(id, http, call)).start();
        } catch (Exception e) { call.reject("Cannot start stream"); }
    }

    private void request(String id, HttpsURLConnection http, PluginCall call) {
        try {
            try (OutputStream out = http.getOutputStream()) {
                out.write(call.getString("body","").getBytes(StandardCharsets.UTF_8));
            }
            int status = http.getResponseCode();
            JSObject response = new JSObject();
            response.put("status",status);
            if (status >= 200 && status < 300) {
                boolean streaming = String.valueOf(http.getContentType()).contains("text/event-stream");
                StringBuilder text = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(http.getInputStream(),StandardCharsets.UTF_8))) {
                    String line;
                    while ((line=reader.readLine())!=null) {
                        if (!jobs.containsKey(id) || text.length()+line.length()>2000000) throw new java.io.IOException();
                        text.append(line).append('\n');
                        if (streaming && line.startsWith("data:")) {
                            JSObject part = new JSObject();
                            part.put("id",id);
                            part.put("line",line);
                            notifyListeners("chunk",part);
                            if (line.substring(5).trim().equals("[DONE]")) break;
                        }
                    }
                }
                response.put("streaming",streaming);
                response.put("text",text.toString());
            }
            call.resolve(response);
        } catch (Exception e) {
            call.reject("Connection interrupted");
        } finally {
            jobs.remove(id);
            http.disconnect();
        }
    }
}
