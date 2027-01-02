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
   Tout est dans les ressources de l'APK (file:///android_asset/), ou dans la copie privée une fois une mise à jour légère posée : aucune connexion n'est demandée ni permise.
   Compilé contre l'android.jar de l'API 16 (celui que l'outil de construction sait récupérer) : les appels plus
   récents passent par la réflexion, et les deux classes de WebKit plus récentes sont copiées en « stubs » de compilation. */
public class MainActivity extends Activity {
    private static final int DEMANDE_CAPTEURS = 7, DEMANDE_FICHIER = 8, DEMANDE_MAJ = 9;
    private ValueCallback<Uri[]> choixFichier;   // la page attend le fichier choisi
    private WebView web;
    private PermissionRequest enAttente;
    private PontExport pont;
    private MiseAJour maj;                       // mises à jour légères (MiseAJour.java) : la page vient de l'APK ou de la copie privée
    private java.io.File copie;
    private boolean pose;
    //ESSAIS private PontEssais essais;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // le son d'ambiance suit le volume « média » dès que la page est visible
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        preparerContenu();
        creerWeb();
        immersif();
        web.loadUrl(page());
        recevoir(getIntent());
    }

    private void preparerContenu() {
        int v = 0;
        try { v = Integer.parseInt(new String(MiseAJour.tout(getAssets().open("www/version.txt"), 100), "UTF-8").trim()); } catch (Exception e) { /* APK sans numéro : pas de mise à jour légère */ }
        maj = new MiseAJour(new java.io.File(getFilesDir(), "maj"), new MiseAJour.Source() {
            public java.io.InputStream ouvrir(String c) throws java.io.IOException { return getAssets().open("www/" + c); }
        }, v);
        copie = maj.preparer();
        if (copie != null) { // quatre lancements de suite sans que la page se dise prête : retour à la version de l'APK
            int n = getSharedPreferences("maj", 0).getInt("lancements", 0) + 1;
            if (n > 4) { maj.renoncer(); copie = null; n = 0; dire("La mise à jour ne s’ouvrait pas : Voyages est revenu à sa version d’origine."); }
            getSharedPreferences("maj", 0).edit().putInt("lancements", n).commit();
        }
    }

    private String page() { return copie == null ? "file:///android_asset/www/index.html" : Uri.fromFile(new java.io.File(copie, "index.html")).toString(); }

    private void dire(final String texte) {
        runOnUiThread(new Runnable() { public void run() { if (!isFinishing()) try { new android.app.AlertDialog.Builder(MainActivity.this).setMessage(texte).setPositiveButton("D’accord", null).show(); } catch (Exception e) { /* fenêtre fermée */ } } });
    }

    /* un fichier de mise à jour ouvert ou partagé avec Voyages, ou choisi depuis la page */
    private void recevoir(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;   // rouvert depuis les applications récentes : déjà traité
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        if (u == null) return;
        setIntent(new Intent(this, MainActivity.class));   // une seule fois
        mettreAJour(u);
    }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); recevoir(i); }

    private void mettreAJour(final Uri u) {
        if (pose) return; pose = true;
        if (web != null) web.loadUrl("about:blank");       // plus personne ne lit les fichiers qu'on remplace
        final android.app.ProgressDialog d = new android.app.ProgressDialog(this);
        d.setProgressStyle(android.app.ProgressDialog.STYLE_HORIZONTAL); d.setMax(100); d.setCancelable(false);
        d.setMessage("Mise à jour de Voyages… Ne ferme pas l’application."); d.show();
        new Thread(new Runnable() { public void run() {
            String mot; java.io.File z = new java.io.File(getCacheDir(), "maj.zip");
            try {
                java.io.InputStream in = getContentResolver().openInputStream(u); java.io.FileOutputStream o = new java.io.FileOutputStream(z);
                try { byte[] b = new byte[65536]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); } finally { o.close(); in.close(); }
                byte[] c = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES).signatures[0].toByteArray();
                java.security.PublicKey cle = java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(new java.io.ByteArrayInputStream(c)).getPublicKey();
                int v = maj.installer(z, cle, getFilesDir().getUsableSpace(), new MiseAJour.Suivi() {
                    private int dernier = -1;
                    public void avance(long fait, long total) { final int q = (int) (fait * 100 / Math.max(1, total)); if (q != dernier) { dernier = q; runOnUiThread(new Runnable() { public void run() { d.setProgress(q); } }); } }
                });
                mot = "Voyages est à jour : version " + v + ".";
                getSharedPreferences("maj", 0).edit().putInt("lancements", 0).commit();
            } catch (MiseAJour.Refus e) { mot = e.getMessage(); }
            catch (Exception e) { mot = "La mise à jour n’a pas pu se faire. Ta version actuelle est intacte."; }
            z.delete(); final String fin = mot;
            runOnUiThread(new Runnable() { public void run() {
                pose = false; try { d.dismiss(); } catch (Exception e) { /* fenêtre fermée */ }
                copie = maj.preparer(); if (web != null) { web.clearCache(true); web.loadUrl(page()); }
                dire(fin);
            } });
        } }, "mise-a-jour").start();
    }

    /* ce que la page peut demander : son numéro de version, choisir un fichier de mise à jour, dire qu'elle s'est bien ouverte */
    private class PontMaj {
        @android.webkit.JavascriptInterface public int version() { return maj.version(); }
        @android.webkit.JavascriptInterface public void pret() { getSharedPreferences("maj", 0).edit().putInt("lancements", 0).apply(); }
        @android.webkit.JavascriptInterface public void choisir() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent("android.intent.action.OPEN_DOCUMENT"); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*");
                try { startActivityForResult(i, DEMANDE_MAJ); } catch (Exception e) { dire("Aucun gestionnaire de fichiers n’a répondu."); }
            } });
        }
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
        s.setAllowContentAccess(true);                       // un document choisi par <input type=file> est une adresse content://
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
        // briques/autorisations : l'état des permissions et l'écran des réglages de l'application
        web.addJavascriptInterface(new PontAutorisations(), "VoyagesAutorisations");
        web.addJavascriptInterface(new PontMaj(), "VoyagesMaj");
        // les lignes « ESSAIS » ne comptent que dans une version d'essai (VOYAGES_JOURNAL=1, voir construire-apk.mjs)
        //ESSAIS if (essais != null) essais.arreter(); essais = new PontEssais(this, web); web.addJavascriptInterface(essais, "VoyagesEssais");
        // filet de secours : un <a download> qui échappe au pont (data: décodé ici ; blob: relu par la page puis envoyé au pont)
        web.setDownloadListener(new DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) { telechargement(url, cd, mime); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // le micro (souffle, écoute, voix) et la caméra (ombres, main) : demandés à Android au premier besoin, pour les pages de l'application seulement
            public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(new Runnable() { public void run() { capteurs(r); } });
            }
            public void onPermissionRequestCanceled(PermissionRequest r) { if (enAttente == r) enAttente = null; }
            // <input type="file"> (ouvrir un montage, une musique) : le sélecteur de documents d'Android, sans permission de stockage
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> retour, WebChromeClient.FileChooserParams p) {
                return choisirFichier(retour, p.getAcceptTypes(), p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
            }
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

    /* La page n'aura que ce que la personne choisit. Un type média (image, son, vidéo) filtre la liste ; pour le reste (un
       montage .json, que certains rangements disent « application/octet-stream ») on montre tout : la page vérifie le contenu. */
    private boolean choisirFichier(ValueCallback<Uri[]> retour, String[] acceptes, boolean plusieurs) {
        rendreFichiers(null);                                 // une demande restée ouverte est close
        choixFichier = retour;
        java.util.List<String> types = new java.util.ArrayList<String>();
        boolean tout = acceptes == null || acceptes.length == 0;
        if (!tout) for (String a : acceptes) for (String t : a.split(",")) {
            t = t.trim();
            if (t.startsWith("image/") || t.startsWith("audio/") || t.startsWith("video/")) types.add(t); else if (t.length() > 0) tout = true;
        }
        Intent i = new Intent("android.intent.action.OPEN_DOCUMENT");   // API 19
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(!tout && types.size() == 1 ? types.get(0) : "*/*");
        if (!tout && types.size() > 1) i.putExtra("android.intent.extra.MIME_TYPES", types.toArray(new String[0]));
        if (plusieurs) i.putExtra("android.intent.extra.ALLOW_MULTIPLE", true);
        try { startActivityForResult(i, DEMANDE_FICHIER); } catch (Exception e) { rendreFichiers(null); }
        return true;
    }

    private void rendreFichiers(Uri[] adresses) {
        ValueCallback<Uri[]> r = choixFichier; choixFichier = null;
        if (r != null) r.onReceiveValue(adresses);
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent donnees) {
        if (code == DEMANDE_MAJ) { if (resultat == RESULT_OK && donnees != null && donnees.getData() != null) mettreAJour(donnees.getData()); return; }
        if (code != DEMANDE_FICHIER) { super.onActivityResult(code, resultat, donnees); return; }
        Uri[] adresses = null;                                // abandon : la page reçoit « rien » et peut redemander
        if (resultat == RESULT_OK && donnees != null) {
            android.content.ClipData lot = donnees.getClipData();
            if (lot != null && lot.getItemCount() > 0) { adresses = new Uri[lot.getItemCount()]; for (int k = 0; k < adresses.length; k++) adresses[k] = lot.getItemAt(k).getUri(); }
            else if (donnees.getData() != null) adresses = new Uri[] { donnees.getData() };
        }
        rendreFichiers(adresses);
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
        choixFichier = null;
        if (web != null) { web.destroy(); web = null; }
        creerWeb();
        immersif();
        web.loadUrl(page());
    }

    // ce que la page demande parmi le micro et la caméra, et les permissions Android correspondantes
    private void capteurs(PermissionRequest r) {
        java.util.List<String> manquantes = new java.util.ArrayList<String>();
        boolean connu = false;
        for (String res : r.getResources()) {
            String perm = permissionDe(res);
            if (perm == null) continue;
            connu = true;
            if (!accordee(perm)) manquantes.add(perm);
        }
        String origine = String.valueOf(r.getOrigin());
        if (!connu || !origine.startsWith("file:")) { r.deny(); return; }
        if (manquantes.isEmpty()) { accorder(r); return; }
        if (enAttente != null) enAttente.deny();
        enAttente = r;
        for (String perm : manquantes) getSharedPreferences("autorisations", 0).edit().putBoolean(perm, true).apply(); // « déjà demandée »
        try { // API 23 : appel par réflexion (compilé contre l'API 16)
            getClass().getMethod("requestPermissions", String[].class, int.class).invoke(this, manquantes.toArray(new String[0]), DEMANDE_CAPTEURS);
        } catch (Exception e) { r.deny(); enAttente = null; }
    }

    private static String permissionDe(String ressource) {
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(ressource)) return Manifest.permission.RECORD_AUDIO;
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(ressource)) return Manifest.permission.CAMERA;
        return null;
    }

    // on n'accorde que les ressources demandées dont la permission Android est là
    private void accorder(PermissionRequest r) {
        java.util.List<String> oui = new java.util.ArrayList<String>();
        for (String res : r.getResources()) { String perm = permissionDe(res); if (perm != null && accordee(perm)) oui.add(res); }
        if (oui.isEmpty()) r.deny(); else r.grant(oui.toArray(new String[0]));
    }

    private boolean accordee(String permission) {
        try {
            Object v = getClass().getMethod("checkSelfPermission", String.class).invoke(this, permission);
            return ((Integer) v).intValue() == PackageManager.PERMISSION_GRANTED;
        } catch (Exception e) { return true; } // avant l'API 23, la permission est accordée à l'installation
    }

    // appelé par Android (API 23) après la demande
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code != DEMANDE_CAPTEURS || enAttente == null) return;
        PermissionRequest r = enAttente; enAttente = null;
        accorder(r);
    }

    // après un refus, Android accepte-t-il encore de poser la question ?
    private boolean peutRedemander(String permission) {
        try {
            Object v = getClass().getMethod("shouldShowRequestPermissionRationale", String.class).invoke(this, permission);
            return ((Boolean) v).booleanValue();
        } catch (Exception e) { return true; }
    }

    /* Ce que la page peut savoir et faire : l'état d'une permission ('accordee', 'a-demander', 'refusee', 'bloquee') et
       ouvrir l'écran de réglages de l'application (quand Android ne montre plus sa fenêtre). Rien d'autre. */
    private class PontAutorisations {
        @android.webkit.JavascriptInterface
        public String etat(String quoi) {
            String perm = "micro".equals(quoi) ? Manifest.permission.RECORD_AUDIO : "camera".equals(quoi) ? Manifest.permission.CAMERA : null;
            if (perm == null || accordee(perm)) return "accordee";
            if (!getSharedPreferences("autorisations", 0).getBoolean(perm, false)) return "a-demander";
            return peutRedemander(perm) ? "refusee" : "bloquee";
        }

        @android.webkit.JavascriptInterface
        public void reglages() {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    startActivity(new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", Uri.fromParts("package", getPackageName(), null)));
                } catch (Exception e) { /* pas d'écran de réglages : tant pis */ }
            } });
        }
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

    /* La manette (briques/manette) : Android la voit, la page pas toujours, et B vaudrait « retour ». On garde donc ses
       touches et ses axes pour nous, et la page reçoit l'état complet, dans l'ordre « standard » du navigateur. */
    private final float[] boutons = new float[16], axes = new float[4];
    private static final int[] TOUCHES = { 96, 97, 99, 100, 102, 103, 104, 105, 109, 108, 106, 107, 19, 20, 21, 22 };

    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent e) {
        if ((e.getSource() & 0x00000401) == 0x00000401 || (e.getSource() & 0x01000010) == 0x01000010)   // manette ou manche
            for (int i = 0; i < TOUCHES.length; i++) if (TOUCHES[i] == e.getKeyCode()) {
                float v = e.getAction() == android.view.KeyEvent.ACTION_UP ? 0 : 1;
                if (boutons[i] != v) { boutons[i] = v; direManette(); }
                return true;
            }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(android.view.MotionEvent e) {
        if ((e.getSource() & 0x01000010) != 0x01000010 || e.getAction() != android.view.MotionEvent.ACTION_MOVE) return super.dispatchGenericMotionEvent(e);
        axes[0] = e.getAxisValue(0); axes[1] = e.getAxisValue(1); axes[2] = e.getAxisValue(11); axes[3] = e.getAxisValue(14);   // X, Y, Z, RZ
        float x = e.getAxisValue(15), y = e.getAxisValue(16);                                   // la croix (HAT_X, HAT_Y)
        boutons[6] = Math.max(e.getAxisValue(17), e.getAxisValue(23)); boutons[7] = Math.max(e.getAxisValue(18), e.getAxisValue(22)); // gâchettes
        boutons[12] = y < -0.5f ? 1 : 0; boutons[13] = y > 0.5f ? 1 : 0; boutons[14] = x < -0.5f ? 1 : 0; boutons[15] = x > 0.5f ? 1 : 0;
        direManette();
        return true;
    }

    private void direManette() {
        if (web == null) return;
        String js = "window.MANETTE&&MANETTE.natif&&MANETTE.natif({b:" + java.util.Arrays.toString(boutons) + ",a:" + java.util.Arrays.toString(axes) + "})";
        try { web.getClass().getMethod("evaluateJavascript", String.class, ValueCallback.class).invoke(web, js, null); } catch (Exception x) { /* trop ancien */ }
    }

    private void quitter() { finish(); }

    @Override
    protected void onDestroy() {
        //ESSAIS if (essais != null) { essais.arreter(); essais = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
