package ir.pulse.app.data.parser

import ir.pulse.app.data.model.TransactionDirection

/**
 * Self-contained offline Iranian bank SMS parser matching the bank-sms-ir
 * specification: normalizes Persian/Arabic digits, enforces strict sender
 * verification, extracts amount/direction/balance/account mask/bank label,
 * and never throws on malformed bodies.
 */
object BankSmsIrAdapter {

    data class BankRule(
        val bankName: String,
        val senderPatterns: List<Regex>,
        val bodyAliases: List<String>
    )

    data class RawBankParse(
        val amountRial: Long,
        val direction: TransactionDirection,
        val balanceRial: Long?,
        val bankName: String,
        val accountMask: String,
        val merchantLabel: String,
        val senderVerified: Boolean
    )

    private val BANK_RULES = listOf(
        BankRule(
            bankName = "ملت",
            senderPatterns = listOf(Regex("""^(\+?98)?98\d{10}$"""), Regex("""^1000\d{2,10}$"""), Regex("""^2000\d{2,10}$"""), Regex("""(?i)mellat"""), Regex("""^100001556$"""), Regex("""^200033$""")),
            bodyAliases = listOf("بانک ملت", "ملت", "mellat", "بهپرداخت")
        ),
        BankRule(
            bankName = "ملی",
            senderPatterns = listOf(Regex("""^7007\d{2,8}$"""), Regex("""^98700\d+$"""), Regex("""(?i)bmi|melli"""), Regex("""^09602$""")),
            bodyAliases = listOf("بانک ملی", "ملی", "بام", "bmi")
        ),
        BankRule(
            bankName = "صادرات",
            senderPatterns = listOf(Regex("""^3000\d{2,10}$"""), Regex("""(?i)bsi|saderat"""), Regex("""^983000\d+$""")),
            bodyAliases = listOf("بانک صادرات", "صادرات", "سپهر", "bsi")
        ),
        BankRule(
            bankName = "سپه",
            senderPatterns = listOf(Regex("""^5000\d{2,10}$"""), Regex("""(?i)sepah"""), Regex("""^985000\d+$""")),
            bodyAliases = listOf("بانک سپه", "سپه", "sepah")
        ),
        BankRule(
            bankName = "تجارت",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""^982000\d+$"""), Regex("""(?i)tejarat""")),
            bodyAliases = listOf("بانک تجارت", "تجارت", "tejarat")
        ),
        BankRule(
            bankName = "پاسارگاد",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)bpi|pasargad"""), Regex("""^200080$""")),
            bodyAliases = listOf("بانک پاسارگاد", "پاسارگاد", "ویپاد", "bpi")
        ),
        BankRule(
            bankName = "سامان",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)saman|sb24|blubank"""), Regex("""^9820001$""")),
            bodyAliases = listOf("بانک سامان", "سامان", "بلو", "sb24")
        ),
        BankRule(
            bankName = "بلوبانک",
            senderPatterns = listOf(Regex("""(?i)blubank|blu"""), Regex("""^9821\d{8}$"""), Regex("""^1000\d{2,10}$"""), Regex("""^2000\d{2,10}$""")),
            bodyAliases = listOf("بلوبانک", "بلو", "blubank", "blu")
        ),
        BankRule(
            bankName = "پارسیان",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)parsian"""), Regex("""^982000\d+$""")),
            bodyAliases = listOf("بانک پارسیان", "پارسیان", "parsian")
        ),
        BankRule(
            bankName = "کشاورزی",
            senderPatterns = listOf(Regex("""^3000\d{2,10}$"""), Regex("""(?i)bki|keshavarzi""")),
            bodyAliases = listOf("بانک کشاورزی", "کشاورزی", "bki")
        ),
        BankRule(
            bankName = "مسکن",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)maskan""")),
            bodyAliases = listOf("بانک مسکن", "مسکن", "maskan")
        ),
        BankRule(
            bankName = "رفاه",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)refah""")),
            bodyAliases = listOf("بانک رفاه", "رفاه", "refah")
        ),
        BankRule(
            bankName = "شهر",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)shahr""")),
            bodyAliases = listOf("بانک شهر", "شهر", "shahr")
        ),
        BankRule(
            bankName = "آینده",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)ayandeh""")),
            bodyAliases = listOf("بانک آینده", "آینده", "ayandeh")
        ),
        BankRule(
            bankName = "رسالت",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)resalat""")),
            bodyAliases = listOf("رسالت", "بانک رسالت")
        ),
        BankRule(
            bankName = "مهر ایران",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)mehriran|qmb""")),
            bodyAliases = listOf("مهر ایران", "قرض الحسنه مهر")
        ),
        BankRule(
            bankName = "سینا",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)sina""")),
            bodyAliases = listOf("بانک سینا", "سینا")
        ),
        BankRule(
            bankName = "کارآفرین",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)karafarin""")),
            bodyAliases = listOf("کارآفرین", "بانک کارآفرین")
        ),
        BankRule(
            bankName = "گردشگری",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)tourism""")),
            bodyAliases = listOf("گردشگری", "بانک گردشگری")
        ),
        BankRule(
            bankName = "اقتصاد نوین",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)enbank""")),
            bodyAliases = listOf("اقتصاد نوین", "enbank")
        ),
        BankRule(
            bankName = "ایران زمین",
            senderPatterns = listOf(Regex("""^2000\d{2,10}$"""), Regex("""(?i)izbank""")),
            bodyAliases = listOf("ایران زمین")
        ),
        BankRule(
            bankName = "دی",
            senderPatterns = listOf(Regex("""^1000\d{2,10}$"""), Regex("""(?i)daybank""")),
            bodyAliases = listOf("بانک دی")
        )
    )

    private val OFFICIAL_SHORTCODE_REGEX = Regex(
        """^(\+?98)?(1000|2000|3000|5000|7007|9000)\d{1,12}$"""
    )

    private val KNOWN_ALPHA_SENDER_REGEX = Regex(
        """(?i)^(blubank|mellat|bmi|bsi|sepah|tejarat|bpi|sb24|parsian|bki|maskan|refah|shahr|ayandeh|resalat|qmb|sina|enbank|izbank|daybank|bank\s*\w*)$"""
    )

    private val MOBILE_NUMBER_REGEX = Regex("""^(\+?98|0)?9\d{9}$""")

    private val CREDIT_KEYWORDS = listOf(
        "واریز",
        "بستانکار",
        "دریافت",
        "برگشت خرید",
        "اصلاحیه واریز",
        "انتقال به",
        "سود سپرده",
        "به حساب شما نشست",
        "deposit",
        "+"
    )

    private val DEBIT_KEYWORDS = listOf(
        "برداشت",
        "بدهکار",
        "خرید",
        "پرداخت",
        "انتقال از",
        "کارمزد",
        "قسط",
        "کارت به کارت",
        "پایا",
        "ساتنا",
        "withdrawal",
        "purchase",
        "-"
    )

    private val LABELED_AMOUNT_REGEX = Regex(
        """(?:مبلغ|برداشت|واریز|خرید|پرداخت)\s*[:=\-]?\s*([+\-]?[0-9][0-9,\s،]*)(?:\s*(ریال|تومان))?"""
    )

    private val SIGNED_AMOUNT_REGEX = Regex(
        """([+\-]\s*[0-9][0-9,،]{2,})(?:\s*(ریال|تومان))?"""
    )

    private val GENERIC_CURRENCY_AMOUNT_REGEX = Regex(
        """([0-9][0-9,،]{2,})\s*(ریال|تومان)"""
    )

    private val BALANCE_REGEX = Regex(
        """(?:مانده|موجودی(?:\s+جدید|\s+قابل\s+برداشت)?)\s*[:=\-]?\s*([0-9][0-9,،]*)(?:\s*(ریال|تومان))?"""
    )

    private val ACCOUNT_MASK_REGEX = Regex(
        """(?:حساب|کارت|سپرده|شبا)?\s*[:\-]?\s*([0-9]{2,6}[\*xX\.]{2,8}[0-9]{2,6}|IR[0-9]{2}[\*0-9]{6,22}|\*{2,4}[0-9]{4}|[0-9]{4}\.\.[0-9]{4})"""
    )

    private val MERCHANT_REGEX = Regex(
        """(?:پذیرنده|فروشگاه|بابت|شرح|از|به)\s*[:\-]\s*([^\n\r,،]{2,40})"""
    )

    fun normalizeText(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            sb.append(
                when (ch) {
                    '۰', '٠' -> '0'
                    '۱', '١' -> '1'
                    '۲', '٢' -> '2'
                    '۳', '٣' -> '3'
                    '۴', '٤' -> '4'
                    '۵', '٥' -> '5'
                    '۶', '٦' -> '6'
                    '۷', '٧' -> '7'
                    '۸', '٨' -> '8'
                    '۹', '٩' -> '9'
                    'ي' -> 'ی'
                    'ك' -> 'ک'
                    '٬' -> ','
                    else -> ch
                }
            )
        }
        return sb.toString().trim()
    }

    fun verifySender(sender: String): Boolean {
        val clean = normalizeText(sender).replace(" ", "")
        if (clean.isEmpty()) return false
        if (MOBILE_NUMBER_REGEX.matches(clean)) return false
        return OFFICIAL_SHORTCODE_REGEX.matches(clean) || KNOWN_ALPHA_SENDER_REGEX.matches(clean)
    }

    fun parse(sender: String, rawBody: String): RawBankParse? {
        val cleanSender = normalizeText(sender).replace(" ", "")
        val body = normalizeText(rawBody)
        if (body.isEmpty()) return null

        val senderVerified = verifySender(cleanSender)
        val bankName = detectBankName(cleanSender, body) ?: if (senderVerified) "بانک" else return null

        val direction = detectDirection(body) ?: return null
        val amountRial = extractAmountRial(body) ?: return null
        if (amountRial <= 0L) return null

        val balanceRial = extractBalanceRial(body)
        val accountMask = extractAccountMask(body)
        val merchantLabel = extractMerchantLabel(body, bankName, direction)

        return RawBankParse(
            amountRial = amountRial,
            direction = direction,
            balanceRial = balanceRial,
            bankName = bankName,
            accountMask = accountMask,
            merchantLabel = merchantLabel,
            senderVerified = senderVerified
        )
    }

    private fun detectBankName(sender: String, body: String): String? {
        val lowerBody = body.lowercase()
        for (rule in BANK_RULES) {
            if (rule.bodyAliases.any { alias -> lowerBody.contains(alias.lowercase()) }) {
                return rule.bankName
            }
        }
        for (rule in BANK_RULES) {
            if (rule.senderPatterns.any { pattern -> pattern.containsMatchIn(sender) }) {
                return rule.bankName
            }
        }
        return null
    }

    private fun detectDirection(body: String): TransactionDirection? {
        val firstLine = body.lineSequence().firstOrNull().orEmpty()
        val lowerFirst = firstLine.lowercase()
        val lowerBody = body.lowercase()

        if (SIGNED_AMOUNT_REGEX.find(body)?.groupValues?.getOrNull(1)?.trim()?.startsWith("+") == true) {
            return TransactionDirection.CREDIT
        }
        if (SIGNED_AMOUNT_REGEX.find(body)?.groupValues?.getOrNull(1)?.trim()?.startsWith("-") == true) {
            return TransactionDirection.DEBIT
        }

        val firstDebit = DEBIT_KEYWORDS.any { it != "-" && lowerFirst.contains(it) }
        val firstCredit = CREDIT_KEYWORDS.any { it != "+" && lowerFirst.contains(it) }
        if (firstCredit && !firstDebit) return TransactionDirection.CREDIT
        if (firstDebit && !firstCredit) return TransactionDirection.DEBIT

        val bodyDebit = DEBIT_KEYWORDS.any { it != "-" && lowerBody.contains(it) }
        val bodyCredit = CREDIT_KEYWORDS.any { it != "+" && lowerBody.contains(it) }
        if (bodyCredit && !bodyDebit) return TransactionDirection.CREDIT
        if (bodyDebit && !bodyCredit) return TransactionDirection.DEBIT

        if (lowerBody.contains("واریز") || lowerBody.contains("بستانکار")) return TransactionDirection.CREDIT
        if (lowerBody.contains("برداشت") || lowerBody.contains("خرید")) return TransactionDirection.DEBIT
        return null
    }

    private fun extractAmountRial(body: String): Long? {
        val labeled = LABELED_AMOUNT_REGEX.find(body)
        if (labeled != null) {
            return parseMoneyToRial(labeled.groupValues[1], labeled.groupValues.getOrNull(2))
        }

        val signed = SIGNED_AMOUNT_REGEX.find(body)
        if (signed != null) {
            return parseMoneyToRial(signed.groupValues[1], signed.groupValues.getOrNull(2))
        }

        val generic = GENERIC_CURRENCY_AMOUNT_REGEX.find(body)
        if (generic != null) {
            return parseMoneyToRial(generic.groupValues[1], generic.groupValues.getOrNull(2))
        }

        return null
    }

    private fun extractBalanceRial(body: String): Long? {
        val match = BALANCE_REGEX.find(body) ?: return null
        return parseMoneyToRial(match.groupValues[1], match.groupValues.getOrNull(2))
    }

    private fun parseMoneyToRial(rawDigits: String, unit: String?): Long? {
        val digitsOnly = rawDigits
            .replace(",", "")
            .replace("،", "")
            .replace(" ", "")
            .replace("+", "")
            .replace("-", "")
        val parsed = digitsOnly.toLongOrNull() ?: return null
        return if (unit?.contains("تومان") == true) parsed * 10L else parsed
    }

    private fun extractAccountMask(body: String): String {
        val match = ACCOUNT_MASK_REGEX.find(body)
        if (match != null) {
            return match.groupValues[1].trim()
        }
        val trailingAccount = Regex("""حساب\s*[:\-]?\s*([0-9]{4,16})""").find(body)
        if (trailingAccount != null) {
            val digits = trailingAccount.groupValues[1]
            return if (digits.length > 4) "****${digits.takeLast(4)}" else digits
        }
        return ""
    }

    private fun extractMerchantLabel(
        body: String,
        bankName: String,
        direction: TransactionDirection
    ): String {
        val match = MERCHANT_REGEX.find(body)
        val candidate = match?.groupValues?.getOrNull(1)
            ?.trim()
            ?.trimEnd('.', ':')
            .orEmpty()
        if (candidate.length >= 2 && !candidate.startsWith("حساب") && !candidate.startsWith("مانده")) {
            return candidate
        }
        return when (direction) {
            TransactionDirection.CREDIT -> "واریز به $bankName"
            TransactionDirection.DEBIT -> "برداشت از $bankName"
        }
    }
}
