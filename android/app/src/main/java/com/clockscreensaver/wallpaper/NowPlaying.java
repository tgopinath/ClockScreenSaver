package com.clockscreensaver.wallpaper;

import android.content.ComponentName;
import android.content.Context;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.provider.Settings;

import java.util.List;

/**
 * The song playing on the phone, for the now-playing pill. Android only shares other apps' media
 * sessions with an app the user lets read notifications ({@link MusicListener}); without that this
 * returns nothing. Read at most every 3 seconds and never stored.
 */
public final class NowPlaying {
  private static Context app;
  private static long readAt;
  private static String[] cached;

  private NowPlaying() {}

  public static void init(Context c) {
    if (app == null) app = c.getApplicationContext();
  }

  /** Whether the user allowed notification access (needed to see other apps' music). */
  public static boolean allowed(Context c) {
    String list = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
    return list != null && list.contains(new ComponentName(c, MusicListener.class).flattenToString());
  }

  /** {title, artist} of the first player that's playing, or null. */
  public static synchronized String[] get() {
    long now = System.currentTimeMillis();
    if (now - readAt < 3000) return cached;
    readAt = now;
    cached = read();
    return cached;
  }

  private static String[] read() {
    if (app == null) return null;
    try {
      MediaSessionManager m = app.getSystemService(MediaSessionManager.class);
      if (m == null) return null;
      List<MediaController> sessions = m.getActiveSessions(new ComponentName(app, MusicListener.class));
      for (MediaController mc : sessions) {
        PlaybackState st = mc.getPlaybackState();
        MediaMetadata md = mc.getMetadata();
        if (st == null || md == null || st.getState() != PlaybackState.STATE_PLAYING) continue;
        String title = md.getString(MediaMetadata.METADATA_KEY_TITLE);
        String artist = md.getString(MediaMetadata.METADATA_KEY_ARTIST);
        if (artist == null) artist = md.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
        if (title != null && !title.trim().isEmpty()) return new String[] {title, artist == null ? "" : artist};
      }
    } catch (SecurityException e) {
      // Notification access not granted.
    }
    return null;
  }
}
