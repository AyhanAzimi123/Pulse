package ir.pulse.app.util

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

data class JalaliDate(
    val year: Int,
    val month: Int,
    val day: Int
) : Comparable<JalaliDate> {

    val monthKey: Int
        get() = year * 100 + month

    override fun compareTo(other: JalaliDate): Int {
        return when {
            year != other.year -> year - other.year
            month != other.month -> month - other.month
            else -> day - other.day
        }
    }

    fun monthLabel(): String {
        return "${MONTH_NAMES[month - 1]} ${MoneyFormatter.toPersianDigits(year.toString())}"
    }

    fun fullLabel(): String {
        return "${MoneyFormatter.toPersianDigits(day.toString())} ${MONTH_NAMES[month - 1]} ${MoneyFormatter.toPersianDigits(year.toString())}"
    }

    fun dayMonthLabel(): String {
        return "${MoneyFormatter.toPersianDigits(day.toString())} ${MONTH_NAMES[month - 1]}"
    }

    fun previousMonth(): JalaliDate {
        return if (month == 1) JalaliDate(year - 1, 12, 1) else JalaliDate(year, month - 1, 1)
    }

    fun nextMonth(): JalaliDate {
        return if (month == 12) JalaliDate(year + 1, 1, 1) else JalaliDate(year, month + 1, 1)
    }

    companion object {
        val MONTH_NAMES = listOf(
            "فروردین",
            "اردیبهشت",
            "خرداد",
            "تیر",
            "مرداد",
            "شهریور",
            "مهر",
            "آبان",
            "آذر",
            "دی",
            "بهمن",
            "اسفند"
        )

        private val TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm", Locale.US)

        fun fromEpochMillis(epochMillis: Long, zoneId: ZoneId = ZoneId.systemDefault()): JalaliDate {
            val localDate = Instant.ofEpochMilli(epochMillis).atZone(zoneId).toLocalDate()
            return fromGregorian(localDate.year, localDate.monthValue, localDate.dayOfMonth)
        }

        fun today(zoneId: ZoneId = ZoneId.systemDefault()): JalaliDate {
            val now = LocalDate.now(zoneId)
            return fromGregorian(now.year, now.monthValue, now.dayOfMonth)
        }

        fun formatTimePersian(epochMillis: Long, zoneId: ZoneId = ZoneId.systemDefault()): String {
            val time = Instant.ofEpochMilli(epochMillis).atZone(zoneId).toLocalTime()
            return MoneyFormatter.toPersianDigits(time.format(TIME_FORMATTER))
        }

        /**
         * Standard Kazimierz Borkowski / jalaali-js Gregorian to Jalali conversion.
         */
        fun fromGregorian(gy: Int, gm: Int, gd: Int): JalaliDate {
            val gDayMonth = intArrayOf(0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334)
            val gy2 = if (gm > 2) gy + 1 else gy
            var days = 355666 + (365 * gy) + ((gy2 + 3) / 4) - ((gy2 + 99) / 100) +
                ((gy2 + 399) / 400) + gd + gDayMonth[gm - 1]
            var jy = -1595 + 33 * (days / 12053)
            days %= 12053
            jy += 4 * (days / 1461)
            days %= 1461
            if (days > 365) {
                jy += (days - 1) / 365
                days = (days - 1) % 365
            }
            val jm: Int
            val jd: Int
            if (days < 186) {
                jm = 1 + days / 31
                jd = 1 + days % 31
            } else {
                jm = 7 + (days - 186) / 30
                jd = 1 + (days - 186) % 30
            }
            return JalaliDate(jy, jm, jd)
        }
    }
}
