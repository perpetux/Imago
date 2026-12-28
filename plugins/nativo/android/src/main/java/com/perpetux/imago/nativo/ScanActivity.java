package com.perpetux.imago.nativo;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.Image;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Size;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.FocusMeteringAction;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.MeteringPoint;
import androidx.camera.core.Preview;
import androidx.camera.core.ZoomState;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;

import org.json.JSONArray;
import org.json.JSONObject;

import zxingcpp.BarcodeReader;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Scanner a tutto schermo: CameraX + ML Kit. Restituisce i codici letti come JSON in "codici". */
public class ScanActivity extends ComponentActivity {

    static final int CARMINIO = 0xFFB8203A;
    static final int CARTA = 0xFFF4EFE6;
    static final int INK = 0xFF1F1C18;

    private PreviewView anteprima;
    private Camera camera;
    private BarcodeScanner scanner;
    private ExecutorService esecutore;
    private final LinkedHashMap<String, JSONObject> letti = new LinkedHashMap<>();
    private boolean continuo;
    private volatile boolean finito;
    private boolean torcia;
    private TextView tastoTorcia, conteggio, ultimo;
    private LinearLayout schedaSerie, zoomRiga;
    private final List<TextView> tastiZoom = new ArrayList<>();
    private ScaleGestureDetector pizzico;
    private final BarcodeReader zxing = Codici.lettoreZx(false);
    private int fotogrammi;
    private boolean suono, vibrazione;
    private final java.util.HashSet<String> ignora = new java.util.HashSet<>();
    private android.media.ToneGenerator tono;
    private String testoContinua;

    /** Testi dell'interfaccia nella lingua dell'app (passati da ImagoPlugin come "testo_…"). */
    private String testo(String k, String predefinito) {
        String t = getIntent().getStringExtra("testo_" + k);
        return t == null || t.isEmpty() ? predefinito : t;
    }
    private boolean pizzicato;
    private Cornice cornice;

    @Override
    protected void onCreate(Bundle stato) {
        super.onCreate(stato);
        continuo = getIntent().getBooleanExtra("continuo", false);
        suono = getIntent().getBooleanExtra("suono", false);
        vibrazione = getIntent().getBooleanExtra("vibra", true);
        testoContinua = testo("continua", "Scansione continua");
        ArrayList<String> ign = getIntent().getStringArrayListExtra("ignora");
        if (ign != null) ignora.addAll(ign);
        esecutore = Executors.newSingleThreadExecutor();
        scanner = BarcodeScanning.getClient(new BarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_ALL_FORMATS).build());
        costruisci();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                concludi();
            }
        });
        avviaCamera();
    }

    // ---------- interfaccia ----------

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private GradientDrawable sfondo(int colore, float raggio) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(colore);
        g.setCornerRadius(dp(raggio));
        return g;
    }

    private TextView tondo(String testo) {
        TextView t = new TextView(this);
        t.setText(testo);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(CARTA);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setBackground(sfondo(0x33F4EFE6, 24));
        return t;
    }

    @SuppressLint("ClickableViewAccessibility")
    private void costruisci() {
        FrameLayout radice = new FrameLayout(this);
        radice.setBackgroundColor(INK);

        anteprima = new PreviewView(this);
        anteprima.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        radice.addView(anteprima, new FrameLayout.LayoutParams(-1, -1));

        cornice = new Cornice(this);
        radice.addView(cornice, new FrameLayout.LayoutParams(-1, -1));

        // in alto: chiudi e torcia
        FrameLayout su = new FrameLayout(this);
        TextView chiudi = tondo("✕");
        chiudi.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        chiudi.setContentDescription(testo("chiudi", "Chiudi"));
        chiudi.setOnClickListener(v -> concludi());
        su.addView(chiudi, new FrameLayout.LayoutParams(dp(48), dp(48), Gravity.START));
        tastoTorcia = tondo(testo("torcia", "Torcia"));
        tastoTorcia.setPadding(dp(16), 0, dp(16), 0);
        tastoTorcia.setOnClickListener(v -> cambiaTorcia());
        su.addView(tastoTorcia, new FrameLayout.LayoutParams(-2, dp(48), Gravity.END));
        FrameLayout.LayoutParams lpSu = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        radice.addView(su, lpSu);

        // in basso: zoom e, in serie, la scheda con il conteggio
        LinearLayout giu = new LinearLayout(this);
        giu.setOrientation(LinearLayout.VERTICAL);
        giu.setGravity(Gravity.CENTER_HORIZONTAL);

        zoomRiga = new LinearLayout(this);
        zoomRiga.setGravity(Gravity.CENTER);
        for (String z : new String[]{"1×", "2×", "4×"}) {
            TextView t = tondo(z);
            final float r = Float.parseFloat(z.substring(0, 1));
            t.setOnClickListener(v -> zoom(r));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(44), dp(44));
            lp.setMargins(dp(5), 0, dp(5), 0);
            zoomRiga.addView(t, lp);
            tastiZoom.add(t);
        }
        giu.addView(zoomRiga, new LinearLayout.LayoutParams(-2, -2));

        schedaSerie = new LinearLayout(this);
        schedaSerie.setOrientation(LinearLayout.HORIZONTAL);
        schedaSerie.setGravity(Gravity.CENTER_VERTICAL);
        schedaSerie.setBackground(sfondo(CARTA, 22));
        schedaSerie.setPadding(dp(16), dp(12), dp(12), dp(12));
        LinearLayout testi = new LinearLayout(this);
        testi.setOrientation(LinearLayout.VERTICAL);
        conteggio = new TextView(this);
        conteggio.setTextColor(INK);
        conteggio.setTypeface(Typeface.DEFAULT_BOLD);
        conteggio.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        conteggio.setText(testoContinua + " · 0");
        ultimo = new TextView(this);
        ultimo.setTextColor(0xFF6F675C);
        ultimo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        ultimo.setSingleLine(true);
        ultimo.setEllipsize(android.text.TextUtils.TruncateAt.END);
        testi.addView(conteggio);
        testi.addView(ultimo);
        schedaSerie.addView(testi, new LinearLayout.LayoutParams(0, -2, 1));
        TextView fine = new TextView(this);
        fine.setText(testo("fatto", "Fine"));
        fine.setTextColor(Color.WHITE);
        fine.setTypeface(Typeface.DEFAULT_BOLD);
        fine.setGravity(Gravity.CENTER);
        fine.setBackground(sfondo(CARMINIO, 22));
        fine.setPadding(dp(20), 0, dp(20), 0);
        fine.setOnClickListener(v -> concludi());
        schedaSerie.addView(fine, new LinearLayout.LayoutParams(-2, dp(44)));
        LinearLayout.LayoutParams lpScheda = new LinearLayout.LayoutParams(-1, -2);
        lpScheda.setMargins(0, dp(16), 0, 0);
        giu.addView(schedaSerie, lpScheda);
        schedaSerie.setVisibility(continuo ? View.VISIBLE : View.GONE);

        radice.addView(giu, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));

        ViewCompat.setOnApplyWindowInsetsListener(radice, (v, ins) -> {
            Insets b = ins.getInsets(WindowInsetsCompat.Type.systemBars());
            su.setPadding(dp(16), b.top + dp(12), dp(16), 0);
            giu.setPadding(dp(12), 0, dp(12), b.bottom + dp(16));
            return WindowInsetsCompat.CONSUMED;
        });

        pizzico = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(ScaleGestureDetector d) {
                pizzicato = true;
                if (camera == null) return false;
                ZoomState z = camera.getCameraInfo().getZoomState().getValue();
                if (z == null) return false;
                camera.getCameraControl().setZoomRatio(limita(z.getZoomRatio() * d.getScaleFactor()));
                return true;
            }
        });
        anteprima.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) pizzicato = false;
            pizzico.onTouchEvent(e);
            // tocco singolo = messa a fuoco; non alla fine di un pizzico
            if (e.getActionMasked() == MotionEvent.ACTION_UP && !pizzicato && camera != null) {
                MeteringPoint p = anteprima.getMeteringPointFactory().createPoint(e.getX(), e.getY());
                camera.getCameraControl().startFocusAndMetering(new FocusMeteringAction.Builder(p).build());
            }
            return true;
        });

        setContentView(radice);
    }

    /** Angoli del mirino in carminio, al centro. */
    static class Cornice extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private final Path segno = new Path(), tratto = new Path();
        private final android.graphics.PathMeasure misura = new android.graphics.PathMeasure();
        private long inizio;

        /** In serie: ✓ che si disegna al centro e svanisce, insieme alla vibrazione. */
        void letto() {
            inizio = android.os.SystemClock.uptimeMillis();
            invalidate();
        }

        private void spunta(Canvas c, float x, float y, float d) {
            long t = android.os.SystemClock.uptimeMillis() - inizio;
            if (inizio == 0 || t > 700) return;
            boolean fermo = Build.VERSION.SDK_INT >= 26 && !android.animation.ValueAnimator.areAnimatorsEnabled();
            float k = fermo ? 1 : Math.min(1, t / 200f), via = t < 480 ? 1 : 1 - (t - 480) / 220f;
            p.setStyle(Paint.Style.FILL);
            p.setAlpha(Math.round(235 * via));
            c.drawCircle(x, y, 38 * d * (fermo ? 1 : 0.7f + 0.3f * Math.min(1, t / 140f)), p);
            p.setStyle(Paint.Style.STROKE);
            segno.reset();
            segno.moveTo(x - 16 * d, y + d);
            segno.lineTo(x - 5 * d, y + 12 * d);
            segno.lineTo(x + 17 * d, y - 12 * d);
            misura.setPath(segno, false);
            tratto.reset();
            misura.getSegment(0, misura.getLength() * k, tratto, true);
            p.setColor(Color.WHITE);
            p.setAlpha(Math.round(255 * via));
            c.drawPath(tratto, p);
            p.setColor(CARMINIO);
            postInvalidateOnAnimation();
        }

        Cornice(Context c) {
            super(c);
            p.setStyle(Paint.Style.STROKE);
            p.setColor(CARMINIO);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
        }

        @Override
        protected void onDraw(Canvas c) {
            float d = getResources().getDisplayMetrics().density;
            p.setStrokeWidth(5 * d);
            float w = getWidth() * 0.72f, h = Math.min(getWidth() * 0.6f, getHeight() * 0.4f);
            float l = (getWidth() - w) / 2, t = (getHeight() - h) / 2 - 20 * d;
            RectF r = new RectF(l, t, l + w, t + h);
            float a = 34 * d, rr = 14 * d;
            path.reset();
            angolo(r.left, r.top, a, a, rr);
            angolo(r.right, r.top, -a, a, rr);
            angolo(r.left, r.bottom, a, -a, rr);
            angolo(r.right, r.bottom, -a, -a, rr);
            c.drawPath(path, p);
            spunta(c, l + w / 2, t + h / 2, d);
        }

        private void angolo(float x, float y, float dx, float dy, float r) {
            path.moveTo(x, y + dy);
            path.lineTo(x, y + Math.signum(dy) * r);
            path.quadTo(x, y, x + Math.signum(dx) * r, y);
            path.lineTo(x + dx, y);
        }
    }

    // ---------- fotocamera ----------

    private void avviaCamera() {
        ListenableFuture<ProcessCameraProvider> futuro = ProcessCameraProvider.getInstance(this);
        futuro.addListener(() -> {
            try {
                ProcessCameraProvider fornitore = futuro.get();
                Preview preview = new Preview.Builder().build();
                preview.setSurfaceProvider(anteprima.getSurfaceProvider());
                ImageAnalysis analisi = new ImageAnalysis.Builder()
                        .setResolutionSelector(new ResolutionSelector.Builder()
                                .setResolutionStrategy(new ResolutionStrategy(new Size(1920, 1080),
                                        ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
                                .build())
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .build();
                analisi.setAnalyzer(esecutore, this::analizza);
                fornitore.unbindAll();
                camera = fornitore.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, analisi);
                tastoTorcia.setVisibility(camera.getCameraInfo().hasFlashUnit() ? View.VISIBLE : View.GONE);
                camera.getCameraInfo().getZoomState().observe(this, z -> aggiornaZoom(z.getZoomRatio()));
            } catch (Exception e) {
                Intent dati = new Intent();
                dati.putExtra("errore", "Impossibile accedere alla fotocamera: " + e.getMessage());
                setResult(RESULT_CANCELED, dati);
                finish();
            }
        }, ContextCompat.getMainExecutor(this));
    }

    @SuppressLint("UnsafeOptInUsageError")
    private void analizza(ImageProxy proxy) {
        Image img = proxy.getImage();
        if (img == null || finito) {
            proxy.close();
            return;
        }
        InputImage in = InputImage.fromMediaImage(img, proxy.getImageInfo().getRotationDegrees());
        // ML Kit prima; se non trova niente, un fotogramma su due passa anche a zxing-cpp (DataBar, Micro QR, rMQR…)
        scanner.process(in).addOnCompleteListener(esecutore, t -> {
            List<Barcode> l = t.isSuccessful() && t.getResult() != null ? t.getResult() : new ArrayList<>();
            List<JSONObject> zx = new ArrayList<>();
            if (l.isEmpty() && !finito && (++fotogrammi % 2 == 0)) {
                try {
                    for (BarcodeReader.Result r : zxing.read(proxy)) if (r.getError() == null) zx.add(Codici.json(r));
                } catch (Throwable ignorata) { }
            }
            proxy.close();
            runOnUiThread(() -> { if (!l.isEmpty()) trovati(l); else if (!zx.isEmpty()) trovatiJson(zx); });
        });
    }

    private void trovatiJson(List<JSONObject> lista) {
        if (finito || lista.isEmpty()) return;
        boolean nuovi = false;
        if (!continuo) lista = java.util.Collections.singletonList(lista.get(0));
        for (JSONObject o : lista) {
            if (ignora.contains(o.optString("testo"))) continue;
            String chiave = o.optString("formato") + "|" + o.optString("testo") + "|" + o.optString("grezzo");
            if (!letti.containsKey(chiave)) { letti.put(chiave, o); nuovi = true; ultimo.setText(o.optString("testo")); }
        }
        if (!nuovi) return;
        vibra();
        if (continuo) { conteggio.setText(testoContinua + " · " + letti.size()); cornice.letto(); }
        else concludi();
    }

    private void trovati(List<Barcode> lista) {
        if (finito || lista.isEmpty()) return;
        boolean nuovi = false;
        if (!continuo) {
            // il più grande nell'inquadratura
            Barcode scelto = lista.get(0);
            for (Barcode b : lista) if (area(b) > area(scelto)) scelto = b;
            lista = java.util.Collections.singletonList(scelto);
        }
        for (Barcode b : lista) {
            JSONObject o = Codici.json(b);
            if (ignora.contains(o.optString("testo"))) continue;
            String chiave = o.optString("formato") + "|" + o.optString("testo") + "|" + o.optString("grezzo");
            if (!letti.containsKey(chiave)) {
                letti.put(chiave, o);
                nuovi = true;
                ultimo.setText(o.optString("testo"));
            }
        }
        if (!nuovi) return;
        vibra();
        if (continuo) {
            conteggio.setText(testoContinua + " · " + letti.size());
            cornice.letto();
        } else {
            concludi();
        }
    }

    private static int area(Barcode b) {
        return b.getBoundingBox() == null ? 0 : b.getBoundingBox().width() * b.getBoundingBox().height();
    }

    private float limita(float r) {
        ZoomState z = camera.getCameraInfo().getZoomState().getValue();
        if (z == null) return r;
        return Math.max(z.getMinZoomRatio(), Math.min(z.getMaxZoomRatio(), r));
    }

    private void zoom(float r) {
        if (camera != null) camera.getCameraControl().setZoomRatio(limita(r));
    }

    private void aggiornaZoom(float r) {
        for (TextView t : tastiZoom) {
            float v = Float.parseFloat(t.getText().toString().substring(0, 1));
            boolean on = Math.abs(v - r) < 0.15f;
            t.setBackground(sfondo(on ? CARTA : 0x33F4EFE6, 24));
            t.setTextColor(on ? INK : CARTA);
        }
    }

    private void cambiaTorcia() {
        if (camera == null) return;
        torcia = !torcia;
        camera.getCameraControl().enableTorch(torcia);
        tastoTorcia.setBackground(sfondo(torcia ? CARTA : 0x33F4EFE6, 24));
        tastoTorcia.setTextColor(torcia ? INK : CARTA);
    }

    private void vibra() {
        if (suono) {
            try {
                if (tono == null) tono = new android.media.ToneGenerator(android.media.AudioManager.STREAM_NOTIFICATION, 80);
                tono.startTone(android.media.ToneGenerator.TONE_PROP_BEEP, 120);
            } catch (Exception ignorata) { }
        }
        if (!vibrazione) return;
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(40);
        } catch (Exception ignored) {
        }
    }

    private void concludi() {
        if (finito) return;
        finito = true;
        JSONArray arr = new JSONArray();
        for (JSONObject o : letti.values()) arr.put(o);
        Intent dati = new Intent();
        dati.putExtra("codici", arr.toString());
        setResult(RESULT_OK, dati);
        finish();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        esecutore.shutdown();
        if (tono != null) tono.release();
        scanner.close();
    }
}
