package ir.pulse.app.data.parser

import java.security.MessageDigest

object Sha256 {
    fun hash(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = digest.digest(input.toByteArray(Charsets.UTF_8))
        return buildString(bytes.size * 2) {
            for (byte in bytes) {
                val hex = byte.toInt() and 0xFF
                append(HEX_CHARS[hex ushr 4])
                append(HEX_CHARS[hex and 0x0F])
            }
        }
    }

    private const val HEX_CHARS = "0123456789abcdef"
}
