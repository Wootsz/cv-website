package nl.wouterbrozius.notes;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;

/** The home screen widget. Android calls onUpdate about every 30 minutes. */
public class NotesWidget extends AppWidgetProvider {
    private static final String REFRESH = "nl.wouterbrozius.notes.REFRESH";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget);
            Intent rows = new Intent(context, RowsService.class).setData(Uri.parse("widget:" + id));
            views.setRemoteAdapter(R.id.rows, rows);
            views.setEmptyView(R.id.rows, R.id.empty);

            // The system adds the tapped note's id to this one, so it must be mutable.
            int mutable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            views.setPendingIntentTemplate(R.id.rows, PendingIntent.getActivity(context, 0,
                    open(context), PendingIntent.FLAG_UPDATE_CURRENT | mutable));

            int fixed = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            views.setOnClickPendingIntent(R.id.title, PendingIntent.getActivity(context, 1, open(context), fixed));
            views.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(context, 2,
                    open(context).putExtra("hash", "#new"), fixed));
            views.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(context, 3,
                    new Intent(context, NotesWidget.class).setAction(REFRESH), fixed));
            manager.updateAppWidget(id, views);
        }
        manager.notifyAppWidgetViewDataChanged(ids, R.id.rows);
        ShopsJob.start(context, false);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (REFRESH.equals(intent.getAction())) refresh(context);
        else super.onReceive(context, intent);
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, NotesWidget.class));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.rows);
    }

    private static Intent open(Context context) {
        // Replaces the notes if they are already open, so they don't pile up behind each other.
        return new Intent(context, OpenActivity.class).setAction("nl.wouterbrozius.notes.OPEN")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
    }
}
