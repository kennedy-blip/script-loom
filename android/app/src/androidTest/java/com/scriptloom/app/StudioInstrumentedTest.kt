package com.scriptloom.app

import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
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
            for ((key, expected) in listOf(KeyEvent.KEYCODE_VOLUME_UP to 190, KeyEvent.KEYCODE_VOLUME_DOWN to 180)) {
                app.onActivity { activity ->
                    assertTrue(activity.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, key)))
                    assertTrue(activity.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, key)))
                }
                eventually("native volume command $expected") {
                    js(app, "parseInt(document.querySelector('.tempo strong').textContent)") == expected.toString()
                }
            }
            js(app, "document.querySelector('.switch button:first-of-type').click()")
            eventually("release screen flag") { !awake() }
        } finally { app.close() }
    }
}
