package com.scriptloom.app.plugins

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.scriptloom.app.MainActivity
import org.json.JSONArray
import java.util.Locale

@CapacitorPlugin(name = "LoomAudio", permissions = [
    Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])
])
class LoomAudioPlugin : Plugin() {
    override fun load() {
        RehearsalService.events = { state, line ->
            notifyListeners("transport", JSObject().apply {
                put("state", state)
                put("line", line)
            })
        }
    }

    @PluginMethod
    fun play(call: PluginCall) {
        val lines = call.getArray("lines") ?: return call.reject("No dialogue")
        if (lines.length() == 0) return call.reject("Empty script")
        // Hold the playlist in-process, not in an Intent subject to Binder's
        // transaction size limit. No script content goes in the notification.
        RehearsalService.playlist = lines
        val intent = Intent(context, RehearsalService::class.java)
            .setAction("play").putExtra("index", call.getInt("index") ?: 0)
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent)
            else context.startService(intent)
            call.resolve()
        } catch (error: Exception) {
            call.reject("Cannot start background playback", error)
        }
    }

    @PluginMethod
    fun control(call: PluginCall) {
        val action = call.getString("action")
        val intent = Intent(context, RehearsalService::class.java)
        when (action) {
            "stop" -> context.stopService(intent)
            "pause", "resume" -> context.startService(intent.setAction(action))
            else -> return call.reject("Unknown transport action")
        }
        call.resolve()
    }

    override fun handleOnDestroy() {
        RehearsalService.events = null
        context.stopService(Intent(context, RehearsalService::class.java))
    }
}

// Own TTS and the entire queue outside of WebView: Android suspends JS timers
// when the screen locks. All transport mutations run on the main looper.
class RehearsalService : Service(), AudioManager.OnAudioFocusChangeListener {
    companion object {
        private const val CHANNEL = "table-read"
        @Volatile var playlist: JSONArray? = null
        @Volatile var events: ((String, Int) -> Unit)? = null
    }

    private val handler = Handler(Looper.getMainLooper())
    private val manager by lazy { getSystemService(Context.AUDIO_SERVICE) as AudioManager }
    private var request: AudioFocusRequest? = null
    private var engine: TextToSpeech? = null
    private var ready = false
    private var paused = false
    private var resumeOnGain = false
    private var index = 0
    private var generation = 0
    private var lines = JSONArray()

    override fun onBind(intent: Intent?): IBinder? = null

    @Suppress("DEPRECATION")
    private fun notification(): Notification {
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            val channel = NotificationChannel(CHANNEL, "Table read", NotificationManager.IMPORTANCE_LOW)
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
            Notification.Builder(this, CHANNEL)
        } else Notification.Builder(this)
        val stop = PendingIntent.getService(this, 1,
            Intent(this, RehearsalService::class.java).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
        val launch = PendingIntent.getActivity(this, 2,
            Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return builder.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle("ScriptLoom · Table read").setContentText("Rehearsal in progress")
            .setOngoing(true).setContentIntent(launch).setCategory(Notification.CATEGORY_TRANSPORT)
            .addAction(android.R.drawable.ic_media_pause, "Stop", stop).build()
    }

    @Suppress("DEPRECATION")
    private fun acquireFocus(): Boolean {
        val gain = AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
        val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
        val result = if (Build.VERSION.SDK_INT >= 26) {
            val focus = request ?: AudioFocusRequest.Builder(gain).setAudioAttributes(attributes)
                .setOnAudioFocusChangeListener(this).build()
            request = focus
            manager.requestAudioFocus(focus)
        } else manager.requestAudioFocus(this, AudioManager.STREAM_MUSIC, gain)
        return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    override fun onAudioFocusChange(change: Int) {
        when (change) {
            AudioManager.AUDIOFOCUS_LOSS -> finish("stop")
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                resumeOnGain = !paused
                pause()
            }
            AudioManager.AUDIOFOCUS_GAIN -> if (resumeOnGain) {
                resumeOnGain = false
                paused = false
                readLine()
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            "play" -> {
                startForeground(61, notification())
                lines = playlist ?: JSONArray()
                index = intent.getIntExtra("index", 0).coerceAtLeast(0)
                paused = false
                if (!acquireFocus()) finish("error")
                else if (engine == null) initialize() else readLine()
            }
            "pause" -> pause()
            "resume" -> { paused = false; readLine() }
            else -> finish("stop")
        }
        return START_NOT_STICKY
    }

    private fun initialize() {
        engine = TextToSpeech(applicationContext) { result ->
            handler.post {
                if (result != TextToSpeech.SUCCESS) return@post finish("error")
                ready = true
                engine?.language = Locale.US
                engine?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String) = Unit
                    override fun onDone(id: String) {
                        handler.post {
                            if (id == generation.toString() && !paused) { index++; readLine() }
                        }
                    }
                    @Deprecated("TTS also reports the error through this callback")
                    override fun onError(id: String) {
                        handler.post { if (id == generation.toString()) finish("error") }
                    }
                })
                readLine()
            }
        }
    }

    private fun readLine() {
        if (paused || !ready) return
        val player = engine ?: return
        val line = lines.optJSONObject(index) ?: return finish("end")
        generation++
        events?.invoke("playing", index)
        val params = Bundle().apply {
            putFloat(TextToSpeech.Engine.KEY_PARAM_PAN, line.optDouble("pan", 0.0).toFloat())
        }
        val voices = player.voices.orEmpty().filter { it.locale.language == "en" && !it.isNetworkConnectionRequired }
            .sortedBy { it.name }
        if (voices.isNotEmpty()) player.voice = voices[line.optInt("cast", 0).coerceAtLeast(0) % voices.size]
        player.setPitch(line.optDouble("pitch", 1.0).toFloat())
        player.setSpeechRate(line.optDouble("rate", 1.0).toFloat())
        val token = generation.toString()
        val duration = line.optLong("muteMs", 0L)
        val result = if (duration > 0) player.playSilentUtterance(duration, TextToSpeech.QUEUE_FLUSH, token)
            else player.speak(line.optString("text"), TextToSpeech.QUEUE_FLUSH, params, token)
        if (result == TextToSpeech.ERROR) finish("error")
    }

    private fun pause() {
        paused = true
        generation++
        engine?.stop()
        events?.invoke("paused", index)
    }

    private fun finish(reason: String) {
        events?.invoke(reason, index)
        stopSelf()
    }

    @Suppress("DEPRECATION")
    override fun onDestroy() {
        generation++
        ready = false
        handler.removeCallbacksAndMessages(null)
        engine?.stop()
        engine?.shutdown()
        if (Build.VERSION.SDK_INT >= 26) request?.let { manager.abandonAudioFocusRequest(it) }
        else manager.abandonAudioFocus(this)
        if (playlist === lines) playlist = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
