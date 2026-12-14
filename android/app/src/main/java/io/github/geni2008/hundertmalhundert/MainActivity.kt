package io.github.geni2008.hundertmalhundert

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.speech.tts.TextToSpeech
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * 100 × 100 als Android-App: zeigt die Website (Updates kommen weiter automatisch)
 * und gibt ihr über "window.HundertApp" Zugriff auf Health Connect, Sprachausgabe, Bildschirm-an, Teilen und Speichern.
 */
class MainActivity : ComponentActivity() {
    companion object {
        const val START = "https://geni2008.github.io/100x100/"
        const val HOST = "geni2008.github.io"
        const val PFAD = "/100x100"
        val TAFEL = Color.parseColor("#1F2E2B")
    }

    private lateinit var web: WebView
    private val gesundheit by lazy { Gesundheit(this) }
    private var tts: TextToSpeech? = null
    private var ttsBereit = false
    private var dateiCallback: ValueCallback<Array<Uri>>? = null
    private var fotoUri: Uri? = null
    private var fotoDatei: File? = null
    private var kameraAnfrage: PermissionRequest? = null
    private var rechteId: String? = null

    private val kameraErlaubnis = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        val r = kameraAnfrage; kameraAnfrage = null
        if (r != null) { if (ok) r.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else r.deny() }
    }

    private val dateiWahl = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val cb = dateiCallback; dateiCallback = null
        var uris: Array<Uri>? = null
        if (res.resultCode == RESULT_OK) {
            val d = res.data
            val clip = d?.clipData
            uris = when {
                clip != null && clip.itemCount > 0 -> Array(clip.itemCount) { clip.getItemAt(it).uri }
                d?.data != null -> arrayOf(d.data!!)
                fotoDatei?.let { it.exists() && it.length() > 0 } == true -> arrayOf(fotoUri!!)
                else -> null
            }
        }
        fotoUri = null; fotoDatei = null
        cb?.onReceiveValue(uris)
    }

    private val gesundheitErlaubnis = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { erteilt ->
        val id = rechteId; rechteId = null
        if (id != null) antwort(id, JSONObject()
            .put("schlaf", erteilt.contains(Gesundheit.SCHLAF))
            .put("schritte", erteilt.contains(Gesundheit.SCHRITTE)))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false; isAppearanceLightNavigationBars = false
        }

        web = WebView(this).apply { setBackgroundColor(TAFEL) }
        val rahmen = FrameLayout(this).apply { setBackgroundColor(TAFEL); addView(web) }
        setContentView(rahmen)
        ViewCompat.setOnApplyWindowInsetsListener(rahmen) { v, insets ->         // Inhalt nicht unter Statusleiste/Kamera-Loch/Tastatur
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION") databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString HundertApp/${BuildConfig.VERSION_NAME}"
        }
        web.addJavascriptInterface(Bruecke(), "HundertApp")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.scheme == "https" && u.host == HOST && (u.path ?: "").startsWith(PFAD)) return false
                extern(u); return true                                               // fremde Seiten im Browser öffnen
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (request.origin.host != HOST || !request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { request.deny(); return@runOnUiThread }
                    if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                    } else {
                        kameraAnfrage?.deny(); kameraAnfrage = request
                        kameraErlaubnis.launch(Manifest.permission.CAMERA)
                    }
                }
            }

            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                dateiCallback?.onReceiveValue(null); dateiCallback = cb
                val auswahl = params.createIntent().apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                var intent = auswahl
                val bild = params.acceptTypes.any { it.startsWith("image") }
                val kameraErlaubt = ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                if (bild && params.isCaptureEnabled && kameraErlaubt) {                // Foto direkt aufnehmen oder aus der Galerie
                    val ordner = File(cacheDir, "fotos").apply { mkdirs() }
                    val f = File(ordner, "foto-${System.currentTimeMillis()}.jpg")
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.dateien", f)
                    fotoDatei = f; fotoUri = uri
                    val kamera = Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, uri)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    intent = Intent.createChooser(auswahl, "Foto").putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(kamera))
                }
                return try { dateiWahl.launch(intent); true } catch (e: ActivityNotFoundException) { dateiCallback = null; cb.onReceiveValue(null); false }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })

        tts = TextToSpeech(this) { st ->
            if (st == TextToSpeech.SUCCESS) { tts?.language = Locale.GERMANY; ttsBereit = true }
        }

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(START)
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onResume() {
        super.onResume(); web.onResume()
        web.evaluateJavascript("window.dispatchEvent(new Event('hundertapp-aktiv'))", null)
    }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onDestroy() { tts?.shutdown(); web.destroy(); super.onDestroy() }

    private fun extern(u: Uri) {
        try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: ActivityNotFoundException) { Toast.makeText(this, "Kein Programm zum Öffnen", Toast.LENGTH_SHORT).show() }
    }

    private fun antwort(id: String, json: JSONObject) = runOnUiThread {
        web.evaluateJavascript("window.hundertAntwort && window.hundertAntwort(${JSONObject.quote(id)}, $json)", null)
    }

    /** Alles, was die Website über window.HundertApp aufrufen kann. */
    inner class Bruecke {
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface fun sprechen(text: String) {
            runOnUiThread { if (ttsBereit) tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "ansage") }
        }

        @JavascriptInterface fun wach(an: Boolean) {
            runOnUiThread { if (an) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        }

        @JavascriptInterface fun teilen(text: String) {
            runOnUiThread {
                val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
                startActivity(Intent.createChooser(i, null))
            }
        }

        /** Speichert eine Textdatei (Sicherung, CSV, Obsidian) im Ordner Downloads. */
        @JavascriptInterface fun speichern(name: String, typ: String, inhalt: String): Boolean = try {
            val werte = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name.replace(Regex("[^A-Za-z0-9._ -]"), "_"))
                put(MediaStore.Downloads.MIME_TYPE, typ)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, werte) ?: throw IllegalStateException("kein Speicherplatz")
            contentResolver.openOutputStream(uri)!!.use { it.write(inhalt.toByteArray(Charsets.UTF_8)) }
            werte.clear(); werte.put(MediaStore.Downloads.IS_PENDING, 0)
            contentResolver.update(uri, werte, null, null)
            true
        } catch (e: Exception) { false }

        @JavascriptInterface fun oeffnen(url: String) { runOnUiThread { extern(Uri.parse(url)) } }

        @JavascriptInterface fun gesundheitStatus(id: String) {
            lifecycleScope.launch {
                val j = try { withContext(Dispatchers.IO) { gesundheit.status() } } catch (e: Exception) { JSONObject().put("status", "fehler").put("fehler", e.message ?: e.javaClass.simpleName) }
                antwort(id, j)
            }
        }

        @JavascriptInterface fun gesundheitAnfragen(id: String) {
            runOnUiThread {
                try { rechteId = id; gesundheitErlaubnis.launch(Gesundheit.RECHTE) }
                catch (e: Exception) { rechteId = null; antwort(id, JSONObject().put("fehler", e.message ?: e.javaClass.simpleName)) }
            }
        }

        @JavascriptInterface fun gesundheitLesen(id: String, tage: Int) {
            lifecycleScope.launch {
                val j = try { withContext(Dispatchers.IO) { gesundheit.lesen(tage) } } catch (e: Exception) { JSONObject().put("fehler", e.message ?: e.javaClass.simpleName) }
                antwort(id, j)
            }
        }

        @JavascriptInterface fun gesundheitEinstellungen() {
            runOnUiThread { try { startActivity(gesundheit.einstellungenIntent()) } catch (e: Exception) { Toast.makeText(this@MainActivity, "Health Connect nicht gefunden", Toast.LENGTH_SHORT).show() } }
        }

        @JavascriptInterface fun gesundheitInstallieren() {
            runOnUiThread { try { startActivity(gesundheit.installierenIntent()) } catch (e: Exception) { extern(Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata")) } }
        }
    }
}
