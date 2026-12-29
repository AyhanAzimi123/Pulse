package ir.pulse.app.data.preferences

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class CurrencyDisplayUnit {
    TOMAN,
    RIAL
}

data class PulseSettings(
    val displayUnit: CurrencyDisplayUnit = CurrencyDisplayUnit.TOMAN,
    val notificationCategoryButtons: Boolean = true,
    val hasRequestedSmsPermissionOnce: Boolean = false,
    val initialInboxScanCompleted: Boolean = false
)

class PulsePreferences(context: Context) {
    private val prefs: SharedPreferences = context.applicationContext.getSharedPreferences(
        PREFS_NAME,
        Context.MODE_PRIVATE
    )

    private val _settings = MutableStateFlow(readSettings())
    val settings: StateFlow<PulseSettings> = _settings.asStateFlow()

    private fun readSettings(): PulseSettings {
        val rawUnit = prefs.getString(KEY_DISPLAY_UNIT, CurrencyDisplayUnit.TOMAN.name)
        val unit = runCatching { CurrencyDisplayUnit.valueOf(rawUnit ?: "") }
            .getOrDefault(CurrencyDisplayUnit.TOMAN)
        return PulseSettings(
            displayUnit = unit,
            notificationCategoryButtons = prefs.getBoolean(KEY_NOTIFY_ACTIONS, true),
            hasRequestedSmsPermissionOnce = prefs.getBoolean(KEY_REQUESTED_SMS_ONCE, false),
            initialInboxScanCompleted = prefs.getBoolean(KEY_INITIAL_SCAN_DONE, false)
        )
    }

    fun setDisplayUnit(unit: CurrencyDisplayUnit) {
        prefs.edit().putString(KEY_DISPLAY_UNIT, unit.name).apply()
        _settings.value = _settings.value.copy(displayUnit = unit)
    }

    fun setNotificationCategoryButtons(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_NOTIFY_ACTIONS, enabled).apply()
        _settings.value = _settings.value.copy(notificationCategoryButtons = enabled)
    }

    fun markSmsPermissionRequested() {
        prefs.edit().putBoolean(KEY_REQUESTED_SMS_ONCE, true).apply()
        _settings.value = _settings.value.copy(hasRequestedSmsPermissionOnce = true)
    }

    fun markInitialScanCompleted() {
        prefs.edit().putBoolean(KEY_INITIAL_SCAN_DONE, true).apply()
        _settings.value = _settings.value.copy(initialInboxScanCompleted = true)
    }

    fun resetScanFlag() {
        prefs.edit().putBoolean(KEY_INITIAL_SCAN_DONE, false).apply()
        _settings.value = _settings.value.copy(initialInboxScanCompleted = false)
    }

    private companion object {
        const val PREFS_NAME = "pulse_preferences"
        const val KEY_DISPLAY_UNIT = "display_unit"
        const val KEY_NOTIFY_ACTIONS = "notification_category_buttons"
        const val KEY_REQUESTED_SMS_ONCE = "requested_sms_permission_once"
        const val KEY_INITIAL_SCAN_DONE = "initial_inbox_scan_completed"
    }
}
