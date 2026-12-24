package io.github.shishiracharjee.snakeludo

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat

/** Shows the game, which is the page in android/web plus the shared scripts, and lends it what only an app can do. */
class MainActivity : ComponentActivity() {
    private lateinit var frame: FrameLayout
    private lateinit var web: WebView
    private var insets = "0px,0px,0px,0px"
    private var ready = false
    private var crashes = 0
    private var lastCrash = 0L
    private var online = false   // in a room with other phones, so the game has to go on while the app is hidden

    private val assets by lazy {
        WebViewAssetLoader.Builder().addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val started = SystemClock.uptimeMillis()
        // The opening picture stays until the game is drawn, but never for longer than 5 seconds.
        installSplashScreen().setKeepOnScreenCondition { !ready && SystemClock.uptimeMillis() - started < 5000 }
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        frame = FrameLayout(this).apply { setBackgroundColor(Color.rgb(15, 76, 134)) }
        setContentView(frame)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 28) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        hideBars()
        ViewCompat.setOnApplyWindowInsetsListener(frame) { _, all ->
            // The keyboard makes the page shorter; a camera hole only moves the buttons aside.
            frame.setPadding(0, 0, 0, all.getInsets(WindowInsetsCompat.Type.ime()).bottom)
            val i = all.getInsets(WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.systemBars())
            val d = resources.displayMetrics.density
            insets = listOf(i.top, i.right, i.bottom, i.left).joinToString(",") { "${(it / d).toInt()}px" }
            sendInsets()
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("!!(self.SL_APP && SL_APP.back())") { if (it != "true") moveTaskToBack(true) }
            }
        })
        openGame(codeIn(intent))
        // The page needs what browsers learned by version 111, from March 2023.
        val version = WebViewCompat.getCurrentWebViewPackage(this)?.versionName?.substringBefore('.')?.toIntOrNull()
        if (version != null && version < 111) askForUpdate()
    }

    private fun askForUpdate() {
        ready = true
        if (isFinishing || isDestroyed) return
        AlertDialog.Builder(this).setTitle(R.string.webview_title).setMessage(R.string.webview_text)
            .setPositiveButton(R.string.webview_update) { _, _ ->
                val name = WebViewCompat.getCurrentWebViewPackage(this)?.packageName ?: "com.google.android.webview"
                try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$name"))) } catch (e: ActivityNotFoundException) { /* no store */ }
            }
            .setNegativeButton(android.R.string.cancel, null).show()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openGame(code: String?, load: Boolean = true) {
        ready = false
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = 100   // the board and its buttons are laid out to fit the screen
            overScrollMode = WebView.OVER_SCROLL_NEVER
            isHapticFeedbackEnabled = false
            setOnLongClickListener { false }
            setBackgroundColor(Color.TRANSPARENT)
            if (Build.VERSION.SDK_INT >= 26) setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            addJavascriptInterface(Bridge(), "Native")
            webViewClient = Client()
        }
        frame.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        if (load) web.loadUrl(HOME + if (code != null) "#$code" else "")
    }

    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            assets.shouldInterceptRequest(request.url)

        // Only the game itself opens in here.
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
            try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (e: ActivityNotFoundException) { /* no browser */ }
            return true
        }

        override fun onPageFinished(view: WebView, url: String) = sendInsets()

        // Android took the page's memory back: open it again, and it picks up the saved game.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            frame.removeView(view)
            view.destroy()
            // Once in a while is normal. Again and again within a minute means that this phone's WebView is broken.
            val now = SystemClock.uptimeMillis()
            if (now - lastCrash > 60_000) crashes = 0
            lastCrash = now
            openGame(null, load = ++crashes < 3)
            if (crashes >= 3) askForUpdate()
            return true
        }
    }

    /** What app.js calls. These run on a thread of the page, not on the main one. */
    private inner class Bridge {
        @JavascriptInterface fun ready() = runOnUiThread { ready = true; sendInsets() }

        @JavascriptInterface fun online(on: Boolean) = runOnUiThread {
            online = on
            if (!on) RoomService.stop(this@MainActivity)
        }

        @JavascriptInterface fun playing(on: Boolean) = runOnUiThread {
            val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            if (on) window.addFlags(flag) else window.clearFlags(flag)
        }

        @JavascriptInterface fun share(text: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            startActivity(Intent.createChooser(send, null))
        }

        @JavascriptInterface fun rotate() = runOnUiThread {
            val tall = resources.configuration.orientation == Configuration.ORIENTATION_PORTRAIT
            requestedOrientation = if (tall) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
        }

        @JavascriptInterface fun quit() = runOnUiThread { finishAndRemoveTask() }

        @JavascriptInterface fun haptic(kind: String) = vibrate(kind)
    }

    @Suppress("DEPRECATION")   // the newer calls need Android 12
    private fun vibrate(kind: String) {
        val motor = getSystemService(VIBRATOR_SERVICE) as? Vibrator ?: return
        if (!motor.hasVibrator()) return
        val beat = when (kind) {
            "tick" -> longArrayOf(0, 18)
            "turn" -> longArrayOf(0, 30, 90, 30)
            "good" -> longArrayOf(0, 25, 60, 45)
            "bad" -> longArrayOf(0, 160)
            "win" -> longArrayOf(0, 50, 70, 50, 70, 180)
            else -> return
        }
        if (Build.VERSION.SDK_INT >= 26) motor.vibrate(VibrationEffect.createWaveform(beat, -1)) else motor.vibrate(beat, -1)
    }

    private fun sendInsets() {
        val (t, r, b, l) = insets.split(",")
        web.evaluateJavascript("(s=>{s.setProperty('--sat','$t');s.setProperty('--sar','$r');s.setProperty('--sab','$b');s.setProperty('--sal','$l')})(document.documentElement.style)", null)
    }

    private fun hideBars() {
        WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }

    override fun onPause() {
        super.onPause()
        if (online && !isFinishing) RoomService.start(this)
    }

    override fun onStop() {
        super.onStop()
        if (!online) web.onPause()
    }

    override fun onStart() {
        super.onStart()
        web.onResume()
    }

    override fun onResume() {
        super.onResume()
        RoomService.stop(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val code = codeIn(intent) ?: return
        web.evaluateJavascript("self.SL_APP && SL_APP.invite('$code')", null)
    }

    override fun onDestroy() {
        RoomService.stop(this)
        frame.removeView(web)
        web.destroy()
        super.onDestroy()
    }

    /** The room code at the end of an invite link, if it is one. */
    private fun codeIn(intent: Intent?): String? = codeIn(intent?.takeIf { it.action == Intent.ACTION_VIEW }?.data)

    private fun codeIn(link: Uri?): String? = link?.fragment?.uppercase()?.takeIf { it.matches(Regex("[A-Z0-9]{5}")) }

    private companion object {
        const val HOME = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}/index.html"
    }
}
