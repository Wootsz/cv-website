package nl.wouterbrozius.notes;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;
import java.io.IOException;
import java.util.Collections;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Lets Android run the shop visits in the background, when there is a connection. */
public class ShopsJob extends JobService {
    private static final int ONCE = 1, WHILE_OPEN = 2;
    private final Set<Integer> running = Collections.newSetFromMap(new ConcurrentHashMap<>());

    /** `open`: the app was just opened, so keep looking a while for links added in it. */
    static void start(Context context, boolean open) {
        if (!Api.store(context).contains("key")) return;
        int id = open ? WHILE_OPEN : ONCE;
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler == null || scheduler.getPendingJob(id) != null) return; // scheduling again would interrupt it
        scheduler.schedule(new JobInfo.Builder(id, new ComponentName(context, ShopsJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
    }

    @Override
    public boolean onStartJob(JobParameters job) {
        int id = job.getJobId();
        running.add(id);
        new Thread(() -> {
            long until = System.currentTimeMillis() + (id == WHILE_OPEN ? 4 * 60_000 : 0);
            try {
                do {
                    String key = Api.store(this).getString("key", null);
                    if (key == null) break;
                    Shops.visitAll(Api.NOTES + "widget", key, () -> !running.contains(id));
                    if (id == WHILE_OPEN) Thread.sleep(15_000);
                } while (running.contains(id) && System.currentTimeMillis() < until);
            } catch (IOException | InterruptedException e) {
                Log.i("Notes", "Shop visits stopped: " + e.getMessage()); // next time better
            }
            if (running.remove(id)) jobFinished(job, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        running.remove(job.getJobId());
        return false;
    }
}
