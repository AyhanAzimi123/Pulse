package ir.pulse.app.ui.navigation

sealed interface PulseScreen {
    data object Ledger : PulseScreen
    data object Summary : PulseScreen
    data class Detail(val transactionId: Long) : PulseScreen
    data object Settings : PulseScreen
}
