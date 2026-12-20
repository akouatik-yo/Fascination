package app.voyages.boutique;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/* Voyages : le pont « window.VoyagesAndroid » que voit la page (voyages/briques/socle/exporter.js).
     enregistrer(base64, nom, type) : copie le fichier dans Images/Voyages, Movies/Voyages, Music/Voyages ou Download/Voyages (MediaStore, sans permission, API 29+) ;
     partager(base64, nom, type)    : le même enregistrement (MediaStore), puis la feuille de partage d'Android (ACTION_SEND sur l'adresse content:// obtenue : pas de FileProvider à déclarer) ;
     avant l'API 29 : écriture directe dans le dossier public (permission demandée la première fois ; l'export est à refaire une fois accordée).
   Les méthodes sont appelées sur un fil de la WebView : tout ce qui touche l'interface passe par runOnUiThread. */
public class PontExport {
    private final Activity act;
    PontExport(Activity a) { act = a; }

    @JavascriptInterface public boolean enregistrer(String b64, String nom, String type) { return sauver(b64, nom, type, false); }
    @JavascriptInterface public boolean partager(String b64, String nom, String type) { return sauver(b64, nom, type, true); }

    /* variante Java, pour le DownloadListener (blob ou data: reçu d'un <a download>) */
    boolean depuisOctets(byte[] octets, String nom, String type) { return ecrire(octets, nom, type, false); }

    private boolean sauver(String b64, String nom, String type, boolean partage) {
        try { return ecrire(Base64.decode(b64, Base64.DEFAULT), nom, type, partage); } catch (Exception e) { return false; }
    }

    private static String sain(String nom) {
        String n = nom == null ? "" : nom.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        return n.length() == 0 ? "voyages" : (n.length() > 120 ? n.substring(n.length() - 120) : n);
    }

    private boolean ecrire(byte[] octets, String nomBrut, String type, boolean partage) {
        final String nom = sain(nomBrut);
        final String mime = (type == null || type.length() == 0) ? "application/octet-stream" : type;
        try {
            Uri uri = null;
            if (Build.VERSION.SDK_INT >= 29) {
                String base, dossier, collection;
                if (mime.startsWith("image/")) { collection = "content://media/external/images/media"; dossier = "Pictures/Voyages"; }
                else if (mime.startsWith("video/")) { collection = "content://media/external/video/media"; dossier = "Movies/Voyages"; }
                else if (mime.startsWith("audio/")) { collection = "content://media/external/audio/media"; dossier = "Music/Voyages"; }
                else { collection = "content://media/external/downloads"; dossier = "Download/Voyages"; }
                ContentResolver cr = act.getContentResolver();
                ContentValues v = new ContentValues();
                v.put("_display_name", nom); v.put("mime_type", mime); v.put("relative_path", dossier); v.put("is_pending", 1);
                uri = cr.insert(Uri.parse(collection), v);
                if (uri == null) return false;
                OutputStream o = cr.openOutputStream(uri);
                if (o == null) return false;
                try { o.write(octets); o.flush(); } finally { o.close(); }
                ContentValues fin = new ContentValues(); fin.put("is_pending", 0); cr.update(uri, fin, null, null);
                final String ou = dossier;
                act.runOnUiThread(new Runnable() { public void run() { Toast.makeText(act, "Enregistré dans " + ou, Toast.LENGTH_SHORT).show(); } });
            } else {
                if (!permissionEcriture()) return false;
                String rep = mime.startsWith("image/") ? Environment.DIRECTORY_PICTURES : (mime.startsWith("video/") ? Environment.DIRECTORY_MOVIES : (mime.startsWith("audio/") ? Environment.DIRECTORY_MUSIC : Environment.DIRECTORY_DOWNLOADS));
                File d = new File(Environment.getExternalStoragePublicDirectory(rep), "Voyages"); d.mkdirs();
                File f = new File(d, nom);
                FileOutputStream o = new FileOutputStream(f);
                try { o.write(octets); } finally { o.close(); }
                final String chemin = f.getAbsolutePath();
                act.sendBroadcast(new Intent(Intent.ACTION_MEDIA_SCANNER_SCAN_FILE, Uri.fromFile(f)));
                act.runOnUiThread(new Runnable() { public void run() { Toast.makeText(act, "Enregistré : " + chemin, Toast.LENGTH_LONG).show(); } });
                return true; // pas de partage avant l'API 29 (l'adresse file:// n'est plus permise)
            }
            if (partage && uri != null) {
                final Uri u = uri;
                act.runOnUiThread(new Runnable() { public void run() {
                    try {
                        Intent s = new Intent(Intent.ACTION_SEND);
                        s.setType(mime); s.putExtra(Intent.EXTRA_STREAM, u); s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent c = Intent.createChooser(s, "Partager");
                        c.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        act.startActivity(c);
                    } catch (Exception e) { /* pas d'application de partage */ }
                } });
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean permissionEcriture() {
        try {
            Object v = act.getClass().getMethod("checkSelfPermission", String.class).invoke(act, "android.permission.WRITE_EXTERNAL_STORAGE");
            if (((Integer) v).intValue() == 0) return true;
            act.getClass().getMethod("requestPermissions", String[].class, int.class).invoke(act, new String[] { "android.permission.WRITE_EXTERNAL_STORAGE" }, 8);
            return false;
        } catch (Exception e) { return true; } // avant l'API 23 : accordée à l'installation
    }
}
