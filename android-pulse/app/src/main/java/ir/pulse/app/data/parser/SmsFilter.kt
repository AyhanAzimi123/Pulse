package ir.pulse.app.data.parser

/**
 * Fast pre-parser filter that drops OTP, login code, and promotional SMS messages
 * before running bank pattern matching.
 */
object SmsFilter {

    private val OTP_KEYWORDS = listOf(
        "رمز دوم",
        "رمز پویا",
        "رمز یکبار مصرف",
        "رمز یک بار مصرف",
        "رمز عبور",
        "کد تایید",
        "کد ورود",
        "کد فعال سازی",
        "کد فعالسازی",
        "کد احراز",
        "پین کد",
        "otp",
        "cvv2",
        "one-time",
        "verification code"
    )

    private val MARKETING_KEYWORDS = listOf(
        "لغو11",
        "لغو 11",
        "لغو۱۱",
        "لغو ۱۱",
        "تبلیغ",
        "جشنواره",
        "قرعه کشی",
        "قرعه‌کشی",
        "تخفیف",
        "جایزه",
        "وام بدون ضامن",
        "فروش ویژه",
        "باشگاه مشتریان",
        "دعوت از دوستان",
        "کد هدیه",
        "کمپین",
        "عضویت در",
        "لینک خرید"
    )

    private val OTP_EXCLUSION_TRANSACTION_HINTS = listOf(
        "مانده",
        "موجودی",
        "مبلغ:"
    )

    fun classifyForDrop(normalizedBody: String): String? {
        val lower = normalizedBody.lowercase()

        val hasOtpHint = OTP_KEYWORDS.any { keyword -> lower.contains(keyword) }
        val hasStrongTxEvidence = OTP_EXCLUSION_TRANSACTION_HINTS.any { lower.contains(it) } &&
            (lower.contains("برداشت") || lower.contains("واریز") || lower.contains("خرید"))

        if (hasOtpHint && !hasStrongTxEvidence) {
            return REASON_OTP
        }

        if (MARKETING_KEYWORDS.any { keyword -> lower.contains(keyword) }) {
            return REASON_MARKETING
        }

        if (lower.startsWith("تبلیغ") || lower.contains("http://") || lower.contains("https://")) {
            return REASON_MARKETING
        }

        return null
    }

    const val REASON_OTP = "OTP_MESSAGE"
    const val REASON_MARKETING = "MARKETING_MESSAGE"
}
