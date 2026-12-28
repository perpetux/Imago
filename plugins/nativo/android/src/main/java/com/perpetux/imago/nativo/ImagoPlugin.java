package com.perpetux.imago.nativo;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.net.wifi.WifiNetworkSuggestion;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.CalendarContract;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;

import android.view.ViewGroup;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;

import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;

@CapacitorPlugin(
        name = "Imago",
        permissions = {@Permission(strings = {Manifest.permission.CAMERA}, alias = "camera")}
)
public class ImagoPlugin extends Plugin {

    private final Handler principale = new Handler(Looper.getMainLooper());
    private boolean nfcAttivo;
    private String operazione;          // "scrivi" | "blocca" | "classic" | null
    private final ArrayList<String> chiaviClassic = new ArrayList<>();
    private JSONArray daScrivere;
    private String uidAtteso = "";      // se non vuoto, l'operazione vale solo per questo tag
    private PluginCall chiamataNfc;

    // ---------- tasto indietro ----------
    // Senza questo Android chiude l'attività al primo "indietro": lo passa alla pagina,
    // che chiude fogli e pagine, torna a Scansiona e solo da lì chiama esci().
    @Override
    public void load() {
        getActivity().runOnUiThread(() -> getActivity().getOnBackPressedDispatcher().addCallback(getActivity(),
                new OnBackPressedCallback(true) {
                    @Override public void handleOnBackPressed() { notifyListeners("indietro", new JSObject()); }
                }));
    }

    /** Manda l'app in secondo piano, come fa Android con il tasto indietro sulla schermata principale. */
    @PluginMethod
    public void esci(PluginCall call) {
        getActivity().runOnUiThread(() -> getActivity().moveTaskToBack(true));
        call.resolve();
    }

    // ---------- tema ----------

    /** Il telefono è in tema scuro? */
    @PluginMethod
    public void temaSistema(PluginCall call) {
        JSObject o = new JSObject();
        o.put("scuro", (getActivity().getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES);
        call.resolve(o);
    }

    /** Icone chiare o scure nelle barre di stato e di navigazione, e fondo dietro la pagina. */
    @PluginMethod
    public void barre(PluginCall call) {
        boolean scuro = call.getBoolean("scuro", false);
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
            c.setAppearanceLightStatusBars(!scuro);
            c.setAppearanceLightNavigationBars(!scuro);
            int fondo = scuro ? 0xFF181512 : 0xFFF7F3EC;
            w.getDecorView().setBackgroundColor(fondo);
            getBridge().getWebView().setBackgroundColor(fondo);
            call.resolve();
        });
    }

    // ---------- aggiornamento della versione GitHub (Aggiornamento.java) ----------
    @PluginMethod
    public void aggPuoInstallare(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", Aggiornamento.puoInstallare(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void aggPermesso(PluginCall call) {
        try { Aggiornamento.apriPermesso(getContext()); call.resolve(); } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    @PluginMethod
    public void aggScarica(PluginCall call) {
        String url = call.getString("url");
        new Thread(() -> {
            try {
                Aggiornamento.scaricaEInstalla(getContext(), url, p -> { JSObject o = new JSObject(); o.put("pct", p); notifyListeners("aggiornamento", o); });
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "scaricamento non riuscito");
            }
        }).start();
    }

    // ---------- stato del volo (FlightView) ----------
    // Pagina pubblica del volo aperta in una WebView invisibile sul telefono; si restituisce
    // il testo e lo legge voli.js. Solo indirizzi flightview.com/flight-tracker/.
    @PluginMethod
    public void leggiPagina(PluginCall call) {
        String url = call.getString("url", "");
        int attesa = call.getInt("attesa", 20000);
        Activity a = getActivity();
        if (url == null || !url.startsWith("https://www.flightview.com/flight-tracker/") || a == null) {
            call.reject("Indirizzo non ammesso");
            return;
        }
        a.runOnUiThread(() -> {
            ViewGroup radice = a.findViewById(android.R.id.content);
            WebView w = new WebView(a);
            w.getSettings().setJavaScriptEnabled(true);
            w.getSettings().setDomStorageEnabled(true);
            w.getSettings().setBlockNetworkImage(true);
            w.setAlpha(0f);
            w.setFocusable(false);
            radice.addView(w, 0, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            long inizio = System.currentTimeMillis();
            Runnable[] giro = new Runnable[1];
            giro[0] = () -> w.evaluateJavascript("document.body ? document.body.innerText : ''", (valore) -> {
                String testo;
                try { testo = new JSONArray("[" + valore + "]").optString(0, ""); } catch (Exception e) { testo = ""; }
                boolean pronto = (testo.contains("FLIGHT STATUS") && testo.contains("Scheduled Time")) || testo.contains("unable to find any flights");
                if (pronto || System.currentTimeMillis() - inizio > attesa) {
                    radice.removeView(w);
                    w.destroy();
                    JSObject r = new JSObject();
                    r.put("testo", testo);
                    r.put("completa", pronto);
                    call.resolve(r);
                } else {
                    principale.postDelayed(giro[0], 1000);
                }
            });
            w.loadUrl(url);
            principale.postDelayed(giro[0], 2000);
        });
    }

    // ---------- scanner ----------

    @PluginMethod
    public void scansiona(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "permessoCamera");
            return;
        }
        avviaScanner(call);
    }

    @PermissionCallback
    private void permessoCamera(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) avviaScanner(call);
        else call.reject("Consenti l'uso della fotocamera per scansionare i codici", "permesso");
    }

    private void avviaScanner(PluginCall call) {
        Intent i = new Intent(getContext(), ScanActivity.class);
        i.putExtra("continuo", Boolean.TRUE.equals(call.getBoolean("continuo", false)));
        i.putExtra("suono", Boolean.TRUE.equals(call.getBoolean("suono", false)));
        i.putExtra("vibra", !Boolean.FALSE.equals(call.getBoolean("vibra", true)));
        JSArray ign = call.getArray("ignora");
        ArrayList<String> l = new ArrayList<>();
        try { for (int k = 0; ign != null && k < ign.length(); k++) l.add(ign.getString(k)); } catch (Exception ignorata) { }
        i.putStringArrayListExtra("ignora", l);
        JSObject testi = call.getObject("testi", new JSObject());
        java.util.Iterator<String> it = testi.keys();
        while (it.hasNext()) { String k = it.next(); i.putExtra("testo_" + k, testi.optString(k)); }
        startActivityForResult(call, i, "fineScanner");
    }

    @ActivityCallback
    private void fineScanner(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Intent d = r.getData();
        if (d != null && d.hasExtra("errore")) {
            call.reject(d.getStringExtra("errore"));
            return;
        }
        try {
            String s = d == null ? null : d.getStringExtra("codici");
            JSObject o = new JSObject();
            o.put("codici", new JSArray(s == null ? "[]" : s));
            call.resolve(o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Legge i codici da un'immagine (PNG/JPEG in base64): foto, screenshot, verifica dei codici creati. */
    @PluginMethod
    public void scansionaImmagine(PluginCall call) {
        String dati = call.getString("dati", "");
        if (dati.contains(",")) dati = dati.substring(dati.indexOf(',') + 1);
        byte[] b;
        try {
            b = Base64.decode(dati, Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Immagine non valida");
            return;
        }
        Bitmap bmp = BitmapFactory.decodeByteArray(b, 0, b.length);
        if (bmp == null) {
            call.reject("Immagine non valida");
            return;
        }
        BarcodeScanner sc = BarcodeScanning.getClient(new BarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_ALL_FORMATS).build());
        sc.process(InputImage.fromBitmap(bmp, 0))
                .addOnSuccessListener(lista -> {
                    JSArray arr = new JSArray();
                    for (Barcode c : lista) arr.put(Codici.json(c));
                    if (lista.isEmpty()) { // secondo lettore, con più tentativi (rotazioni, colori invertiti)
                        try {
                            for (zxingcpp.BarcodeReader.Result r : Codici.lettoreZx(true).read(bmp, new android.graphics.Rect(), 0))
                                if (r.getError() == null) arr.put(Codici.json(r));
                        } catch (Throwable ignorata) { }
                    }
                    JSObject o = new JSObject();
                    o.put("codici", arr);
                    call.resolve(o);
                })
                .addOnFailureListener(e -> call.reject(e.getMessage()))
                .addOnCompleteListener(t -> sc.close());
    }

    // ---------- NFC ----------

    private NfcAdapter adattatore() {
        return NfcAdapter.getDefaultAdapter(getContext());
    }

    @PluginMethod
    public void nfcStato(PluginCall call) {
        NfcAdapter a = adattatore();
        JSObject o = new JSObject();
        o.put("presente", a != null);
        o.put("attivo", a != null && a.isEnabled());
        call.resolve(o);
    }

    @PluginMethod
    public void nfcImpostazioni(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_NFC_SETTINGS));
        } catch (ActivityNotFoundException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_WIRELESS_SETTINGS));
        }
        call.resolve();
    }

    @PluginMethod
    public void nfcAscolta(PluginCall call) {
        nfcAttivo = true;
        accendiLettore();
        call.resolve();
    }

    @PluginMethod
    public void nfcFerma(PluginCall call) {
        nfcAttivo = false;
        annullaOperazione("Annullato");
        spegniLettore();
        call.resolve();
    }

    /** Al prossimo tag scrive i record indicati. */
    @PluginMethod
    public void nfcScrivi(PluginCall call) {
        JSArray r = call.getArray("record");
        annullaOperazione("Sostituito da una nuova operazione");
        daScrivere = r == null ? new JSONArray() : r;
        uidAtteso = call.getString("uid", "");
        operazione = "scrivi";
        chiamataNfc = call;
        call.setKeepAlive(true);
        nfcAttivo = true;
        accendiLettore();
    }

    /** Al prossimo tag lo blocca in sola lettura (definitivo). */
    @PluginMethod
    public void nfcBlocca(PluginCall call) {
        annullaOperazione("Sostituito da una nuova operazione");
        String uid = call.getString("uid", "");
        if (uid == null || uid.isEmpty()) { // il blocco è definitivo: mai senza sapere quale tag
            call.reject("Non è il tag mostrato", "altro");
            return;
        }
        uidAtteso = uid;
        operazione = "blocca";
        chiamataNfc = call;
        call.setKeepAlive(true);
        nfcAttivo = true;
        accendiLettore();
    }

    /** Al prossimo tag legge i settori MIFARE Classic con le chiavi standard e quelle passate. */
    @PluginMethod
    public void nfcLeggiClassic(PluginCall call) {
        annullaOperazione("Sostituito da una nuova operazione");
        chiaviClassic.clear();
        JSArray k = call.getArray("chiavi");
        try { for (int i = 0; k != null && i < k.length(); i++) chiaviClassic.add(k.getString(i)); } catch (Exception ignorata) { }
        operazione = "classic";
        chiamataNfc = call;
        call.setKeepAlive(true);
        nfcAttivo = true;
        accendiLettore();
    }

    @PluginMethod
    public void nfcAnnulla(PluginCall call) {
        annullaOperazione("Annullato");
        call.resolve();
    }

    private void annullaOperazione(String motivo) {
        if (chiamataNfc != null) {
            PluginCall c = chiamataNfc;
            chiamataNfc = null;
            c.reject(motivo, "annullato");
            c.setKeepAlive(false);
            getBridge().releaseCall(c);
        }
        operazione = null;
        daScrivere = null;
        uidAtteso = "";
    }

    private void accendiLettore() {
        Activity act = getActivity();
        NfcAdapter a = adattatore();
        if (a == null || act == null) return;
        int flag = NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F
                | NfcAdapter.FLAG_READER_NFC_V;
        Bundle extra = new Bundle();
        extra.putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 250);
        principale.post(() -> {
            try {
                a.enableReaderMode(act, this::suTag, flag, extra);
            } catch (Exception ignored) {
            }
        });
    }

    private void spegniLettore() {
        Activity act = getActivity();
        NfcAdapter a = adattatore();
        if (a == null || act == null) return;
        principale.post(() -> {
            try {
                a.disableReaderMode(act);
            } catch (Exception ignored) {
            }
        });
    }

    private void suTag(Tag tag) {
        String op = operazione;
        PluginCall c = chiamataNfc;
        if (op != null && c != null) {
            String atteso = uidAtteso;
            operazione = null;
            chiamataNfc = null;
            uidAtteso = "";
            try {
                if (atteso != null && !atteso.isEmpty() && !atteso.equals(Nfc.hex(tag.getId(), ":")))
                    throw new java.io.IOException("Non è il tag mostrato");
                JSObject info;
                if (op.equals("classic")) {
                    info = Nfc.leggi(tag);
                    info.put("settori", Nfc.settoriClassic(tag, chiaviClassic));
                } else {
                    if (op.equals("scrivi")) Nfc.scrivi(tag, Nfc.messaggio(daScrivere));
                    else Nfc.blocca(tag);
                    info = Nfc.leggi(tag);
                }
                c.resolve(info);
                notifyListeners("tag", info);
            } catch (Exception e) {
                c.reject(e.getMessage() == null ? "Operazione non riuscita: tieni il telefono fermo sul tag" : e.getMessage(), "nfc");
            } finally {
                c.setKeepAlive(false);
                getBridge().releaseCall(c);
                daScrivere = null;
            }
            return;
        }
        notifyListeners("tag", Nfc.leggi(tag));
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (nfcAttivo) accendiLettore();
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (nfcAttivo) spegniLettore();
    }

    // ---------- azioni di sistema ----------

    @PluginMethod
    public void apri(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url", "")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Nessuna app può aprire questo contenuto");
        }
    }

    @PluginMethod
    public void contatto(PluginCall call) {
        Intent i = new Intent(ContactsContract.Intents.Insert.ACTION);
        i.setType(ContactsContract.RawContacts.CONTENT_TYPE);
        metti(i, ContactsContract.Intents.Insert.NAME, call.getString("nome"));
        metti(i, ContactsContract.Intents.Insert.PHONE, call.getString("telefono"));
        metti(i, ContactsContract.Intents.Insert.SECONDARY_PHONE, call.getString("telefono2"));
        metti(i, ContactsContract.Intents.Insert.EMAIL, call.getString("email"));
        metti(i, ContactsContract.Intents.Insert.COMPANY, call.getString("azienda"));
        metti(i, ContactsContract.Intents.Insert.JOB_TITLE, call.getString("ruolo"));
        metti(i, ContactsContract.Intents.Insert.POSTAL, call.getString("indirizzo"));
        metti(i, ContactsContract.Intents.Insert.NOTES, call.getString("note"));
        avvia(call, i);
    }

    @PluginMethod
    public void evento(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI);
        metti(i, CalendarContract.Events.TITLE, call.getString("titolo"));
        metti(i, CalendarContract.Events.EVENT_LOCATION, call.getString("luogo"));
        metti(i, CalendarContract.Events.DESCRIPTION, call.getString("descrizione"));
        Long inizio = call.getLong("inizio"), fine = call.getLong("fine");
        if (inizio != null) i.putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, inizio.longValue());
        if (fine != null) i.putExtra(CalendarContract.EXTRA_EVENT_END_TIME, fine.longValue());
        if (call.getBoolean("tuttoIlGiorno", false)) i.putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, true);
        avvia(call, i);
    }

    private static void metti(Intent i, String k, String v) {
        if (v != null && !v.isEmpty()) i.putExtra(k, v);
    }

    private void avvia(PluginCall call, Intent i) {
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Nessuna app adatta installata");
        }
    }

    @PluginMethod
    public void wifi(PluginCall call) {
        String ssid = call.getString("ssid", "");
        String pw = call.getString("password", "");
        String prot = call.getString("protezione", "WPA");
        if (Build.VERSION.SDK_INT >= 30) {
            if ("WEP".equalsIgnoreCase(prot)) {
                call.reject("Le reti WEP non si possono aggiungere in automatico", "wep");
                return;
            }
            ArrayList<WifiNetworkSuggestion> l = new ArrayList<>();
            try {
                WifiNetworkSuggestion.Builder b = new WifiNetworkSuggestion.Builder().setSsid(ssid);
                if (!"nopass".equalsIgnoreCase(prot) && !pw.isEmpty()) {
                    if ("SAE".equalsIgnoreCase(prot) || "WPA3".equalsIgnoreCase(prot)) b.setWpa3Passphrase(pw);
                    else b.setWpa2Passphrase(pw);
                }
                if (call.getBoolean("nascosta", false)) b.setIsHiddenSsid(true);
                l.add(b.build());
            } catch (Exception e) {
                // Android accetta solo password ASCII: si copia e si apre la schermata del Wi-Fi
                copiaTesto(pw);
                avvia(call, new Intent(Settings.ACTION_WIFI_SETTINGS));
                return;
            }
            Intent i = new Intent(Settings.ACTION_WIFI_ADD_NETWORKS);
            i.putParcelableArrayListExtra(Settings.EXTRA_WIFI_NETWORK_LIST, l);
            avvia(call, i);
        } else {
            copiaTesto(pw);
            avvia(call, new Intent(Settings.ACTION_WIFI_SETTINGS));
        }
    }

    @PluginMethod
    public void copia(PluginCall call) {
        copiaTesto(call.getString("testo", ""));
        call.resolve();
    }

    private void copiaTesto(String t) {
        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Imago", t));
    }

    @PluginMethod
    public void condividiTesto(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, call.getString("testo", ""));
        avvia(call, Intent.createChooser(i, null));
    }

    private File fileTemporaneo(PluginCall call) throws Exception {
        String dati = call.getString("dati", "");
        if (dati.contains(",")) dati = dati.substring(dati.indexOf(',') + 1);
        File cartella = new File(getContext().getCacheDir(), "condivisi");
        if (!cartella.exists() && !cartella.mkdirs()) throw new Exception("Cartella non disponibile");
        File f = new File(cartella, call.getString("nome", "imago.png").replaceAll("[^A-Za-z0-9._-]", "_"));
        try (FileOutputStream o = new FileOutputStream(f)) {
            o.write(Base64.decode(dati, Base64.DEFAULT));
        }
        return f;
    }

    @PluginMethod
    public void condividiFile(PluginCall call) {
        try {
            File f = fileTemporaneo(call);
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(call.getString("mime", "image/png"));
            i.putExtra(Intent.EXTRA_STREAM, u);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            avvia(call, Intent.createChooser(i, null));
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Salva in Download/Imago (Android 10 e successivi). */
    @PluginMethod
    public void salvaFile(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("Su questa versione di Android usa Condividi", "vecchio");
            return;
        }
        try {
            String dati = call.getString("dati", "");
            if (dati.contains(",")) dati = dati.substring(dati.indexOf(',') + 1);
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, call.getString("nome", "imago.png"));
            v.put(MediaStore.MediaColumns.MIME_TYPE, call.getString("mime", "image/png"));
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Download/Imago");
            Uri u = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new Exception("Salvataggio non riuscito");
            try (OutputStream o = getContext().getContentResolver().openOutputStream(u)) {
                if (o == null) throw new Exception("Salvataggio non riuscito");
                o.write(Base64.decode(dati, Base64.DEFAULT));
            }
            JSObject r = new JSObject();
            r.put("percorso", "Download/Imago/" + call.getString("nome", "imago.png"));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
