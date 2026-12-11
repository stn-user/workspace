package fr.familiia.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "VisualDevice")
public class VisualDevicePlugin extends Plugin {
    @PluginMethod
    public void getResourceSnapshot(PluginCall call) {
        JSObject result = DeviceResources.snapshot(getContext());
        if (result == null) {
            call.reject("La mesure mémoire système Android est indisponible.", "MEMORY_UNAVAILABLE");
            return;
        }
        call.resolve(result);
    }
}