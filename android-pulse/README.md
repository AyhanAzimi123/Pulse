# Pulse

Offline SMS-based expense tracker for Iranian bank messages. Built with Kotlin, Jetpack Compose, Material 3, and Room. No `INTERNET` permission, no analytics, no accounts.

## Permission Flow

1. On first launch, Pulse does not display an onboarding carousel or request SMS access upfront.
2. Permissions (`RECEIVE_SMS`, `READ_SMS`, and `POST_NOTIFICATIONS` on Android 13+) are requested at the point of use when tapping **اسکن پیام‌ها** on the empty ledger or **اسکن دوباره پیام‌ها** in Settings.
3. A plain one-sentence rationale dialog explains why access is needed before launching the system prompt.
4. If the user denies permanently, Pulse offers a direct deep-link to Application Details Settings.
5. On Android 13+ sideloaded installs, if the permission is silently blocked by restricted settings, the dialog displays the one-line instruction to enable **Allow restricted settings** in App Info.

## Swapping the SMS Parser

All parsing lives behind `ir.pulse.app.data.parser.TransactionParser`:

- `TransactionParser.kt` — interface returning `ParseResult.Parsed` or `ParseResult.Ignored(reason)`.
- `BankSmsParser.kt` — default implementation running `SmsFilter` (OTP and marketing drop) and strict `senderVerified == true` enforcement before emitting a transaction.
- `BankSmsIrAdapter.kt` — self-contained offline Iranian bank SMS parser supporting official shortcodes and Persian/Arabic digit normalization.

To plug in the upstream `Abolfazlrwm/bank-sms-ir` Kotlin module directly:

1. Add the local module in `settings.gradle.kts`:
   ```kotlin
   include(":bank-sms-ir")
   project(":bank-sms-ir").projectDir = file("path/to/bank-sms-ir/kotlin")
   ```
2. Add `implementation(project(":bank-sms-ir"))` to `app/build.gradle.kts`.
3. Update only `BankSmsParser.kt` (or bind a new `TransactionParser` implementation inside `AppContainer.kt`).

## CSV Export Format

**خروجی CSV** writes a UTF-8 file (with BOM for spreadsheet compatibility) directly into the app-specific external files directory (`Android/data/ir.pulse.app/files/exports/pulse_transactions_yyyyMMdd_HHmmss.csv`). No storage permission is requested and no share sheet opens automatically.

Columns:

`id,timestamp_iso,jalali_date,direction,amount_rial,balance_rial,bank_name,account_mask,merchant,category,sender,raw_sms_hash`

- Monetary values (`amount_rial`, `balance_rial`) are always exported as integer **Rial**.
- `direction` is `DEBIT` or `CREDIT`.
- `jalali_date` uses `YYYY-MM-DD`.
- `raw_sms_hash` is the SHA-256 hex digest of `sender|normalizedBody`.

## Font Assets

Place static `vazirmatn_regular.ttf` (400) and `vazirmatn_medium.ttf` (500) inside `app/src/main/res/font/` before compiling in Android Studio.
