package com.xiaotaofang.pottery;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** 只做一件事：把安装包里的网页游戏放进一个全屏窗口。游戏文件全在包里，不联网。 */
public class GameActivity extends Activity {
    // 固定的虚拟网址。存档按网址存放，以后绝不能改，否则玩家的进度会读不到
    private static final String HOST = "xiaotaofang.game", HOME = "https://" + HOST + "/index.html";
    private FrameLayout frame;
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.wall));
        setContentView(frame);
        // 让开状态栏、刘海和底部手势条
        frame.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        if (tooOld()) {
            TextView t = new TextView(this);
            t.setText(R.string.too_old); t.setTextSize(20); t.setTextColor(0xFF5A3423); t.setGravity(Gravity.CENTER); t.setPadding(80, 80, 80, 80);
            frame.addView(t, new FrameLayout.LayoutParams(-1, -1));
        } else open();
    }

    // 系统自带的网页组件低于 87 版时画面会错乱，不如直接说明
    private static boolean tooOld() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        if (p == null || p.versionName == null) return false;
        try { return Integer.parseInt(p.versionName.split("\\.")[0]) < 87 && p.packageName.matches("com\\.(google\\.)?android\\.(webview|chrome)"); }
        catch (NumberFormatException unknown) { return false; }
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setLongClickable(true);
        web.setOnLongClickListener(v -> true);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // 系统字号调得很大时，按钮也不会挤坏
        web.setWebViewClient(new Files());
        frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(HOME);
    }

    private class Files extends WebViewClient {
        private final Map<String, String> types = new HashMap<>();
        Files() {
            types.put("html", "text/html"); types.put("js", "text/javascript"); types.put("css", "text/css");
            types.put("svg", "image/svg+xml"); types.put("woff2", "font/woff2"); types.put("mp3", "audio/mpeg");
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            String path = q.getUrl().getPath();
            if (HOST.equals(q.getUrl().getHost()) && path != null && !path.contains("..")) {
                String type = types.get(path.substring(path.lastIndexOf('.') + 1));
                if (type != null) try {
                    return new WebResourceResponse(type, type.startsWith("text") || type.contains("svg") ? "utf-8" : null, getAssets().open("game" + path));
                } catch (IOException missing) { /* 往下走，返回找不到 */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), null);
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return !HOST.equals(q.getUrl().getHost()); }
        // 系统内存紧张时可能收走网页进程：重新打开，进度已经存好
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            frame.removeView(v); v.destroy(); if (v == web) open(); return true;
        }
    }

    // 返回键：先关掉打开的窗口，没有窗口就退到桌面
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true})()",
            closed -> { if (!"true".equals(closed)) moveTaskToBack(true); });
    }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { frame.removeAllViews(); if (web != null) web.destroy(); super.onDestroy(); }
}
