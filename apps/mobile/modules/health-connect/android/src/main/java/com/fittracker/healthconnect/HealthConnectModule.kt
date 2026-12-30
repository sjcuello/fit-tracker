// Health Connect, write only (change health-connect-workouts, ADR 0015). JS decides what to write; this module only
// knows Health Connect's types. Its TS signature (index.ts) is the port iOS will implement with HealthKit.
package com.fittracker.healthconnect

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.health.connect.client.units.Percentage
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.ZoneId
import kotlin.coroutines.resume
import kotlin.reflect.KClass

/** The neutral type names JS uses, and the write permission of each. */
private val PERMISSIONS = mapOf(
  "exercise" to HealthPermission.getWritePermission(ExerciseSessionRecord::class),
  "heart_rate" to HealthPermission.getWritePermission(HeartRateRecord::class),
  "distance" to HealthPermission.getWritePermission(DistanceRecord::class),
  "active_calories" to HealthPermission.getWritePermission(ActiveCaloriesBurnedRecord::class),
  "steps" to HealthPermission.getWritePermission(StepsRecord::class),
  "oxygen_saturation" to HealthPermission.getWritePermission(OxygenSaturationRecord::class),
  "sleep" to HealthPermission.getWritePermission(SleepSessionRecord::class),
)

private fun typesOf(granted: Set<String>) = PERMISSIONS.filterValues { it in granted }.keys.toList()

private val RECORD_CLASSES: Map<String, KClass<out Record>> = mapOf(
  "exercise" to ExerciseSessionRecord::class,
  "heart_rate" to HeartRateRecord::class,
  "distance" to DistanceRecord::class,
  "active_calories" to ActiveCaloriesBurnedRecord::class,
  "steps" to StepsRecord::class,
  "oxygen_saturation" to OxygenSaturationRecord::class,
  "sleep" to SleepSessionRecord::class,
)

private val BAND = Device(type = Device.TYPE_FITNESS_BAND, manufacturer = "Huawei", model = "Band 10")
private val ZONE = ZoneId.of("America/Argentina/Cordoba")

/** The neutral kinds of packages/contracts healthActivity; anything else is "other workout". */
private fun exerciseType(activity: String?): Int = when (activity) {
  "running" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
  "running_treadmill" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL
  "walking" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
  "hiking" -> ExerciseSessionRecord.EXERCISE_TYPE_HIKING
  "biking" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
  "biking_stationary" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY
  "swimming_pool" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL
  "swimming_open_water" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER
  "table_tennis" -> ExerciseSessionRecord.EXERCISE_TYPE_TABLE_TENNIS
  "badminton" -> ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON
  "tennis" -> ExerciseSessionRecord.EXERCISE_TYPE_TENNIS
  "soccer" -> ExerciseSessionRecord.EXERCISE_TYPE_SOCCER
  "basketball" -> ExerciseSessionRecord.EXERCISE_TYPE_BASKETBALL
  "volleyball" -> ExerciseSessionRecord.EXERCISE_TYPE_VOLLEYBALL
  "elliptical" -> ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL
  "rowing_machine" -> ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE
  "stair_climbing_machine" -> ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE
  "stair_climbing" -> ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING
  "yoga" -> ExerciseSessionRecord.EXERCISE_TYPE_YOGA
  "pilates" -> ExerciseSessionRecord.EXERCISE_TYPE_PILATES
  "exercise_class" -> ExerciseSessionRecord.EXERCISE_TYPE_EXERCISE_CLASS
  "strength_training" -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
  "high_intensity_interval_training" -> ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING
  "boot_camp" -> ExerciseSessionRecord.EXERCISE_TYPE_BOOT_CAMP
  "martial_arts" -> ExerciseSessionRecord.EXERCISE_TYPE_MARTIAL_ARTS
  "boxing" -> ExerciseSessionRecord.EXERCISE_TYPE_BOXING
  "fencing" -> ExerciseSessionRecord.EXERCISE_TYPE_FENCING
  "dancing" -> ExerciseSessionRecord.EXERCISE_TYPE_DANCING
  "gymnastics" -> ExerciseSessionRecord.EXERCISE_TYPE_GYMNASTICS
  "skating" -> ExerciseSessionRecord.EXERCISE_TYPE_SKATING
  "ice_skating" -> ExerciseSessionRecord.EXERCISE_TYPE_ICE_SKATING
  "ice_hockey" -> ExerciseSessionRecord.EXERCISE_TYPE_ICE_HOCKEY
  "frisbee_disc" -> ExerciseSessionRecord.EXERCISE_TYPE_FRISBEE_DISC
  "handball" -> ExerciseSessionRecord.EXERCISE_TYPE_HANDBALL
  "baseball" -> ExerciseSessionRecord.EXERCISE_TYPE_BASEBALL
  "softball" -> ExerciseSessionRecord.EXERCISE_TYPE_SOFTBALL
  "cricket" -> ExerciseSessionRecord.EXERCISE_TYPE_CRICKET
  "rugby" -> ExerciseSessionRecord.EXERCISE_TYPE_RUGBY
  "squash" -> ExerciseSessionRecord.EXERCISE_TYPE_SQUASH
  "sailing" -> ExerciseSessionRecord.EXERCISE_TYPE_SAILING
  "surfing" -> ExerciseSessionRecord.EXERCISE_TYPE_SURFING
  "rowing" -> ExerciseSessionRecord.EXERCISE_TYPE_ROWING
  "paddling" -> ExerciseSessionRecord.EXERCISE_TYPE_PADDLING
  "rock_climbing" -> ExerciseSessionRecord.EXERCISE_TYPE_ROCK_CLIMBING
  "paragliding" -> ExerciseSessionRecord.EXERCISE_TYPE_PARAGLIDING
  else -> ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
}

/** The band's stages (sleep_segments.stage); a nap is plain sleep. */
private fun sleepStage(stage: Any?): Int = when (stage) {
  "light" -> SleepSessionRecord.STAGE_TYPE_LIGHT
  "deep" -> SleepSessionRecord.STAGE_TYPE_DEEP
  "rem" -> SleepSessionRecord.STAGE_TYPE_REM
  "awake" -> SleepSessionRecord.STAGE_TYPE_AWAKE
  "nap" -> SleepSessionRecord.STAGE_TYPE_SLEEPING
  else -> SleepSessionRecord.STAGE_TYPE_UNKNOWN
}

private fun instant(value: Any?) = Instant.ofEpochMilli((value as Number).toLong())

/** One record of packages/storage HealthRecord; throws IllegalArgumentException when Health Connect would refuse it. */
private fun toRecord(r: Map<String, Any?>): Record {
  val start = instant(r["start"])
  val end = instant(r["end"])
  // A night carries the zone it was read in; the rest is the band's home zone.
  val zone = (r["zone"] as String?)?.let { runCatching { ZoneId.of(it) }.getOrElse { throw IllegalArgumentException("Unknown zone $it") } } ?: ZONE
  val startOffset = zone.rules.getOffset(start)
  val endOffset = zone.rules.getOffset(end)
  val id = r["id"] as String
  val version = (r["version"] as Number).toLong()
  // Workouts are started on the band: actively recorded by it; the rest of the day is recorded on its own.
  val metadata = if (r["kind"] == "workout") Metadata.activelyRecorded(BAND, id, version) else Metadata.autoRecorded(BAND, id, version)
  return when (r["kind"]) {
    "workout" -> ExerciseSessionRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      exerciseType = exerciseType(r["activity"] as String?), title = r["title"] as String?,
    )
    "hr60" -> HeartRateRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      samples = (r["samples"] as List<*>).map {
        val sample = it as Map<*, *>
        HeartRateRecord.Sample(instant(sample["time"]), (sample["bpm"] as Number).toLong())
      },
    )
    "steps15" -> StepsRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      count = (r["count"] as Number).toLong(),
    )
    "kcal15" -> ActiveCaloriesBurnedRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      energy = Energy.kilocalories((r["kcal"] as Number).toDouble()),
    )
    "distance15" -> DistanceRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      distance = Length.meters((r["meters"] as Number).toDouble()),
    )
    "spo2" -> OxygenSaturationRecord(
      time = start, zoneOffset = startOffset, metadata = metadata, percentage = Percentage((r["percent"] as Number).toDouble()),
    )
    "sleep" -> SleepSessionRecord(
      startTime = start, startZoneOffset = startOffset, endTime = end, endZoneOffset = endOffset, metadata = metadata,
      stages = (r["stages"] as List<*>).map {
        val stage = it as Map<*, *>
        SleepSessionRecord.Stage(instant(stage["start"]), instant(stage["end"]), sleepStage(stage["stage"]))
      },
    )
    else -> throw IllegalArgumentException("Unknown kind ${r["kind"]}")
  }
}

/** Health Connect's own permission screen on Android 13 and below, through Expo's activity results. */
private class PermissionsContract : AppContextActivityResultContract<HashSet<String>, Set<String>> {
  private val inner = PermissionController.createRequestPermissionResultContract()
  override fun createIntent(context: Context, input: HashSet<String>): Intent = inner.createIntent(context, input)
  override fun parseResult(input: HashSet<String>, resultCode: Int, intent: Intent?): Set<String> = inner.parseResult(resultCode, intent)
}

class HealthConnectModule : Module() {
  private lateinit var permissions: AppContextActivityResultLauncher<HashSet<String>, Set<String>>
  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("No context")
  private val client: HealthConnectClient
    get() = HealthConnectClient.getOrCreate(context)

  override fun definition() = ModuleDefinition {
    Name("HealthConnect")

    RegisterActivityContracts {
      permissions = registerForActivityResult(PermissionsContract())
    }

    Function("availability") {
      when (HealthConnectClient.getSdkStatus(context)) {
        HealthConnectClient.SDK_AVAILABLE -> "available"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
        else -> "unavailable"
      }
    }

    AsyncFunction("grantedTypes") Coroutine { ->
      typesOf(client.permissionController.getGrantedPermissions())
    }

    AsyncFunction("requestTypes") Coroutine { types: List<String> ->
      // Only what is missing: Health Connect closes its screen when any permission asked for is user-fixed, even a
      // granted one.
      val wanted = (types.mapNotNull(PERMISSIONS::get) - client.permissionController.getGrantedPermissions()).toHashSet()
      if (wanted.isNotEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        // From Android 14 they are runtime permissions: the contract would go through requestPermissions, whose answer
        // never reaches Expo's activity results, so ask through Expo's permissions service instead.
        val service = appContext.permissions ?: throw CodedException("No permissions service")
        suspendCancellableCoroutine<Unit> { done ->
          service.askForPermissions({ if (done.isActive) done.resume(Unit) }, *wanted.toTypedArray())
        }
      } else if (wanted.isNotEmpty()) {
        withContext(Dispatchers.Main) { permissions.launch(wanted) }
      }
      typesOf(client.permissionController.getGrantedPermissions())
    }

    /**
     * Upserts by clientRecordId: the same version is ignored, a newer one replaces. A record Health Connect would refuse
     * is left out and reported; a failure of the call itself (limit, store gone) rejects the promise.
     */
    AsyncFunction("write") Coroutine { records: List<Map<String, Any?>> ->
      val rejected = mutableListOf<Map<String, String>>()
      val valid = records.mapNotNull { r ->
        try {
          toRecord(r)
        } catch (e: IllegalArgumentException) {
          rejected.add(mapOf("id" to (r["id"] as? String ?: "?"), "reason" to (e.message ?: "invalid")))
          null
        }
      }
      // ponytail: insertRecords is all or nothing; a refusal only found by Health Connect fails the batch, split it then.
      if (valid.isNotEmpty()) client.insertRecords(valid)
      mapOf("rejected" to rejected)
    }

    /** Deletes every record of these types written by this app; Health Connect never lets it touch other apps' data. */
    AsyncFunction("removeIds") Coroutine { type: String, ids: List<String> ->
      val record = RECORD_CLASSES[type] ?: throw CodedException("Unknown type $type")
      client.deleteRecords(record, recordIdsList = emptyList(), clientRecordIdsList = ids)
    }

    AsyncFunction("removeOurs") Coroutine { types: List<String> ->
      for (type in types) RECORD_CLASSES[type]?.let { client.deleteRecords(it, TimeRangeFilter.after(Instant.EPOCH)) }
    }

    /** Whether Health Connect opened the app to show its privacy policy. */
    Function("openedForPolicy") {
      appContext.currentActivity?.intent?.action.let { it == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" || it == "android.intent.action.VIEW_PERMISSION_USAGE" }
    }
  }
}
