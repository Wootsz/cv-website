package nl.wouterbrozius.notes;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.IOException;

/** Receives the widget's key from the notes app, and explains how to set things up. */
public class ConnectActivity extends Activity {
    private TextView text;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int space = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER);
        page.setPadding(space, space, space, space);
        text = new TextView(this);
        text.setTextSize(18);
        text.setPadding(0, 0, 0, space);
        Button button = new Button(this);
        button.setText(R.string.open_notes);
        button.setOnClickListener(v -> {
            // Usually the notes are still open right behind this screen.
            if (isTaskRoot()) startActivity(new Intent(this, OpenActivity.class));
            finish();
        });
        page.addView(text);
        page.addView(button);
        setContentView(page);
        text.setText(Api.store(this).contains("key") ? R.string.connected : R.string.not_connected);
        if (state == null) connect(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        connect(intent);
    }

    private void connect(Intent intent) {
        Uri link = intent.getData();
        if (link == null || !"wouternotes".equals(link.getScheme()) || !link.isHierarchical()) return;
        String key = link.getQueryParameter("key");
        if (key == null || !key.matches("[0-9a-f]{64}")) return;
        text.setText(R.string.connecting);
        // Only keep a key that works, so a bad link can't disconnect the widget.
        new Thread(() -> {
            String notes = null;
            try {
                notes = Api.fetch(key);
            } catch (IOException e) {
                // Shown as "failed" below.
            }
            boolean works = notes != null;
            if (works) Api.store(this).edit().putString("key", key).putString("notes", notes).commit();
            runOnUiThread(() -> {
                text.setText(works ? R.string.connected : R.string.failed);
                if (works) NotesWidget.refresh(this);
            });
        }).start();
    }
}
