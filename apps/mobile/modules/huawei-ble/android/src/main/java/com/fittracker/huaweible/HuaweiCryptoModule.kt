package com.fittracker.huaweible

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec

private const val HASH_LENGTH = 32
private const val KEYSTORE = "AndroidKeyStore"
private const val KEY_ALIAS = "fit-tracker-secrets"
private const val PREFS = "fit-tracker-secrets"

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

    // Secret storage (ADR 0003 port): values encrypted with a non-exportable Android Keystore key,
    // ciphertext in private SharedPreferences. For the band's authToken and deviceUuid.
    AsyncFunction("secureSet") { name: String, value: ByteArray ->
      val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, storageKey()) }
      val stored = cipher.iv + cipher.doFinal(value)
      prefs().edit().putString(name, Base64.encodeToString(stored, Base64.NO_WRAP)).commit()
      Unit
    }

    AsyncFunction("secureGet") { name: String ->
      val stored = prefs().getString(name, null)?.let { Base64.decode(it, Base64.NO_WRAP) } ?: return@AsyncFunction null
      Cipher.getInstance("AES/GCM/NoPadding").run {
        init(Cipher.DECRYPT_MODE, storageKey(), GCMParameterSpec(128, stored, 0, 12))
        doFinal(stored, 12, stored.size - 12)
      }
    }

    AsyncFunction("secureDelete") { name: String ->
      prefs().edit().remove(name).commit()
      Unit
    }
  }

  private fun prefs() =
    (appContext.reactContext ?: throw BleException("No context")).getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun storageKey(): SecretKey {
    val keyStore = KeyStore.getInstance(KEYSTORE).apply { load(null) }
    (keyStore.getKey(KEY_ALIAS, null) as SecretKey?)?.let { return it }
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).run {
      init(
        KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
          .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
          .setKeySize(256)
          .build(),
      )
      generateKey()
    }
  }

  private fun hmac(key: ByteArray, data: ByteArray): ByteArray =
    Mac.getInstance("HmacSHA256").run {
      init(SecretKeySpec(key, "HmacSHA256"))
      doFinal(data)
    }
}
