package kr.co.entincode.abyssgate;

import android.os.Build;
import android.os.Bundle;
import android.widget.ImageView;

import androidx.browser.customtabs.CustomTabsCallback;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * Opens the game in Chrome as a Trusted Web Activity.
 * QualityEnforcer is left off so a missing assetlinks file shows the address
 * bar instead of crashing this test build.
 */
public class AbyssGateLauncherActivity extends LauncherActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must run before super.onCreate. Helper 2.8 calls enableEdgeToEdge
        // there, which sets a transparent navigation bar. One UI rejects that
        // while contrast enforcement is still the default.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        super.onCreate(savedInstanceState);
    }

    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback();
    }

    @Override
    protected ImageView.ScaleType getSplashImageScaleType() {
        // 1080x1920 art should fill the screen; CENTER would letterbox it.
        return ImageView.ScaleType.CENTER_CROP;
    }
}
