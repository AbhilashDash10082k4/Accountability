package expo.modules.blockdistractions

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AppBlockBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val prefs = context.getSharedPreferences("BlockDistractionsPrefs", Context.MODE_PRIVATE)
        val triggerAt = prefs.getLong("activation_at", 0L)
        val policyDate = prefs.getString("activation_date", null) ?: return
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        if (policyDate != today || triggerAt <= System.currentTimeMillis()) {
            prefs.edit()
                .remove("activation_at")
                .remove("activation_date")
                .remove("activation_apps")
                .remove("activation_tasks")
                .commit()
            return
        }
        val apps = prefs.getStringSet("activation_apps", emptySet())?.toList().orEmpty()
        val tasks = prefs.getString("activation_tasks", "").orEmpty()
        if (apps.isEmpty() || tasks.isBlank()) return
        val activationIntent = Intent(context, AppBlockActivationReceiver::class.java).apply {
            putStringArrayListExtra("blocked_apps", ArrayList(apps))
            putExtra("policy_date", policyDate)
            putExtra("pending_tasks", tasks)
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context, 1402, activationIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
    }
}
