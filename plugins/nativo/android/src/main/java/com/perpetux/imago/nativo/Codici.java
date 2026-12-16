package com.perpetux.imago.nativo;

import android.util.Base64;

import com.google.mlkit.vision.barcode.common.Barcode;

import org.json.JSONObject;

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
