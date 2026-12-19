package com.phonefin.app.network

import android.os.Build
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class PhoneFinApiClient(private val store: DeviceCredentialStore) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    fun completeEnrollment(
        enrollmentToken: String,
        dpcVersion: String,
        isDeviceOwner: Boolean,
    ): Result<JSONObject> = runCatching {
        val body = JSONObject().apply {
            put("enrollment_token", enrollmentToken)
            put("make", Build.MANUFACTURER)
            put("model", Build.MODEL)
            put("os_build", Build.DISPLAY)
            put("dpc_version", dpcVersion)
            put("is_device_owner", isDeviceOwner)
        }
        val req = Request.Builder()
            .url("${store.apiBaseUrl}/api/v1/devices/enrollment/complete")
            .post(body.toString().toRequestBody(jsonMedia))
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) error("Enrollment failed (${resp.code}): $raw")
            JSONObject(raw)
        }
    }

    fun sendHeartbeat(dpcVersion: String, isDeviceOwner: Boolean): Result<JSONObject> = runCatching {
        val deviceId = store.deviceId ?: error("Not enrolled")
        val deviceToken = store.deviceToken ?: error("Missing device token")
        val body = JSONObject().apply {
            put("dpc_version", dpcVersion)
            put("is_device_owner", isDeviceOwner)
            put("enrollment_state", "Active")
            put("applied_policy_version", store.appliedPolicyVersion)
            put("os_build", Build.DISPLAY)
        }
        val req = Request.Builder()
            .url("${store.apiBaseUrl}/api/v1/devices/$deviceId/heartbeat")
            .addHeader("X-Device-Id", deviceId)
            .addHeader("X-Device-Token", deviceToken)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) error("Heartbeat failed (${resp.code}): $raw")
            JSONObject(raw)
        }
    }

    fun fetchPendingCommands(): Result<List<RemoteDeviceCommand>> = runCatching {
        val deviceId = store.deviceId ?: error("Not enrolled")
        val deviceToken = store.deviceToken ?: error("Missing device token")
        val req = Request.Builder()
            .url("${store.apiBaseUrl}/api/v1/device-commands/pending")
            .addHeader("X-Device-Id", deviceId)
            .addHeader("X-Device-Token", deviceToken)
            .get()
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) error("Fetch commands failed (${resp.code}): $raw")
            val json = JSONObject(raw)
            val arr = json.optJSONArray("commands") ?: JSONArray()
            val out = mutableListOf<RemoteDeviceCommand>()
            for (i in 0 until arr.length()) {
                val item = arr.getJSONObject(i)
                val payload = item.optJSONObject("payload") ?: JSONObject()
                out.add(
                    RemoteDeviceCommand(
                        commandId = item.getString("command_id"),
                        deviceId = deviceId,
                        action = item.getString("action"),
                        policyVersion = item.getString("policy_version"),
                        idempotencyKey = item.getString("idempotency_key"),
                        expiresAtIso = item.getString("expires_at"),
                        signature = item.getString("signature"),
                        reason = payload.optString("reason", "EMI policy update"),
                        suspendedPackages = payload.optJSONArray("suspended_packages").toStringList(),
                        essentialPackages = payload.optJSONArray("essential_packages").toStringList(),
                    )
                )
            }
            out
        }
    }

    fun acknowledgeCommand(
        commandId: String,
        outcome: String,
        resultCode: String,
        details: String,
    ): Result<JSONObject> = runCatching {
        val deviceId = store.deviceId ?: error("Not enrolled")
        val deviceToken = store.deviceToken ?: error("Missing device token")
        val body = JSONObject().apply {
            put("outcome", outcome)
            put("result_code", resultCode)
            put("details", details)
        }
        val req = Request.Builder()
            .url("${store.apiBaseUrl}/api/v1/device-commands/$commandId/ack")
            .addHeader("X-Device-Id", deviceId)
            .addHeader("X-Device-Token", deviceToken)
            .post(body.toString().toRequestBody(jsonMedia))
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) error("Ack failed (${resp.code}): $raw")
            JSONObject(raw)
        }
    }

    private fun JSONArray?.toStringList(): List<String> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optString(it).takeIf { s -> s.isNotBlank() } }
    }
}
