package ir.pulse.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import ir.pulse.app.notify.PulseNotificationHelper
import ir.pulse.app.ui.components.SmsPermissionRationaleDialog
import ir.pulse.app.ui.components.SmsPermissionSettingsDialog
import ir.pulse.app.ui.navigation.PulseScreen
import ir.pulse.app.ui.screens.LedgerScreen
import ir.pulse.app.ui.screens.SettingsScreen
import ir.pulse.app.ui.screens.SummaryScreen
import ir.pulse.app.ui.screens.TransactionDetailScreen
import ir.pulse.app.ui.theme.PulseTheme
import ir.pulse.app.util.CsvExporter
import ir.pulse.app.util.MoneyFormatter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {

    private var initialTransactionId: Long? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        initialTransactionId = intent
            ?.getLongExtra(PulseNotificationHelper.EXTRA_OPEN_TRANSACTION_ID, -1L)
            ?.takeIf { it > 0L }

        val container = (application as PulseApp).container

        setContent {
            val scope = rememberCoroutineScope()
            val transactions by container.repository.transactions
                .collectAsStateWithLifecycle(initialValue = emptyList())
            val categories by container.repository.categories
                .collectAsStateWithLifecycle(initialValue = emptyList())
            val ignoredCount by container.repository.ignoredCount
                .collectAsStateWithLifecycle(initialValue = 0)
            val settings by container.preferences.settings
                .collectAsStateWithLifecycle()
            val scanProgress by container.inboxScanner.progress
                .collectAsStateWithLifecycle()

            var currentScreen by remember {
                val targetId = initialTransactionId
                mutableStateOf<PulseScreen>(
                    if (targetId != null) PulseScreen.Detail(targetId) else PulseScreen.Ledger
                )
            }

            var showRationaleDialog by remember { mutableStateOf(false) }
            var showSettingsDialog by remember { mutableStateOf(false) }
            var showRestrictedHint by remember { mutableStateOf(false) }
            var exportStatusMessage by remember { mutableStateOf<String?>(null) }

            val startScan: () -> Unit = {
                container.inboxScanner.clearError()
                scope.launch {
                    val result = container.inboxScanner.scanInbox(R.string.error_scan_failed)
                    if (result.errorRes == null) {
                        container.preferences.markInitialScanCompleted()
                    }
                }
            }

            val permissionsLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.RequestMultiplePermissions()
            ) { grants ->
                val smsGranted = grants[Manifest.permission.READ_SMS] == true &&
                    grants[Manifest.permission.RECEIVE_SMS] == true
                if (smsGranted) {
                    showRestrictedHint = false
                    startScan()
                } else {
                    val canShowRationale =
                        ActivityCompat.shouldShowRequestPermissionRationale(
                            this@MainActivity,
                            Manifest.permission.READ_SMS
                        )
                    if (!canShowRationale) {
                        showRestrictedHint = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        showSettingsDialog = true
                    }
                }
            }

            val requestSmsPermissionsAndScan: () -> Unit = {
                val hasRead = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.READ_SMS
                ) == PackageManager.PERMISSION_GRANTED
                val hasReceive = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.RECEIVE_SMS
                ) == PackageManager.PERMISSION_GRANTED

                if (hasRead && hasReceive) {
                    startScan()
                } else {
                    showRationaleDialog = true
                }
            }

            val launchSystemPermissionPrompt: () -> Unit = {
                showRationaleDialog = false
                container.preferences.markSmsPermissionRequested()
                val perms = buildList {
                    add(Manifest.permission.RECEIVE_SMS)
                    add(Manifest.permission.READ_SMS)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        add(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
                permissionsLauncher.launch(perms.toTypedArray())
            }

            LaunchedEffect(Unit) {
                val hasRead = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.READ_SMS
                ) == PackageManager.PERMISSION_GRANTED
                if (hasRead && !settings.initialInboxScanCompleted) {
                    startScan()
                }
            }

            BackHandler(enabled = currentScreen != PulseScreen.Ledger) {
                currentScreen = PulseScreen.Ledger
            }

            PulseTheme {
                Crossfade(
                    targetState = currentScreen,
                    animationSpec = tween(durationMillis = 200),
                    label = "pulse_screen"
                ) { screen ->
                    when (screen) {
                        is PulseScreen.Ledger -> {
                            LedgerScreen(
                                transactions = transactions,
                                displayUnit = settings.displayUnit,
                                scanProgress = scanProgress,
                                onOpenSummary = { currentScreen = PulseScreen.Summary },
                                onOpenSettings = {
                                    exportStatusMessage = null
                                    currentScreen = PulseScreen.Settings
                                },
                                onOpenTransaction = { id ->
                                    currentScreen = PulseScreen.Detail(id)
                                },
                                onRequestScan = requestSmsPermissionsAndScan
                            )
                        }

                        is PulseScreen.Summary -> {
                            SummaryScreen(
                                transactions = transactions,
                                displayUnit = settings.displayUnit,
                                onBack = { currentScreen = PulseScreen.Ledger },
                                onOpenSettings = {
                                    exportStatusMessage = null
                                    currentScreen = PulseScreen.Settings
                                }
                            )
                        }

                        is PulseScreen.Detail -> {
                            val selectedItem = transactions.find {
                                it.transaction.id == screen.transactionId
                            }
                            TransactionDetailScreen(
                                item = selectedItem,
                                categories = categories,
                                displayUnit = settings.displayUnit,
                                onSelectCategory = { categoryId ->
                                    scope.launch {
                                        container.repository.updateCategory(
                                            transactionId = screen.transactionId,
                                            categoryId = categoryId
                                        )
                                    }
                                },
                                onDelete = {
                                    scope.launch {
                                        container.repository.deleteTransaction(screen.transactionId)
                                        currentScreen = PulseScreen.Ledger
                                    }
                                },
                                onBack = { currentScreen = PulseScreen.Ledger }
                            )
                        }

                        is PulseScreen.Settings -> {
                            SettingsScreen(
                                settings = settings,
                                ignoredSmsCount = ignoredCount,
                                exportStatusMessage = exportStatusMessage,
                                onToggleCurrencyUnit = { unit ->
                                    container.preferences.setDisplayUnit(unit)
                                },
                                onToggleNotificationButtons = { enabled ->
                                    container.preferences.setNotificationCategoryButtons(enabled)
                                },
                                onRescanInbox = {
                                    requestSmsPermissionsAndScan()
                                },
                                onExportCsv = {
                                    scope.launch {
                                        runCatching {
                                            withContext(Dispatchers.IO) {
                                                val allRows = container.repository.getAllTransactionsSnapshot()
                                                CsvExporter.export(this@MainActivity, allRows)
                                            }
                                        }.onSuccess { result ->
                                            exportStatusMessage = getString(
                                                R.string.export_csv_done,
                                                result.file.name,
                                                MoneyFormatter.formatNumber(result.rowCount.toLong())
                                            )
                                        }.onFailure {
                                            exportStatusMessage = getString(R.string.error_export_failed)
                                        }
                                    }
                                },
                                onClearAllData = {
                                    scope.launch {
                                        container.repository.clearAllData()
                                        container.preferences.resetScanFlag()
                                        exportStatusMessage = null
                                        currentScreen = PulseScreen.Ledger
                                    }
                                },
                                onOpenSummary = { currentScreen = PulseScreen.Summary },
                                onBack = { currentScreen = PulseScreen.Ledger }
                            )
                        }
                    }
                }

                if (showRationaleDialog) {
                    SmsPermissionRationaleDialog(
                        onConfirm = launchSystemPermissionPrompt,
                        onDismiss = { showRationaleDialog = false }
                    )
                }

                if (showSettingsDialog) {
                    SmsPermissionSettingsDialog(
                        showRestrictedSettingsHint = showRestrictedHint,
                        onOpenSettings = {
                            showSettingsDialog = false
                            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                data = Uri.fromParts("package", packageName, null)
                            }
                            startActivity(intent)
                        },
                        onDismiss = { showSettingsDialog = false }
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        initialTransactionId = intent
            .getLongExtra(PulseNotificationHelper.EXTRA_OPEN_TRANSACTION_ID, -1L)
            .takeIf { it > 0L }
    }
}
