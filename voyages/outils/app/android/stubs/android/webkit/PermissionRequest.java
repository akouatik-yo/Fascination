package android.webkit;

/* Copie de la signature de la classe d'Android (API 21), seulement pour compiler contre l'android.jar de l'API 16.
   Elle n'entre pas dans l'APK : sur l'appareil, c'est celle du système qui est utilisée. */
public abstract class PermissionRequest {
    public static final String RESOURCE_AUDIO_CAPTURE = "android.webkit.resource.AUDIO_CAPTURE";
    public static final String RESOURCE_VIDEO_CAPTURE = "android.webkit.resource.VIDEO_CAPTURE";
    public abstract android.net.Uri getOrigin();
    public abstract String[] getResources();
    public abstract void grant(String[] resources);
    public abstract void deny();
}
