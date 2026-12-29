package ir.pulse.app.data.parser

/**
 * Default TransactionParser implementation wrapping BankSmsIrAdapter.
 * Enforces OTP/marketing pre-filtering and strict sender verification:
 * unverified senders are discarded and returned as Ignored for local logging.
 */
class BankSmsParser : TransactionParser {

    override fun parse(message: RawSmsMessage): ParseResult {
        val normalizedBody = BankSmsIrAdapter.normalizeText(message.body)
        if (normalizedBody.isBlank()) {
            return ParseResult.Ignored(REASON_EMPTY_BODY)
        }

        val dropReason = SmsFilter.classifyForDrop(normalizedBody)
        if (dropReason != null) {
            return ParseResult.Ignored(dropReason)
        }

        val parsed = runCatching {
            BankSmsIrAdapter.parse(
                sender = message.sender,
                rawBody = normalizedBody
            )
        }.getOrElse {
            return ParseResult.Ignored(REASON_PARSE_ERROR)
        } ?: return ParseResult.Ignored(REASON_UNRECOGNIZED_FORMAT)

        if (!parsed.senderVerified) {
            return ParseResult.Ignored(REASON_UNVERIFIED_SENDER)
        }

        return ParseResult.Parsed(
            ParsedTransaction(
                amountRial = parsed.amountRial,
                direction = parsed.direction,
                balanceRial = parsed.balanceRial,
                bankName = parsed.bankName,
                accountMask = parsed.accountMask,
                merchantLabel = parsed.merchantLabel,
                sender = BankSmsIrAdapter.normalizeText(message.sender),
                timestampMillis = message.timestampMillis,
                senderVerified = true
            )
        )
    }

    companion object {
        const val REASON_EMPTY_BODY = "EMPTY_BODY"
        const val REASON_UNVERIFIED_SENDER = "UNVERIFIED_SENDER"
        const val REASON_UNRECOGNIZED_FORMAT = "UNRECOGNIZED_FORMAT"
        const val REASON_PARSE_ERROR = "PARSE_ERROR"
    }
}
