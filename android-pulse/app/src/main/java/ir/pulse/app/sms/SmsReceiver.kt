package ir.pulse.app.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import ir.pulse.app.PulseApp
import ir.pulse.app.data.parser.RawSmsMessage
import ir.pulse.app.data.repository.IngestOutcome
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Handles incoming SMS_RECEIVED broadcasts directly off the main thread using
 * goAsync(). Tolerates multi-part SMS, duplicate broadcasts, and out-of-order
 * delivery. Parser failures are recorded silently in ignored_sms.
 */
class SmsReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        if (messages.isNullOrEmpty()) return

        // Concatenate multipart SMS segments per originating address.
        val grouped = linkedMapOf<String, Pair<StringBuilder, Long>>()
        for (part in messages) {
            val sender = part.displayOriginatingAddress?.trim().orEmpty()
            val body = part.displayMessageBody.orEmpty()
            val timestamp = part.timestampMillis.takeIf { it > 0L } ?: System.currentTimeMillis()
            val entry = grouped.getOrPut(sender) { StringBuilder() to timestamp }
            entry.first.append(body)
        }

        val pendingResult = goAsync()
        val app = context.applicationContext as PulseApp
        val container = app.container

        receiverScope.launch {
            try {
                val categories = container.repository.getCategories()
                val settings = container.preferences.settings.value

                for ((sender, content) in grouped) {
                    val outcome = container.repository.ingestSms(
                        RawSmsMessage(
                            sender = sender,
                            body = content.first.toString(),
                            timestampMillis = content.second
                        )
                    )
                    if (outcome is IngestOutcome.Stored) {
                        container.notificationHelper.showTransactionNotification(
                            transactionId = outcome.transactionId,
                            transaction = outcome.parsed,
                            categories = categories,
                            settings = settings
                        )
                    }
                }
            } catch (_: Exception) {
                // Receiver must never crash the process on malformed SMS data.
            } finally {
                pendingResult.finish()
            }
        }
    }

    private companion object {
        val receiverScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    }
}
