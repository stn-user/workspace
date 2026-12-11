package fr.familiia.app;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;
import android.os.Debug;
import android.os.PowerManager;
import android.os.StatFs;

import com.getcapacitor.JSObject;

/** Mesures locales des ressources de l'appareil, partagées par les qualifications SigLIP et Qwen. */
final class DeviceResources {
    /** Valeur renvoyée lorsque l'état thermique n'est pas mesurable (Android < 10 ou API indisponible). */
    static final int THERMAL_UNKNOWN = -1;

    private DeviceResources() {}

    /** @return les mesures, ou null si la mémoire système n'est pas mesurable. */
    static JSObject snapshot(Context context) {
        ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        if (manager == null) return null;

        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(memory);
        Debug.MemoryInfo appMemory = new Debug.MemoryInfo();
        Debug.getMemoryInfo(appMemory);
        StatFs storage = new StatFs(context.getNoBackupFilesDir().getAbsolutePath());

        JSObject result = new JSObject();
        result.put("totalMemoryBytes", memory.totalMem);
        result.put("availableMemoryBytes", memory.availMem);
        result.put("lowMemory", memory.lowMemory);
        result.put("lowMemoryThresholdBytes", memory.threshold);
        result.put("appPssBytes", (long) appMemory.getTotalPss() * 1024L);
        result.put("availableStorageBytes", storage.getAvailableBytes());
        result.put("thermalStatus", thermalStatus(context));
        return result;
    }

    /** Niveau PowerManager.THERMAL_STATUS_* (0 = aucun … 6 = arrêt imminent). */
    private static int thermalStatus(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return THERMAL_UNKNOWN;
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        return power == null ? THERMAL_UNKNOWN : power.getCurrentThermalStatus();
    }
}
