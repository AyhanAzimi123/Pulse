package ir.pulse.app.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import ir.pulse.app.data.model.TransactionDirection
import ir.pulse.app.data.model.TransactionEntity
import ir.pulse.app.data.model.TransactionWithCategory
import kotlinx.coroutines.flow.Flow

@Dao
interface TransactionDao {

    @Transaction
    @Query("SELECT * FROM transactions ORDER BY timestamp DESC, id DESC")
    fun observeAllWithCategory(): Flow<List<TransactionWithCategory>>

    @Transaction
    @Query("SELECT * FROM transactions WHERE id = :id LIMIT 1")
    fun observeById(id: Long): Flow<TransactionWithCategory?>

    @Transaction
    @Query("SELECT * FROM transactions ORDER BY timestamp DESC, id DESC")
    suspend fun getAllWithCategory(): List<TransactionWithCategory>

    @Query(
        """
        SELECT COUNT(*) FROM transactions
        WHERE sender = :sender
          AND amountRial = :amountRial
          AND direction = :direction
          AND timestamp BETWEEN :minTimestamp AND :maxTimestamp
        """
    )
    suspend fun countNearbyDuplicates(
        sender: String,
        amountRial: Long,
        direction: TransactionDirection,
        minTimestamp: Long,
        maxTimestamp: Long
    ): Int

    @Query("SELECT EXISTS(SELECT 1 FROM transactions WHERE rawSmsHash = :rawSmsHash)")
    suspend fun existsByHash(rawSmsHash: String): Boolean

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(entity: TransactionEntity): Long

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertAll(entities: List<TransactionEntity>): List<Long>

    @Query("UPDATE transactions SET categoryId = :categoryId WHERE id = :transactionId")
    suspend fun updateCategory(transactionId: Long, categoryId: Long): Int

    @Query("DELETE FROM transactions WHERE id = :transactionId")
    suspend fun deleteById(transactionId: Long): Int

    @Query("DELETE FROM transactions")
    suspend fun clearAll()
}
