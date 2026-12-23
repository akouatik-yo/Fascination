package app.voyages.boutique;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;

/* Voyages : la boutique, telle quelle, dans une WebView plein écran.
   Tout est dans les ressources de l'APK (file:///android_asset/) : aucune connexion n'est demandée ni permise.
   Compilé contre l'android.jar de l'API 16 (celui que l'outil de construction sait récupérer) : les appels plus
   récents passent par la réflexion, et les deux classes de WebKit plus récentes sont copiées en « stubs » de compilation. */
public class MainActivity extends Activity {
    private static final int DEMANDE_MICRO = 7;
    private WebView web;
    private PermissionRequest enAttente;
    private PontExport pont;
    //ESSAIS private PontEssais essais;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // le son d'ambiance suit le volume « média » dès que la page est visible
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        creerWeb();
        immersif();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    private void creerWeb() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF07060B);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setSaveFormData(false);
        s.setBlockNetworkLoads(true);                        // hors ligne : jamais de requête réseau
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        appeler(s, "setMediaPlaybackRequiresUserGesture", false); // API 17 : son d'ambiance sans geste préalable
        appeler(s, "setAllowFileAccessFromFileURLs", true);       // les modules sont des pages de l'APK qui se chargent entre elles
        appeler(s, "setAllowUniversalAccessFromFileURLs", true);
        appeler(s, "setUseWideViewPort", true);
        // les pages exportent par SOCLE.exporter → VoyagesAndroid.enregistrer / partager (voyages/briques/socle/exporter.js)
        pont = new PontExport(this);
        web.addJavascriptInterface(pont, "VoyagesAndroid");
        // les lignes « ESSAIS » ne comptent que dans une version d'essai (VOYAGES_JOURNAL=1, voir construire-apk.mjs)
        //ESSAIS if (essais != null) essais.arreter(); essais = new PontEssais(this, web); web.addJavascriptInterface(essais, "VoyagesEssais");
        // filet de secours : un <a download> qui échappe au pont (data: décodé ici ; blob: relu par la page puis envoyé au pont)
        web.setDownloadListener(new DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) { telechargement(url, cd, mime); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // le micro (souffle, écoute, voix) : demandé à Android au premier besoin, pour les pages de l'application seulement
            public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(new Runnable() { public void run() { micro(r); } });
            }
            public void onPermissionRequestCanceled(PermissionRequest r) { if (enAttente == r) enAttente = null; }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { /* rien */ }
                    return true;
                }
                return false;
            }
            // le moteur de rendu a été tué (mémoire) : on repart proprement au lieu de fermer l'application
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                //ESSAIS PontEssais.noter(d.didCrash() ? "moteur de rendu planté" : "moteur de rendu fermé par Android, sans doute faute de mémoire");
                runOnUiThread(new Runnable() { public void run() { recreer(); } });
                return true;
            }
        });
        setContentView(web);
    }

    private void telechargement(String url, String cd, String mime) {
        if (url == null) return;
        String nom = URLUtil.guessFileName(url, cd, mime);
        if (url.startsWith("data:")) {
            try {
                int i = url.indexOf(',');
                byte[] b = url.substring(0, i).contains(";base64") ? android.util.Base64.decode(url.substring(i + 1), android.util.Base64.DEFAULT) : java.net.URLDecoder.decode(url.substring(i + 1), "UTF-8").getBytes("UTF-8");
                pont.depuisOctets(b, nom, mime);
            } catch (Exception e) { /* rien */ }
        } else if (url.startsWith("blob:")) {
            String js = "(function(){fetch(" + org_json(url) + ").then(function(r){return r.blob()}).then(function(b){var f=new FileReader();f.onload=function(){VoyagesAndroid.enregistrer(String(f.result).split(',')[1]||'',"
                + org_json(nom) + "," + org_json(mime == null || mime.length() == 0 ? "application/octet-stream" : mime) + ")};f.readAsDataURL(b)})})()";
            try { web.getClass().getMethod("evaluateJavascript", String.class, ValueCallback.class).invoke(web, js, null); } catch (Exception e) { /* rien */ }
        }
    }

    private static String org_json(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32) b.append(' '); else b.append(c); }
        return b.append('"').toString();
    }

    private void recreer() {
        if (web != null) { web.destroy(); web = null; }
        creerWeb();
        immersif();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    private void micro(PermissionRequest r) {
        boolean veutMicro = false;
        for (String res : r.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) veutMicro = true;
        String origine = String.valueOf(r.getOrigin());
        if (!veutMicro || !origine.startsWith("file:")) { r.deny(); return; }
        if (microAccorde()) {
            r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
        } else {
            if (enAttente != null) enAttente.deny();
            enAttente = r;
            try { // API 23 : appel par réflexion (compilé contre l'API 16)
                getClass().getMethod("requestPermissions", String[].class, int.class).invoke(this, new String[] { Manifest.permission.RECORD_AUDIO }, DEMANDE_MICRO);
            } catch (Exception e) { r.deny(); enAttente = null; }
        }
    }

    private boolean microAccorde() {
        try {
            Object v = getClass().getMethod("checkSelfPermission", String.class).invoke(this, Manifest.permission.RECORD_AUDIO);
            return ((Integer) v).intValue() == PackageManager.PERMISSION_GRANTED;
        } catch (Exception e) { return true; } // avant l'API 23, la permission est accordée à l'installation
    }

    // appelé par Android (API 23) après la demande du micro
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != DEMANDE_MICRO || enAttente == null) return;
        PermissionRequest r = enAttente; enAttente = null;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
        else r.deny();
    }

    private static void appeler(Object o, String nom, boolean v) {
        try { o.getClass().getMethod(nom, boolean.class).invoke(o, v); } catch (Exception e) { /* trop ancien : tant pis */ }
    }

    // plein écran « immersif » : barres système cachées, elles reviennent d'un glissement depuis le bord
    private void immersif() {
        int f = 0x00000100 | 0x00000200 | 0x00000400 | 0x00000002 | 0x00000004 | 0x00001000;
        getWindow().getDecorView().setSystemUiVisibility(f); // toutes versions ; sert seul avant l'API 30
        try { // API 30 et plus : le contrôleur d'encarts, par réflexion (compilé contre l'API 16)
            Object c = getWindow().getClass().getMethod("getInsetsController").invoke(getWindow());
            if (c != null) {
                Class<?> type = Class.forName("android.view.WindowInsets$Type");
                int barres = ((Integer) type.getMethod("systemBars").invoke(null)).intValue();
                Class<?> ctl = Class.forName("android.view.WindowInsetsController");
                ctl.getMethod("hide", int.class).invoke(c, barres);
                ctl.getMethod("setSystemBarsBehavior", int.class).invoke(c, 2); // BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } catch (Exception e) { /* avant l'API 30 : les drapeaux ci-dessus suffisent */ }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersif();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) { web.onPause(); web.pauseTimers(); } // plus d'animation ni de son en arrière-plan
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.resumeTimers(); web.onResume(); }
        immersif();
    }

    /* Retour d'Android : la boutique décide (fermer un module, revenir d'un recoin…). Si elle ne retient pas le geste
       (elle répond autre chose que true), on quitte l'application. */
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        try {
            web.getClass().getMethod("evaluateJavascript", String.class, ValueCallback.class).invoke(web,
                "(function(){try{return window.voyagesRetour?window.voyagesRetour()===true:false}catch(e){return false}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) { if (!"true".equals(v)) quitter(); }
                });
        } catch (Exception e) { quitter(); }
    }

    private void quitter() { finish(); }

    @Override
    protected void onDestroy() {
        //ESSAIS if (essais != null) { essais.arreter(); essais = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
