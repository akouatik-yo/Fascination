package android.webkit;

/* Copie de la signature de la classe d'Android (API 26), seulement pour compiler contre l'android.jar de l'API 16.
   Elle n'entre pas dans l'APK. */
public abstract class RenderProcessGoneDetail {
    public abstract boolean didCrash();
    public abstract int rendererPriorityAtExit();
}
