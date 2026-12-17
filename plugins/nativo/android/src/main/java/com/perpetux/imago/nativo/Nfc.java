package com.perpetux.imago.nativo;

import android.nfc.FormatException;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.Tag;
import android.nfc.tech.IsoDep;
import android.nfc.tech.MifareClassic;
import android.nfc.tech.MifareUltralight;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.nfc.tech.NfcA;
import android.nfc.tech.NfcV;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** Lettura e scrittura dei tag NFC (NDEF). */
final class Nfc {
    private Nfc() {
    }

    static String hex(byte[] b, String sep) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < b.length; i++) {
            if (i > 0) s.append(sep);
            s.append(String.format(Locale.ROOT, "%02X", b[i]));
        }
        return s.toString();
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b == null ? new byte[0] : b, Base64.NO_WRAP);
    }

    // ---------- lettura ----------

    static JSObject leggi(Tag tag) {
        JSObject o = new JSObject();
        o.put("uid", hex(tag.getId(), ":"));
        JSArray tecn = new JSArray();
        for (String t : tag.getTechList()) tecn.put(t.substring(t.lastIndexOf('.') + 1));
        o.put("tecnologie", tecn);
        List<String> tl = Arrays.asList(tag.getTechList());

        String chip = null, famiglia = null;
        if (tl.contains(MifareUltralight.class.getName()) || tl.contains(NfcA.class.getName())) {
            String v = versioneNxp(tag);
            if (v != null) chip = v;
        }
        if (tl.contains(MifareClassic.class.getName())) {
            famiglia = "MIFARE Classic";
            MifareClassic mc = MifareClassic.get(tag);
            if (mc != null && chip == null) chip = "MIFARE Classic " + (mc.getSize() / 1024) + "K";
        }
        if (chip == null && tl.contains(MifareUltralight.class.getName())) {
            MifareUltralight mu = MifareUltralight.get(tag);
            chip = mu != null && mu.getType() == MifareUltralight.TYPE_ULTRALIGHT_C ? "MIFARE Ultralight C" : "MIFARE Ultralight";
        }
        if (tl.contains(NfcV.class.getName())) famiglia = "ISO 15693 (NFC-V)";
        if (tl.contains(IsoDep.class.getName())) {
            famiglia = "ISO 14443-4";
            if (!tl.contains(Ndef.class.getName())) o.put("carta", true);
        }
        if (famiglia == null) {
            if (tl.contains(NfcA.class.getName())) famiglia = "ISO 14443-A";
            else if (tl.contains("android.nfc.tech.NfcB")) famiglia = "ISO 14443-B";
            else if (tl.contains("android.nfc.tech.NfcF")) famiglia = "FeliCa (NFC-F)";
        }
        if (chip != null) o.put("chip", chip);
        if (famiglia != null) o.put("famiglia", famiglia);

        Ndef ndef = Ndef.get(tag);
        if (ndef != null) {
            o.put("ndef", true);
            o.put("tipoNdef", ndef.getType().replace("org.nfcforum.ndef.", "NFC Forum ").replace("com.nxp.ndef.", "NXP "));
            o.put("capacita", ndef.getMaxSize());
            o.put("scrivibile", ndef.isWritable());
            o.put("bloccabile", ndef.canMakeReadOnly());
            try {
                ndef.connect();
                NdefMessage m = ndef.getNdefMessage();
                if (m != null) {
                    o.put("usati", m.toByteArray().length);
                    o.put("record", record(m));
                } else {
                    o.put("usati", 0);
                    o.put("record", new JSArray());
                }
            } catch (Exception e) {
                o.put("errore", e.getMessage());
            } finally {
                try {
                    ndef.close();
                } catch (IOException ignored) {
                }
            }
        } else {
            o.put("ndef", false);
            o.put("formattabile", NdefFormatable.get(tag) != null);
            o.put("record", new JSArray());
        }
        return o;
    }

    /** GET_VERSION (0x60): riconosce NTAG213/215/216 e Ultralight EV1. */
    private static String versioneNxp(Tag tag) {
        NfcA a = NfcA.get(tag);
        // solo Ultralight/NTAG (SAK 0x00): su MIFARE Classic 0x60 è un comando di autenticazione
        if (a == null || a.getSak() != 0x00) return null;
        try {
            a.connect();
            byte[] v = a.transceive(new byte[]{0x60});
            if (v == null || v.length < 8 || v[1] != 0x04) return null;
            int tipo = v[2], dim = v[6] & 0xFF;
            if (tipo == 0x04) {
                switch (dim) {
                    case 0x0F: return "NTAG213";
                    case 0x11: return "NTAG215";
                    case 0x13: return "NTAG216";
                    default: return "NTAG";
                }
            }
            if (tipo == 0x03) return "MIFARE Ultralight EV1";
            return null;
        } catch (Exception e) {
            return null;
        } finally {
            try {
                a.close();
            } catch (IOException ignored) {
            }
        }
    }

    static JSArray record(NdefMessage m) {
        JSArray arr = new JSArray();
        for (NdefRecord r : m.getRecords()) arr.put(record(r));
        return arr;
    }

    private static JSObject record(NdefRecord r) {
        JSObject o = new JSObject();
        short tnf = r.getTnf();
        byte[] tipo = r.getType();
        byte[] dati = r.getPayload();
        o.put("tnf", tnf);
        o.put("tipoB64", b64(tipo));
        o.put("idB64", b64(r.getId()));
        o.put("datiB64", b64(dati));
        o.put("byte", dati.length);
        String t = new String(tipo, StandardCharsets.US_ASCII);
        try {
            if (tnf == NdefRecord.TNF_WELL_KNOWN && Arrays.equals(tipo, NdefRecord.RTD_URI)) {
                o.put("tipo", "uri");
                o.put("valore", r.toUri().toString());
            } else if (tnf == NdefRecord.TNF_WELL_KNOWN && Arrays.equals(tipo, NdefRecord.RTD_TEXT)) {
                int stato = dati[0] & 0xFF;
                int ll = stato & 0x3F;
                boolean utf16 = (stato & 0x80) != 0;
                o.put("tipo", "testo");
                o.put("lingua", new String(dati, 1, ll, StandardCharsets.US_ASCII));
                o.put("valore", new String(dati, 1 + ll, dati.length - 1 - ll, utf16 ? StandardCharsets.UTF_16 : StandardCharsets.UTF_8));
            } else if (tnf == NdefRecord.TNF_ABSOLUTE_URI) {
                o.put("tipo", "uri");
                o.put("valore", t);
            } else if (tnf == NdefRecord.TNF_MIME_MEDIA) {
                o.put("mime", t);
                if (t.equals("application/vnd.wfa.wsc")) {
                    o.put("tipo", "wifi");
                    Wifi w = Wifi.leggi(dati);
                    o.put("ssid", w.ssid);
                    o.put("password", w.password);
                    o.put("protezione", w.protezione);
                } else if (t.startsWith("text/")) {
                    o.put("tipo", t.contains("vcard") ? "contatto" : "mime");
                    o.put("valore", new String(dati, StandardCharsets.UTF_8));
                } else {
                    o.put("tipo", "mime");
                }
            } else if (tnf == NdefRecord.TNF_EXTERNAL_TYPE && t.equals("android.com:pkg")) {
                o.put("tipo", "app");
                o.put("valore", new String(dati, StandardCharsets.UTF_8));
            } else if (tnf == NdefRecord.TNF_EMPTY) {
                o.put("tipo", "vuoto");
            } else {
                o.put("tipo", "altro");
                o.put("valore", t);
            }
        } catch (Exception e) {
            o.put("tipo", "altro");
        }
        return o;
    }

    // ---------- MIFARE Classic: settori letti con chiavi note ----------
    // Chiavi standard (MIFARE Classic Tool, std.keys, GPL-3.0): fabbrica, MAD, NFC Forum. Le altre le aggiunge l'utente.
    static final String[] CHIAVI_STANDARD = {"FFFFFFFFFFFF", "A0A1A2A3A4A5", "D3F7D3F7D3F7", "000000000000"};

    private static byte[] daHex(String h) {
        byte[] b = new byte[h.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
        return b;
    }

    static JSArray settoriClassic(Tag tag, List<String> extra) throws IOException {
        MifareClassic mc = MifareClassic.get(tag);
        if (mc == null) throw new IOException("Questo telefono non legge i MIFARE Classic");
        List<String> chiavi = new ArrayList<>(Arrays.asList(CHIAVI_STANDARD));
        for (String k : extra) if (k != null && k.matches("(?i)[0-9a-f]{12}") && !chiavi.contains(k.toUpperCase(Locale.ROOT))) chiavi.add(k.toUpperCase(Locale.ROOT));
        JSArray out = new JSArray();
        try {
            mc.connect();
            for (int s = 0; s < mc.getSectorCount(); s++) {
                JSObject o = new JSObject();
                o.put("settore", s);
                String usata = null;
                for (String k : chiavi) {
                    try {
                        if (mc.authenticateSectorWithKeyA(s, daHex(k))) { usata = "A " + k; break; }
                        if (mc.authenticateSectorWithKeyB(s, daHex(k))) { usata = "B " + k; break; }
                    } catch (IOException e) {
                        // dopo un'autenticazione fallita alcuni chip vogliono una nuova connessione
                        try { mc.close(); mc.connect(); } catch (IOException ignorata) { }
                    }
                }
                if (usata == null) { o.put("bloccato", true); out.put(o); continue; }
                o.put("chiave", usata);
                JSArray blocchi = new JSArray();
                int primo = mc.sectorToBlock(s);
                for (int b = 0; b < mc.getBlockCountInSector(s); b++) {
                    try { blocchi.put(hex(mc.readBlock(primo + b), " ")); } catch (IOException e) { blocchi.put("--"); }
                }
                o.put("blocchi", blocchi);
                out.put(o);
            }
        } finally {
            try { mc.close(); } catch (IOException ignorata) { }
        }
        return out;
    }

    // ---------- scrittura ----------

    static NdefMessage messaggio(JSONArray recs) throws Exception {
        List<NdefRecord> out = new ArrayList<>();
        for (int i = 0; i < recs.length(); i++) {
            JSONObject r = recs.getJSONObject(i);
            String tipo = r.optString("tipo");
            switch (tipo) {
                case "uri":
                    out.add(NdefRecord.createUri(r.getString("valore")));
                    break;
                case "testo":
                    out.add(testo(r.getString("valore"), r.optString("lingua", "it")));
                    break;
                case "wifi":
                    out.add(NdefRecord.createMime("application/vnd.wfa.wsc",
                            Wifi.scrivi(r.getString("ssid"), r.optString("password", ""), r.optString("protezione", "WPA"))));
                    break;
                case "contatto":
                    out.add(NdefRecord.createMime("text/vcard", r.getString("valore").getBytes(StandardCharsets.UTF_8)));
                    break;
                case "app":
                    out.add(NdefRecord.createApplicationRecord(r.getString("valore")));
                    break;
                case "grezzo":
                    out.add(new NdefRecord((short) r.getInt("tnf"),
                            Base64.decode(r.optString("tipoB64", ""), Base64.DEFAULT),
                            Base64.decode(r.optString("idB64", ""), Base64.DEFAULT),
                            Base64.decode(r.optString("datiB64", ""), Base64.DEFAULT)));
                    break;
                default:
                    throw new IllegalArgumentException("Tipo di record sconosciuto: " + tipo);
            }
        }
        if (out.isEmpty()) out.add(new NdefRecord(NdefRecord.TNF_EMPTY, null, null, null));
        return new NdefMessage(out.toArray(new NdefRecord[0]));
    }

    private static NdefRecord testo(String s, String lingua) {
        byte[] l = lingua.getBytes(StandardCharsets.US_ASCII);
        byte[] t = s.getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(l.length & 0x3F);
        b.write(l, 0, l.length);
        b.write(t, 0, t.length);
        return new NdefRecord(NdefRecord.TNF_WELL_KNOWN, NdefRecord.RTD_TEXT, new byte[0], b.toByteArray());
    }

    static void scrivi(Tag tag, NdefMessage m) throws Exception {
        Ndef ndef = Ndef.get(tag);
        if (ndef != null) {
            try {
                ndef.connect();
                if (!ndef.isWritable()) throw new IOException("Il tag è bloccato in sola lettura");
                int serve = m.toByteArray().length;
                if (serve > ndef.getMaxSize())
                    throw new IOException("Spazio insufficiente: servono " + serve + " byte, il tag ne ha " + ndef.getMaxSize());
                ndef.writeNdefMessage(m);
            } finally {
                try {
                    ndef.close();
                } catch (IOException ignored) {
                }
            }
            return;
        }
        NdefFormatable f = NdefFormatable.get(tag);
        if (f != null) {
            try {
                f.connect();
                f.format(m);
            } finally {
                try {
                    f.close();
                } catch (IOException ignored) {
                }
            }
            return;
        }
        throw new IOException("Questo tag non supporta NDEF");
    }

    static void blocca(Tag tag) throws Exception {
        Ndef ndef = Ndef.get(tag);
        if (ndef == null) throw new IOException("Questo tag non supporta NDEF");
        try {
            ndef.connect();
            if (!ndef.canMakeReadOnly()) throw new IOException("Questo tag non si può bloccare");
            if (!ndef.makeReadOnly()) throw new IOException("Blocco non riuscito");
        } finally {
            try {
                ndef.close();
            } catch (IOException ignored) {
            }
        }
    }

    // ---------- Wi-Fi Simple Configuration (record application/vnd.wfa.wsc) ----------

    static final class Wifi {
        String ssid = "", password = "", protezione = "";

        static Wifi leggi(byte[] d) throws FormatException {
            Wifi w = new Wifi();
            cerca(d, 0, d.length, w);
            return w;
        }

        private static void cerca(byte[] d, int da, int a, Wifi w) {
            int i = da;
            while (i + 4 <= a) {
                int tipo = ((d[i] & 0xFF) << 8) | (d[i + 1] & 0xFF);
                int len = ((d[i + 2] & 0xFF) << 8) | (d[i + 3] & 0xFF);
                int s = i + 4;
                if (s + len > a) break;
                if (tipo == 0x100E) cerca(d, s, s + len, w);
                else if (tipo == 0x1045) w.ssid = new String(d, s, len, StandardCharsets.UTF_8);
                else if (tipo == 0x1027) w.password = new String(d, s, len, StandardCharsets.UTF_8);
                else if (tipo == 0x1003 && len == 2) {
                    int v = ((d[s] & 0xFF) << 8) | (d[s + 1] & 0xFF);
                    w.protezione = v == 0x0001 ? "nopass" : "WPA";
                }
                i = s + len;
            }
        }

        private static void tlv(ByteArrayOutputStream o, int tipo, byte[] v) {
            o.write((tipo >> 8) & 0xFF);
            o.write(tipo & 0xFF);
            o.write((v.length >> 8) & 0xFF);
            o.write(v.length & 0xFF);
            o.write(v, 0, v.length);
        }

        static byte[] scrivi(String ssid, String password, String protezione) {
            boolean aperta = "nopass".equalsIgnoreCase(protezione) || password.isEmpty();
            ByteArrayOutputStream c = new ByteArrayOutputStream();
            tlv(c, 0x1026, new byte[]{1});
            tlv(c, 0x1045, ssid.getBytes(StandardCharsets.UTF_8));
            tlv(c, 0x1003, aperta ? new byte[]{0x00, 0x01} : new byte[]{0x00, 0x20});
            tlv(c, 0x100F, aperta ? new byte[]{0x00, 0x01} : new byte[]{0x00, 0x08});
            tlv(c, 0x1027, password.getBytes(StandardCharsets.UTF_8));
            tlv(c, 0x1020, new byte[]{(byte) 0xFF, (byte) 0xFF, (byte) 0xFF, (byte) 0xFF, (byte) 0xFF, (byte) 0xFF});
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            tlv(o, 0x100E, c.toByteArray());
            return o.toByteArray();
        }
    }
}
