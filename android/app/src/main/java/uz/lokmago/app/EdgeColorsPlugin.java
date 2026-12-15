package uz.lokmago.app;

import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.view.Window;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Android: eski WebView (<140) tizim panellari ostiga CHIZA OLMAYDI — Capacitor SystemBars uni status bar / navigatsiya
 * paneli balandligicha ichkariga suradi va chetda OYNA FONI (oq) ko'rinib qoladi. Qishki fon rasmi shu chetlargacha yetmasdi.
 * Bu plagin oyna fonini rasmning tepa/past rangiga bo'yaydi (WebView ostida, shuning uchun to'liq ekranli telefonlarda ko'rinmaydi).
 * JS: registerPlugin('EdgeColors') — set({ top, bottom }) "#RRGGBB"; reset() oldingi fonni qaytaradi. lib/edgeColors.js
 * Eski native build'larda plagin yo'q — JS xatoni jim yutadi (ilova buzilmaydi).
 */
@CapacitorPlugin(name = "EdgeColors")
public class EdgeColorsPlugin extends Plugin {
    private Drawable original;
    private boolean saved = false;

    @PluginMethod
    public void set(PluginCall call) {
        final int top;
        final int bottom;
        try {
            top = Color.parseColor(call.getString("top", "#FFFFFF"));
            bottom = Color.parseColor(call.getString("bottom", call.getString("top", "#FFFFFF")));
        } catch (IllegalArgumentException e) {
            call.reject("Noto'g'ri rang");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            if (!saved) { original = w.getDecorView().getBackground(); saved = true; }
            GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {top, top, bottom, bottom});
            w.setBackgroundDrawable(g);
            call.resolve();
        });
    }

    @PluginMethod
    public void reset(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (saved) {
                getActivity().getWindow().setBackgroundDrawable(original);
                saved = false;
                original = null;
            }
            call.resolve();
        });
    }
}
