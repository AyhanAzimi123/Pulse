package ir.pulse.app.ui.screens

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ir.pulse.app.R
import ir.pulse.app.data.model.TransactionDirection
import ir.pulse.app.data.model.TransactionWithCategory
import ir.pulse.app.data.preferences.CurrencyDisplayUnit
import ir.pulse.app.sms.ScanProgress
import ir.pulse.app.ui.components.CategoryIcon
import ir.pulse.app.util.JalaliDate
import ir.pulse.app.util.MoneyFormatter

private data class DayGroup(
    val jalaliDate: JalaliDate,
    val label: String,
    val rows: List<TransactionWithCategory>
)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun LedgerScreen(
    transactions: List<TransactionWithCategory>,
    displayUnit: CurrencyDisplayUnit,
    scanProgress: ScanProgress,
    onOpenSummary: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenTransaction: (Long) -> Unit,
    onRequestScan: () -> Unit
) {
    val context = LocalContext.current
    val today = remember { JalaliDate.today() }
    val todayLabel = stringResource(R.string.label_today)

    val todaySpendRial = remember(transactions, today) {
        transactions
            .asSequence()
            .filter { row ->
                row.transaction.direction == TransactionDirection.DEBIT &&
                    JalaliDate.fromEpochMillis(row.transaction.timestamp) == today
            }
            .sumOf { it.transaction.amountRial }
    }

    val dayGroups = remember(transactions, today, todayLabel) {
        transactions
            .groupBy { JalaliDate.fromEpochMillis(it.transaction.timestamp) }
            .entries
            .sortedByDescending { it.key }
            .map { (date, rows) ->
                DayGroup(
                    jalaliDate = date,
                    label = if (date == today) todayLabel else date.dayMonthLabel(),
                    rows = rows
                )
            }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background,
                    titleContentColor = MaterialTheme.colorScheme.onSurface
                ),
                title = {
                    Text(
                        text = stringResource(R.string.app_name),
                        style = MaterialTheme.typography.titleLarge
                    )
                },
                actions = {
                    IconButton(onClick = onOpenSummary) {
                        Icon(
                            imageVector = Icons.Outlined.BarChart,
                            contentDescription = stringResource(R.string.nav_summary),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = onOpenSettings) {
                        Icon(
                            imageVector = Icons.Outlined.Settings,
                            contentDescription = stringResource(R.string.nav_settings),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (scanProgress.isScanning) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    Text(
                        text = stringResource(
                            R.string.scan_progress_label,
                            MoneyFormatter.formatNumber(scanProgress.processed.toLong()),
                            MoneyFormatter.formatNumber(scanProgress.total.toLong())
                        ),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    LinearProgressIndicator(
                        progress = { scanProgress.fraction },
                        modifier = Modifier.fillMaxWidth(),
                        color = MaterialTheme.colorScheme.primary,
                        trackColor = MaterialTheme.colorScheme.surfaceVariant
                    )
                }
            }

            if (scanProgress.errorRes != null) {
                Text(
                    text = stringResource(scanProgress.errorRes),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                )
            }

            if (transactions.isEmpty() && !scanProgress.isScanning) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.empty_ledger_message),
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Button(
                            onClick = onRequestScan,
                            shape = MaterialTheme.shapes.small
                        ) {
                            Text(
                                text = stringResource(R.string.action_scan_sms),
                                style = MaterialTheme.typography.labelLarge
                            )
                        }
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    stickyHeader(key = "today_spend") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(MaterialTheme.colorScheme.background)
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = stringResource(R.string.today_spend_label),
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = MoneyFormatter.format(
                                    amountRial = todaySpendRial,
                                    unit = displayUnit,
                                    context = context
                                ),
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }

                    dayGroups.forEach { group ->
                        item(key = "header_${group.jalaliDate.year}_${group.jalaliDate.month}_${group.jalaliDate.day}") {
                            Text(
                                text = group.label,
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(start = 16.dp, end = 16.dp, top = 24.dp, bottom = 8.dp)
                            )
                        }

                        items(
                            items = group.rows,
                            key = { it.transaction.id }
                        ) { row ->
                            LedgerRow(
                                item = row,
                                displayUnit = displayUnit,
                                onClick = { onOpenTransaction(row.transaction.id) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LedgerRow(
    item: TransactionWithCategory,
    displayUnit: CurrencyDisplayUnit,
    onClick: () -> Unit
) {
    val context = LocalContext.current
    val tx = item.transaction
    val isCredit = tx.direction == TransactionDirection.CREDIT
    val amountColor = if (isCredit) {
        MaterialTheme.colorScheme.primary
    } else {
        MaterialTheme.colorScheme.onSurface
    }
    val amountPrefix = if (isCredit) "+" else "−"
    val formattedAmount = amountPrefix + MoneyFormatter.format(
        amountRial = tx.amountRial,
        unit = displayUnit,
        context = context
    )
    val timeLabel = JalaliDate.formatTimePersian(tx.timestamp)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        CategoryIcon(
            iconKey = item.category.iconKey,
            contentDescription = item.category.name
        )

        Spacer(modifier = Modifier.width(16.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = tx.merchantLabel,
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "${tx.bankName} · ${item.category.name}",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Spacer(modifier = Modifier.width(12.dp))

        Column(horizontalAlignment = Alignment.End) {
            Text(
                text = formattedAmount,
                style = MaterialTheme.typography.titleMedium,
                color = amountColor
            )
            Text(
                text = timeLabel,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
