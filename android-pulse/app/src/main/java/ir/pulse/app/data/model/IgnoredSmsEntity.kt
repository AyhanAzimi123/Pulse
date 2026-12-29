package ir.pulse.app.data.model

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "ignored_sms",
    indices = [
        Index(value = ["bodyHash"], unique = false),
        Index(value = ["timestamp"])
    ]
)
data class IgnoredSmsEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0L,
    val sender: String,
    val bodyHash: String,
    val reason: String,
    val timestamp: Long
)
