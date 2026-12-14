package io.github.geni2008.hundertmalhundert

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId

/**
 * Liest Schlaf und Schritte aus Health Connect. Samsung Health schreibt seine Daten dort hinein,
 * wenn das in Samsung Health unter Einstellungen → Health Connect eingeschaltet ist.
 * Es wird nur gelesen, nichts geschrieben. Die Daten gehen nur an die App selbst (die Website im Handy-Speicher).
 */
class Gesundheit(private val ctx: Context) {
    companion object {
        val SCHLAF = HealthPermission.getReadPermission(SleepSessionRecord::class)
        val SCHRITTE = HealthPermission.getReadPermission(StepsRecord::class)
        val RECHTE = setOf(SCHLAF, SCHRITTE)
    }

    private val client by lazy { HealthConnectClient.getOrCreate(ctx) }

    fun sdkStatus(): String = when (HealthConnectClient.getSdkStatus(ctx)) {
        HealthConnectClient.SDK_AVAILABLE -> "ok"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update"
        else -> "fehlt"
    }

    suspend fun status(): JSONObject {
        val s = sdkStatus()
        val j = JSONObject().put("status", s)
        if (s == "ok") {
            val g = client.permissionController.getGrantedPermissions()
            j.put("schlaf", g.contains(SCHLAF)).put("schritte", g.contains(SCHRITTE))
        }
        return j
    }

    /** Schlaf-Abschnitte als [Beginn, Ende] in "lokaler Zeit als UTC-Millisekunden" (wie beim Samsung-Import) und Schritte pro Tag. */
    suspend fun lesen(tage: Int): JSONObject {
        val zone = ZoneId.systemDefault()
        val heute = LocalDate.now(zone)
        val von = heute.minusDays(tage.coerceIn(1, 60).toLong())
        val g = client.permissionController.getGrantedPermissions()
        val out = JSONObject()

        if (g.contains(SCHLAF)) {
            val liste = JSONArray()
            var token: String? = null
            do {
                val antwort = client.readRecords(
                    ReadRecordsRequest(
                        recordType = SleepSessionRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(von.minusDays(1).atStartOfDay(zone).toInstant(), Instant.now()),
                        pageToken = token,
                    )
                )
                for (r in antwort.records) {
                    val so = r.startZoneOffset ?: zone.rules.getOffset(r.startTime)
                    val eo = r.endZoneOffset ?: zone.rules.getOffset(r.endTime)
                    liste.put(
                        JSONArray()
                            .put(r.startTime.toEpochMilli() + so.totalSeconds * 1000L)
                            .put(r.endTime.toEpochMilli() + eo.totalSeconds * 1000L)
                            .put(r.metadata.dataOrigin.packageName)
                    )
                }
                token = antwort.pageToken
            } while (!token.isNullOrEmpty())
            out.put("schlaf", liste)
        }

        if (g.contains(SCHRITTE)) {
            val tageListe = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(von.atStartOfDay(), heute.plusDays(1).atStartOfDay()),
                    timeRangeSlicer = Period.ofDays(1),
                )
            )
            val s = JSONObject()
            for (t in tageListe) {
                val n = t.result[StepsRecord.COUNT_TOTAL]
                if (n != null && n > 0) s.put(t.startTime.toLocalDate().toString(), n)
            }
            out.put("schritte", s)
        }
        return out
    }

    fun einstellungenIntent(): Intent =
        try { HealthConnectClient.getHealthConnectManageDataIntent(ctx) }
        catch (e: Exception) { Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS) }

    fun installierenIntent(): Intent =
        Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding"))
            .setPackage("com.android.vending")
}
