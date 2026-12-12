package com.scriptloom.app

import android.app.Activity
import android.app.Instrumentation
import android.content.Intent
import android.content.IntentFilter
import android.graphics.pdf.PdfRenderer
import android.media.AudioManager
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.util.Log
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
import androidx.core.content.FileProvider
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONArray
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class StudioInstrumentedTest {
    private fun js(app: ActivityScenario<MainActivity>, code: String): String {
        var answer = ""
        val latch = CountDownLatch(1)
        app.onActivity { activity ->
            activity.bridge.webView.evaluateJavascript(code) { answer = it; latch.countDown() }
        }
        assertTrue("WebView callback timed out: ${code.trim().take(68)}", latch.await(30, TimeUnit.SECONDS))
        return answer
    }

    private fun eventually(label: String, predicate: () -> Boolean) {
        Log.i("StudioTest", "Waiting for $label")
        val timeout = SystemClock.elapsedRealtime() + 60000
        while (SystemClock.elapsedRealtime() < timeout) {
            if (predicate()) return
            SystemClock.sleep(125)
        }
        throw AssertionError("Timed out: $label")
    }

    private fun tapAndType(app: ActivityScenario<MainActivity>) {
        // A synthetic DOM click misses WebView's touch → compatibility mouse
        // sequence. Dispatch a touchscreen tap through Android instead, then
        // inject a keyboard event through the focused view, not JavaScript.
        eventually("first script line") {
            js(app, "!document.querySelector('#slate') && !!document.querySelector('.line.active .ink')") == "true"
        }
        val point = JSONArray(js(app, """(() => {
            const rect = document.querySelector('.line.active .ink').getBoundingClientRect();
            return [(rect.right + 3) / innerWidth, (rect.top + rect.height / 2) / innerHeight];
        })()"""))
        var x = 0f
        var y = 0f
        app.onActivity {
            val web = it.bridge.webView
            val location = IntArray(2)
            web.getLocationOnScreen(location)
            x = location[0] + web.width * point.getDouble(0).toFloat()
            y = location[1] + web.height * point.getDouble(1).toFloat()
        }
        val runner = InstrumentationRegistry.getInstrumentation()
        val down = SystemClock.uptimeMillis()
        for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            val event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0)
            event.source = InputDevice.SOURCE_TOUCHSCREEN
            try { runner.sendPointerSync(event) } finally { event.recycle() }
        }
        eventually("tap retained keyboard focus") {
            js(app, "document.activeElement === document.querySelector('.capture')") == "true"
        }
        runner.sendKeyDownUpSync(KeyEvent.KEYCODE_X)
        eventually("Android key reached the tapped line") {
            js(app, "document.querySelector('.capture').value.toUpperCase().startsWith('EXT. CEMETERY - DAYX')") == "true"
        }
    }

    private fun readTwoLines(app: ActivityScenario<MainActivity>) {
        js(app, """(() => {
            // Observe (not replace) real audio starts from bundled WASM output.
            window.starts = [];
            const original = AudioBufferSourceNode.prototype.start;
            AudioBufferSourceNode.prototype.start = function(...args) {
                const result = original.apply(this, args);
                window.starts.push(this.buffer.duration);
                return result;
            };
            document.querySelector('nav [title="Table read"]').click();
        })()""")
        eventually("table read panel") { js(app, "!!document.querySelector('.choice button:last-child')") == "true" }
        js(app, "document.querySelector('.choice button:last-child').click()")
        js(app, "document.querySelector('.transport .primary').click()")
        eventually("offline stereo playback") {
            js(app, "window.starts.length >= 2 && starts[0] > 0 && starts[1] > 0") == "true"
        }
        js(app, "document.querySelector('.drawer [aria-label=Close]').click()")
        eventually("closed table read") { js(app, "!document.querySelector('.drawer')") == "true" }
    }

    private fun exportPdf(app: ActivityScenario<MainActivity>) {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val pdf = File(context.cacheDir, "offline.pdf")
        pdf.delete()
        val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", pdf)
        // Substitute just the picker choice. Real JS PDF generation, Capacitor
        // export, content resolver write and Android's PDF parser all run.
        val picker = IntentFilter(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            addDataType("application/pdf")
        }
        val selection = Instrumentation.ActivityResult(Activity.RESULT_OK, Intent().setData(uri))
        val monitor = instrumentation.addMonitor(picker, selection, true)
        try {
            js(app, "document.querySelector('header [title=\"Export & share\"]').click()")
            eventually("export panel") { js(app, "!!document.querySelector('.drawer .export')") == "true" }
            js(app, "document.querySelector('.drawer .export').click()")
            eventually("PDF document written") { pdf.exists() && pdf.length() > 500 && pdf.readText().endsWith("%%EOF\n") }
            assertTrue("Android document picker not invoked", monitor.hits > 0)
            PdfRenderer(ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY)).use { renderer ->
                assertTrue("expected multiple pages", renderer.pageCount >= 3)
                renderer.openPage(0).use { page -> assertTrue(page.width == 612 && page.height == 792) }
            }
        } finally {
            instrumentation.removeMonitor(monitor)
            pdf.delete()
        }
    }

    @Test
    fun writeOfflineAndControlPrompter() {
        val app = ActivityScenario.launch(MainActivity::class.java)
        try {
            // Do not queue evaluateJavascript on the about:blank renderer:
            // navigation discards its callback during a cold WebView start.
            eventually("initial navigation") {
                var ready = false
                app.onActivity { activity ->
                    val web = activity.bridge.webView
                    ready = web.url?.startsWith("https://") == true && web.progress == 100
                }
                ready
            }
            Log.i("StudioTest", js(app, "navigator.userAgent"))
            eventually("bundled editor") { js(app, "!!document.querySelector('.capture')") == "true" }
            tapAndType(app)
            js(app, """(() => {
                const field = document.querySelector('.capture');
                field.value += '\n\nEXT. OFFLINE - NIGHT';
                field.setSelectionRange(field.value.length, field.value.length);
                field.dispatchEvent(new Event('input', {bubbles:true}));
            })()""")
            eventually("local commit") {
                js(app, """(() => {
                    const query = indexedDB.open('ScriptLoom');
                    query.onsuccess = () => {
                        const all = query.result.transaction('screenplays').objectStore('screenplays').getAll();
                        all.onsuccess = () => window.savedOffline = all.result.some(s => s.raw.includes('EXT. OFFLINE'));
                    };
                    return !!window.savedOffline;
                })()""") == "true"
            }
            js(app, "document.querySelector('.switch button:last-child').click()")
            eventually("prompter playing") { js(app, "!!document.querySelector('.roll.ready') && +document.querySelector('.scrub').value>0") == "true" }
            fun awake(): Boolean {
                var flag = false
                app.onActivity { flag = (it.window.attributes.flags and FLAG_KEEP_SCREEN_ON) != 0 }
                return flag
            }
            eventually("keep screen on") { awake() }
            val audio = InstrumentationRegistry.getInstrumentation().targetContext.getSystemService(AudioManager::class.java)
            val initial = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
            for ((key, expected) in listOf(KeyEvent.KEYCODE_VOLUME_UP to 190, KeyEvent.KEYCODE_VOLUME_DOWN to 180)) {
                app.onActivity { activity ->
                    assertTrue(activity.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, key)))
                    assertTrue(activity.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, key)))
                }
                assertTrue("OS volume changed", audio.getStreamVolume(AudioManager.STREAM_MUSIC) == initial)
                eventually("native volume command $expected") {
                    js(app, "parseInt(document.querySelector('.tempo strong').textContent)") == expected.toString()
                }
            }
            js(app, "document.querySelector('.switch button:first-of-type').click()")
            eventually("release screen flag") { !awake() }
            eventually("returned to editor") { js(app, "!!document.querySelector('nav')") == "true" }
            readTwoLines(app)
            exportPdf(app)
        } finally { app.close() }
    }
}
