package ir.pulse.app.notify

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import ir.pulse.app.MainActivity
import ir.pulse.app.R
import ir.pulse.app.data.model.CategoryEntity
import ir.pulse.app.data.model.TransactionDirection
import ir.pulse.app.data.parser.ParsedTransaction
import ir.pulse.app.data.preferences.PulseSettings
import ir.pulse.app.util.MoneyFormatter

class PulseNotificationHelper(private val context: Context) {

    fun ensureChannel() {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            context.getString(R.string.notification_channel_name),
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = context.getString(R.string.notification_channel_description)
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    fun showTransactionNotification(
        transactionId: Long,
        transaction: ParsedTransaction,
        categories: List<CategoryEntity>,
        settings: PulseSettings
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        ensureChannel()

        val amountFormatted = MoneyFormatter.format(
            amountRial = transaction.amountRial,
            unit = settings.displayUnit,
            context = context
        )
        val signPrefix = if (transaction.direction == TransactionDirection.CREDIT) "+" else "-"
        val title = "$signPrefix$amountFormatted"
        val body = "${transaction.bankName} · ${transaction.merchantLabel}"

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_OPEN_TRANSACTION_ID, transactionId)
        }
        val contentPendingIntent = PendingIntent.getActivity(
            context,
            transactionId.toInt(),
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(contentPendingIntent)

        if (settings.notificationCategoryButtons) {
            // Android compact notifications display up to 3 action buttons.
            val quickCategories = categories
                .filter { category -> category.id in QUICK_CATEGORY_IDS }
                .take(MAX_COMPACT_ACTIONS)

            quickCategories.forEachIndexed { index, category ->
                val actionIntent = Intent(context, CategoryActionReceiver::class.java).apply {
                    action = ACTION_SET_CATEGORY
                    putExtra(EXTRA_TRANSACTION_ID, transactionId)
                    putExtra(EXTRA_CATEGORY_ID, category.id)
                    putExtra(EXTRA_NOTIFICATION_ID, transactionId.toInt())
                }
                val actionPendingIntent = PendingIntent.getBroadcast(
                    context,
                    (transactionId * 10L + index).toInt(),
                    actionIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                builder.addAction(0, category.name, actionPendingIntent)
            }
        }

        NotificationManagerCompat.from(context).notify(transactionId.toInt(), builder.build())
    }

    fun dismiss(notificationId: Int) {
        NotificationManagerCompat.from(context).cancel(notificationId)
    }

    companion object {
        const val CHANNEL_ID = "pulse_transactions"
        const val ACTION_SET_CATEGORY = "ir.pulse.app.ACTION_SET_CATEGORY"
        const val EXTRA_TRANSACTION_ID = "extra_transaction_id"
        const val EXTRA_CATEGORY_ID = "extra_category_id"
        const val EXTRA_NOTIFICATION_ID = "extra_notification_id"
        const val EXTRA_OPEN_TRANSACTION_ID = "extra_open_transaction_id"
        private const val MAX_COMPACT_ACTIONS = 3
        private val QUICK_CATEGORY_IDS = setOf(1L, 2L, 3L)
    }
}
