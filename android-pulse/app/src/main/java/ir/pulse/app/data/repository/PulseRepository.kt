package ir.pulse.app.data.repository

import ir.pulse.app.data.db.CategoryDao
import ir.pulse.app.data.db.IgnoredSmsDao
import ir.pulse.app.data.db.PulseDatabase
import ir.pulse.app.data.db.TransactionDao
import ir.pulse.app.data.model.CategoryEntity
import ir.pulse.app.data.model.IgnoredSmsEntity
import ir.pulse.app.data.model.TransactionEntity
import ir.pulse.app.data.model.TransactionWithCategory
import ir.pulse.app.data.parser.ParseResult
import ir.pulse.app.data.parser.ParsedTransaction
import ir.pulse.app.data.parser.RawSmsMessage
import ir.pulse.app.data.parser.Sha256
import ir.pulse.app.data.parser.TransactionParser
import ir.pulse.app.sms.Deduplicator
import kotlinx.coroutines.flow.Flow

sealed interface IngestOutcome {
    data class Stored(val transactionId: Long, val parsed: ParsedTransaction) : IngestOutcome
    data class Duplicate(val rawSmsHash: String) : IngestOutcome
    data class Ignored(val reason: String) : IngestOutcome
}

class PulseRepository(
    private val transactionDao: TransactionDao,
    private val categoryDao: CategoryDao,
    private val ignoredSmsDao: IgnoredSmsDao,
    private val parser: TransactionParser,
    private val deduplicator: Deduplicator
) {
    val transactions: Flow<List<TransactionWithCategory>> =
        transactionDao.observeAllWithCategory()

    val categories: Flow<List<CategoryEntity>> =
        categoryDao.observeAll()

    val ignoredCount: Flow<Int> =
        ignoredSmsDao.observeCount()

    fun observeTransaction(id: Long): Flow<TransactionWithCategory?> =
        transactionDao.observeById(id)

    suspend fun getCategories(): List<CategoryEntity> =
        categoryDao.getAll().ifEmpty {
            categoryDao.insertAll(PulseDatabase.DEFAULT_CATEGORIES)
            PulseDatabase.DEFAULT_CATEGORIES
        }

    suspend fun getAllTransactionsSnapshot(): List<TransactionWithCategory> =
        transactionDao.getAllWithCategory()

    suspend fun ingestSms(raw: RawSmsMessage): IngestOutcome {
        val normalizedBody = raw.body.trim()
        val bodyHash = Sha256.hash("${raw.sender.trim()}|$normalizedBody")

        return when (val result = parser.parse(raw)) {
            is ParseResult.Ignored -> {
                ignoredSmsDao.insert(
                    IgnoredSmsEntity(
                        sender = raw.sender.trim(),
                        bodyHash = bodyHash,
                        reason = result.reason,
                        timestamp = raw.timestampMillis
                    )
                )
                IngestOutcome.Ignored(result.reason)
            }

            is ParseResult.Parsed -> {
                val tx = result.transaction
                if (deduplicator.isDuplicate(tx, bodyHash, transactionDao)) {
                    IngestOutcome.Duplicate(bodyHash)
                } else {
                    val entity = TransactionEntity(
                        amountRial = tx.amountRial,
                        direction = tx.direction,
                        balanceRial = tx.balanceRial,
                        bankName = tx.bankName,
                        accountMask = tx.accountMask,
                        merchantLabel = tx.merchantLabel,
                        sender = tx.sender,
                        timestamp = tx.timestampMillis,
                        categoryId = PulseDatabase.DEFAULT_CATEGORY_OTHER_ID,
                        rawSmsHash = bodyHash,
                        rawSmsBody = normalizedBody
                    )
                    val insertedId = transactionDao.insert(entity)
                    if (insertedId <= 0L) {
                        IngestOutcome.Duplicate(bodyHash)
                    } else {
                        IngestOutcome.Stored(insertedId, tx)
                    }
                }
            }
        }
    }

    suspend fun ingestBatch(messages: List<RawSmsMessage>): Pair<Int, Int> {
        val toInsert = mutableListOf<TransactionEntity>()
        val ignoredToInsert = mutableListOf<IgnoredSmsEntity>()
        val seenHashesInBatch = mutableSetOf<String>()

        for (raw in messages) {
            val normalizedBody = raw.body.trim()
            val bodyHash = Sha256.hash("${raw.sender.trim()}|$normalizedBody")
            if (!seenHashesInBatch.add(bodyHash)) continue

            when (val result = parser.parse(raw)) {
                is ParseResult.Ignored -> {
                    ignoredToInsert.add(
                        IgnoredSmsEntity(
                            sender = raw.sender.trim(),
                            bodyHash = bodyHash,
                            reason = result.reason,
                            timestamp = raw.timestampMillis
                        )
                    )
                }

                is ParseResult.Parsed -> {
                    val tx = result.transaction
                    val duplicateInBatch = toInsert.any { existing ->
                        deduplicator.isWithinWindow(existing, tx)
                    }
                    if (!duplicateInBatch && !deduplicator.isDuplicate(tx, bodyHash, transactionDao)) {
                        toInsert.add(
                            TransactionEntity(
                                amountRial = tx.amountRial,
                                direction = tx.direction,
                                balanceRial = tx.balanceRial,
                                bankName = tx.bankName,
                                accountMask = tx.accountMask,
                                merchantLabel = tx.merchantLabel,
                                sender = tx.sender,
                                timestamp = tx.timestampMillis,
                                categoryId = PulseDatabase.DEFAULT_CATEGORY_OTHER_ID,
                                rawSmsHash = bodyHash,
                                rawSmsBody = normalizedBody
                            )
                        )
                    }
                }
            }
        }

        val insertedIds = if (toInsert.isNotEmpty()) {
            transactionDao.insertAll(toInsert)
        } else {
            emptyList()
        }
        if (ignoredToInsert.isNotEmpty()) {
            ignoredSmsDao.insertAll(ignoredToInsert)
        }

        return insertedIds.count { it > 0L } to ignoredToInsert.size
    }

    suspend fun updateCategory(transactionId: Long, categoryId: Long) {
        transactionDao.updateCategory(transactionId, categoryId)
    }

    suspend fun deleteTransaction(transactionId: Long) {
        transactionDao.deleteById(transactionId)
    }

    suspend fun clearAllData() {
        transactionDao.clearAll()
        ignoredSmsDao.clearAll()
        categoryDao.insertAll(PulseDatabase.DEFAULT_CATEGORIES)
    }
}
