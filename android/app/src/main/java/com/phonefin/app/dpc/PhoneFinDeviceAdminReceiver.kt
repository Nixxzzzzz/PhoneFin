package com.phonefin.app.dpc

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.os.PersistableBundle
import com.phonefin.app.network.DeviceCredentialStore
import com.phonefin.app.ui.MainActivity

class PhoneFinDeviceAdminReceiver : DeviceAdminReceiver() {
    override fun onEnabled(context: Context, intent: Intent) {
        super.onEnabled(context, intent)
        DpcPolicyManager(context).applyActiveLoanSafeguards()
    }

    override fun onProfileProvisioningComplete(context: Context, intent: Intent) {
        super.onProfileProvisioningComplete(context, intent)
        val extras: PersistableBundle? =
            intent.getParcelableExtra(DevicePolicyManager.EXTRA_PROVISIONING_ADMIN_EXTRAS_BUNDLE)
        val store = DeviceCredentialStore(context)
        extras?.getString("api_base_url")?.let { store.apiBaseUrl = it }
        extras?.getString("tenant_id")?.let { store.tenantId = it }
        extras?.getString("emi_account_id")?.let { store.emiAccountId = it }

        val token = extras?.getString("enrollment_token")
        val launchIntent = Intent(context, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            putExtra("provisioning_enrollment_token", token)
        }
        context.startActivity(launchIntent)
    }
}
