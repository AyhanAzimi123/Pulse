package ir.pulse.app

import android.content.Context
import ir.pulse.app.data.db.PulseDatabase
import ir.pulse.app.data.parser.BankSmsParser
import ir.pulse.app.data.parser.TransactionParser
import ir.pulse.app.data.preferences.PulsePreferences
import ir.pulse.app.data.repository.PulseRepository
import ir.pulse.app.notify.PulseNotificationHelper
import ir.pulse.app.sms.Deduplicator
import ir.pulse.app.sms.InboxScanner

/**
 * Manual dependency wiring container. No DI framework is used.
 * To swap the SMS parser implementation, change the parser property below.
 */
class AppContainer(context: Context) {

    private val appContext = context.applicationContext

    val database: PulseDatabase by lazy {
        PulseDatabase.build(appContext)
    }

    val preferences: PulsePreferences by lazy {
        PulsePreferences(appContext)
    }

    val parser: TransactionParser by lazy {
        BankSmsParser()
    }

    val deduplicator: Deduplicator by lazy {
        Deduplicator()
    }

    val repository: PulseRepository by lazy {
        PulseRepository(
            transactionDao = database.transactionDao(),
            categoryDao = database.categoryDao(),
            ignoredSmsDao = database.ignoredSmsDao(),
            parser = parser,
            deduplicator = deduplicator
        )
    }

    val inboxScanner: InboxScanner by lazy {
        InboxScanner(
            contentResolver = appContext.contentResolver,
            repository = repository
        )
    }

    val notificationHelper: PulseNotificationHelper by lazy {
        PulseNotificationHelper(appContext).also { it.ensureChannel() }
    }
}
