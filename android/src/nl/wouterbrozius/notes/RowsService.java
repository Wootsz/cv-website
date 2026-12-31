package nl.wouterbrozius.notes;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.io.IOException;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Fills the list in the widget. Without a connection it shows the last known list. */
public class RowsService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Rows(getApplicationContext());
    }

    private static final class Rows implements RemoteViewsFactory {
        private final Context context;
        private JSONArray notes = new JSONArray();

        Rows(Context context) { this.context = context; }

        /** Runs on a background thread, so using the network here is fine. */
        @Override
        public void onDataSetChanged() {
            SharedPreferences store = Api.store(context);
            String key = store.getString("key", null);
            String json = store.getString("notes", null);
            if (key != null) {
                try {
                    json = Api.fetch(key);
                    store.edit().putString("notes", json).apply(); // null (key refused) removes it
                } catch (IOException e) {
                    // Offline: keep what we had.
                }
            }
            JSONArray list = new JSONArray();
            try {
                if (json != null) list = new JSONObject(json).getJSONArray("notes");
            } catch (JSONException e) {
                // Not our server's answer; show nothing.
            }
            notes = list;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            JSONObject note = notes.optJSONObject(position);
            if (note == null) return null;
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.row);
            String title = note.optString("title"), text = note.optString("snippet");
            if (title.isEmpty()) title = context.getString(R.string.untitled);
            row.setTextViewText(R.id.row_title, note.optBoolean("pinned") ? "📌 " + title : title);
            row.setTextViewText(R.id.row_text, text);
            row.setViewVisibility(R.id.row_text, text.isEmpty() ? View.GONE : View.VISIBLE);
            row.setOnClickFillInIntent(R.id.row, new Intent().putExtra("hash", "#n/" + note.optString("id")));
            return row;
        }

        @Override public int getCount() { return notes.length(); }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public void onCreate() {}
        @Override public void onDestroy() {}
    }
}
