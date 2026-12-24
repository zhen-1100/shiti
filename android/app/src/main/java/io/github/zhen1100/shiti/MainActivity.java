package io.github.zhen1100.shiti;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(android.os.Bundle state) {
        registerPlugin(ApiVault.class);
        registerPlugin(LocalFiles.class);
        registerPlugin(AppUpdate.class);
        registerPlugin(AnswerStream.class);
        super.onCreate(state);
    }
}
