package expo.modules.blockdistractions

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AppBlockActivationReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val apps = intent.getStringArrayListExtra("blocked_apps") ?: return
        val tasks = intent.getStringExtra("pending_tasks").orEmpty()
        val preferences = context.getSharedPreferences(
            "BlockDistractionsPrefs",
            Context.MODE_PRIVATE
        )
        preferences.edit()
            .putStringSet("blocked_apps", apps.toSet())
            .putString("pending_tasks", tasks)
            .commit()
    }
}
