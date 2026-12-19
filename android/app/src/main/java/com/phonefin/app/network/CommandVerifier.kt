package com.phonefin.app.network

import java.time.Instant

data class RemoteDeviceCommand(
    val commandId: String,
    val deviceId: String,
    val action: String,
    val policyVersion: String,
    val idempotencyKey: String,
    val expiresAtIso: String,
    val signature: String,
    val reason: String,
    val suspendedPackages: List<String>,
    val essentialPackages: List<String>,
)

sealed class CommandValidationResult {
    data object Valid : CommandValidationResult()
    data class Rejected(val code: String, val reason: String) : CommandValidationResult()
}

object CommandVerifier {
    /**
     * Validates target device binding, non-empty signature, expiry, and replay protection (AT-015).
     */
    fun validate(
        cmd: RemoteDeviceCommand,
        expectedDeviceId: String,
        alreadyExecuted: Boolean,
        now: Instant = Instant.now(),
    ): CommandValidationResult {
        if (cmd.deviceId != expectedDeviceId) {
            return CommandValidationResult.Rejected("DEVICE_MISMATCH", "Command bound to another device")
        }
        if (cmd.signature.isBlank()) {
            return CommandValidationResult.Rejected("MISSING_SIGNATURE", "Command signature missing")
        }
        if (alreadyExecuted) {
            return CommandValidationResult.Rejected("REPLAY_REJECTED", "Command already executed")
        }
        val expiresAt = runCatching { Instant.parse(cmd.expiresAtIso) }.getOrNull()
            ?: return CommandValidationResult.Rejected("INVALID_EXPIRY", "Invalid expires_at timestamp")
        if (expiresAt.isBefore(now)) {
            return CommandValidationResult.Rejected("COMMAND_EXPIRED", "Command expired before execution")
        }
        return CommandValidationResult.Valid
    }
}
