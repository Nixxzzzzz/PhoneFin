package com.phonefin.app.network

import android.content.Context
import android.content.SharedPreferences

class DeviceCredentialStore(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("phonefin_dpc_prefs", Context.MODE_PRIVATE)

    var apiBaseUrl: String
        get() = prefs.getString("api_base_url", "http://10.0.2.2:8000") ?: "http://10.0.2.2:8000"
        set(value) = prefs.edit().putString("api_base_url", value).apply()

    var deviceId: String?
        get() = prefs.getString("device_id", null)
        set(value) = prefs.edit().putString("device_id", value).apply()

    var deviceToken: String?
        get() = prefs.getString("device_token", null)
        set(value) = prefs.edit().putString("device_token", value).apply()

    var emiAccountId: String?
        get() = prefs.getString("emi_account_id", null)
        set(value) = prefs.edit().putString("emi_account_id", value).apply()

    var tenantId: String?
        get() = prefs.getString("tenant_id", null)
        set(value) = prefs.edit().putString("tenant_id", value).apply()

    var restrictionState: String
        get() = prefs.getString("restriction_state", "Active") ?: "Active"
        set(value) = prefs.edit().putString("restriction_state", value).apply()

    var restrictionReason: String
        get() = prefs.getString("restriction_reason", "") ?: ""
        set(value) = prefs.edit().putString("restriction_reason", value).apply()

    var outstandingAmount: String
        get() = prefs.getString("outstanding_amount", "₹0") ?: "₹0"
        set(value) = prefs.edit().putString("outstanding_amount", value).apply()

    var shopDisplayName: String
        get() = prefs.getString("shop_name", "PhoneFin Partner Store") ?: "PhoneFin Partner Store"
        set(value) = prefs.edit().putString("shop_name", value).apply()

    var shopSupportContact: String
        get() = prefs.getString("shop_support", "+91 22 4000 1234 • support@phonefin.in")
            ?: "+91 22 4000 1234"
        set(value) = prefs.edit().putString("shop_support", value).apply()

    var lastSyncIso: String
        get() = prefs.getString("last_sync_iso", "Never") ?: "Never"
        set(value) = prefs.edit().putString("last_sync_iso", value).apply()

    var isOffline: Boolean
        get() = prefs.getBoolean("is_offline", false)
        set(value) = prefs.edit().putBoolean("is_offline", value).apply()

    var appliedPolicyVersion: String
        get() = prefs.getString("applied_policy_version", "v1.0") ?: "v1.0"
        set(value) = prefs.edit().putString("applied_policy_version", value).apply()

    fun isEnrolled(): Boolean = !deviceId.isNullOrBlank() && !deviceToken.isNullOrBlank()

    fun hasExecutedCommand(commandId: String): Boolean {
        val set = prefs.getStringSet("executed_commands", emptySet()) ?: emptySet()
        return set.contains(commandId)
    }

    fun markCommandExecuted(commandId: String) {
        val current = (prefs.getStringSet("executed_commands", emptySet()) ?: emptySet()).toMutableSet()
        current.add(commandId)
        prefs.edit().putStringSet("executed_commands", current).apply()
    }
}
