package ir.pulse.app.notify

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import ir.pulse.app.PulseApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Handles one-tap category assignment from the transaction notification
 * and dismisses the notification immediately without launching the UI.
 */
class CategoryActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != PulseNotificationHelper.ACTION_SET_CATEGORY) return

        val transactionId = intent.getLongExtra(PulseNotificationHelper.EXTRA_TRANSACTION_ID, -1L)
        val categoryId = intent.getLongExtra(PulseNotificationHelper.EXTRA_CATEGORY_ID, -1L)
        val notificationId = intent.getIntExtra(
            PulseNotificationHelper.EXTRA_NOTIFICATION_ID,
            transactionId.toInt()
        )
        if (transactionId <= 0L || categoryId <= 0L) return

        val pendingResult = goAsync()
        val app = context.applicationContext as PulseApp

        actionScope.launch {
            try {
                app.container.repository.updateCategory(transactionId, categoryId)
                app.container.notificationHelper.dismiss(notificationId)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private companion object {
        val actionScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    }
}
