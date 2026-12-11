package fr.familiia.app;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Debug;
import android.os.StatFs;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "VisualDevice")
public class VisualDevicePlugin extends Plugin {
    @PluginMethod
    public void getResourceSnapshot(PluginCall call) {
        ActivityManager manager =
            (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        if (manager == null) {
            call.reject("La mesure mémoire système Android est indisponible.", "MEMORY_UNAVAILABLE");
            return;
        }

        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(memory);
        Debug.MemoryInfo appMemory = new Debug.MemoryInfo();
        Debug.getMemoryInfo(appMemory);
        StatFs storage = new StatFs(getContext().getNoBackupFilesDir().getAbsolutePath());

        JSObject result = new JSObject();
        result.put("totalMemoryBytes", memory.totalMem);
        result.put("availableMemoryBytes", memory.availMem);
        result.put("lowMemory", memory.lowMemory);
        result.put("lowMemoryThresholdBytes", memory.threshold);
        result.put("appPssBytes", (long) appMemory.getTotalPss() * 1024L);
        result.put("availableStorageBytes", storage.getAvailableBytes());
        call.resolve(result);
    }
}
