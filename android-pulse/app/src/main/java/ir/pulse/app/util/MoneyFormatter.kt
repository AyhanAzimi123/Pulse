package ir.pulse.app.util

import android.content.Context
import ir.pulse.app.R
import ir.pulse.app.data.preferences.CurrencyDisplayUnit
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

object MoneyFormatter {

    private val latinGroupingFormat = DecimalFormat("#,###", DecimalFormatSymbols(Locale.US))

    fun toPersianDigits(input: String): String {
        val out = StringBuilder(input.length)
        for (ch in input) {
            out.append(
                when (ch) {
                    '0' -> '۰'
                    '1' -> '۱'
                    '2' -> '۲'
                    '3' -> '۳'
                    '4' -> '۴'
                    '5' -> '۵'
                    '6' -> '۶'
                    '7' -> '۷'
                    '8' -> '۸'
                    '9' -> '۹'
                    ',' -> '،'
                    else -> ch
                }
            )
        }
        return out.toString()
    }

    fun formatNumber(value: Long): String {
        val formatted = latinGroupingFormat.format(value)
        return toPersianDigits(formatted)
    }

    fun format(
        amountRial: Long,
        unit: CurrencyDisplayUnit,
        context: Context,
        includeUnit: Boolean = true
    ): String {
        val displayValue = when (unit) {
            CurrencyDisplayUnit.TOMAN -> amountRial / 10L
            CurrencyDisplayUnit.RIAL -> amountRial
        }
        val sign = if (displayValue < 0L) "−" else ""
        val number = formatNumber(kotlin.math.abs(displayValue))
        if (!includeUnit) return "$sign$number"
        val unitLabel = when (unit) {
            CurrencyDisplayUnit.TOMAN -> context.getString(R.string.unit_toman)
            CurrencyDisplayUnit.RIAL -> context.getString(R.string.unit_rial)
        }
        return "$sign$number $unitLabel"
    }
}
