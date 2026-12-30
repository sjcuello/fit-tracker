package com.fittracker.huaweible

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeout

// Huawei LPv2 GATT layout (Gadgetbridge HuaweiConstants): writes go to FE01, replies arrive as FE02 notifications.
private val SERVICE = UUID.fromString("0000fe86-0000-1000-8000-00805f9b34fb")
private val WRITE = UUID.fromString("0000fe01-0000-1000-8000-00805f9b34fb")
private val NOTIFY = UUID.fromString("0000fe02-0000-1000-8000-00805f9b34fb")
private val CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
private const val REQUESTED_MTU = 512
private const val OP_TIMEOUT_MS = 10_000L

class BleException(message: String) : CodedException(message)

/**
 * BleTransport for Android (ADR 0003/0004): one GATT connection, one operation at a time.
 * Android drops a GATT operation issued while another is pending, so every op holds [gattLock]
 * until its callback arrives.
 */
@SuppressLint("MissingPermission") // JS requests BLUETOOTH_SCAN/CONNECT before calling in; denial surfaces as SecurityException.
class HuaweiBleModule : Module() {
  private val gattLock = Mutex()
  private var pending: CompletableDeferred<Any?>? = null
  private var gatt: BluetoothGatt? = null
  private var writeCharacteristic: BluetoothGattCharacteristic? = null
  private var scanning = false

  private val bluetooth
    get() = appContext.reactContext?.getSystemService(BluetoothManager::class.java)?.adapter
      ?: throw BleException("Bluetooth is not available")

  /**
   * Change band-live-link: while the link is held, music starting or stopping on the phone (any app, a call, the end of
   * a list) goes to JS so the band's play/pause follows it. No permission needed; only the playing flag, no title.
   */
  private val musicHandler = Handler(Looper.getMainLooper())
  private var playbackCallback: Any? = null // AudioManager.AudioPlaybackCallback, Android 8+

  private fun watchMusic() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || playbackCallback != null) return
    var lastPlaying = audio.isMusicActive
    val check = Runnable {
      val playing = audio.isMusicActive
      if (playing != lastPlaying) {
        lastPlaying = playing
        sendEvent("onMusicChange", mapOf("playing" to playing))
      }
    }
    val callback = object : AudioManager.AudioPlaybackCallback() {
      override fun onPlaybackConfigChanged(configs: MutableList<AudioPlaybackConfiguration>) {
        // isMusicActive lags the change (a pause fades out): look again 1 s later, on a native timer.
        musicHandler.removeCallbacks(check)
        musicHandler.postDelayed(check, 1_000)
      }
    }
    audio.registerAudioPlaybackCallback(callback, null)
    playbackCallback = callback
  }

  private fun stopWatchingMusic() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) (playbackCallback as? AudioManager.AudioPlaybackCallback)?.let { runCatching { audio.unregisterAudioPlaybackCallback(it) } }
    playbackCallback = null
    musicHandler.removeCallbacksAndMessages(null)
  }

  private val audio
    get() = appContext.reactContext?.getSystemService(AudioManager::class.java) ?: throw BleException("Audio is not available")

  private val scanCallback = object : ScanCallback() {
    override fun onScanResult(callbackType: Int, result: ScanResult) {
      sendEvent(
        "onScanResult",
        mapOf("address" to result.device.address, "name" to result.scanRecord?.deviceName, "rssi" to result.rssi),
      )
    }

    override fun onScanFailed(errorCode: Int) {
      scanning = false
      sendEvent("onScanFailed", mapOf("errorCode" to errorCode))
    }
  }

  private val gattCallback = object : BluetoothGattCallback() {
    override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
      if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
        complete(status, Unit)
        return
      }
      // Disconnected, or the connect attempt failed (e.g. status 133).
      pending?.completeExceptionally(BleException("Disconnected (GATT status $status)"))
      closeGatt()
      sendEvent("onDisconnect", mapOf("status" to status))
    }

    override fun onServicesDiscovered(g: BluetoothGatt, status: Int) = complete(status, Unit)

    override fun onMtuChanged(g: BluetoothGatt, mtu: Int, status: Int) = complete(status, mtu)

    override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) = complete(status, Unit)

    override fun onCharacteristicWrite(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) = complete(status, Unit)

    override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray) {
      if (c.uuid == NOTIFY) sendEvent("onNotification", mapOf("value" to value))
    }

    @Deprecated("Called only below API 33")
    override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) {
      @Suppress("DEPRECATION")
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU && c.uuid == NOTIFY) {
        sendEvent("onNotification", mapOf("value" to c.value))
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("HuaweiBle")
    Events("onScanResult", "onScanFailed", "onNotification", "onDisconnect", "onMusicChange")

    Function("startScan") {
      if (!scanning) {
        bluetooth.bluetoothLeScanner?.startScan(scanCallback) ?: throw BleException("Bluetooth is off")
        scanning = true
      }
    }

    Function("stopScan") {
      if (scanning) bluetooth.bluetoothLeScanner?.stopScan(scanCallback)
      scanning = false
    }

    /** Connects, discovers FE86, requests the MTU and subscribes to FE02. Resolves with the MTU. */
    AsyncFunction("connect") Coroutine { address: String ->
      if (gatt != null) throw BleException("Already connected")
      val device = bluetooth.getRemoteDevice(address)
      try {
        op { gatt = device.connectGatt(appContext.reactContext, false, gattCallback, BluetoothDevice.TRANSPORT_LE) }
        val g = gatt ?: throw BleException("Disconnected")
        op { check(g.discoverServices()) }
        val service = g.getService(SERVICE) ?: throw BleException("Service FE86 not found")
        val notify = service.getCharacteristic(NOTIFY) ?: throw BleException("Characteristic FE02 not found")
        writeCharacteristic = service.getCharacteristic(WRITE) ?: throw BleException("Characteristic FE01 not found")
        val mtu = op { check(g.requestMtu(REQUESTED_MTU)) } as Int
        check(g.setCharacteristicNotification(notify, true))
        val cccd = notify.getDescriptor(CCCD) ?: throw BleException("FE02 has no CCCD")
        op { check(writeDescriptor(g, cccd, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)) }
        mtu
      } catch (e: Throwable) {
        closeGatt()
        throw e
      }
    }

    /** Resolves once the band acknowledges the write. */
    AsyncFunction("write") Coroutine { frame: ByteArray ->
      val g = gatt ?: throw BleException("Not connected")
      val c = writeCharacteristic ?: throw BleException("Not connected")
      op { check(writeCharacteristic(g, c, frame)) }
      Unit
    }

    Function("disconnect") {
      gatt?.disconnect()
    }

    /** The permanent link (band-live-link): keeps the process alive while JS holds the link. Call with the app on screen. */
    Function("startKeepAlive") {
      val context = appContext.reactContext ?: throw BleException("No context")
      val intent = Intent(context, BandLinkService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
      watchMusic()
    }

    /** Prototype (band-live-link): the band's music buttons, as a media key to whatever app is playing. */
    Function("mediaKey") { keyCode: Int ->
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
    }

    Function("setMusicVolume") { volume: Int ->
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, volume.coerceIn(0, audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)), 0)
    }

    Function("adjustMusicVolume") { up: Boolean ->
      audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, if (up) AudioManager.ADJUST_RAISE else AudioManager.ADJUST_LOWER, 0)
    }

    /** Whether something plays and the music volume: no notification access needed, so no title. */
    Function("musicState") {
      mapOf(
        "playing" to audio.isMusicActive,
        "volume" to audio.getStreamVolume(AudioManager.STREAM_MUSIC),
        "maxVolume" to audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC),
      )
    }

    /**
     * Change band-live-workout: one notification per workout. With startMs, "in progress" with Android's own
     * chronometer from that start (no JS timer, they stall in the background); without, the summary replaces it.
     * Public on the lock screen, as Santiago asked. Returns false when notifications are off.
     */
    Function("workoutNotification") { title: String, text: String, startMs: Double? ->
      val context = appContext.reactContext ?: throw BleException("No context")
      val manager = context.getSystemService(NotificationManager::class.java)
      if (!manager.areNotificationsEnabled()) return@Function false
      val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        // Same channel the summary used through expo-notifications; a no-op if it exists.
        manager.createNotificationChannel(NotificationChannel(WORKOUT_CHANNEL, "Ejercicio", NotificationManager.IMPORTANCE_DEFAULT))
        Notification.Builder(context, WORKOUT_CHANNEL)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context)
      }
      val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
        PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
      }
      builder
        .setSmallIcon(context.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(text)
        .setContentIntent(open)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
      if (startMs != null) {
        builder.setOngoing(true).setOnlyAlertOnce(true).setUsesChronometer(true).setShowWhen(true).setWhen(startMs.toLong())
      } else {
        builder.setAutoCancel(true)
      }
      manager.notify(WORKOUT_NOTIFICATION_ID, builder.build())
      true
    }

    /** Removes the "in progress" notification if it is showing (the band came off); a summary stays. */
    Function("cancelWorkoutInProgress") {
      val context = appContext.reactContext ?: throw BleException("No context")
      val manager = context.getSystemService(NotificationManager::class.java)
      val ongoing = manager.activeNotifications.any { it.id == WORKOUT_NOTIFICATION_ID && it.isOngoing }
      if (ongoing) manager.cancel(WORKOUT_NOTIFICATION_ID)
      ongoing
    }

    Function("stopKeepAlive") {
      stopWatchingMusic()
      appContext.reactContext?.let { it.stopService(Intent(it, BandLinkService::class.java)) }
    }

    OnDestroy {
      stopWatchingMusic()
      if (scanning) runCatching { bluetooth.bluetoothLeScanner?.stopScan(scanCallback) }
      closeGatt()
    }
  }

  /** Runs one GATT op under the lock and waits for its callback. */
  private suspend fun op(start: () -> Unit): Any? = gattLock.withLock {
    val deferred = CompletableDeferred<Any?>()
    pending = deferred
    try {
      start()
      withTimeout(OP_TIMEOUT_MS) { deferred.await() }
    } finally {
      pending = null
    }
  }

  private fun complete(status: Int, value: Any?) {
    val deferred = pending ?: return
    if (status == BluetoothGatt.GATT_SUCCESS) deferred.complete(value)
    else deferred.completeExceptionally(BleException("GATT status $status"))
  }

  private fun check(started: Boolean) {
    if (!started) throw BleException("GATT operation could not start")
  }

  private fun writeCharacteristic(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      g.writeCharacteristic(c, value, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) == BluetoothGatt.GATT_SUCCESS
    } else {
      @Suppress("DEPRECATION")
      c.writeType = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
      @Suppress("DEPRECATION")
      c.value = value
      @Suppress("DEPRECATION")
      g.writeCharacteristic(c)
    }

  private fun writeDescriptor(g: BluetoothGatt, d: BluetoothGattDescriptor, value: ByteArray): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      g.writeDescriptor(d, value) == BluetoothGatt.GATT_SUCCESS
    } else {
      @Suppress("DEPRECATION")
      d.value = value
      @Suppress("DEPRECATION")
      g.writeDescriptor(d)
    }

  private fun closeGatt() {
    gatt?.close()
    gatt = null
    writeCharacteristic = null
  }
}

private const val WORKOUT_CHANNEL = "workouts"
private const val WORKOUT_NOTIFICATION_ID = 4022
