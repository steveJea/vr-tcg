package kr.co.entincode.abyssgate;

import androidx.browser.customtabs.CustomTabsCallback;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * Opens the game in Chrome as a Trusted Web Activity.
 * QualityEnforcer is left off so a missing assetlinks file shows the address
 * bar instead of crashing this test build.
 */
public class AbyssGateLauncherActivity extends LauncherActivity {
    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback();
    }
}
