package com.clockscreensaver.wallpaper;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Outline;
import android.view.View;
import android.view.ViewOutlineProvider;

/** A live preview of a clock style, drawn with the same renderer as the wallpaper. */
public class ClockPreviewView extends View {
  private final ClockRenderer renderer = new ClockRenderer();
  private ClockRenderer.Config cfg = new ClockRenderer.Config();
  private float aspect = 1.6f; // height / width
  /** Small previews tick once a second (even Matrix) to keep the settings screen light. */
  private boolean thumbnail;
  /** Fill the whole view (the screen saver) instead of keeping an aspect ratio. */
  private boolean fill;
  private final Runnable tick = new Runnable() {
    @Override
    public void run() {
      invalidate();
      long step = thumbnail ? 1000 : ClockRenderer.frameMs(cfg.style);
      postDelayed(this, step >= 1000 ? 1000 - System.currentTimeMillis() % 1000 + 5 : step);
    }
  };

  public ClockPreviewView(Context c, float cornerPx) {
    super(c);
    setOutlineProvider(new ViewOutlineProvider() {
      @Override
      public void getOutline(View v, Outline o) {
        o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), cornerPx);
      }
    });
    setClipToOutline(true);
  }

  public void setConfig(ClockRenderer.Config c) {
    cfg = c;
    invalidate();
  }

  public void setFill(boolean f) {
    fill = f;
    requestLayout();
  }

  public void setThumbnail(boolean t) {
    thumbnail = t;
  }

  public void setAspect(float heightOverWidth) {
    aspect = heightOverWidth;
    requestLayout();
  }

  @Override
  protected void onMeasure(int wSpec, int hSpec) {
    int w = MeasureSpec.getSize(wSpec);
    if (fill) {
      setMeasuredDimension(w, MeasureSpec.getSize(hSpec));
      return;
    }
    setMeasuredDimension(w, Math.round(w * aspect));
  }

  @Override
  protected void onDraw(Canvas c) {
    renderer.draw(c, getWidth(), getHeight(), System.currentTimeMillis(), cfg);
  }

  @Override
  protected void onAttachedToWindow() {
    super.onAttachedToWindow();
    post(tick);
  }

  @Override
  protected void onDetachedFromWindow() {
    removeCallbacks(tick);
    super.onDetachedFromWindow();
  }
}
