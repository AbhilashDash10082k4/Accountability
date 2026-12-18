package expo.modules.blockdistractions

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AppBlockActivationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val policyDate = intent.getStringExtra("policy_date") ?: return
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        if (policyDate != today) return

        val apps = intent.getStringArrayListExtra("blocked_apps")?.toSet().orEmpty()
        val tasks = intent.getStringExtra("pending_tasks").orEmpty()
        if (apps.isEmpty() || tasks.isBlank()) return
        val preferences = context.getSharedPreferences(
            "BlockDistractionsPrefs",
            Context.MODE_PRIVATE
        )
        preferences.edit()
            .putStringSet("blocked_apps", apps)
            .putString("pending_tasks", tasks)
            .commit()
    }
}
