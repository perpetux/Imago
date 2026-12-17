package com.perpetux.imago.nativo;

import android.util.Base64;

import com.google.mlkit.vision.barcode.common.Barcode;

import org.json.JSONObject;

import zxingcpp.BarcodeReader;

/** Conversione dei codici di ML Kit in JSON per l'interfaccia. */
final class Codici {
    private Codici() {
    }

    static String formato(int f) {
        switch (f) {
            case Barcode.FORMAT_QR_CODE: return "QR";
            case Barcode.FORMAT_DATA_MATRIX: return "DataMatrix";
            case Barcode.FORMAT_AZTEC: return "Aztec";
            case Barcode.FORMAT_PDF417: return "PDF417";
            case Barcode.FORMAT_EAN_13: return "EAN-13";
            case Barcode.FORMAT_EAN_8: return "EAN-8";
            case Barcode.FORMAT_UPC_A: return "UPC-A";
            case Barcode.FORMAT_UPC_E: return "UPC-E";
            case Barcode.FORMAT_CODE_128: return "Code 128";
            case Barcode.FORMAT_CODE_39: return "Code 39";
            case Barcode.FORMAT_CODE_93: return "Code 93";
            case Barcode.FORMAT_CODABAR: return "Codabar";
            case Barcode.FORMAT_ITF: return "ITF";
            default: return "Sconosciuto";
        }
    }

    /** Nome del formato per i risultati di zxing-cpp (stessi nomi di ML Kit dove coincidono). */
    static String formatoZx(BarcodeReader.Format f) {
        String n = f.name();
        if (n.startsWith("DATA_BAR")) return "GS1 DataBar";
        switch (n) {
            case "QR_CODE": case "QR_CODE_MODEL_1": case "QR_CODE_MODEL_2": return "QR";
            case "MICRO_QR_CODE": return "Micro QR";
            case "RMQR_CODE": return "rMQR";
            case "DATA_MATRIX": return "DataMatrix";
            case "AZTEC": case "AZTEC_CODE": case "AZTEC_RUNE": return "Aztec";
            case "PDF_417": case "COMPACT_PDF_417": case "MICRO_PDF_417": return "PDF417";
            case "EAN_13": case "ISBN": return "EAN-13";
            case "EAN_8": return "EAN-8";
            case "UPC_A": return "UPC-A";
            case "UPC_E": return "UPC-E";
            case "CODE_128": return "Code 128";
            case "CODE_39": case "CODE_39_STD": case "CODE_39_EXT": return "Code 39";
            case "CODE_32": return "Code 32";
            case "CODE_93": return "Code 93";
            case "CODABAR": return "Codabar";
            case "ITF": case "ITF_14": return "ITF";
            case "MAXI_CODE": return "MaxiCode";
            case "PZN": return "PZN";
            default: return n.replace('_', ' ');
        }
    }

    static JSONObject json(BarcodeReader.Result r) {
        JSONObject o = new JSONObject();
        try {
            o.put("formato", formatoZx(r.getFormat()));
            String t = r.getText();
            o.put("testo", t == null ? "" : t);
            byte[] g = r.getBytes();
            if (g != null) o.put("grezzo", Base64.encodeToString(g, Base64.NO_WRAP));
            o.put("ora", System.currentTimeMillis());
            o.put("lettore", "zxing");
        } catch (Exception ignored) {
        }
        return o;
    }

    /** Lettore zxing-cpp configurato per tutti i formati; "difficile" = più tentativi (immagini ferme). */
    static BarcodeReader lettoreZx(boolean difficile) {
        BarcodeReader r = new BarcodeReader();
        r.getOptions().setTryHarder(difficile);
        r.getOptions().setTryRotate(difficile);
        r.getOptions().setTryInvert(difficile);
        r.getOptions().setTryDownscale(true);
        return r;
    }

    static JSONObject json(Barcode b) {
        JSONObject o = new JSONObject();
        try {
            o.put("formato", formato(b.getFormat()));
            String testo = b.getRawValue();
            o.put("testo", testo == null ? "" : testo);
            byte[] grezzo = b.getRawBytes();
            if (grezzo != null) o.put("grezzo", Base64.encodeToString(grezzo, Base64.NO_WRAP));
            o.put("ora", System.currentTimeMillis());
        } catch (Exception ignored) {
        }
        return o;
    }
}
