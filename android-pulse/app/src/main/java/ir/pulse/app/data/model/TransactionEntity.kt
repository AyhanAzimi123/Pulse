package ir.pulse.app.data.model

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "transactions",
    foreignKeys = [
        ForeignKey(
            entity = CategoryEntity::class,
            parentColumns = ["id"],
            childColumns = ["categoryId"],
            onDelete = ForeignKey.RESTRICT
        )
    ],
    indices = [
        Index(value = ["timestamp"]),
        Index(value = ["categoryId"]),
        Index(value = ["sender", "amountRial", "direction", "timestamp"]),
        Index(value = ["rawSmsHash"], unique = true)
    ]
)
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0L,
    val amountRial: Long,
    val direction: TransactionDirection,
    val balanceRial: Long?,
    val bankName: String,
    val accountMask: String,
    val merchantLabel: String,
    val sender: String,
    val timestamp: Long,
    val categoryId: Long,
    val rawSmsHash: String,
    val rawSmsBody: String
)
