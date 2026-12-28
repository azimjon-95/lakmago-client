package uz.lokmago.app;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;

/**
 * Splash: tizim ekrani → veb, uzilishsiz.
 *
 * Android 12+ tizim ekrani faqat rang va kichik doira ichidagi ikonkani ko'rsata oladi — kuryer unga sig'maydi, shuning uchun u
 * bo'sh fon bo'lib qoladi. Activity ochilgan zahoti WebView USTIGA shu ko'rinish qo'yiladi: veb-splashning aynan birinchi kadri
 * (fon gradienti + kuryer, index.html #boot .stage bilan bir xil o'lcham). Veb o'z posterini chizgach u yumshoq so'nadi.
 */
class SplashCover extends View {
    private static final float RATIO = 360f / 267f;
    private static final int MAX_WIDTH_DP = 560;      // index.html va LaunchScreen.storyboard bilan bir xil
    private static final long TIMEOUT_MS = 5000;      // veb javob bermasa ham qolib ketmaydi
    private static final long SPLASH_MAX_MS = 16000;  // index.html zaxira taymeri (15 s) dan keyin

    /** 0 — kutish, 1 — splash chizilgan, 2 — splash yo'q yoki tugagan (30 daqiqa ichida qaytish): sahifa ko'rinib turibdi */
    private static final String STATE_JS =
        "(function(){var e=document.documentElement,b=document.getElementById('boot'),r=document.getElementById('root');" +
        "if(e.classList.contains('boot-on')){var p=b&&b.querySelector('img');return p&&p.complete?1:0}" +
        "return r&&r.children.length?2:0})()";

    private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
    private final RectF box = new RectF();
    private final Bitmap courier;
    private final WebView webView;
    private final Activity activity;
    private final long startedAt = SystemClock.uptimeMillis();
    private boolean leaving = false;

    static GradientDrawable background() {
        return new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {0xFF022935, 0xFF04303D, 0xFF073846});
    }

    /** MainActivity.onCreate — super'dan keyin. Qoplama yordamchi: xato bo'lsa ilova usiz ochiladi. */
    static void attach(Activity activity, WebView webView) {
        try {
            ViewGroup parent = (ViewGroup) webView.getParent();
            EdgeColorsPlugin.beginSplash(activity.getWindow(), background());
            SplashCover cover = new SplashCover(activity, webView);
            parent.addView(cover, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            cover.poll();
        } catch (RuntimeException | OutOfMemoryError e) {
            EdgeColorsPlugin.endSplash(activity.getWindow());
        }
    }

    private SplashCover(Activity activity, WebView webView) {
        super(activity);
        this.activity = activity;
        this.webView = webView;
        BitmapFactory.Options o = new BitmapFactory.Options();
        // Kichik ekranli arzon telefonlarda yarim o'lcham yetadi — xotira 4 barobar kam
        o.inSampleSize = getResources().getDisplayMetrics().widthPixels <= 720 ? 2 : 1;
        courier = BitmapFactory.decodeResource(getResources(), R.drawable.splash_courier, o);
        setBackground(background());
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        float width = Math.min(Math.min(w, h * RATIO), MAX_WIDTH_DP * getResources().getDisplayMetrics().density);
        float height = width / RATIO;
        box.set((w - width) / 2f, (h - height) / 2f, (w + width) / 2f, (h + height) / 2f);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (courier != null) canvas.drawBitmap(courier, null, box, paint);
    }

    private void poll() {
        if (activity.isDestroyed()) return;
        long age = SystemClock.uptimeMillis() - startedAt;
        if (age > TIMEOUT_MS) leave();
        if (age > SPLASH_MAX_MS) { EdgeColorsPlugin.endSplash(activity.getWindow()); return; }

        webView.evaluateJavascript(STATE_JS, state -> {
            if ("1".equals(state) || "2".equals(state)) leave();
            // Oyna foni veb-splash tugaguncha splash rangida turadi (eski WebView panellar ostiga chiza olmaydi — oq chiziq chiqmasin)
            if ("2".equals(state)) EdgeColorsPlugin.endSplash(activity.getWindow());
        });
        if (EdgeColorsPlugin.isSplash()) webView.postDelayed(this::poll, leaving ? 150 : 50);
    }

    private void leave() {
        if (leaving) return;
        leaving = true;
        // 80 ms — WebView o'z kadrini ekranga chiqarib olsin
        animate().alpha(0f).setStartDelay(80).setDuration(180).withEndAction(() -> {
            ViewGroup parent = (ViewGroup) getParent();
            if (parent != null) parent.removeView(this);
        }).start();
    }
}
