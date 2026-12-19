package com.phonefin.app.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.phonefin.app.BuildConfig
import com.phonefin.app.dpc.CommandPollingWorker
import com.phonefin.app.dpc.DpcPolicyManager
import com.phonefin.app.network.DeviceCredentialStore
import com.phonefin.app.network.PhoneFinApiClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val store = DeviceCredentialStore(this)
        val dpc = DpcPolicyManager(this)
        val initialToken = intent?.getStringExtra("provisioning_enrollment_token") ?: ""

        if (store.isEnrolled()) {
            CommandPollingWorker.schedulePeriodic(this)
        }

        setContent {
            MaterialTheme {
                PhoneFinCustomerAppRoot(
                    store = store,
                    isDeviceOwner = dpc.isDeviceOwner(),
                    initialEnrollmentToken = initialToken,
                    onTriggerSync = {
                        val req = OneTimeWorkRequestBuilder<CommandPollingWorker>().build()
                        WorkManager.getInstance(this).enqueue(req)
                    },
                    onOpenRestrictionPreview = {
                        startActivity(Intent(this, RestrictionActivity::class.java))
                    },
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PhoneFinCustomerAppRoot(
    store: DeviceCredentialStore,
    isDeviceOwner: Boolean,
    initialEnrollmentToken: String,
    onTriggerSync: () -> Unit,
    onOpenRestrictionPreview: () -> Unit,
) {
    var enrolled by remember { mutableStateOf(store.isEnrolled()) }
    var apiUrl by remember { mutableStateOf(store.apiBaseUrl) }
    var tokenInput by remember { mutableStateOf(initialEnrollmentToken) }
    var statusMessage by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("PhoneFin EMI & DPC", fontWeight = FontWeight.Bold) },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF1E3A8A),
                    titleContentColor = Color.White,
                ),
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Device Owner Status Banner
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = if (isDeviceOwner) Color(0xFFECFDF5) else Color(0xFFFFFBEB)
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Default.Shield,
                        contentDescription = null,
                        tint = if (isDeviceOwner) Color(0xFF059669) else Color(0xFFD97706),
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = if (isDeviceOwner) "Device Owner Active" else "Standard App Mode (Non-Device Owner)",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                        )
                        Text(
                            text = if (isDeviceOwner) {
                                "Provisioned via setup-time QR. Uninstall & Settings reset protections enabled."
                            } else {
                                "Privileged DPC controls require setup-time Device Owner provisioning."
                            },
                            fontSize = 11.sp,
                            color = Color(0xFF475569),
                        )
                    }
                }
            }

            if (!enrolled) {
                // Enrollment Screen
                Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text(
                            text = "Complete Device Enrollment",
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp,
                        )
                        Text(
                            text = "Enter the Backend API URL and single-use enrollment token generated by the Shop Portal.",
                            fontSize = 12.sp,
                            color = Color(0xFF64748B),
                        )
                        OutlinedTextField(
                            value = apiUrl,
                            onValueChange = { apiUrl = it },
                            label = { Text("Backend API URL") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        OutlinedTextField(
                            value = tokenInput,
                            onValueChange = { tokenInput = it },
                            label = { Text("Single-Use Enrollment Token") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                        )
                        if (statusMessage.isNotBlank()) {
                            Text(statusMessage, color = Color(0xFFDC2626), fontSize = 12.sp)
                        }
                        Button(
                            onClick = {
                                scope.launch {
                                    loading = true
                                    statusMessage = ""
                                    store.apiBaseUrl = apiUrl.trim()
                                    val api = PhoneFinApiClient(store)
                                    val result = withContext(Dispatchers.IO) {
                                        api.completeEnrollment(
                                            enrollmentToken = tokenInput.trim(),
                                            dpcVersion = BuildConfig.VERSION_NAME,
                                            isDeviceOwner = isDeviceOwner,
                                        )
                                    }
                                    loading = false
                                    result.onSuccess { json ->
                                        store.deviceId = json.getString("device_id")
                                        store.deviceToken = json.getString("device_token")
                                        store.emiAccountId = json.getString("emi_account_id")
                                        store.tenantId = json.getString("tenant_id")
                                        enrolled = true
                                        onTriggerSync()
                                    }.onFailure { err ->
                                        statusMessage = err.message ?: "Enrollment failed"
                                    }
                                }
                            },
                            enabled = !loading && tokenInput.isNotBlank(),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            Text(if (loading) "Enrolling..." else "Bind Device to EMI Account")
                        }
                    }
                }
            } else {
                // Enrolled Customer EMI Dashboard
                Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = Color(0xFF059669),
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                "Enrolled Device • ${store.deviceId}",
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp,
                            )
                        }
                        Text("EMI Account: ${store.emiAccountId ?: "N/A"}", fontSize = 13.sp)
                        Text("Restriction State: ${store.restrictionState}", fontSize = 13.sp)
                        Text("Policy Version: ${store.appliedPolicyVersion}", fontSize = 12.sp, color = Color(0xFF64748B))
                        Text("Last Check-in: ${store.lastSyncIso}", fontSize = 12.sp, color = Color(0xFF64748B))

                        Spacer(modifier = Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    onTriggerSync()
                                    statusMessage = "Background sync & command poll scheduled."
                                },
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Sync Now")
                            }
                            OutlinedButton(
                                onClick = onOpenRestrictionPreview,
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(Icons.Default.PhoneAndroid, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Lock UI")
                            }
                        }
                        if (statusMessage.isNotBlank()) {
                            Text(statusMessage, fontSize = 12.sp, color = Color(0xFF1E3A8A))
                        }
                    }
                }
            }
        }
    }
}
