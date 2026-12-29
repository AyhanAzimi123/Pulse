package ir.pulse.app.util

import android.content.Context
import ir.pulse.app.data.model.TransactionWithCategory
import java.io.File
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

data class CsvExportResult(
    val file: File,
    val rowCount: Int
)

/**
 * Exports all stored transactions to a UTF-8 CSV file in the app-specific
 * external files directory without requesting storage permissions or auto-sharing.
 */
object CsvExporter {

    private val ISO_FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE_TIME

    fun export(
        context: Context,
        items: List<TransactionWithCategory>
    ): CsvExportResult {
        val dir = context.getExternalFilesDir("exports") ?: File(context.filesDir, "exports")
        if (!dir.exists()) {
            dir.mkdirs()
        }

        val timestamp = Instant.now()
            .atZone(ZoneId.systemDefault())
            .format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss", Locale.US))
        val targetFile = File(dir, "pulse_transactions_$timestamp.csv")

        val content = buildString {
            // UTF-8 BOM improves Persian rendering in spreadsheet editors.
            append('\uFEFF')
            appendLine(
                "id,timestamp_iso,jalali_date,direction,amount_rial,balance_rial,bank_name,account_mask,merchant,category,sender,raw_sms_hash"
            )
            for (row in items) {
                val tx = row.transaction
                val iso = Instant.ofEpochMilli(tx.timestamp)
                    .atZone(ZoneId.systemDefault())
                    .format(ISO_FORMATTER)
                val jalali = JalaliDate.fromEpochMillis(tx.timestamp).let {
                    "${it.year}-${it.month.toString().padStart(2, '0')}-${it.day.toString().padStart(2, '0')}"
                }
                append(tx.id).append(',')
                append(escape(iso)).append(',')
                append(escape(jalali)).append(',')
                append(escape(tx.direction.name)).append(',')
                append(tx.amountRial).append(',')
                append(tx.balanceRial?.toString().orEmpty()).append(',')
                append(escape(tx.bankName)).append(',')
                append(escape(tx.accountMask)).append(',')
                append(escape(tx.merchantLabel)).append(',')
                append(escape(row.category.name)).append(',')
                append(escape(tx.sender)).append(',')
                append(escape(tx.rawSmsHash))
                append('\n')
            }
        }

        targetFile.writeText(content, Charsets.UTF_8)
        return CsvExportResult(file = targetFile, rowCount = items.size)
    }

    private fun escape(value: String): String {
        val needsQuotes = value.contains(',') || value.contains('"') || value.contains('\n') || value.contains('\r')
        if (!needsQuotes) return value
        return "\"${value.replace("\"", "\"\"")}\""
    }
}
