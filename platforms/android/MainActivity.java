package dev.nearby.slick;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int PICK = 1, SAVE = 2;
    private WebView player;
    private ValueCallback<Uri[]> picker;
    private String pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        player = new WebView(this);
        player.setBackgroundColor(Color.rgb(21, 29, 41));
        WebSettings settings = player.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        player.addJavascriptInterface(new Downloads(), "SlickAndroid");
        player.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        player.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = result;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(intent, PICK); }
                catch (RuntimeException e) { picker.onReceiveValue(null); picker = null; notice("File picker unavailable"); }
                return true;
            }
        });
        setContentView(player);
        if (Build.VERSION.SDK_INT >= 30) {
            player.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets cut = insets.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(cut.left,cut.top,cut.right,cut.bottom);
                return insets;
            });
        }
        try (InputStream stream = getAssets().open("index.html");
             ByteArrayOutputStream data = new ByteArrayOutputStream()) {
            byte[] block = new byte[32768];
            for (int n; (n = stream.read(block)) > 0;) data.write(block, 0, n);
            // Local base URL gives storage and controller input a stable origin.
            // The app requests no network permission and all assets are inline.
            player.loadDataWithBaseURL("https://slick.invalid/", data.toString(StandardCharsets.UTF_8.name()),
                "text/html", "UTF-8", null);
        } catch (Exception e) { notice("Could not open bundled player."); }
        player.requestFocus();
    }

    private void notice(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    private final class Downloads {
        @JavascriptInterface public void save(String name, String encoded) {
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = encoded;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(name.endsWith(".png") ? "image/png" : name.endsWith(".wav") ? "audio/wav" :
                    name.endsWith(".html") ? "text/html" : name.endsWith(".json") ? "application/json" : "application/octet-stream");
                intent.putExtra(Intent.EXTRA_TITLE, name.replace('/', '_'));
                try { startActivityForResult(intent, SAVE); }
                catch (RuntimeException e) { pending = null; notice("Save dialog unavailable"); }
            });
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code, result, intent);
        if (code == PICK && picker != null) {
            Uri[] uris = null;
            if (result == RESULT_OK && intent != null) {
                if (intent.getClipData() != null) {
                    uris = new Uri[intent.getClipData().getItemCount()];
                    for (int i = 0; i < uris.length; i++) uris[i] = intent.getClipData().getItemAt(i).getUri();
                } else if (intent.getData() != null) uris = new Uri[]{intent.getData()};
            }
            picker.onReceiveValue(uris);
            picker = null;
        }
        if (code == SAVE && pending != null) {
            String encoded = pending;
            pending = null;
            if (result != RESULT_OK || intent == null || intent.getData() == null) return;
            new Thread(() -> {
                try (OutputStream stream = getContentResolver().openOutputStream(intent.getData(), "w")) {
                    stream.write(Base64.decode(encoded, Base64.DEFAULT));
                } catch (Exception e) { runOnUiThread(() -> notice("File could not be saved")); }
            }).start();
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }
    @Override protected void onPause() { player.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); player.onResume(); }
    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        player.destroy();
        super.onDestroy();
    }
}
