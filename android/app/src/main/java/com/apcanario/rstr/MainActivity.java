package com.apcanario.rstr;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/** The page of dist/ in a web view, and what a web view lacks: files that leave the app, and Back. */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle state) {
        registerPlugin(OutPlugin.class);
        super.onCreate(state);
        if (bridge == null) return; // this device has no web view: Capacitor says so on the screen
        WebView web = bridge.getWebView();
        // Back is a step of the page while it has one (the preview, the privacy page), as in a browser. After that it leaves the app.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (web.canGoBack()) {
                        web.goBack();
                        return;
                    }
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        );
    }
}
