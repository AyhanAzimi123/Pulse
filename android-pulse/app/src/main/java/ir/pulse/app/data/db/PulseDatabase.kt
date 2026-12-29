package ir.pulse.app.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import androidx.sqlite.db.SupportSQLiteDatabase
import ir.pulse.app.data.model.CategoryEntity
import ir.pulse.app.data.model.IgnoredSmsEntity
import ir.pulse.app.data.model.TransactionDirection
import ir.pulse.app.data.model.TransactionEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class PulseTypeConverters {
    @TypeConverter
    fun fromDirection(direction: TransactionDirection): String = direction.name

    @TypeConverter
    fun toDirection(value: String): TransactionDirection = TransactionDirection.valueOf(value)
}

@Database(
    entities = [
        TransactionEntity::class,
        CategoryEntity::class,
        IgnoredSmsEntity::class
    ],
    version = 1,
    exportSchema = true
)
@TypeConverters(PulseTypeConverters::class)
abstract class PulseDatabase : RoomDatabase() {
    abstract fun transactionDao(): TransactionDao
    abstract fun categoryDao(): CategoryDao
    abstract fun ignoredSmsDao(): IgnoredSmsDao

    companion object {
        const val DEFAULT_CATEGORY_OTHER_ID = 9L

        val DEFAULT_CATEGORIES: List<CategoryEntity> = listOf(
            CategoryEntity(id = 1L, name = "خوراک", iconKey = "food", isDefault = true),
            CategoryEntity(id = 2L, name = "حمل‌ونقل", iconKey = "transport", isDefault = true),
            CategoryEntity(id = 3L, name = "خرید", iconKey = "shopping", isDefault = true),
            CategoryEntity(id = 4L, name = "قبض", iconKey = "bills", isDefault = true),
            CategoryEntity(id = 5L, name = "درمان", iconKey = "health", isDefault = true),
            CategoryEntity(id = 6L, name = "سرگرمی", iconKey = "entertainment", isDefault = true),
            CategoryEntity(id = 7L, name = "حقوق", iconKey = "salary", isDefault = true),
            CategoryEntity(id = 8L, name = "انتقال", iconKey = "transfer", isDefault = true),
            CategoryEntity(id = DEFAULT_CATEGORY_OTHER_ID, name = "سایر", iconKey = "other", isDefault = true)
        )

        fun build(context: Context): PulseDatabase {
            lateinit var instance: PulseDatabase
            instance = Room.databaseBuilder(
                context.applicationContext,
                PulseDatabase::class.java,
                "pulse.db"
            )
                .addCallback(object : Callback() {
                    override fun onCreate(db: SupportSQLiteDatabase) {
                        super.onCreate(db)
                        CoroutineScope(Dispatchers.IO).launch {
                            instance.categoryDao().insertAll(DEFAULT_CATEGORIES)
                        }
                    }

                    override fun onOpen(db: SupportSQLiteDatabase) {
                        super.onOpen(db)
                        CoroutineScope(Dispatchers.IO).launch {
                            instance.categoryDao().insertAll(DEFAULT_CATEGORIES)
                        }
                    }
                })
                .build()
            return instance
        }
    }
}
