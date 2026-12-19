package com.phonefin.app.ui

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.phonefin.app.dpc.DpcPolicyManager
import com.phonefin.app.network.DeviceCredentialStore

/**
 * Custom EMI Restriction Experience (SRS 9.2, 9.4, FR-026, FR-027, FR-038).
 * Runs in Android Lock Task Mode on supported Device Owner devices while keeping
 * emergency calling and essential services accessible.
 */
class RestrictionActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val store = DeviceCredentialStore(this)
        val dpc = DpcPolicyManager(this)
        if (dpc.isDeviceOwner()) {
            runCatching { startLockTask() }
        }

        setContent {
            MaterialTheme {
                RestrictionScreen(
                    shopName = store.shopDisplayName,
                    supportContact = store.shopSupportContact,
                    deviceId = store.deviceId ?: "Unbound",
                    emiAccountId = store.emiAccountId ?: "N/A",
                    outstandingAmount = store.outstandingAmount,
                    restrictionReason = store.restrictionReason.ifBlank {
                        "Overdue EMI installment pending verification"
                    },
                    lastUpdated = store.lastSyncIso,
                    isOffline = store.isOffline,
                    onEmergencyCall = {
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:112")))
                    },
                    onCallSupport = {
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:+912240001234")))
                    },
                    onExitIfCleared = {
                        if (store.restrictionState != "Full Restricted") {
                            runCatching { stopLockTask() }
                            finish()
                        }
                    },
                )
            }
        }
    }
}

@Composable
fun RestrictionScreen(
    shopName: String,
    supportContact: String,
    deviceId: String,
    emiAccountId: String,
    outstandingAmount: String,
    restrictionReason: String,
    lastUpdated: String,
    isOffline: Boolean,
    onEmergencyCall: () -> Unit,
    onCallSupport: () -> Unit,
    onExitIfCleared: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF0F172A),
        contentColor = Color.White,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Header
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Spacer(modifier = Modifier.height(12.dp))
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .background(Color(0x33E11D48), RoundedCornerShape(18.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Default.Lock,
                        contentDescription = "EMI Restriction",
                        tint = Color(0xFFFB7185),
                        modifier = Modifier.size(34.dp),
                    )
                }
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = "EMI Payment Overdue",
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                )
                Text(
                    text = "$shopName • $emiAccountId",
                    fontSize = 13.sp,
                    color = Color(0xFFCBD5E1),
                )
            }

            // Balance & Details Card
            Card(
                colors = CardDefaults.cardColors(containerColor = Color(0xFF1E293B)),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = "OUTSTANDING BALANCE",
                        fontSize = 11.sp,
                        color = Color(0xFF94A3B8),
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = outstandingAmount,
                        fontSize = 28.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "Reason: $restrictionReason",
                        fontSize = 13.sp,
                        color = Color(0xFFE2E8F0),
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Device Ref: $deviceId • Last Sync: $lastUpdated",
                        fontSize = 11.sp,
                        color = Color(0xFF94A3B8),
                    )

                    if (isOffline) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0x33F59E0B), RoundedCornerShape(10.dp))
                                .padding(10.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = Color(0xFFFBBF24),
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Device is offline. Connect to Wi-Fi or mobile data so verified payments can restore access.",
                                fontSize = 11.sp,
                                color = Color(0xFFFDE68A),
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Row(verticalAlignment = Alignment.Top) {
                        Icon(
                            imageVector = Icons.Default.Info,
                            contentDescription = null,
                            tint = Color(0xFF60A5FA),
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Pay directly at $shopName via Cash, UPI, or Bank Transfer. Access restores automatically after shop payment verification.",
                            fontSize = 12.sp,
                            color = Color(0xFFBFDBFE),
                        )
                    }
                }
            }

            // Essential Services & Support (FR-027, FR-038)
            Column(modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = onCallSupport,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF059669)),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                ) {
                    Icon(Icons.Default.Call, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Call Shop & Grievance Support", fontWeight = FontWeight.SemiBold)
                }

                Spacer(modifier = Modifier.height(10.dp))

                OutlinedButton(
                    onClick = onEmergencyCall,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    Text(
                        "Emergency SOS / Dialer (112)",
                        color = Color(0xFFFCA5A5),
                        fontWeight = FontWeight.SemiBold,
                    )
                }

                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Support: $supportContact\nEssential calls, SMS & SOS remain active. Personal data is never accessed.",
                    fontSize = 11.sp,
                    color = Color(0xFF94A3B8),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
