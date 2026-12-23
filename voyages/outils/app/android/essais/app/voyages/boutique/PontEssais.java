package app.voyages.boutique;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Debug;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.io.ByteArrayOutputStream;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/* Voyages : le pont « window.VoyagesEssais » des essais automatiques (voyages/briques/journal/essais.js).
   Il n'existe que dans une version construite avec VOYAGES_JOURNAL=1 : ce fichier est hors de src/ et la ligne qui le crée est absente sinon.
     geste("t,x,y;t,x,y|t,x,y;…")  de vrais touchers dans la WebView (un doigt par « | », temps en ms, pixels de la vue) ; occupe(), lacher()
     touchers()                    combien de fois la personne, elle, a posé le doigt
     photo(id, largeur, qualite)   l'écran de NOTRE fenêtre (PixelCopy), menus compris ; photoPrete(id) → base64 JPEG, « echec » ou « »
     etat()                        mémoire, chaleur, batterie, fréquence de l'écran… en JSON ; relevé toutes les 3 s hors du fil principal
     veiller(ms), battre()         si la page ne bat plus pendant ms, son moteur de rendu est arrêté : l'application repart et l'essai continue
     raison()                      pourquoi la page précédente s'est arrêtée
   Aucune permission de plus, aucun identifiant de l'appareil ni de la personne. Tout appel récent passe par la réflexion. */
public class PontEssais {
    private static String derniereRaison = "";
    private static boolean premiere = true;
    private final Activity act;
    private final WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Handler fond;
    private final HandlerThread fil;
    private final Map<String, String> photos = new ConcurrentHashMap<String, String>();
    private volatile String etat = "{}";
    private volatile boolean occupe, fini;
    private volatile int touchersPersonne;
    private volatile long battement, veille;
    private boolean injecte;
    private long dernierTour;
    private float[][][] doigts;
    private int[] poses;           // 0 : pas encore posé, 1 : posé, 2 : levé
    private long debutGeste, debutAppui;
    private int nGeste;

    PontEssais(Activity a, WebView w) {
        act = a; web = w;
        fil = new HandlerThread("essais"); fil.start(); fond = new Handler(fil.getLooper());
        if (premiere) { premiere = false; derniereRaison = sortiePrecedente(); }
        web.setOnTouchListener(new View.OnTouchListener() {
            public boolean onTouch(View v, MotionEvent e) { if (!injecte && e.getActionMasked() == MotionEvent.ACTION_DOWN) touchersPersonne++; return false; }
        });
        fond.post(new Runnable() { public void run() { if (fini) return; try { etat = relever(); } catch (Throwable t) { /* on garde le précédent */ } fond.postDelayed(this, 3000); } });
        ui.postDelayed(new Runnable() { public void run() { if (fini) return; surveiller(); ui.postDelayed(this, 1000); } }, 1000);
    }

    void arreter() { fini = true; veille = 0; ui.removeCallbacksAndMessages(null); fil.quit(); }
    static void noter(String r) { if (derniereRaison.length() == 0) derniereRaison = r; }

    /* ---- la veille d'une page morte ---- */
    @JavascriptInterface public void veiller(int ms) { battement = SystemClock.elapsedRealtime(); veille = ms; }
    @JavascriptInterface public void battre() { battement = SystemClock.elapsedRealtime(); }
    @JavascriptInterface public String raison() { String r = derniereRaison; derniereRaison = ""; return r; }
    private void surveiller() {
        long t = SystemClock.elapsedRealtime();
        if (dernierTour > 0 && t - dernierTour > 5000) battement = t; // c'est nous qui dormions (arrière-plan)
        dernierTour = t;
        if (veille <= 0 || !act.hasWindowFocus()) { battement = Math.max(battement, t - 1000); return; }
        if (t - battement < veille) return;
        String r = "page figée plus de " + (veille / 1000) + " s, arrêtée par la veille";
        veille = 0; derniereRaison = r;
        try { // API 29 : arrêter le moteur de rendu ; MainActivity reçoit onRenderProcessGone et repart d'une vue neuve
            Object p = WebView.class.getMethod("getWebViewRenderProcess").invoke(web);
            if (p != null) Class.forName("android.webkit.WebViewRenderProcess").getMethod("terminate").invoke(p);
        } catch (Throwable e) { /* trop ancien : la page reste figée, la personne relance l'application et l'essai reprend */ }
    }

    /* ---- de vrais touchers ---- */
    @JavascriptInterface public int touchers() { return touchersPersonne; }
    @JavascriptInterface public boolean occupe() { return occupe; }
    @JavascriptInterface public void lacher() { ui.post(new Runnable() { public void run() { if (occupe) finirGeste(MotionEvent.ACTION_CANCEL); } }); }
    @JavascriptInterface public boolean geste(String texte) {
        final float[][][] d;
        try {
            String[] l = texte.split("\\|"); d = new float[l.length][][];
            for (int i = 0; i < l.length; i++) { String[] p = l[i].split(";"); d[i] = new float[p.length][]; for (int k = 0; k < p.length; k++) { String[] v = p[k].split(","); d[i][k] = new float[] { Float.parseFloat(v[0]), Float.parseFloat(v[1]), Float.parseFloat(v[2]) }; } }
        } catch (Exception e) { return false; }
        occupe = true;
        ui.post(new Runnable() { public void run() {
            if (doigts != null) finirGeste(MotionEvent.ACTION_CANCEL);
            doigts = d; poses = new int[d.length]; debutGeste = SystemClock.uptimeMillis(); occupe = true; final int n = ++nGeste;
            new Runnable() { public void run() { if (n != nGeste || doigts == null || fini) return; if (avancer()) ui.postDelayed(this, 8); } }.run();
        } });
        return true;
    }
    private static float[] ou(float[][] p, float t) {
        if (t <= p[0][0]) return p[0];
        for (int i = 1; i < p.length; i++) if (t <= p[i][0]) { float[] a = p[i - 1], b = p[i]; float k = (t - a[0]) / Math.max(1f, b[0] - a[0]); return new float[] { t, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k }; }
        return p[p.length - 1];
    }
    private boolean avancer() { // vrai tant qu'il reste un doigt à poser, à bouger ou à lever
        float t = SystemClock.uptimeMillis() - debutGeste;
        boolean bouge = false;
        for (int i = 0; i < doigts.length; i++) {
            if (poses[i] == 0 && t >= doigts[i][0][0]) { poses[i] = 1; envoyer(poses(0) == 1 ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_POINTER_DOWN | (rang(i) << MotionEvent.ACTION_POINTER_INDEX_SHIFT), t); }
            else if (poses[i] == 1 && t >= doigts[i][doigts[i].length - 1][0]) { envoyer(MotionEvent.ACTION_MOVE, t); envoyer(poses(0) == 1 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_POINTER_UP | (rang(i) << MotionEvent.ACTION_POINTER_INDEX_SHIFT), t); poses[i] = 2; }
            else if (poses[i] == 1 && doigts[i].length > 1) bouge = true;
        }
        if (bouge) envoyer(MotionEvent.ACTION_MOVE, t);
        for (int p : poses) if (p != 2) return true;
        doigts = null; occupe = false; return false;
    }
    private int poses(int depuis) { int n = 0; for (int i = depuis; i < poses.length; i++) if (poses[i] == 1) n++; return n; }
    private int rang(int i) { int n = 0; for (int k = 0; k < i; k++) if (poses[k] == 1) n++; return n; }
    private void finirGeste(int action) { try { if (doigts != null && poses(0) > 0) envoyer(action, SystemClock.uptimeMillis() - debutGeste); } catch (Throwable e) { /* */ } doigts = null; occupe = false; nGeste++; }
    private void envoyer(int action, float t) {
        int n = poses(0); if (n == 0) return;
        MotionEvent.PointerProperties[] pp = new MotionEvent.PointerProperties[n]; MotionEvent.PointerCoords[] pc = new MotionEvent.PointerCoords[n];
        for (int i = 0, k = 0; i < doigts.length; i++) if (poses[i] == 1) {
            float[] q = ou(doigts[i], t);
            pp[k] = new MotionEvent.PointerProperties(); pp[k].id = i; pp[k].toolType = MotionEvent.TOOL_TYPE_FINGER;
            pc[k] = new MotionEvent.PointerCoords(); pc[k].x = q[1]; pc[k].y = q[2]; pc[k].pressure = 0.6f; pc[k].size = 0.1f; k++;
        }
        long a = SystemClock.uptimeMillis(); if (action == MotionEvent.ACTION_DOWN) debutAppui = a;
        MotionEvent e = MotionEvent.obtain(debutAppui, a, action, n, pp, pc, 0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0);
        injecte = true; try { web.dispatchTouchEvent(e); } finally { injecte = false; e.recycle(); }
    }

    /* ---- l'écran de notre fenêtre ---- */
    @JavascriptInterface public String photoPrete(String id) { String s = photos.get(id); if (s == null) return ""; photos.remove(id); return s; }
    @JavascriptInterface public void photo(final String id, final int largeur, final int qualite) {
        ui.post(new Runnable() { public void run() {
            try { // API 26 : PixelCopy.request(Window, Bitmap, écouteur, Handler)
                View v = act.getWindow().getDecorView(); int l = Math.min(largeur, v.getWidth()), h = Math.max(1, Math.round(v.getHeight() * (float) l / v.getWidth()));
                final Bitmap b = Bitmap.createBitmap(l, h, Bitmap.Config.ARGB_8888);
                Class<?> pc = Class.forName("android.view.PixelCopy"), ec = Class.forName("android.view.PixelCopy$OnPixelCopyFinishedListener");
                Object ecouteur = Proxy.newProxyInstance(PontEssais.class.getClassLoader(), new Class<?>[] { ec }, new InvocationHandler() {
                    public Object invoke(Object o, Method m, Object[] a) {
                        if ("onPixelCopyFinished".equals(m.getName())) {
                            String s = "echec";
                            try { if (((Integer) a[0]).intValue() == 0) { ByteArrayOutputStream f = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, qualite, f); s = Base64.encodeToString(f.toByteArray(), Base64.NO_WRAP); } } catch (Throwable e) { /* */ }
                            photos.put(id, s); b.recycle(); return null;
                        }
                        if ("hashCode".equals(m.getName())) return Integer.valueOf(System.identityHashCode(o));
                        if ("equals".equals(m.getName())) return Boolean.valueOf(a != null && a.length > 0 && o == a[0]);
                        if ("toString".equals(m.getName())) return "ecouteur";
                        return null;
                    }
                });
                pc.getMethod("request", android.view.Window.class, Bitmap.class, ec, Handler.class).invoke(null, act.getWindow(), b, ecouteur, fond);
            } catch (Throwable e) { photos.put(id, "echec"); }
        } });
    }

    /* ---- l'état de l'appareil ---- */
    @JavascriptInterface public String etat() { return etat; }
    private static Object lire(Object o, String nom) { try { return o.getClass().getMethod(nom).invoke(o); } catch (Throwable e) { return null; } }
    private static final String[] CHALEUR = { "normale", "légère", "modérée", "forte", "critique", "urgence", "arrêt" };
    private String relever() {
        StringBuilder s = new StringBuilder("{");
        ActivityManager am = (ActivityManager) act.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
        s.append("\"depuisDemarrageS\":").append(SystemClock.elapsedRealtime() / 1000);
        s.append(",\"memoireLibreMo\":").append(mi.availMem >> 20).append(",\"memoireTotaleMo\":").append(mi.totalMem >> 20).append(",\"memoireBasse\":").append(mi.lowMemory);
        s.append(",\"memoireAppMo\":").append(Debug.getPss() >> 10); // sans le moteur de rendu, qui vit dans un autre processus
        Object pm = act.getSystemService(Context.POWER_SERVICE);
        Object eco = lire(pm, "isPowerSaveMode"), th = lire(pm, "getCurrentThermalStatus");
        s.append(",\"economie\":").append(Boolean.TRUE.equals(eco));
        int c = th instanceof Integer ? ((Integer) th).intValue() : -1;
        s.append(",\"thermique\":").append(c).append(",\"thermiqueNom\":\"").append(c >= 0 && c < CHALEUR.length ? CHALEUR[c] : "inconnue").append('"');
        try { Object m = pm.getClass().getMethod("getThermalHeadroom", int.class).invoke(pm, 10); float f = ((Float) m).floatValue(); if (!Float.isNaN(f) && !Float.isInfinite(f)) s.append(",\"thermiqueMarge\":").append(Math.round(f * 100) / 100.0); } catch (Throwable e) { /* API 30 */ }
        Intent b = act.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b != null) s.append(",\"batterie\":").append(100 * b.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) / Math.max(1, b.getIntExtra(BatteryManager.EXTRA_SCALE, 100))).append(",\"batterieTemp\":").append(b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0).append(",\"enCharge\":").append(b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
        s.append(",\"frequenceEcran\":").append(Math.round(act.getWindowManager().getDefaultDisplay().getRefreshRate() * 10) / 10.0);
        long cur = 0, max = 0; // la vitesse des processeurs : une baisse dit que l'appareil se protège de la chaleur
        for (int i = 0; i < 16; i++) { long x = nombre("/sys/devices/system/cpu/cpu" + i + "/cpufreq/scaling_cur_freq"), y = nombre("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq"); if (x > 0 && y > 0) { cur += x; max += y; } }
        if (max > 0) s.append(",\"cpuPourcent\":").append(100 * cur / max);
        return s.append(",\"android\":").append(Build.VERSION.SDK_INT).append('}').toString();
    }
    private static long nombre(String f) { try { java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(f)); try { return Long.parseLong(r.readLine().trim()); } finally { r.close(); } } catch (Throwable e) { return 0; } }

    /* API 30 : comment l'application s'était arrêtée la dernière fois */
    private String sortiePrecedente() {
        try {
            Object am = act.getSystemService(Context.ACTIVITY_SERVICE);
            List<?> l = (List<?>) am.getClass().getMethod("getHistoricalProcessExitReasons", String.class, int.class, int.class).invoke(am, null, 0, 1);
            if (l == null || l.isEmpty()) return "";
            Object x = l.get(0); int r = ((Integer) lire(x, "getReason")).intValue();
            String n = r == 3 ? "mémoire insuffisante" : r == 4 || r == 5 ? "application plantée" : r == 6 ? "application figée (Android l'a fermée)" : r == 9 ? "trop de ressources utilisées" : r == 10 || r == 11 ? "fermée par la personne" : "";
            return n.length() == 0 ? "" : "application relancée : " + n;
        } catch (Throwable e) { return ""; }
    }
}
