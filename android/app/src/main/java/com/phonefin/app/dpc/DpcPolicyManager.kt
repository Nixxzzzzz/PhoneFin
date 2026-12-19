package com.phonefin.app.dpc

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.UserManager
import com.phonefin.app.ui.RestrictionActivity

class DpcPolicyManager(private val context: Context) {
    private val dpm =
        context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    private val adminComponent = ComponentName(context, PhoneFinDeviceAdminReceiver::class.java)

    fun isDeviceOwner(): Boolean = dpm.isDeviceOwnerApp(context.packageName)

    /**
     * Applies baseline Device Owner safeguards while EMI agreement is active:
     * - Uninstall protection for DPC package (FR-029)
     * - Settings-based factory reset restriction (FR-028)
     */
    fun applyActiveLoanSafeguards() {
        if (!isDeviceOwner()) return
        dpm.setUninstallBlocked(adminComponent, context.packageName, true)
        dpm.addUserRestriction(adminComponent, UserManager.DISALLOW_FACTORY_RESET)
    }

    /**
     * Suspends approved non-essential packages (FR-024) and returns packages that could not be suspended.
     * Essential dialer, SMS, and PhoneFin packages are never suspended (FR-027).
     */
    fun suspendApprovedApps(packages: List<String>, essentialPackages: List<String>): Array<String> {
        if (!isDeviceOwner()) return packages.toTypedArray()
        val safeList = packages.filterNot { essentialPackages.contains(it) || it == context.packageName }
        if (safeList.isEmpty()) return emptyArray()
        return dpm.setPackagesSuspended(adminComponent, safeList.toTypedArray(), true)
    }

    fun unsuspendApps(packages: List<String>) {
        if (!isDeviceOwner() || packages.isEmpty()) return
        dpm.setPackagesSuspended(adminComponent, packages.toTypedArray(), false)
    }

    /**
     * Enters Lock Task Mode restriction experience (FR-026) while keeping essential dialer/SMS allowlisted.
     */
    fun enterFullRestrictionMode(essentialPackages: List<String>) {
        if (isDeviceOwner()) {
            val allowlist = (essentialPackages + context.packageName).distinct().toTypedArray()
            dpm.setLockTaskPackages(adminComponent, allowlist)
            dpm.setLockTaskFeatures(
                adminComponent,
                DevicePolicyManager.LOCK_TASK_FEATURE_SYSTEM_INFO or
                    DevicePolicyManager.LOCK_TASK_FEATURE_NOTIFICATIONS
            )
        }
        val intent = Intent(context, RestrictionActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        context.startActivity(intent)
    }

    fun restoreNormalAccess(suspendedPackages: List<String>) {
        if (isDeviceOwner()) {
            if (suspendedPackages.isNotEmpty()) {
                dpm.setPackagesSuspended(adminComponent, suspendedPackages.toTypedArray(), false)
            }
            dpm.setLockTaskPackages(adminComponent, emptyArray())
        }
    }

    fun offboardLoanClosure(suspendedPackages: List<String>) {
        restoreNormalAccess(suspendedPackages)
        if (isDeviceOwner()) {
            dpm.clearUserRestriction(adminComponent, UserManager.DISALLOW_FACTORY_RESET)
            dpm.setUninstallBlocked(adminComponent, context.packageName, false)
        }
    }
}
