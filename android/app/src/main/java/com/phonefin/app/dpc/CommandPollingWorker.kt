package com.phonefin.app.dpc

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.phonefin.app.BuildConfig
import com.phonefin.app.network.CommandValidationResult
import com.phonefin.app.network.CommandVerifier
import com.phonefin.app.network.DeviceCredentialStore
import com.phonefin.app.network.PhoneFinApiClient
import java.time.Instant
import java.util.concurrent.TimeUnit

class CommandPollingWorker(
    appContext: Context,
    workerParams: WorkerParameters,
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val store = DeviceCredentialStore(applicationContext)
        if (!store.isEnrolled()) return Result.success()

        val api = PhoneFinApiClient(store)
        val dpc = DpcPolicyManager(applicationContext)

        val hbResult = api.sendHeartbeat(BuildConfig.VERSION_NAME, dpc.isDeviceOwner())
        if (hbResult.isFailure) {
            store.isOffline = true
            return Result.retry()
        }

        store.isOffline = false
        store.lastSyncIso = Instant.now().toString()

        val cmdsResult = api.fetchPendingCommands()
        val commands = cmdsResult.getOrElse {
            store.isOffline = true
            return Result.retry()
        }

        for (cmd in commands) {
            val validation = CommandVerifier.validate(
                cmd = cmd,
                expectedDeviceId = store.deviceId.orEmpty(),
                alreadyExecuted = store.hasExecutedCommand(cmd.commandId),
            )
            if (validation is CommandValidationResult.Rejected) {
                api.acknowledgeCommand(cmd.commandId, "Rejected", validation.code, validation.reason)
                continue
            }

            when (cmd.action) {
                "ISSUE_NOTICE" -> {
                    store.restrictionState = "Notice"
                    store.restrictionReason = cmd.reason
                }
                "PARTIAL_RESTRICT" -> {
                    dpc.suspendApprovedApps(cmd.suspendedPackages, cmd.essentialPackages)
                    store.restrictionState = "Partial Restricted"
                    store.restrictionReason = cmd.reason
                }
                "FULL_RESTRICT" -> {
                    store.restrictionState = "Full Restricted"
                    store.restrictionReason = cmd.reason
                    dpc.enterFullRestrictionMode(cmd.essentialPackages)
                }
                "RESTORE_ACCESS" -> {
                    dpc.restoreNormalAccess(cmd.suspendedPackages)
                    store.restrictionState = "Active"
                    store.restrictionReason = ""
                }
                "CLOSE_LOAN" -> {
                    dpc.offboardLoanClosure(cmd.suspendedPackages)
                    store.restrictionState = "Closed"
                    store.restrictionReason = ""
                }
            }

            store.appliedPolicyVersion = cmd.policyVersion
            store.markCommandExecuted(cmd.commandId)
            api.acknowledgeCommand(
                commandId = cmd.commandId,
                outcome = "Applied",
                resultCode = "OK",
                details = "Executed ${cmd.action} on ${android.os.Build.MODEL}",
            )
        }
        return Result.success()
    }

    companion object {
        private const val WORK_NAME = "phonefin_dpc_poll"

        fun schedulePeriodic(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<CommandPollingWorker>(15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                req,
            )
        }
    }
}
