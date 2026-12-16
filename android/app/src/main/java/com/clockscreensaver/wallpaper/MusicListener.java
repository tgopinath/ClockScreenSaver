package com.clockscreensaver.wallpaper;

import android.service.notification.NotificationListenerService;

/**
 * Exists only so Android lets the clock see which song is playing (media sessions are shared with
 * notification listeners). It doesn't read, store or act on any notification.
 */
public class MusicListener extends NotificationListenerService {}
