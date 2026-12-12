package com.scriptloom.app.bootstrap

import android.app.Activity
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/** Permission-free emergency scratchpad, not the Capacitor build. Keep to
 * platform APIs so the tiny installer needs no Kotlin or AndroidX runtime. */
class BootstrapActivity : Activity(), View.OnClickListener, Runnable {
    private lateinit var sheet: EditText
    private lateinit var roll: ScrollView
    private lateinit var script: TextView
    private lateinit var play: Button
    private lateinit var tempo: TextView
    private lateinit var toggle: Button
    private var wpm = 180
    private var last = 0L
    private var position = 0f
    private var words = 1
    private var running = false

    private fun label(text: String, size: Float) = TextView(this).apply {
        this.text = text
        this.textSize = size
        gravity = Gravity.CENTER
        setTextColor(0xffffbc55.toInt())
    }
    private fun button(id: Int, text: String) = Button(this).apply {
        this.id = id
        this.text = text
        isAllCaps = false
        setOnClickListener(this@BootstrapActivity)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val saved = getPreferences(MODE_PRIVATE)
        wpm = saved.getInt("wpm", 180)
        val layout = LinearLayout(this)
        val pad = (resources.displayMetrics.density * 12).toInt()
        layout.orientation = LinearLayout.VERTICAL
        layout.setPadding(pad, pad, pad, pad)
        layout.setBackgroundColor(0xff0c0e12.toInt())
        layout.addView(label("ScriptLoom  /  Bootstrap", 21f))
        layout.addView(label("One local draft • Install the CI build for the full studio.", 13f))
        val fill = LinearLayout.LayoutParams(-1, 0, 1f)
        sheet = EditText(this)
        sheet.gravity = Gravity.TOP
        sheet.setText(saved.getString("draft", ""))
        sheet.hint = "Write or paste a scene here…"
        sheet.typeface = Typeface.MONOSPACE
        sheet.textSize = 16f
        layout.addView(sheet, fill)
        roll = ScrollView(this)
        script = TextView(this)
        script.textSize = 32f
        script.setTextColor(-1)
        roll.addView(script)
        roll.visibility = View.GONE
        layout.addView(roll, fill)
        val bar = LinearLayout(this)
        val cell = LinearLayout.LayoutParams(0, -2, 1f)
        play = button(1, "Play")
        play.visibility = View.GONE
        tempo = label("$wpm WPM", 14f)
        bar.addView(button(2, "−"), cell)
        bar.addView(tempo, LinearLayout.LayoutParams(0, -1, 2f))
        bar.addView(button(3, "+"), cell)
        bar.addView(play, LinearLayout.LayoutParams(0, -2, 1.5f))
        layout.addView(bar)
        toggle = button(4, "Prompt")
        layout.addView(toggle)
        layout.addView(button(5, "Download full Android app ↗"))
        setContentView(layout)
    }
    private fun pause() {
        running = false
        play.text = "Play"
        roll.keepScreenOn = false
        roll.removeCallbacks(this)
    }
    private fun resumeRoll() {
        last = SystemClock.uptimeMillis()
        running = true
        play.text = "Pause"
        roll.keepScreenOn = true
        roll.postOnAnimation(this)
    }
    override fun run() {
        if (!running) return
        val now = SystemClock.uptimeMillis()
        if (script.height > 0) {
            position += (now - last) * wpm * (script.height - script.paddingTop - script.paddingBottom).toFloat() / (60000f * words)
            roll.scrollTo(0, position.toInt())
            if (position >= script.height - roll.height) { pause(); position = 0f; return }
        }
        last = now
        roll.postOnAnimation(this)
    }
    override fun onClick(view: View) {
        when (view.id) {
            1 -> if (running) pause() else resumeRoll()
            2 -> wpm = Math.max(60, wpm - 10)
            3 -> wpm = Math.min(400, wpm + 10)
            4 -> if (roll.visibility == View.GONE) {
                val text = sheet.text.toString()
                if (text.length == 0) { sheet.requestFocus(); return }
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(sheet.windowToken, 0)
                words = java.util.StringTokenizer(text).countTokens()
                if (words == 0) return
                val inset = sheet.height / 3
                script.setPadding(0, inset, 0, sheet.height - inset)
                script.text = text
                sheet.visibility = View.GONE
                roll.visibility = View.VISIBLE
                play.visibility = View.VISIBLE
                toggle.text = "Write"
                position = 0f
                resumeRoll()
            } else {
                pause()
                sheet.visibility = View.VISIBLE
                roll.visibility = View.GONE
                play.visibility = View.GONE
                toggle.text = "Prompt"
            }
            5 -> try {
                val link = "https://github.com/kennedy-blip/script-loom/releases/download/v1.0.0-build.61/scriptloom.apk"
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)))
            } catch (_: Exception) { Toast.makeText(this, "Use a browser to open GitHub Releases.", Toast.LENGTH_LONG).show() }
        }
        tempo.text = "$wpm WPM"
    }
    override fun onPause() {
        pause()
        getPreferences(MODE_PRIVATE).edit().putString("draft", sheet.text.toString()).putInt("wpm", wpm).apply()
        super.onPause()
    }
}
