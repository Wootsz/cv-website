package nl.wouterbrozius.notes;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Talks to the notes server. The key can read titles and first lines, and pass on shop pages. */
final class Api {
    static final String NOTES = "https://www.wouterbrozius.nl/notes/";

    static SharedPreferences store(Context context) {
        return context.getSharedPreferences("widget", Context.MODE_PRIVATE);
    }

    /** Fetches the list as JSON text, or null if the server refuses the key. */
    static String fetch(String key) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(NOTES + "widget").openConnection();
        try {
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Authorization", "Bearer " + key);
            int status = connection.getResponseCode();
            if (status == 401) return null;
            if (status != 200) throw new IOException("Status " + status);
            try (InputStream in = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[8192];
                for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
                return out.toString("UTF-8");
            }
        } finally {
            connection.disconnect();
        }
    }

    private Api() {}
}
