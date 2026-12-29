package ir.pulse.app.ui.components

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import ir.pulse.app.R

@Composable
fun SmsPermissionRationaleDialog(
    onConfirm: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = MaterialTheme.shapes.small,
        tonalElevation = 0.dp,
        text = {
            Text(
                text = stringResource(R.string.permission_rationale_body),
                style = MaterialTheme.typography.bodyLarge
            )
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                shape = MaterialTheme.shapes.small
            ) {
                Text(
                    text = stringResource(R.string.permission_rationale_button),
                    style = MaterialTheme.typography.labelLarge
                )
            }
        }
    )
}

@Composable
fun SmsPermissionSettingsDialog(
    showRestrictedSettingsHint: Boolean,
    onOpenSettings: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = MaterialTheme.shapes.small,
        tonalElevation = 0.dp,
        text = {
            Text(
                text = stringResource(
                    if (showRestrictedSettingsHint) {
                        R.string.permission_restricted_settings_hint
                    } else {
                        R.string.permission_denied_body
                    }
                ),
                style = MaterialTheme.typography.bodyLarge
            )
        },
        confirmButton = {
            Button(
                onClick = onOpenSettings,
                shape = MaterialTheme.shapes.small
            ) {
                Text(
                    text = stringResource(R.string.action_open_settings),
                    style = MaterialTheme.typography.labelLarge
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(
                    text = stringResource(R.string.action_cancel),
                    style = MaterialTheme.typography.labelLarge
                )
            }
        }
    )
}
