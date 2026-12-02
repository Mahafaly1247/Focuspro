export const ANDROID_MANIFEST_SNIPPET = `<!-- AndroidManifest.xml — Permissions système requises pour FocusPro natif -->
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools"
    package="com.focuspro.app">

    <!-- Suivi du temps d'utilisation des applications (UsageStatsManager) -->
    <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS"
        tools:ignore="ProtectedPermissions" />

    <!-- Affichage de l'écran de blocage par-dessus les applications bloquées -->
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <!-- Persistance des sessions et blocages après redémarrage du téléphone -->
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:name=".FocusProApp"
        android:allowBackup="false"
        android:label="FocusPro">

        <!-- Service d'accessibilité pour détecter l'app au premier plan en temps réel -->
        <service
            android:name=".service.FocusAccessibilityService"
            android:exported="false"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <!-- Récepteur de démarrage pour restaurer limites et mode strict après reboot -->
        <receiver
            android:name=".receiver.BootCompletedReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.LOCKED_BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
    </application>
</manifest>`;

export const ANDROID_KOTLIN_BUNDLE = `// FocusPro Native Android Bridge (Kotlin)
// Inclut : UsageStatsManager, AccessibilityService Blocker, BootCompletedReceiver

package com.focuspro.app.service

import android.accessibilityservice.AccessibilityService
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import java.util.Calendar

class FocusAccessibilityService : AccessibilityService() {
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName) return

        val prefs = getSharedPreferences("focuspro_rules", Context.MODE_PRIVATE)
        val blockedSet = prefs.getStringSet("blocked_packages", emptySet()) ?: emptySet()
        val strictUntil = prefs.getLong("strict_until_ms", 0L)

        if (blockedSet.contains(pkg) || (System.currentTimeMillis() < strictUntil && isDistraction(pkg))) {
            // Ramener l'utilisateur vers l'écran de blocage FocusPro
            val lockIntent = Intent(this, Class.forName("com.focuspro.app.LockOverlayActivity")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                putExtra("blocked_package", pkg)
            }
            startActivity(lockIntent)
        }
    }

    override fun onInterrupt() {}

    private fun isDistraction(pkg: String): Boolean {
        val prefs = getSharedPreferences("focuspro_rules", Context.MODE_PRIVATE)
        return prefs.getStringSet("focus_blocked_packages", emptySet())?.contains(pkg) == true
    }
}

object UsageTracker {
    fun getTodayUsageSeconds(context: Context): Map<String, Long> {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val stats = usm.queryUsageStats(
            UsageStatsManager.INTERVAL_DAILY,
            cal.timeInMillis,
            System.currentTimeMillis()
        )
        return stats.associate { it.packageName to (it.totalTimeInForeground / 1000L) }
    }
}

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_LOCKED_BOOT_COMPLETED) {
            // Réactiver le service de surveillance et les alarmes WorkManager après redémarrage
            val serviceIntent = Intent(context, Class.forName("com.focuspro.app.service.FocusMonitorService"))
            context.startForegroundService(serviceIntent)
        }
    }
}
`;
