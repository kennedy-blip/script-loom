package com.scriptloom.app.plugins

import android.app.Activity
import android.app.NotificationManager
import android.provider.Settings
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.os.Build
import android.os.PowerManager
import android.util.Base64
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "LoomPrompter")
class LoomPrompterPlugin : Plugin() {
    private var enabled = false
    private var quietRequested = false
    private var changedFilter = false
    private val manager get() = context.getSystemService(NotificationManager::class.java)

    // Do not override an existing DND policy or a user's mid-take changes.
    private fun quiet(enable: Boolean) {
        try {
            if (!manager.isNotificationPolicyAccessGranted) return
            val current = manager.currentInterruptionFilter
            if (enable && current == NotificationManager.INTERRUPTION_FILTER_ALL) {
                manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
                changedFilter = true
            } else if (!enable && changedFilter) {
                if (current == NotificationManager.INTERRUPTION_FILTER_ALARMS) {
                    manager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
                }
                changedFilter = false
            }
        } catch (_: SecurityException) { changedFilter = false }
    }

    @PluginMethod
    fun stage(call: PluginCall) {
        activity.runOnUiThread {
            quietRequested = call.getBoolean("quiet") == true
            quiet(quietRequested && enabled)
            call.resolve()
        }
    }

    @PluginMethod
    fun policySettings(call: PluginCall) {
        try {
            activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            call.resolve()
        } catch (error: Exception) {
            call.reject("Open Do Not Disturb in Android Settings.", error)
        }
    }

    override fun handleOnPause() { quiet(false) }
    override fun handleOnResume() { if (enabled && quietRequested) quiet(true) }

    @PluginMethod
    fun environment(call: PluginCall) {
        val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        call.resolve(JSObject().apply {
            put("sdk", Build.VERSION.SDK_INT)
            put("batterySaver", power.isPowerSaveMode)
            put("policy", manager.isNotificationPolicyAccessGranted)
        })
    }

    @PluginMethod
    fun session(call: PluginCall) {
        val start = call.getBoolean("enabled") == true
        activity.runOnUiThread {
            enabled = start
            if (start) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                if (quietRequested) quiet(true)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                quietRequested = false
                quiet(false)
                transform(false, false, "auto")
            }
            call.resolve()
        }
    }

    // BridgeActivity calls this before the volume event reaches AudioManager.
    // Both down and up must be consumed; long presses use Android's repeat rate.
    fun consume(event: KeyEvent): Boolean {
        if (!enabled) return false
        val delta = when (event.keyCode) {
            KeyEvent.KEYCODE_VOLUME_UP -> 10
            KeyEvent.KEYCODE_VOLUME_DOWN -> -10
            else -> return false
        }
        if (event.action == KeyEvent.ACTION_DOWN) {
            notifyListeners("speed", JSObject().apply { put("delta", delta) })
        }
        return true
    }

    @PluginMethod
    fun display(call: PluginCall) {
        activity.runOnUiThread {
            transform(call.getBoolean("flipX") == true, call.getBoolean("flipY") == true,
                call.getString("orientation") ?: "auto")
            call.resolve()
        }
    }

    private fun transform(x: Boolean, y: Boolean, orientation: String) {
        bridge.webView.scaleX = if (x) -1f else 1f
        bridge.webView.scaleY = if (y) -1f else 1f
        activity.requestedOrientation = when (orientation) {
            "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            "reverse" -> ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE
            else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    // Android WebView does not implement <a download> for blob URLs. The
    // system document picker avoids requesting broad storage permissions.
    @PluginMethod
    fun exportFile(call: PluginCall) {
        if (call.getString("base64") == null) return call.reject("File data missing")
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = call.getString("mime") ?: "application/octet-stream"
            putExtra(Intent.EXTRA_TITLE, call.getString("name"))
        }
        startActivityForResult(call, intent, "writeFile")
    }

    @ActivityCallback
    private fun writeFile(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) return call.reject("Save cancelled")
        val data = call.getString("base64") ?: return call.reject("File data unavailable")
        Thread {
            try {
                val output = context.contentResolver.openOutputStream(uri, "w")
                    ?: return@Thread call.reject("Cannot open file")
                output.use { it.write(Base64.decode(data, Base64.DEFAULT)) }
                call.resolve()
            } catch (error: Exception) {
                call.reject("Cannot write file", error)
            }
        }.start()
    }

    override fun handleOnDestroy() {
        enabled = false
        quiet(false)
        activity.runOnUiThread { activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }
}
