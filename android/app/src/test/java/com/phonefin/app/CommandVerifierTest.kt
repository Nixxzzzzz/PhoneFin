package com.phonefin.app

import com.phonefin.app.network.CommandValidationResult
import com.phonefin.app.network.CommandVerifier
import com.phonefin.app.network.RemoteDeviceCommand
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

class CommandVerifierTest {
    private fun sampleCommand(
        deviceId: String = "DEV-1001",
        expiresAt: Instant = Instant.now().plusSeconds(3600),
        signature: String = "valid-hmac-sig",
    ) = RemoteDeviceCommand(
        commandId = "CMD-001",
        deviceId = deviceId,
        action = "PARTIAL_RESTRICT",
        policyVersion = "v1.0",
        idempotencyKey = "idem-1",
        expiresAtIso = expiresAt.toString(),
        signature = signature,
        reason = "Overdue test",
        suspendedPackages = listOf("com.instagram.android"),
        essentialPackages = listOf("com.android.dialer"),
    )

    @Test
    fun `valid command passes verification`() {
        val res = CommandVerifier.validate(
            cmd = sampleCommand(),
            expectedDeviceId = "DEV-1001",
            alreadyExecuted = false,
        )
        assertTrue(res is CommandValidationResult.Valid)
    }

    @Test
    fun `expired command is rejected`() {
        val res = CommandVerifier.validate(
            cmd = sampleCommand(expiresAt = Instant.now().minusSeconds(60)),
            expectedDeviceId = "DEV-1001",
            alreadyExecuted = false,
        )
        assertTrue(res is CommandValidationResult.Rejected && res.code == "COMMAND_EXPIRED")
    }

    @Test
    fun `replayed command is rejected`() {
        val res = CommandVerifier.validate(
            cmd = sampleCommand(),
            expectedDeviceId = "DEV-1001",
            alreadyExecuted = true,
        )
        assertTrue(res is CommandValidationResult.Rejected && res.code == "REPLAY_REJECTED")
    }

    @Test
    fun `wrong device command is rejected`() {
        val res = CommandVerifier.validate(
            cmd = sampleCommand(deviceId = "DEV-OTHER"),
            expectedDeviceId = "DEV-1001",
            alreadyExecuted = false,
        )
        assertTrue(res is CommandValidationResult.Rejected && res.code == "DEVICE_MISMATCH")
    }
}
