package nl.wouterbrozius.notes;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Opens the notes app: the installed web app if there is one, otherwise the browser. */
public class OpenActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String hash = getIntent().getStringExtra("hash");
        Uri address = Uri.parse(Api.NOTES + (hash == null ? "" : hash));
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, address).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            // No browser on this phone; nothing to open.
        }
        finish();
    }
}
