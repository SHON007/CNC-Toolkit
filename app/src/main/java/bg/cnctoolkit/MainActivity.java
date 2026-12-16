package bg.cnctoolkit;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.graphics.Paint;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.Bitmap;
import android.app.NotificationManager;
import android.app.NotificationChannel;
import android.content.pm.PackageManager;
import android.os.Build;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.storage.StorageManager;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

public class MainActivity extends Activity {
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingCameraRequest;
    private static final int REQ_CAMERA_PERMISSION = 1042;

    // Bridge contract (used by index.html): window.__cb(id, text) and Native.post(id, url, headersJson, bodyJson)
    private static final Set<String> ALLOWED_HEADER_NAMES = new HashSet<>(Arrays.asList(
            "content-type", "authorization", "x-api-key", "anthropic-version",
            "anthropic-dangerous-direct-browser-access", "accept", "user-agent"));
    private static final int MAX_REQUEST_BYTES = 8 * 1024 * 1024;
    private static final int MAX_RESPONSE_BYTES = 16 * 1024 * 1024;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        final Thread.UncaughtExceptionHandler prevHandler = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            try {
                File logFile = new File(getFilesDir(), "crash_log.txt");
                String entry = "=== CRASH (" + thread.getName() + ") ===\n" + Log.getStackTraceString(throwable) + "\n";
                try (FileOutputStream fos = new FileOutputStream(logFile, true)) {
                    fos.write(entry.getBytes(StandardCharsets.UTF_8));
                }
            } catch (Exception ignored) {}
            if (prevHandler != null) prevHandler.uncaughtException(thread, throwable);
        });

        requestStartupPermissions();
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        // CAMERA permission is requested in index.html only when the user taps a camera capture.
        // No auto-grant here; WebChromeClient grants only permissions the page actually requests.
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String[] resources = request.getResources();
                boolean wantsVideo = false;
                if (resources != null) {
                    for (String res : resources) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                            wantsVideo = true;
                            break;
                        }
                    }
                }
                if (wantsVideo && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        pendingCameraRequest = request;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERMISSION);
                        return;
                    }
                }
                request.grant(resources);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(intent, 1);
                return true;
            }
        });

        webView.addJavascriptInterface(new NativeBridge(), "Native");
        webView.addJavascriptInterface(new NativeBridge(), "Android");
        webView.loadUrl("file:///android_asset/index.html");
        setContentView(webView);
    }

    private boolean isAllowedUrl(String urlStr) {
        if (urlStr == null || urlStr.isEmpty() || urlStr.length() > 2048) return false;
        try {
            URL url = new URL(urlStr);
            String protocol = url.getProtocol().toLowerCase(Locale.ROOT);
            if (!"https".equals(protocol) && !"http".equals(protocol)) return false;
            String host = url.getHost();
            if (host == null || host.isEmpty()) return false;
            // Plain HTTP only for local/loopback or private-network AI endpoints (e.g. 127.0.0.1:31415 FreeLLMAPI).
            if ("http".equals(protocol)) {
                String h = host.toLowerCase(Locale.ROOT);
                return h.equals("localhost") || h.equals("127.0.0.1") || h.equals("::1")
                        || h.startsWith("192.168.") || h.startsWith("10.") || h.startsWith("172.16.")
                        || h.startsWith("172.17.") || h.startsWith("172.18.") || h.startsWith("172.19.")
                        || h.startsWith("172.2") || h.startsWith("172.30.") || h.startsWith("172.31.");
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private class NativeBridge {
        @JavascriptInterface
        public boolean hasUsbStorage() {
            try {
                File storageRoot = new File("/storage");
                File[] dirs = storageRoot.listFiles();
                if (dirs != null) {
                    for (File d : dirs) {
                        if (d != null && d.isDirectory()) {
                            String name = d.getName();
                            if (!"emulated".equals(name) && !"self".equals(name)) {
                                return true;
                            }
                        }
                    }
                }
                if (android.os.Build.VERSION.SDK_INT >= 24) {
                    StorageManager sm = (StorageManager) getSystemService(STORAGE_SERVICE);
                    if (sm != null && sm.getStorageVolumes() != null) {
                        for (android.os.storage.StorageVolume sv : sm.getStorageVolumes()) {
                            if (sv != null && sv.isRemovable()) {
                                return true;
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}
            return false;
        }

        @JavascriptInterface
        public boolean writeUsbFile(String fileName, String content) {
            if (fileName == null || fileName.trim().isEmpty()) return false;
            String safeName = new java.io.File(fileName).getName();
            byte[] bytes = (content != null ? content : "").getBytes(java.nio.charset.StandardCharsets.UTF_8);

            java.util.List<java.io.File> candidates = new java.util.ArrayList<>();
            java.io.File[] rootsToScan = new java.io.File[] {
                new java.io.File("/storage"),
                new java.io.File("/mnt/media_rw"),
                new java.io.File("/mnt/user/0")
            };

            for (java.io.File root : rootsToScan) {
                if (root != null && root.isDirectory()) {
                    java.io.File[] dirs = root.listFiles();
                    if (dirs != null) {
                        for (java.io.File d : dirs) {
                            if (d != null && d.isDirectory()) {
                                String name = d.getName();
                                if (!"emulated".equals(name) && !"self".equals(name) && !"sdcard0".equals(name)) {
                                    candidates.add(d);
                                }
                            }
                        }
                    }
                }
            }

            for (java.io.File usbDir : candidates) {
                try {
                    java.io.File outFile = new java.io.File(usbDir, safeName);
                    try (java.io.FileOutputStream fos = new java.io.FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    if (outFile.exists() && outFile.length() == bytes.length) {
                        return true;
                    }
                } catch (Exception ignored) {
                }
            }

            if (writeViaSavedSafUri(safeName, bytes)) {
                return true;
            }
            launchUsbSafPicker(safeName, bytes);

            try {
                java.io.File fallbackDir = new java.io.File(
                    android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS),
                    "CNC-Toolkit"
                );
                if (!fallbackDir.exists()) fallbackDir.mkdirs();
                java.io.File outFile = new java.io.File(fallbackDir, safeName);
                try (java.io.FileOutputStream fos = new java.io.FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                return outFile.exists() && outFile.length() == bytes.length;
            } catch (Exception e) {
                return false;
            }
        }
                }
            }
            if (targetDir == null) {
                targetDir = new java.io.File(android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS), "CNC-Toolkit");
                if (!targetDir.exists()) targetDir.mkdirs();
            }
            try {
                java.io.File outFile = new java.io.File(targetDir, safeName);
                try (java.io.FileOutputStream fos = new java.io.FileOutputStream(outFile)) {
                    fos.write((content != null ? content : "").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                }
                return outFile.exists() && outFile.length() >= 0;
            } catch (Exception e) {
                return false;
            }
        }

                @JavascriptInterface
        public void showNotification(final String title, final String body) {
            runOnUiThread(() -> {
                try {
                    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm == null) return;
                    String channelId = "cnc_watch_level";
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        NotificationChannel ch = new NotificationChannel(
                                channelId,
                                "CNC Нивелир",
                                NotificationManager.IMPORTANCE_HIGH
                        );
                        ch.setDescription("Известия от CNC Toolkit към часовника");
                        nm.createNotificationChannel(ch);
                    }
                    String safeBody = body != null ? body : "";
                    float xDeg = 0f, yDeg = 0f;
                    try {
                        java.util.regex.Matcher mx = java.util.regex.Pattern.compile("X:\\s*([-+]?\\d+(?:\\.\\d+)?)").matcher(safeBody);
                        java.util.regex.Matcher my = java.util.regex.Pattern.compile("Y:\\s*([-+]?\\d+(?:\\.\\d+)?)").matcher(safeBody);
                        if (mx.find()) xDeg = Float.parseFloat(mx.group(1));
                        if (my.find()) yDeg = Float.parseFloat(my.group(1));
                    } catch (Exception ignored) {}

                    int size = 360;
                    Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
                    Canvas cv = new Canvas(bmp);
                    cv.drawColor(Color.parseColor("#111827"));

                    Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
                    ring.setStyle(Paint.Style.STROKE);
                    ring.setStrokeWidth(6f);
                    ring.setColor(Color.parseColor("#38BDF8"));

                    float cx = size / 2f;
                    float cy = size / 2f;
                    float radius = size * 0.38f;
                    cv.drawCircle(cx, cy, radius, ring);

                    Paint axis = new Paint(Paint.ANTI_ALIAS_FLAG);
                    axis.setStrokeWidth(3f);
                    axis.setColor(Color.parseColor("#64748B"));
                    cv.drawLine(cx - radius, cy, cx + radius, cy, axis);
                    cv.drawLine(cx, cy - radius, cx, cy + radius, axis);

                    float normX = Math.max(-1f, Math.min(1f, xDeg / 45f));
                    float normY = Math.max(-1f, Math.min(1f, yDeg / 45f));
                    float dotX = cx + normX * (radius - 18f);
                    float dotY = cy - normY * (radius - 18f);

                    Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
                    dot.setStyle(Paint.Style.FILL);
                    dot.setColor(Color.parseColor("#22C55E"));
                    cv.drawCircle(dotX, dotY, 18f, dot);

                    android.app.Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                            ? new android.app.Notification.Builder(MainActivity.this, channelId)
                            : new android.app.Notification.Builder(MainActivity.this);
                    builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                           .setLargeIcon(bmp)
                           .setContentTitle(title != null ? title : "CNC Нивелир")
                           .setContentText(safeBody)
                           .setAutoCancel(true);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1) {
                        builder.setShowWhen(true);
                    }
                    builder.setStyle(new android.app.Notification.BigPictureStyle()
                            .bigPicture(bmp)
                            .setSummaryText(safeBody));
                    nm.notify((int) (System.currentTimeMillis() % 100000), builder.build());
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    intent.setData(Uri.fromParts("package", getPackageName(), null));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void post(final int id, final String url, final String headersJson, final String body) {
            new Thread(() -> {
                String result;
                try {
                    if (!isAllowedUrl(url)) throw new IllegalArgumentException("URL not allowed");
                    if (body != null && body.getBytes(StandardCharsets.UTF_8).length > MAX_REQUEST_BYTES) {
                        throw new IllegalArgumentException("Request body too large");
                    }
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setRequestMethod("POST");
                    conn.setDoOutput(true);
                    conn.setConnectTimeout(30000);
                    conn.setReadTimeout(240000);
                    conn.setInstanceFollowRedirects(false);
                    if (headersJson != null && !headersJson.isEmpty()) {
                        JSONObject headers = new JSONObject(headersJson);
                        Iterator<String> keys = headers.keys();
                        while (keys.hasNext()) {
                            String name = keys.next();
                            String lower = name.toLowerCase(Locale.ROOT);
                            if (!ALLOWED_HEADER_NAMES.contains(lower)) continue;
                            if (name.contains("\r") || name.contains("\n")) continue;
                            String value = headers.getString(name);
                            if (value.contains("\r") || value.contains("\n")) continue;
                            conn.setRequestProperty(name, value);
                        }
                    }
                    if (body != null) {
                        conn.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
                    }
                    InputStream in = conn.getResponseCode() < 400 ? conn.getInputStream() : conn.getErrorStream();
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int read;
                    int total = 0;
                    if (in != null) {
                        while ((read = in.read(buf)) > 0) {
                            total += read;
                            if (total > MAX_RESPONSE_BYTES) throw new IllegalArgumentException("Response too large");
                            out.write(buf, 0, read);
                        }
                    }
                    result = out.toString(StandardCharsets.UTF_8);
                } catch (Exception e) {
                    result = "{\"error\":{\"message\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}}";
                }
                final String fr = result;
                webView.post(() -> webView.evaluateJavascript("__cb(" + id + "," + JSONObject.quote(fr) + ")", null));
            }).start();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (handleUsbSafActivityResult(requestCode, resultCode, data)) return;
        super.onActivityResult(requestCode, resultCode, data);
        if (fileCallback != null) {
            Uri[] uris = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            if (resultCode == RESULT_OK && data != null && data.getClipData() != null) {
                uris = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    uris[i] = (data.getClipData().getItemAt(i) != null ? data.getClipData().getItemAt(i).getUri() : null);
                }
            }
            fileCallback.onReceiveValue(uris);
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CAMERA_PERMISSION) {
            boolean granted = grantResults != null && grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (pendingCameraRequest != null) {
                if (granted) {
                    pendingCameraRequest.grant(pendingCameraRequest.getResources());
                } else {
                    pendingCameraRequest.deny();
                }
                pendingCameraRequest = null;
            }
        }
    }

    private void requestStartupPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        List<String> needed = new ArrayList<>();
        String[] candidates = new String[]{
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Build.VERSION.SDK_INT >= 31 ? Manifest.permission.BLUETOOTH_CONNECT : Manifest.permission.BLUETOOTH,
            Build.VERSION.SDK_INT >= 31 ? Manifest.permission.BLUETOOTH_SCAN : Manifest.permission.BLUETOOTH_ADMIN,
            Manifest.permission.BODY_SENSORS
        };
        for (String perm : candidates) {
            if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED) {
                needed.add(perm);
            }
        }
        if (!needed.isEmpty()) {
            requestPermissions(needed.toArray(new String[0]), 1043);
        }
    }

    private static final int REQ_USB_SAF_TREE = 4091;
    private static final String PREFS_USB_SAF = "cnc_usb_saf_prefs";
    private static final String KEY_SAF_TREE_URI = "saf_tree_uri";
    private String pendingSafFileName = null;
    private byte[] pendingSafBytes = null;

    private boolean writeViaSavedSafUri(String safeName, byte[] bytes) {
        try {
            android.content.SharedPreferences prefs = getSharedPreferences(PREFS_USB_SAF, MODE_PRIVATE);
            String uriStr = prefs.getString(KEY_SAF_TREE_URI, null);
            if (uriStr == null || uriStr.isEmpty()) return false;

            android.net.Uri treeUri = android.net.Uri.parse(uriStr);
            androidx.documentfile.provider.DocumentFile rootDoc =
                androidx.documentfile.provider.DocumentFile.fromTreeUri(this, treeUri);
            if (rootDoc == null || !rootDoc.canWrite()) return false;

            androidx.documentfile.provider.DocumentFile existing = rootDoc.findFile(safeName);
            if (existing != null && existing.exists()) {
                existing.delete();
            }

            String mime = safeName.endsWith(".bat") ? "application/x-msdos-program" : "text/x-shellscript";
            androidx.documentfile.provider.DocumentFile targetDoc = rootDoc.createFile(mime, safeName);
            if (targetDoc == null) {
                targetDoc = rootDoc.createFile("application/octet-stream", safeName);
            }
            if (targetDoc == null) return false;

            try (java.io.OutputStream os = getContentResolver().openOutputStream(targetDoc.getUri(), "wt")) {
                if (os == null) return false;
                os.write(bytes);
                os.flush();
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void launchUsbSafPicker(String safeName, byte[] bytes) {
        this.pendingSafFileName = safeName;
        this.pendingSafBytes = bytes;
        runOnUiThread(() -> {
            try {
                android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT_TREE);
                intent.addFlags(
                    android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION
                    | android.content.Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    | android.content.Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                    | android.content.Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
                );
                startActivityForResult(intent, REQ_USB_SAF_TREE);
            } catch (Exception ignored) {
            }
        });
    }

    private boolean handleUsbSafActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        if (requestCode == REQ_USB_SAF_TREE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                android.net.Uri treeUri = data.getData();
                final int takeFlags = data.getFlags()
                    & (android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION | android.content.Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                try {
                    getContentResolver().takePersistableUriPermission(treeUri, takeFlags);
                } catch (Exception ignored) {
                }
                getSharedPreferences(PREFS_USB_SAF, MODE_PRIVATE)
                    .edit()
                    .putString(KEY_SAF_TREE_URI, treeUri.toString())
                    .apply();

                if (pendingSafFileName != null && pendingSafBytes != null) {
                    String fName = pendingSafFileName;
                    byte[] fBytes = pendingSafBytes;
                    pendingSafFileName = null;
                    pendingSafBytes = null;
                    new Thread(() -> writeViaSavedSafUri(fName, fBytes)).start();
                }
            }
            return true;
        }
        return false;
    }
}
