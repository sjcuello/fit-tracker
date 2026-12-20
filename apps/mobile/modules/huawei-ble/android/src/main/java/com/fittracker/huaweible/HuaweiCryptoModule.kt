package com.fittracker.huaweible

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

private const val HASH_LENGTH = 32

/**
 * AesCipher, HashFunctions and RandomBytes of packages/protocols (crypto.ts) over the platform's
 * JCA providers: Hermes has no WebCrypto. Same contract as webcrypto.ts: GCM with a 128-bit tag
 * appended to the ciphertext, CBC with PKCS#7 padding, HKDF per RFC 5869.
 */
class HuaweiCryptoModule : Module() {
  private val random = SecureRandom()

  override fun definition() = ModuleDefinition {
    Name("HuaweiCrypto")

    AsyncFunction("aes") { encrypt: Boolean, mode: String, data: ByteArray, key: ByteArray, iv: ByteArray, aad: ByteArray? ->
      val keySpec = SecretKeySpec(key, "AES")
      val opMode = if (encrypt) Cipher.ENCRYPT_MODE else Cipher.DECRYPT_MODE
      val cipher = when (mode) {
        "gcm" -> Cipher.getInstance("AES/GCM/NoPadding").apply {
          init(opMode, keySpec, GCMParameterSpec(128, iv))
          if (aad != null) updateAAD(aad)
        }
        "cbc" -> Cipher.getInstance("AES/CBC/PKCS5Padding").apply { init(opMode, keySpec, IvParameterSpec(iv)) }
        else -> throw BleException("Unknown AES mode $mode")
      }
      cipher.doFinal(data)
    }

    AsyncFunction("sha256") { data: ByteArray -> MessageDigest.getInstance("SHA-256").digest(data) }

    AsyncFunction("hmacSha256") { key: ByteArray, data: ByteArray -> hmac(key, data) }

    AsyncFunction("hkdfSha256") { ikm: ByteArray, salt: ByteArray, info: ByteArray, length: Int ->
      if (length > 255 * HASH_LENGTH) throw BleException("HKDF length too large: $length")
      // RFC 5869 §2.2: no salt means HashLen zero bytes (the JCA also rejects an empty key).
      val prk = hmac(if (salt.isEmpty()) ByteArray(HASH_LENGTH) else salt, ikm)
      val okm = java.io.ByteArrayOutputStream()
      var block = ByteArray(0)
      var counter = 1
      while (okm.size() < length) {
        block = hmac(prk, block + info + byteArrayOf(counter++.toByte()))
        okm.write(block)
      }
      okm.toByteArray().copyOf(length)
    }

    Function("randomBytes") { length: Int -> ByteArray(length).also(random::nextBytes) }
  }

  private fun hmac(key: ByteArray, data: ByteArray): ByteArray =
    Mac.getInstance("HmacSHA256").run {
      init(SecretKeySpec(key, "HmacSHA256"))
      doFinal(data)
    }
}
