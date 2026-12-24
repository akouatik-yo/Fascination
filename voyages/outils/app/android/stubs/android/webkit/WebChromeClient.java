package android.webkit;

/* Copie des signatures de la classe d'Android telle qu'elle est depuis l'API 21 (le choix d'un fichier n'existe pas dans
   l'android.jar de l'API 16), seulement pour compiler. Elle passe AVANT l'android.jar dans le chemin de compilation et
   n'entre pas dans l'APK : sur l'appareil, c'est celle du système qui est utilisée. Seuls les membres employés sont copiés. */
public class WebChromeClient {
    public void onPermissionRequest(PermissionRequest r) {}
    public void onPermissionRequestCanceled(PermissionRequest r) {}
    public boolean onShowFileChooser(WebView v, ValueCallback<android.net.Uri[]> retour, FileChooserParams p) { return false; }

    public static abstract class FileChooserParams {
        public static final int MODE_OPEN_MULTIPLE = 1;
        public abstract int getMode();
        public abstract String[] getAcceptTypes();
    }
}
