package ir.pulse.app.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import ir.pulse.app.data.model.IgnoredSmsEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface IgnoredSmsDao {

    @Query("SELECT COUNT(*) FROM ignored_sms")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(entity: IgnoredSmsEntity): Long

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertAll(entities: List<IgnoredSmsEntity>)

    @Query("DELETE FROM ignored_sms")
    suspend fun clearAll()
}
