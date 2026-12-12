package dz.kunzelouloum.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

/**
 * Mini-pont natif expose au web sous le nom "KunzAndroidSecurity"
 * (enregistre dans MainActivity via addJavascriptInterface).
 *
 * Contrat front (src/lib/apkLicenseBridge.ts + src/lib/apkNetworkUtils.ts),
 * a respecter au caractere pres :
 *  - getAndroidDeviceId() : String synchrone (Settings.Secure.ANDROID_ID),
 *    lu par resolveNativeAndroidDeviceId — priorite n.1, sans fallback silencieux.
 *  - saveOfflineLicenseCertificate(String) : le front passe certificate.trim(),
 *    c'est-a-dire la chaine JSON du certificat Ed25519 signe (Option B).
 *  - loadOfflineLicenseCertificate() : String stockee, ou null si absente.
 *
 * Note : addJavascriptInterface n'expose que les methodes annotees
 * @JavascriptInterface. Les proprietes lues par le front sur
 * window.KunzAndroidSecurity (apiBaseUrl, androidDeviceId,
 * ed25519PublicKeyPem) ne sont donc PAS visibles via ce pont : le front
 * bascule alors sur VITE_API_BASE_URL / VITE_APK_ED25519_PUBLIC_KEY_PEM
 * bakees au build, ce qui est le comportement prevu.
 */
public class KunzAndroidSecurityBridge {

    private static final String PREFS_NAME = "kunz_android_security";
    private static final String KEY_OFFLINE_CERT = "offline_license_certificate_v1";

    private final Context context;

    public KunzAndroidSecurityBridge(Context context) {
        // Contexte d'application : pas de fuite de l'activite.
        this.context = context.getApplicationContext();
    }

    /**
     * Identifiant Android durable de l'appareil
     * (Settings.Secure.ANDROID_ID) — aucune permission requise.
     * Retourne null en cas d'echec (le front echoue alors proprement
     * en production APK plutot que de lier la licence a un ID volatile).
     */
    @JavascriptInterface
    public String getAndroidDeviceId() {
        try {
            return Settings.Secure.getString(
                    context.getContentResolver(), Settings.Secure.ANDROID_ID);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Persiste le certificat de licence offline signe dans les
     * SharedPreferences privees de l'application (MODE_PRIVATE).
     * Ecriture synchrone (commit) : le certificat survit au kill de
     * l'application et au mode avion, et est relu au boot suivant
     * par verifyActiveApkLicenseOnOpen.
     *
     * @return true si l'ecriture disque a reussi.
     */
    @JavascriptInterface
    public boolean saveOfflineLicenseCertificate(String certJson) {
        if (certJson == null || certJson.isEmpty()) {
            return false;
        }
        try {
            return preferences()
                    .edit()
                    .putString(KEY_OFFLINE_CERT, certJson)
                    .commit();
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Relit le certificat offline precedemment sauvegarde,
     * ou null s'il n'existe pas encore sur cet appareil.
     */
    @JavascriptInterface
    public String loadOfflineLicenseCertificate() {
        try {
            return preferences().getString(KEY_OFFLINE_CERT, null);
        } catch (Exception e) {
            return null;
        }
    }

    private SharedPreferences preferences() {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }
}
