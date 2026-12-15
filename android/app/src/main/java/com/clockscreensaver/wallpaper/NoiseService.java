package com.clockscreensaver.wallpaper;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Build;
import android.os.IBinder;

import java.util.Random;

/** Plays white, pink or brown noise, rain, waves or a fan, made as it plays (no sound files). */
public class NoiseService extends Service {
  static final String[] KINDS = {"white", "pink", "brown", "rain", "waves", "fan"};
  static final String[] NAMES = {"White noise", "Pink noise", "Brown noise", "Rain", "Waves", "Fan"};
  private volatile boolean running;
  private volatile String kind = "white";
  private volatile float volume = 0.5f;
  private Thread thread;
  private long stopAt;

  static void start(Context ctx, String kind, float volume, int stopAfterMin) {
    Intent i = new Intent(ctx, NoiseService.class).putExtra("kind", kind).putExtra("volume", volume).putExtra("stopAfter", stopAfterMin);
    ctx.startForegroundService(i);
  }

  static void stop(Context ctx) {
    ctx.stopService(new Intent(ctx, NoiseService.class));
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent != null && "stop".equals(intent.getAction())) {
      new Prefs(this).setString("ambient", "off");
      stopSelf();
      return START_NOT_STICKY;
    }
    if (intent != null) {
      kind = intent.getStringExtra("kind") == null ? "white" : intent.getStringExtra("kind");
      volume = intent.getFloatExtra("volume", 0.5f);
      int mins = intent.getIntExtra("stopAfter", 0);
      stopAt = mins > 0 ? System.currentTimeMillis() + mins * ClockModel.MINUTE : 0;
    }
    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel("sound", "Sound", NotificationManager.IMPORTANCE_LOW));
    PendingIntent stop = PendingIntent.getService(this, 0, new Intent(this, NoiseService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
    String name = NAMES[Math.max(0, java.util.Arrays.asList(KINDS).indexOf(kind))];
    Notification n = new Notification.Builder(this, "sound")
        .setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
        .setContentTitle(name)
        .setContentText(stopAt > 0 ? "Stops by itself" : "Playing")
        .setContentIntent(PendingIntent.getActivity(this, 1, new Intent(this, SettingsActivity.class), PendingIntent.FLAG_IMMUTABLE))
        .addAction(new Notification.Action.Builder(null, "Stop", stop).build())
        .setOngoing(true)
        .build();
    if (Build.VERSION.SDK_INT >= 29) startForeground(3, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    else startForeground(3, n);
    if (thread == null) {
      running = true;
      thread = new Thread(this::play, "noise");
      thread.start();
    }
    return START_NOT_STICKY;
  }

  private void play() {
    int rate = 44100;
    int min = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT);
    AudioTrack track = new AudioTrack.Builder()
        .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
        .setAudioFormat(new AudioFormat.Builder().setSampleRate(rate).setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
        .setBufferSizeInBytes(Math.max(min, rate)).build();
    track.play();
    float[] buf = new float[2048];
    Random rnd = new Random();
    float[] b = new float[7];
    float brown = 0, lp = 0, hp = 0, prev = 0, gain = 0;
    long t = 0;
    while (running) {
      if (stopAt > 0 && System.currentTimeMillis() >= stopAt) {
        new Prefs(this).setString("ambient", "off");
        stopSelf();
        break;
      }
      for (int i = 0; i < buf.length; i++) {
        float w = rnd.nextFloat() * 2 - 1;
        b[0] = 0.99886f * b[0] + w * 0.0555179f; b[1] = 0.99332f * b[1] + w * 0.0750759f;
        b[2] = 0.969f * b[2] + w * 0.153852f; b[3] = 0.8665f * b[3] + w * 0.3104856f;
        b[4] = 0.55f * b[4] + w * 0.5329522f; b[5] = -0.7616f * b[5] - w * 0.016898f;
        float pink = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362f) * 0.11f;
        b[6] = w * 0.115926f;
        brown = (brown + 0.02f * w) / 1.02f;
        float v;
        switch (kind) {
          case "pink": v = pink; break;
          case "brown": v = brown * 3.5f; break;
          case "fan": lp += (brown * 3.5f - lp) * 0.12f; v = lp * 1.6f; break;
          case "rain": hp = 0.92f * (hp + pink - prev); prev = pink; v = hp * 0.9f; break;
          case "waves": {
            double s = Math.sin(t++ * Math.PI / (5.0 * rate)) * 0.5 + 0.5;
            v = brown * 3.5f * (float) (0.25 + 0.75 * s * s);
            break;
          }
          default: v = w * 0.35f;
        }
        gain += (volume * 0.6f - gain) * 0.0005f; // fade in
        buf[i] = Math.max(-1, Math.min(1, v)) * gain;
      }
      track.write(buf, 0, buf.length, AudioTrack.WRITE_BLOCKING);
    }
    track.stop();
    track.release();
  }

  @Override
  public void onDestroy() {
    running = false;
    super.onDestroy();
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }
}
