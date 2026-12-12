package com.scriptloom.app

import android.os.Bundle
import android.view.KeyEvent
import com.getcapacitor.BridgeActivity
import com.scriptloom.app.plugins.LoomAudioPlugin
import com.scriptloom.app.plugins.LoomPrompterPlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(LoomPrompterPlugin::class.java)
        registerPlugin(LoomAudioPlugin::class.java)
        super.onCreate(savedInstanceState)
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val control = bridge?.getPlugin("LoomPrompter")?.instance as? LoomPrompterPlugin
        if (control?.consume(event) == true) return true
        return super.dispatchKeyEvent(event)
    }
}
