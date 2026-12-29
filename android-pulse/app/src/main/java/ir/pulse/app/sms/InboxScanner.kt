package ir.pulse.app.sms

import android.content.ContentResolver
import android.provider.Telephony
import ir.pulse.app.data.parser.RawSmsMessage
import ir.pulse.app.data.repository.PulseRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withContext

data class ScanProgress(
    val isScanning: Boolean = false,
    val processed: Int = 0,
    val total: Int = 0,
    val inserted: Int = 0,
    val errorRes: Int? = null
) {
    val fraction: Float
        get() = if (total <= 0) 0f else (processed.toFloat() / total.toFloat()).coerceIn(0f, 1f)
}

/**
 * Reads the device SMS inbox off the main thread in fixed-size batches,
 * deduplicates, and reports determinate progress without blocking the UI.
 */
class InboxScanner(
    private val contentResolver: ContentResolver,
    private val repository: PulseRepository,
    private val batchSize: Int = DEFAULT_BATCH_SIZE
) {
    private val scanMutex = Mutex()
    private val _progress = MutableStateFlow(ScanProgress())
    val progress: StateFlow<ScanProgress> = _progress.asStateFlow()

    suspend fun scanInbox(errorMessageRes: Int): ScanProgress = withContext(Dispatchers.IO) {
        if (!scanMutex.tryLock()) return@withContext _progress.value
        try {
            val projection = arrayOf(
                Telephony.Sms.Inbox.ADDRESS,
                Telephony.Sms.Inbox.BODY,
                Telephony.Sms.Inbox.DATE
            )

            contentResolver.query(
                Telephony.Sms.Inbox.CONTENT_URI,
                projection,
                null,
                null,
                "${Telephony.Sms.Inbox.DATE} ASC"
            )?.use { cursor ->
                val total = cursor.count
                _progress.value = ScanProgress(isScanning = true, processed = 0, total = total)

                val addressIdx = cursor.getColumnIndex(Telephony.Sms.Inbox.ADDRESS)
                val bodyIdx = cursor.getColumnIndex(Telephony.Sms.Inbox.BODY)
                val dateIdx = cursor.getColumnIndex(Telephony.Sms.Inbox.DATE)

                val batch = ArrayList<RawSmsMessage>(batchSize)
                var processed = 0
                var insertedTotal = 0

                while (cursor.moveToNext()) {
                    val sender = if (addressIdx >= 0) cursor.getString(addressIdx).orEmpty() else ""
                    val body = if (bodyIdx >= 0) cursor.getString(bodyIdx).orEmpty() else ""
                    val date = if (dateIdx >= 0) cursor.getLong(dateIdx) else System.currentTimeMillis()
                    batch.add(RawSmsMessage(sender = sender, body = body, timestampMillis = date))

                    if (batch.size >= batchSize) {
                        val (inserted, _) = repository.ingestBatch(batch)
                        insertedTotal += inserted
                        processed += batch.size
                        batch.clear()
                        _progress.value = ScanProgress(
                            isScanning = true,
                            processed = processed,
                            total = total,
                            inserted = insertedTotal
                        )
                    }
                }

                if (batch.isNotEmpty()) {
                    val (inserted, _) = repository.ingestBatch(batch)
                    insertedTotal += inserted
                    processed += batch.size
                    batch.clear()
                }

                val finished = ScanProgress(
                    isScanning = false,
                    processed = processed,
                    total = total,
                    inserted = insertedTotal
                )
                _progress.value = finished
                finished
            } ?: run {
                val failed = ScanProgress(isScanning = false, errorRes = errorMessageRes)
                _progress.value = failed
                failed
            }
        } catch (_: SecurityException) {
            val failed = ScanProgress(isScanning = false, errorRes = errorMessageRes)
            _progress.value = failed
            failed
        } finally {
            scanMutex.unlock()
        }
    }

    fun clearError() {
        if (_progress.value.errorRes != null) {
            _progress.value = _progress.value.copy(errorRes = null)
        }
    }

    companion object {
        const val DEFAULT_BATCH_SIZE = 100
    }
}
