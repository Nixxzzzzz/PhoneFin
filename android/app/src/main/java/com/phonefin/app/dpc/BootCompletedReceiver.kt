package com.phonefin.app.dpc

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.phonefin.app.network.DeviceCredentialStore
import com.phonefin.app.ui.RestrictionActivity

/**
 * Restores managed customer experience and schedules periodic command polling after reboot (SRS 9.2, AT-017).
 */
class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_LOCKED_BOOT_COMPLETED) {
            val store = DeviceCredentialStore(context)
            if (store.isEnrolled()) {
                CommandPollingWorker.schedulePeriodic(context)
                if (store.restrictionState == "Full Restricted") {
                    val restrictIntent = Intent(context, RestrictionActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(restrictIntent)
                }
            }
        }
    }
}
