package ir.pulse.app.data.parser

import ir.pulse.app.data.model.TransactionDirection

data class RawSmsMessage(
    val sender: String,
    val body: String,
    val timestampMillis: Long
)

data class ParsedTransaction(
    val amountRial: Long,
    val direction: TransactionDirection,
    val balanceRial: Long?,
    val bankName: String,
    val accountMask: String,
    val merchantLabel: String,
    val sender: String,
    val timestampMillis: Long,
    val senderVerified: Boolean
)

sealed interface ParseResult {
    data class Parsed(val transaction: ParsedTransaction) : ParseResult
    data class Ignored(val reason: String) : ParseResult
}

/**
 * Swappable contract wrapping the underlying Iranian bank SMS parser.
 * Replace the binding in AppContainer to plug in a different implementation
 * (for example, the upstream Abolfazlrwm/bank-sms-ir Kotlin module).
 */
interface TransactionParser {
    fun parse(message: RawSmsMessage): ParseResult
}
