package io.github.shishiracharjee.snakeludo

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Keeps an online room alive while its player is in another app, for example to send the code to a friend.
 * Android allows this kind of service about 3 minutes; after that the room lives only as long as Android lets the app.
 */
class RoomService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notes = getSystemService(NotificationManager::class.java)
        val builder = if (Build.VERSION.SDK_INT >= 26) {
            notes.createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.room_channel), NotificationManager.IMPORTANCE_LOW))
            Notification.Builder(this, CHANNEL)
        } else @Suppress("DEPRECATION") Notification.Builder(this)
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val note = builder.setSmallIcon(R.drawable.ic_room).setContentTitle(getString(R.string.room_open))
            .setContentText(getString(R.string.room_back)).setContentIntent(open).setOngoing(true).build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE) else startForeground(1, note)
        if (intent?.action == STOP) stopSelf()
        return START_NOT_STICKY
    }

    override fun onTimeout(startId: Int) = stopSelf()

    companion object {
        private const val CHANNEL = "room"
        private const val STOP = "stop"
        private var asked = false

        fun start(context: Context) {
            val intent = Intent(context, RoomService::class.java)
            // Android can refuse when the app is already in the background; the room then just reconnects later.
            try {
                if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
                asked = true
            } catch (e: IllegalStateException) { /* refused */ }
        }

        // Asks the service to stop itself: Android ends an app that stops one before it has shown its notification.
        fun stop(context: Context) {
            if (!asked) return
            asked = false
            val intent = Intent(context, RoomService::class.java)
            try { context.startService(intent.setAction(STOP)) } catch (e: IllegalStateException) { context.stopService(intent) }
        }
    }
}
