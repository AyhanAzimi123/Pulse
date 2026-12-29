package ir.pulse.app.sms

import ir.pulse.app.data.db.TransactionDao
import ir.pulse.app.data.model.TransactionEntity
import ir.pulse.app.data.parser.ParsedTransaction
import kotlin.math.abs

/**
 * Deduplicates transactions matching (sender + amountRial + direction) within a
 * configurable timestamp window, plus exact SHA-256 body hash uniqueness.
 */
class Deduplicator(
    private val windowMillis: Long = DEFAULT_WINDOW_MILLIS
) {
    suspend fun isDuplicate(
        candidate: ParsedTransaction,
        rawSmsHash: String,
        dao: TransactionDao
    ): Boolean {
        if (dao.existsByHash(rawSmsHash)) return true
        val minTs = candidate.timestampMillis - windowMillis
        val maxTs = candidate.timestampMillis + windowMillis
        return dao.countNearbyDuplicates(
            sender = candidate.sender,
            amountRial = candidate.amountRial,
            direction = candidate.direction,
            minTimestamp = minTs,
            maxTimestamp = maxTs
        ) > 0
    }

    fun isWithinWindow(existing: TransactionEntity, candidate: ParsedTransaction): Boolean {
        return existing.sender == candidate.sender &&
            existing.amountRial == candidate.amountRial &&
            existing.direction == candidate.direction &&
            abs(existing.timestamp - candidate.timestampMillis) <= windowMillis
    }

    companion object {
        const val DEFAULT_WINDOW_MILLIS: Long = 120_000L // 2 minutes
    }
}
