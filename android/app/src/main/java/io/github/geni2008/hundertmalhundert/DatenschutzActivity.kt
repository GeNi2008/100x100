package io.github.geni2008.hundertmalhundert

import android.app.Activity
import android.os.Bundle
import android.util.TypedValue
import android.widget.ScrollView
import android.widget.TextView

/** Wird von Health Connect angezeigt, wenn man wissen will, wofür die App die Daten braucht. */
class DatenschutzActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 22f, resources.displayMetrics).toInt()
        val text = TextView(this).apply {
            setTextColor(0xFFECEEE4.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setLineSpacing(0f, 1.3f)
            setPadding(pad, pad * 2, pad, pad)
            text = """
                100 × 100 – wofür die Gesundheitsdaten?

                Die App liest aus Health Connect nur zwei Dinge: deine Schlafzeiten und deine Schritte pro Tag. Damit zeigt sie den Schlaf im Körper-Tab, rechnet deine Tagesform aus und füllt den Schritte-Ring.

                Die Daten bleiben auf diesem Handy im Speicher der App. Sie werden an niemanden geschickt, nicht verkauft und nicht für Werbung benutzt. Die App schreibt nichts in Health Connect.

                Die Erlaubnis kannst du jederzeit in Health Connect wieder wegnehmen.
            """.trimIndent()
        }
        setContentView(ScrollView(this).apply { setBackgroundColor(0xFF1F2E2B.toInt()); addView(text) })
    }
}
