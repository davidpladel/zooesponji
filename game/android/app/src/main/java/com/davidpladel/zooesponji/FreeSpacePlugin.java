package com.davidpladel.zooesponji;

import android.content.Context;
import android.os.Build;
import android.os.storage.StorageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.UUID;

/**
 * Cuánto sitio queda donde el juego guarda la partida. Sin permisos y sin salir del móvil: solo da un número al juego
 * (`src/systems/freeSpace.ts`), que decide. Capacitor llama aquí fuera del hilo de la pantalla.
 */
@CapacitorPlugin(name = "FreeSpace")
public class FreeSpacePlugin extends Plugin {

    @PluginMethod
    public void free(PluginCall call) {
        try {
            // getInt y no getLong: el puente entrega como Integer los números que caben, y getLong los ignora.
            int need = call.getInt("need", 0);
            File dir = getContext().getFilesDir();
            if (dir.getUsableSpace() < need) clearCaches(dir, need);
            JSObject answer = new JSObject();
            answer.put("bytes", dir.getUsableSpace());
            call.resolve(answer);
        } catch (Exception e) {
            call.reject("sin respuesta");
        }
    }

    /** Antes de decir que está lleno, se le pide a Android que haga sitio borrando cachés, que se rehacen solas. */
    private void clearCaches(File dir, long need) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            StorageManager storage = (StorageManager) getContext().getSystemService(Context.STORAGE_SERVICE);
            UUID volume = storage.getUuidForPath(dir);
            if (storage.getAllocatableBytes(volume) >= need) storage.allocateBytes(volume, need);
        } catch (Exception e) {
            // No ha podido: se dice lo que haya.
        }
    }
}
