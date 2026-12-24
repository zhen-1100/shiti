package io.github.zhen1100.shiti;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name="AppUpdate")
public class AppUpdate extends Plugin {
    private static final String BASE = "https://github.com/zhen-1100/shiti-releases/releases/download/";
    private final AtomicBoolean working = new AtomicBoolean();
    private File apk() { return new File(getContext().getCacheDir(), "shiti-update.apk"); }

    @PluginMethod public void channel(PluginCall call) {
        JSObject data = new JSObject();
        data.put("name", BuildConfig.BUILD_TYPE);
        call.resolve(data);
    }

    @SuppressWarnings("deprecation")
    private void check(File file) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        PackageInfo current = pm.getPackageInfo(getContext().getPackageName(), PackageManager.GET_SIGNATURES);
        PackageInfo next = pm.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES);
        if (next == null || !current.packageName.equals(next.packageName)
                || current.signatures == null || current.signatures.length == 0
                || !Arrays.equals(current.signatures, next.signatures)
                || (Build.VERSION.SDK_INT >= 28 ? next.getLongVersionCode() <= current.getLongVersionCode()
                                              : next.versionCode <= current.versionCode))
            throw new IOException("安装包版本或签名不匹配");
    }

    @PluginMethod public void download(PluginCall call) {
        String version = call.getString("version","");
        String digest = call.getString("digest","");
        if (!version.matches("[0-9]+\\.[0-9]+\\.[0-9]+") || !digest.matches("[a-f0-9]{64}")) {
            call.reject("版本信息不完整"); return;
        }
        if (!working.compareAndSet(false,true)) {call.reject("正在下载"); return;}
        new Thread(() -> {
            File part = new File(getContext().getCacheDir(),"update-part.apk");
            HttpsURLConnection conn = null;
            String failure = null;
            try {
                String path = BASE+"v"+version+"/shiti-"+version+"-"+BuildConfig.BUILD_TYPE+".apk";
                conn = (HttpsURLConnection)new URL(path).openConnection();
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("Accept-Encoding","identity");
                if (conn.getResponseCode()!=200) throw new IOException();
                long length = conn.getContentLengthLong();
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                try (InputStream in=conn.getInputStream(); OutputStream out=new FileOutputStream(part)) {
                    byte[] buf=new byte[65536];
                    int n, last=-1;
                    long total=0;
                    while ((n=in.read(buf))!=-1) {
                        total+=n;
                        if (total>200L*1024*1024) throw new IOException();
                        out.write(buf,0,n);
                        md.update(buf,0,n);
                        if (length>0 && total*100/length>last) {
                            last=(int)(total*100/length);
                            JSObject event=new JSObject();
                            event.put("percent",Math.min(last,100));
                            notifyListeners("progress",event);
                        }
                    }
                }
                StringBuilder hex = new StringBuilder();
                for (byte b:md.digest()) hex.append(String.format(java.util.Locale.ROOT,"%02x",b & 255));
                if (!digest.equals(hex.toString())) throw new IOException();
                check(part);
                if (!part.renameTo(apk())) throw new IOException();
            } catch(Exception e) {
                failure="下载或安装包校验失败，请检查网络后重试。";
            } finally {
                part.delete();
                if (conn!=null) conn.disconnect();
                working.set(false);
            }
            if (failure==null) call.resolve(); else call.reject(failure);
        }).start();
    }

    @PluginMethod public void install(PluginCall call) {
        getBridge().execute(() -> {
            try {
                check(apk());
                boolean permission = Build.VERSION.SDK_INT >= 26 &&
                    !getContext().getPackageManager().canRequestPackageInstalls();
                Intent intent;
                if (permission) {
                    intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:"+getContext().getPackageName()));
                } else {
                    Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",apk());
                    intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(intent);
                        JSObject response=new JSObject();
                        response.put("permission",permission);
                        call.resolve(response);
                    } catch(Exception e) {call.reject("请检查系统安装权限后重试。");}
                });
            } catch(Exception e) {call.reject("请重新下载更新包。");}
        });
    }
}
