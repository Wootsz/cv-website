package nl.wouterbrozius.notes;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.zip.GZIPOutputStream;

/**
 * Visits the wishlist's shop pages that refuse the server, and passes them on to it. The
 * server decides which pages and how often, and reads them. No Android in here, so it can be
 * tried on a computer.
 */
final class Shops {
    // The same honest introduction as in worker/product.js. A shop that refuses is left alone.
    private static final String AGENT = "Mozilla/5.0 (compatible; personal-wishlist/1.0)";
    private static final int MAX_PAGE = 1_500_000;

    /** Returns how many pages were visited. */
    static synchronized int visitAll(String server, String key, BooleanSupplier stopped) throws IOException {
        List<String> links = new ArrayList<>();
        HttpURLConnection ask = open(server + "?links");
        try {
            ask.setInstanceFollowRedirects(false);
            ask.setRequestProperty("Authorization", "Bearer " + key);
            if (ask.getResponseCode() != 200) throw new IOException("Status " + ask.getResponseCode());
            for (String line : new String(read(ask.getInputStream()), "UTF-8").split("\n")) if (!line.isEmpty()) links.add(line);
        } finally {
            ask.disconnect();
        }
        int visited = 0;
        for (String link : links) {
            if (stopped.getAsBoolean()) break;
            pass(server, key, link);
            visited++;
            try {
                Thread.sleep(1500); // no rush
            } catch (InterruptedException e) {
                break;
            }
        }
        return visited;
    }

    private static void pass(String server, String key, String link) throws IOException {
        int status = 0;
        String type = "", address = link;
        byte[] page = {};
        HttpURLConnection shop = null;
        try {
            shop = open(link);
            shop.setRequestProperty("User-Agent", AGENT);
            shop.setRequestProperty("Accept", "text/html,application/xhtml+xml");
            shop.setRequestProperty("Accept-Language", "nl,en;q=0.8");
            int answer = shop.getResponseCode();
            if (answer == 200) page = read(shop.getInputStream());
            type = String.valueOf(shop.getContentType());
            address = shop.getURL().toString();
            status = answer;
        } catch (IOException | RuntimeException e) {
            page = new byte[0]; // status 0: no answer
        } finally {
            if (shop != null) shop.disconnect();
        }

        HttpURLConnection send = open(server);
        try {
            send.setInstanceFollowRedirects(false);
            send.setRequestMethod("POST");
            send.setDoOutput(true);
            send.setRequestProperty("Authorization", "Bearer " + key);
            send.setRequestProperty("Content-Type", "application/gzip");
            try (OutputStream out = new GZIPOutputStream(send.getOutputStream())) {
                out.write((line(link) + line(String.valueOf(status)) + line(type) + line(address)).getBytes("UTF-8"));
                out.write(page);
            }
            int answer = send.getResponseCode();
            if (answer == 401 || answer >= 500) throw new IOException("Status " + answer);
        } finally {
            send.disconnect();
        }
    }

    private static String line(String text) {
        return text.replaceAll("[\r\n]", " ") + "\n";
    }

    private static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(12000);
        connection.setReadTimeout(12000);
        connection.setUseCaches(false);
        return connection;
    }

    private static byte[] read(InputStream from) throws IOException {
        try (InputStream in = from) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            for (int n; out.size() < MAX_PAGE && (n = in.read(buffer)) > 0; ) out.write(buffer, 0, Math.min(n, MAX_PAGE - out.size()));
            return out.toByteArray();
        }
    }

    private Shops() {}
}
