package dz.kunzelouloum.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Mini-pont natif KunzAndroidSecurity (ID appareil durable + persistance
        // du certificat de licence offline) : enregistre apres super.onCreate,
        // quand le Bridge Capacitor est initialise et que son WebView existe.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(
                    new KunzAndroidSecurityBridge(this), "KunzAndroidSecurity");
        }
    }
}
