package nl.wouterbrozius.notes;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Parcel;
import android.os.RemoteException;

/**
 * Opens the notes app full screen, as a "Trusted Web Activity": Chrome shows the website inside
 * this app, without an address bar, because /.well-known/assetlinks.json on the site names this
 * app. It shares Chrome's storage, so notes and sign-in are the same as in Chrome itself.
 */
public class OpenActivity extends Activity {
    private static final String CHROME = "com.android.chrome";
    // From androidx.browser, which this app doesn't need for just one call.
    private static final String SERVICE = "android.support.customtabs.action.CustomTabsService";
    private static final String INTERFACE = "android.support.customtabs.ICustomTabsService";
    private static final int NEW_SESSION = IBinder.FIRST_CALL_TRANSACTION + 2;
    private static final String EXTRA = "android.support.customtabs.extra.";

    /** Chrome reports events to this; none of them matter here. It also identifies the session. */
    private static final Binder SESSION = new Binder() {
        @Override
        protected boolean onTransact(int code, Parcel data, Parcel reply, int flags) throws RemoteException {
            if (code < FIRST_CALL_TRANSACTION || code > LAST_CALL_TRANSACTION) return super.onTransact(code, data, reply, flags);
            if (reply != null) {
                reply.writeNoException();
                reply.writeInt(0);
            }
            return true;
        }
    };
    /** Stays connected while this app lives, as the session ends with it. */
    private static ServiceConnection connection;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean opened;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Tapping the icon while the app is already open: show it as it was.
        if (!isTaskRoot() && getIntent().hasCategory(Intent.CATEGORY_LAUNCHER)) {
            ShopsJob.start(getApplicationContext(), true);
            finish();
            return;
        }
        // Shared from another app, and still inside that app's window: start over in our own.
        if (Intent.ACTION_SEND.equals(getIntent().getAction())) {
            String title = getIntent().getStringExtra(Intent.EXTRA_SUBJECT), text = getIntent().getStringExtra(Intent.EXTRA_TEXT);
            String shared = text == null ? "" : title == null || text.contains(title) ? text : title + "\n" + text;
            startActivity(new Intent(this, OpenActivity.class).setAction("nl.wouterbrozius.notes.OPEN")
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK)
                    .putExtra("hash", "#share=" + Uri.encode(shared.substring(0, Math.min(shared.length(), 2000)))));
            finish();
            return;
        }
        Context app = getApplicationContext();
        ShopsJob.start(app, true);
        if (connection != null) {
            try {
                app.unbindService(connection);
            } catch (IllegalArgumentException e) {
                // Wasn't connected any more.
            }
        }
        connection = new ServiceConnection() {
            @Override
            public void onServiceConnected(ComponentName name, IBinder service) {
                open(newSession(service));
            }

            @Override
            public void onServiceDisconnected(ComponentName name) {}
        };
        boolean found = app.bindService(new Intent(SERVICE).setPackage(CHROME), connection, Context.BIND_AUTO_CREATE);
        if (found) handler.postDelayed(() -> open(false), 4000); // in case Chrome doesn't answer
        else open(false);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        opened = true;
        super.onDestroy();
    }

    private static boolean newSession(IBinder service) {
        Parcel data = Parcel.obtain(), reply = Parcel.obtain();
        try {
            data.writeInterfaceToken(INTERFACE);
            data.writeStrongBinder(SESSION);
            if (!service.transact(NEW_SESSION, data, reply, 0)) return false;
            reply.readException();
            return reply.readInt() != 0;
        } catch (RemoteException | RuntimeException e) {
            return false;
        } finally {
            data.recycle();
            reply.recycle();
        }
    }

    /** The website offers a newer version of this app if there is one. */
    private long version() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode();
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }

    private void open(boolean inside) {
        if (opened) return;
        opened = true;
        String hash = getIntent().getStringExtra("hash");
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(Api.NOTES + "?app=" + version() + (hash == null ? "" : hash)));
        if (inside) {
            Bundle extras = new Bundle();
            extras.putBinder(EXTRA + "SESSION", SESSION);
            view.setPackage(CHROME).putExtras(extras)
                    .putExtra(EXTRA + "LAUNCH_AS_TRUSTED_WEB_ACTIVITY", true)
                    .putExtra(EXTRA + "TOOLBAR_COLOR", getColor(R.color.bar));
        } else {
            view.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); // an ordinary browser page
        }
        try {
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            // No browser on this phone; nothing to open.
        }
        finish();
    }
}
