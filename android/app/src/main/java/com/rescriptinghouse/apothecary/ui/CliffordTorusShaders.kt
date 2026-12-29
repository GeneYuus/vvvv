package com.rescriptinghouse.apothecary.ui

import android.content.SharedPreferences
import android.graphics.RuntimeShader
import android.os.Build
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.withInfiniteAnimationFrameMillis
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.platform.LocalDensity
import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * CliffordTorusShaders.kt
 * ============================================================================
 * Native Kotlin Android API 33+ AGSL (`RuntimeShader`) Unified 6-Mode
 * Mathematical Scalar-Field & Metric Morph Engine + Zero-Shader Static Frosted
 * Mobile Header Default & Per-Slot Customization Store.
 *
 * Synchronized 1:1 with `src/utils/cliffordTorusShaderLibrary.ts`:
 *   - Mode 0 (`torus_venn_mosaic`): Variable-steepness soft-XOR Venn parity mosaic
 *   - Mode 1 (`torus_solar_caustics`): 3D domain-warped ridged multifractal caustics
 *   - Mode 2 (`torus_chromatic_contours`): 3D cellular mitosis concentric bullseyes
 *   - Mode 3 (`torus_bauhaus_patchwork`): Trilinear cubic voxel lattice
 *   - Mode 4 (`voronoi_polar`): 12-fold starburst anisotropic Polar Voronoi
 *   - Mode 5 (`voronoi_wave`): Sinusoidal concentric Glacial Wave Voronoi
 *   - Morphs coordinate metrics, scalar potentials, and 8-stop palette ramps over
 *     `580ms` (`CubicBezierEasing(0.22f, 1f, 0.36f, 1f)`) inside ONE persistent
 *     AGSL shader with zero `Crossfade` or RGB output blending.
 * ============================================================================
 */

enum class BackdropAnimationMode(
    val storageId: String,
    val displayLabel: String,
    val agslModeIndex: Int,
    val usesCliffordEngine: Boolean
) {
    TORUS_VENN_MOSAIC("torus_venn_mosaic", "Venn Mosaic", 0, true),
    TORUS_SOLAR_CAUSTICS("torus_solar_caustics", "Caustic Flow", 1, true),
    TORUS_CHROMATIC_CONTOURS("torus_chromatic_contours", "Cell Contours", 2, true),
    TORUS_BAUHAUS_PATCHWORK("torus_bauhaus_patchwork", "Wave Quilt", 3, true),
    VORONOI_POLAR("voronoi_polar", "Polar Voronoi", 4, false),
    VORONOI_WAVE("voronoi_wave", "Wave Voronoi", 5, false),
    NONE("none", "Static", -1, false);

    val usesUnifiedMathShader: Boolean
        get() = agslModeIndex in 0..5

    companion object {
        fun fromId(id: String?): BackdropAnimationMode =
            entries.firstOrNull { it.storageId == id } ?: TORUS_VENN_MOSAIC

        fun resolveForSlot(
            slot: AppBackdropSlotKey,
            selected: BackdropAnimationMode,
            lockPolarReplacement: BackdropAnimationMode = TORUS_VENN_MOSAIC
        ): BackdropAnimationMode {
            if (slot == AppBackdropSlotKey.LOCK_SCREEN && selected == VORONOI_POLAR) {
                return if (lockPolarReplacement.usesCliffordEngine) lockPolarReplacement else TORUS_VENN_MOSAIC
            }
            return selected
        }
    }
}

enum class CliffordPalettePreset(val storageId: String, val displayLabel: String) {
    EMERALD_OBSIDIAN("emerald_obsidian", "Frosted Emerald"),
    GLACIAL_MARINE("glacial_marine", "Glacial Marine"),
    SMOKED_ROSE_EMERALD("smoked_rose_emerald", "Rose & Emerald"),
    VIDEO_AUTHENTIC("video_authentic", "Studio Chromatic");

    companion object {
        fun fromId(id: String?): CliffordPalettePreset =
            entries.firstOrNull { it.storageId == id } ?: EMERALD_OBSIDIAN
    }
}

enum class AppBackdropSlotKey(val storageId: String, val displayLabel: String) {
    LOCK_SCREEN("lock_screen", "Lock Screen"),
    HOME("home", "Home"),
    PRODUCTS("products", "Products"),
    MARGINS("margins", "Margins"),
    BUYERS("buyers", "Buyers"),
    SETTINGS("settings", "Settings")
}

data class SlotBackdropConfig(
    val animation: BackdropAnimationMode,
    val palette: CliffordPalettePreset = CliffordPalettePreset.EMERALD_OBSIDIAN,
    val speed: Float = 1.0f,
    val tileScale: Float = 1.35f,
    val scrimAlpha: Float = 0.30f
)

data class BackdropCustomizationStateKt(
    val lockScreenPolarReplacement: BackdropAnimationMode = BackdropAnimationMode.TORUS_VENN_MOSAIC,
    val animateMobileHeaders: Boolean = false,
    val slots: Map<AppBackdropSlotKey, SlotBackdropConfig> = defaultSlots()
) {
    companion object {
        const val PREF_KEY = "rh_tab_backdrop_config_v1"

        fun defaultSlots(): Map<AppBackdropSlotKey, SlotBackdropConfig> = mapOf(
            AppBackdropSlotKey.LOCK_SCREEN to SlotBackdropConfig(
                BackdropAnimationMode.TORUS_VENN_MOSAIC,
                CliffordPalettePreset.EMERALD_OBSIDIAN,
                1.0f,
                1.35f,
                0.34f
            ),
            AppBackdropSlotKey.HOME to SlotBackdropConfig(
                BackdropAnimationMode.VORONOI_POLAR,
                CliffordPalettePreset.EMERALD_OBSIDIAN,
                1.0f,
                1.45f,
                0.24f
            ),
            AppBackdropSlotKey.PRODUCTS to SlotBackdropConfig(
                BackdropAnimationMode.TORUS_BAUHAUS_PATCHWORK,
                CliffordPalettePreset.EMERALD_OBSIDIAN,
                0.9f,
                1.40f,
                0.28f
            ),
            AppBackdropSlotKey.MARGINS to SlotBackdropConfig(
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS,
                CliffordPalettePreset.EMERALD_OBSIDIAN,
                0.9f,
                1.35f,
                0.30f
            ),
            AppBackdropSlotKey.BUYERS to SlotBackdropConfig(
                BackdropAnimationMode.VORONOI_POLAR,
                CliffordPalettePreset.EMERALD_OBSIDIAN,
                1.0f,
                1.45f,
                0.26f
            ),
            AppBackdropSlotKey.SETTINGS to SlotBackdropConfig(
                BackdropAnimationMode.VORONOI_WAVE,
                CliffordPalettePreset.GLACIAL_MARINE,
                1.0f,
                1.40f,
                0.30f
            )
        )

        fun load(prefs: SharedPreferences): BackdropCustomizationStateKt {
            val defaults = BackdropCustomizationStateKt()
            val raw = prefs.getString(PREF_KEY, null) ?: return defaults
            return try {
                val root = JSONObject(raw)
                val replacement = BackdropAnimationMode.fromId(
                    root.optString("lockScreenPolarReplacement", "torus_venn_mosaic")
                ).let { if (it.usesCliffordEngine) it else BackdropAnimationMode.TORUS_VENN_MOSAIC }
                val animateMobile = root.optBoolean("animateMobileHeaders", false)
                val slotsObj = root.optJSONObject("slots")
                val resolved = defaults.slots.toMutableMap()
                if (slotsObj != null) {
                    for (slotKey in AppBackdropSlotKey.entries) {
                        val sObj = slotsObj.optJSONObject(slotKey.storageId) ?: continue
                        val fb = defaults.slots.getValue(slotKey)
                        resolved[slotKey] = SlotBackdropConfig(
                            animation = BackdropAnimationMode.fromId(
                                sObj.optString("animation", fb.animation.storageId)
                            ),
                            palette = CliffordPalettePreset.fromId(
                                sObj.optString("palette", fb.palette.storageId)
                            ),
                            speed = sObj.optDouble("speed", fb.speed.toDouble()).toFloat().coerceIn(0.25f, 2.5f),
                            tileScale = sObj.optDouble("tileScale", fb.tileScale.toDouble()).toFloat().coerceIn(0.75f, 5.0f),
                            scrimAlpha = sObj.optDouble("scrimAlpha", fb.scrimAlpha.toDouble()).toFloat().coerceIn(0.0f, 0.75f)
                        )
                    }
                }
                BackdropCustomizationStateKt(
                    lockScreenPolarReplacement = replacement,
                    animateMobileHeaders = animateMobile,
                    slots = resolved
                )
            } catch (_: Throwable) {
                defaults
            }
        }

        fun save(prefs: SharedPreferences, state: BackdropCustomizationStateKt) {
            try {
                val root = JSONObject()
                root.put("version", 1)
                root.put("lockScreenPolarReplacement", state.lockScreenPolarReplacement.storageId)
                root.put("animateMobileHeaders", state.animateMobileHeaders)
                val slotsJson = JSONObject()
                for ((slotKey, cfg) in state.slots) {
                    val item = JSONObject()
                    item.put("animation", cfg.animation.storageId)
                    item.put("palette", cfg.palette.storageId)
                    item.put("speed", cfg.speed.toDouble())
                    item.put("tileScale", cfg.tileScale.toDouble())
                    item.put("scrimAlpha", cfg.scrimAlpha.toDouble())
                    slotsJson.put(slotKey.storageId, item)
                }
                root.put("slots", slotsJson)
                prefs.edit().putString(PREF_KEY, root.toString()).apply()
            } catch (_: Throwable) {
                // Ignore sandboxed storage errors
            }
        }
    }
}

object CliffordPaletteTable {
    private val CANONICAL_POLAR_TERRACOTTA_6 = arrayOf(
        floatArrayOf(0.608f, 0.333f, 0.231f),
        floatArrayOf(0.757f, 0.482f, 0.290f),
        floatArrayOf(0.627f, 0.561f, 0.467f),
        floatArrayOf(0.396f, 0.314f, 0.263f),
        floatArrayOf(0.235f, 0.184f, 0.157f),
        floatArrayOf(0.827f, 0.745f, 0.584f)
    )

    private val CANONICAL_WAVE_MARINE_6 = arrayOf(
        floatArrayOf(0.114f, 0.231f, 0.369f),
        floatArrayOf(0.173f, 0.361f, 0.529f),
        floatArrayOf(0.392f, 0.486f, 0.545f),
        floatArrayOf(0.306f, 0.545f, 0.655f),
        floatArrayOf(0.549f, 0.753f, 0.839f),
        floatArrayOf(0.835f, 0.929f, 0.976f)
    )

    private fun expandSixColorVoronoiRampTo8Stops(six: Array<FloatArray>): FloatArray {
        val c0 = six[0]
        val c1 = six[1]
        val c2 = six[2]
        val c3 = six[3]
        val c4 = six[4]
        val c5 = six[5]
        val stops = arrayOf(
            c0,
            c1,
            floatArrayOf((c1[0] + c2[0]) * 0.5f, (c1[1] + c2[1]) * 0.5f, (c1[2] + c2[2]) * 0.5f),
            c2,
            c3,
            floatArrayOf((c3[0] + c4[0]) * 0.5f, (c3[1] + c4[1]) * 0.5f, (c3[2] + c4[2]) * 0.5f),
            c4,
            c5
        )
        val flat = FloatArray(24)
        for (i in 0 until 8) {
            flat[i * 3] = stops[i][0]
            flat[i * 3 + 1] = stops[i][1]
            flat[i * 3 + 2] = stops[i][2]
        }
        return flat
    }

    fun swatchesFor(
        palette: CliffordPalettePreset,
        mode: BackdropAnimationMode
    ): FloatArray {
        if (mode == BackdropAnimationMode.VORONOI_POLAR) {
            if (palette == CliffordPalettePreset.EMERALD_OBSIDIAN) {
                return expandSixColorVoronoiRampTo8Stops(CANONICAL_POLAR_TERRACOTTA_6)
            }
            val base = swatchesFor(palette, BackdropAnimationMode.TORUS_VENN_MOSAIC)
            val six = Array(6) { idx ->
                floatArrayOf(base[idx * 3], base[idx * 3 + 1], base[idx * 3 + 2])
            }
            return expandSixColorVoronoiRampTo8Stops(six)
        }
        if (mode == BackdropAnimationMode.VORONOI_WAVE) {
            if (
                palette == CliffordPalettePreset.GLACIAL_MARINE ||
                palette == CliffordPalettePreset.EMERALD_OBSIDIAN
            ) {
                return expandSixColorVoronoiRampTo8Stops(CANONICAL_WAVE_MARINE_6)
            }
            val base = swatchesFor(palette, BackdropAnimationMode.TORUS_VENN_MOSAIC)
            val six = Array(6) { idx ->
                floatArrayOf(base[idx * 3], base[idx * 3 + 1], base[idx * 3 + 2])
            }
            return expandSixColorVoronoiRampTo8Stops(six)
        }

        val rawRows: Array<FloatArray> = when (palette) {
            CliffordPalettePreset.EMERALD_OBSIDIAN -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.043f, 0.149f, 0.114f),
                    floatArrayOf(0.369f, 0.890f, 0.725f),
                    floatArrayOf(0.012f, 0.039f, 0.027f),
                    floatArrayOf(0.063f, 0.482f, 0.353f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.918f, 0.992f, 0.965f),
                    floatArrayOf(0.169f, 0.408f, 0.365f),
                    floatArrayOf(0.067f, 0.220f, 0.169f)
                )
                else -> arrayOf(
                    floatArrayOf(0.027f, 0.090f, 0.067f),
                    floatArrayOf(0.059f, 0.239f, 0.180f),
                    floatArrayOf(0.063f, 0.725f, 0.506f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.176f, 0.416f, 0.369f),
                    floatArrayOf(0.831f, 0.894f, 0.871f),
                    floatArrayOf(0.106f, 0.325f, 0.255f),
                    floatArrayOf(0.016f, 0.043f, 0.031f)
                )
            }
            CliffordPalettePreset.GLACIAL_MARINE -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.145f, 0.298f, 0.467f),
                    floatArrayOf(0.549f, 0.855f, 0.961f),
                    floatArrayOf(0.039f, 0.094f, 0.165f),
                    floatArrayOf(0.235f, 0.482f, 0.667f),
                    floatArrayOf(0.745f, 0.929f, 0.980f),
                    floatArrayOf(0.949f, 0.992f, 1.000f),
                    floatArrayOf(0.306f, 0.545f, 0.655f),
                    floatArrayOf(0.196f, 0.388f, 0.569f)
                )
                else -> arrayOf(
                    floatArrayOf(0.114f, 0.231f, 0.369f),
                    floatArrayOf(0.173f, 0.361f, 0.529f),
                    floatArrayOf(0.392f, 0.486f, 0.545f),
                    floatArrayOf(0.306f, 0.545f, 0.655f),
                    floatArrayOf(0.549f, 0.753f, 0.839f),
                    floatArrayOf(0.835f, 0.929f, 0.976f),
                    floatArrayOf(0.224f, 0.443f, 0.600f),
                    floatArrayOf(0.051f, 0.129f, 0.216f)
                )
            }
            CliffordPalettePreset.SMOKED_ROSE_EMERALD -> when (mode) {
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.220f, 0.098f, 0.176f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.039f, 0.020f, 0.031f),
                    floatArrayOf(0.482f, 0.220f, 0.376f),
                    floatArrayOf(0.984f, 0.812f, 0.910f),
                    floatArrayOf(0.949f, 0.992f, 0.973f),
                    floatArrayOf(0.118f, 0.369f, 0.286f),
                    floatArrayOf(0.310f, 0.145f, 0.247f)
                )
                else -> arrayOf(
                    floatArrayOf(0.055f, 0.027f, 0.043f),
                    floatArrayOf(0.180f, 0.090f, 0.141f),
                    floatArrayOf(0.059f, 0.239f, 0.180f),
                    floatArrayOf(0.663f, 0.949f, 0.835f),
                    floatArrayOf(0.984f, 0.812f, 0.910f),
                    floatArrayOf(0.376f, 0.255f, 0.341f),
                    floatArrayOf(0.129f, 0.349f, 0.278f),
                    floatArrayOf(0.024f, 0.059f, 0.047f)
                )
            }
            CliffordPalettePreset.VIDEO_AUTHENTIC -> when (mode) {
                BackdropAnimationMode.TORUS_SOLAR_CAUSTICS -> arrayOf(
                    floatArrayOf(0.067f, 0.008f, 0.004f),
                    floatArrayOf(0.239f, 0.039f, 0.008f),
                    floatArrayOf(0.490f, 0.110f, 0.027f),
                    floatArrayOf(0.745f, 0.255f, 0.082f),
                    floatArrayOf(0.918f, 0.478f, 0.227f),
                    floatArrayOf(0.988f, 0.737f, 0.498f),
                    floatArrayOf(1.000f, 0.902f, 0.776f),
                    floatArrayOf(1.000f, 0.976f, 0.933f)
                )
                BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS -> arrayOf(
                    floatArrayOf(0.839f, 0.365f, 0.722f),
                    floatArrayOf(0.533f, 0.910f, 0.949f),
                    floatArrayOf(0.196f, 0.047f, 0.259f),
                    floatArrayOf(0.580f, 0.220f, 0.761f),
                    floatArrayOf(0.863f, 0.941f, 0.275f),
                    floatArrayOf(0.875f, 0.973f, 0.949f),
                    floatArrayOf(0.435f, 0.686f, 0.949f),
                    floatArrayOf(0.945f, 0.490f, 0.808f)
                )
                BackdropAnimationMode.TORUS_BAUHAUS_PATCHWORK -> arrayOf(
                    floatArrayOf(0.157f, 0.294f, 0.341f),
                    floatArrayOf(0.490f, 0.616f, 0.522f),
                    floatArrayOf(0.169f, 0.227f, 0.118f),
                    floatArrayOf(0.898f, 0.663f, 0.322f),
                    floatArrayOf(0.722f, 0.365f, 0.157f),
                    floatArrayOf(0.478f, 0.110f, 0.141f),
                    floatArrayOf(0.620f, 0.165f, 0.408f),
                    floatArrayOf(0.839f, 0.831f, 0.769f)
                )
                else -> arrayOf(
                    floatArrayOf(0.031f, 0.141f, 0.353f),
                    floatArrayOf(0.078f, 0.784f, 0.659f),
                    floatArrayOf(0.651f, 0.957f, 0.863f),
                    floatArrayOf(0.549f, 0.384f, 1.000f),
                    floatArrayOf(1.000f, 0.365f, 0.561f),
                    floatArrayOf(1.000f, 0.722f, 0.361f),
                    floatArrayOf(0.220f, 0.596f, 0.925f),
                    floatArrayOf(0.043f, 0.298f, 0.447f)
                )
            }
        }

        // Monotonic center-to-outer bullseye ring order for TORUS_CHROMATIC_CONTOURS: [5, 4, 3, 2, 1, 6, 0, 7]
        val orderedIdx = if (mode == BackdropAnimationMode.TORUS_CHROMATIC_CONTOURS) {
            intArrayOf(5, 4, 3, 2, 1, 6, 0, 7)
        } else {
            intArrayOf(0, 1, 2, 3, 4, 5, 6, 7)
        }
        val flat = FloatArray(24)
        for (i in 0 until 8) {
            val row = rawRows[orderedIdx[i]]
            flat[i * 3] = row[0]
            flat[i * 3 + 1] = row[1]
            flat[i * 3 + 2] = row[2]
        }
        return flat
    }

    fun scrimFor(mode: BackdropAnimationMode, rawScrimAlpha: Float): Pair<Float, FloatArray> {
        val clamped = rawScrimAlpha.coerceIn(0f, 0.85f)
        return when (mode) {
            BackdropAnimationMode.VORONOI_POLAR ->
                max(0f, clamped - 0.22f) to floatArrayOf(0.016f, 0.043f, 0.031f)
            BackdropAnimationMode.VORONOI_WAVE ->
                clamped to floatArrayOf(0.051f, 0.129f, 0.216f)
            else ->
                clamped to floatArrayOf(0.016f, 0.043f, 0.031f)
        }
    }

    fun buildStaticFrostedHeaderBrush(
        palette: CliffordPalettePreset,
        mode: BackdropAnimationMode,
        scrimAlpha: Float = 0.30f
    ): Brush {
        val sw = swatchesFor(palette, mode)
        val sa = scrimAlpha.coerceIn(0f, 0.85f)
        fun mixScrim(idx: Int, extraScrim: Float, alpha: Float): Color {
            val s = (sa + extraScrim).coerceIn(0f, 0.88f)
            val r = sw[idx * 3] * (1f - s) + 0.016f * s
            val g = sw[idx * 3 + 1] * (1f - s) + 0.043f * s
            val b = sw[idx * 3 + 2] * (1f - s) + 0.031f * s
            return Color(r.coerceIn(0f, 1f), g.coerceIn(0f, 1f), b.coerceIn(0f, 1f), alpha)
        }
        return Brush.linearGradient(
            colors = listOf(
                mixScrim(0, 0.08f, 0.96f),
                mixScrim(1, 0.06f, 0.90f),
                mixScrim(3, 0.22f, 0.72f),
                Color(0xFF030806)
            )
        )
    }
}

const val CLIFFORD_TORUS_AGSL_SHADER = """
uniform float2 uResolution;
uniform float uTime;
uniform float uW0;
uniform float uW1;
uniform float uW2;
uniform float uW3;
uniform float uW4;
uniform float uW5;
uniform float uTileScale;
uniform float uFadeStart;
uniform float uScrimAlpha;
uniform float3 uScrimColor;
uniform float uDensity;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float2 uSeeds[37];
uniform float3 uC0;
uniform float3 uC1;
uniform float3 uC2;
uniform float3 uC3;
uniform float3 uC4;
uniform float3 uC5;
uniform float3 uC6;
uniform float3 uC7;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float INV_SQRT2 = 0.70710678118;
const float STEREO_D = 1.92;

float3 getSwatch(int idx) {
    if (idx == 0) return uC0;
    if (idx == 1) return uC1;
    if (idx == 2) return uC2;
    if (idx == 3) return uC3;
    if (idx == 4) return uC4;
    if (idx == 5) return uC5;
    if (idx == 6) return uC6;
    return uC7;
}

float softXor(float a, float b) {
    return a + b - 2.0 * a * b;
}

float linStep(float edge0, float edge1, float x) {
    return clamp((x - edge0) / max(edge1 - edge0, 1e-5), 0.0, 1.0);
}

float3 voronoiSeedColor(int seedIdx) {
    int c = seedIdx - (seedIdx / 6) * 6;
    if (c == 0) return uC0;
    if (c == 1) return uC1;
    if (c == 2) return uC3;
    if (c == 3) return uC4;
    if (c == 4) return uC6;
    return uC7;
}

float4 liftClifford(float2 uvTiled) {
    float2 ang = uvTiled * TAU;
    return float4(cos(ang.x), sin(ang.x), cos(ang.y), sin(ang.y)) * INV_SQRT2;
}

float4 rotateSO4(float4 p, float t) {
    float a1 = t * 0.44;
    float a2 = t * 0.31;
    float a3 = t * 0.23;
    float c1 = cos(a1), s1 = sin(a1);
    float c2 = cos(a2), s2 = sin(a2);
    float c3 = cos(a3), s3 = sin(a3);

    float4 q1 = float4(
        p.x * c1 - p.w * s1,
        p.y * c2 - p.z * s2,
        p.y * s2 + p.z * c2,
        p.x * s1 + p.w * c1
    );
    float4 q2 = float4(
        q1.x * c3 - q1.y * s3,
        q1.x * s3 + q1.y * c3,
        q1.z * c1 - q1.w * s1,
        q1.z * s1 + q1.w * c1
    );
    float a4 = a2 * 0.75;
    float c4 = cos(a4), s4 = sin(a4);
    return float4(
        q2.x,
        q2.y * c4 - q2.w * s4,
        q2.z,
        q2.y * s4 + q2.w * c4
    );
}

float3 projectToDupin3D(float4 p4) {
    return p4.xyz / max(STEREO_D - p4.w, 0.50);
}

float hash31(float3 p) {
    p = fract(p * float3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

float3 hash33(float3 p) {
    p = fract(p * float3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

float noise3D(float3 x) {
    float3 i = floor(x);
    float3 f = fract(x);
    float3 u = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + float3(0.0, 0.0, 0.0));
    float n100 = hash31(i + float3(1.0, 0.0, 0.0));
    float n010 = hash31(i + float3(0.0, 1.0, 0.0));
    float n110 = hash31(i + float3(1.0, 1.0, 0.0));
    float n001 = hash31(i + float3(0.0, 0.0, 1.0));
    float n101 = hash31(i + float3(1.0, 0.0, 1.0));
    float n011 = hash31(i + float3(0.0, 1.0, 1.0));
    float n111 = hash31(i + float3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);

    return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z) * 2.0 - 1.0;
}

float fbm3D(float3 p) {
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
        sum += amp * noise3D(p);
        p = float3(
             0.80 * p.x + 0.48 * p.y - 0.36 * p.z,
            -0.48 * p.x + 0.87 * p.y + 0.11 * p.z,
             0.36 * p.x + 0.08 * p.y + 0.93 * p.z
        ) * 2.03 + float3(1.7, -2.3, 0.9);
        amp *= 0.50;
    }
    return sum;
}

float ridgedFbm3D(float3 p) {
    float sum = 0.0;
    float amp = 0.56;
    float weight = 1.0;
    for (int i = 0; i < 4; i++) {
        float r = 1.0 - abs(noise3D(p));
        r = r * r * weight;
        weight = clamp(r * 1.75, 0.20, 1.0);
        sum += r * amp;
        p = float3(
             0.80 * p.x - 0.48 * p.y + 0.36 * p.z,
             0.48 * p.x + 0.87 * p.y + 0.11 * p.z,
            -0.36 * p.x + 0.08 * p.y + 0.93 * p.z
        ) * 2.08 + float3(-1.3, 2.1, -0.8);
        amp *= 0.48;
    }
    return clamp(sum, 0.0, 1.0);
}

float3 sampleRamp8(float t) {
    float x = clamp(t, 0.0, 0.9999) * 7.0;
    int i0 = int(floor(x));
    int i1 = min(7, i0 + 1);
    float f = smoothstep(0.0, 1.0, fract(x));
    return mix(getSwatch(i0), getSwatch(i1), f);
}

float3 voxelColor(float3 cell) {
    float parity = mod(cell.x + cell.y * 2.0 + cell.z * 3.0, 4.0);
    float h = floor(hash31(cell) * 2.0);
    int idx = int(mod(parity * 2.0 + h, 8.0));
    return getSwatch(idx);
}

float3 evalVennColor3D(float3 q, float3 qGradMag, float weight) {
    float3 g = q * 1.55;
    float3 gStep = max(qGradMag * 1.55, float3(1e-4));
    float s0 = sin(g.x * PI);
    float s1 = sin(g.y * PI);
    float s2 = sin(g.z * PI);
    float s3 = (cos(g.x * TAU) + cos(g.y * TAU) + cos(g.z * TAU)) + 0.35;
    float s4 = (cos((g.x + 0.5) * TAU) + cos((g.y + 0.5) * TAU) + cos((g.z + 0.5) * TAU)) + 0.55;

    float fw0 = max(abs(cos(g.x * PI)) * PI * gStep.x, 1.35 * gStep.x);
    float fw1 = max(abs(cos(g.y * PI)) * PI * gStep.y, 1.35 * gStep.y);
    float fw2 = max(abs(cos(g.z * PI)) * PI * gStep.z, 1.35 * gStep.z);
    float gMag = gStep.x + gStep.y + gStep.z;
    float fw3 = max(TAU * (abs(sin(g.x * TAU)) * gStep.x + abs(sin(g.y * TAU)) * gStep.y + abs(sin(g.z * TAU)) * gStep.z), 1.65 * gMag);
    float fw4 = max(TAU * (abs(sin((g.x + 0.5) * TAU)) * gStep.x + abs(sin((g.y + 0.5) * TAU)) * gStep.y + abs(sin((g.z + 0.5) * TAU)) * gStep.z), 1.65 * gMag);

    float wSq = weight * weight;
    float w0 = mix(0.95, fw0 * 0.72, wSq);
    float w1 = mix(0.95, fw1 * 0.72, wSq);
    float w2 = mix(0.95, fw2 * 0.72, wSq);
    float w3 = mix(1.55, fw3 * 0.72, wSq);
    float w4 = mix(1.55, fw4 * 0.72, wSq);

    float h0 = smoothstep(-w0, w0, s0);
    float h1 = smoothstep(-w1, w1, s1);
    float h2 = smoothstep(-w2, w2, s2);
    float h3 = smoothstep(-w3, w3, s3);
    float h4 = smoothstep(-w4, w4, s4);

    float bit0 = softXor(h0, h3);
    float bit1 = softXor(softXor(h1, h3), h4);
    float bit2 = softXor(h2, h4);

    float3 c00 = mix(uC0, uC1, bit0);
    float3 c10 = mix(uC2, uC3, bit0);
    float3 c01 = mix(uC4, uC5, bit0);
    float3 c11 = mix(uC6, uC7, bit0);
    return mix(mix(c00, c10, bit1), mix(c01, c11, bit1), bit2);
}

float evalSolarCausticsPotential3D(float3 q) {
    float3 s = q * 2.05;
    float3 warp = float3(
        fbm3D(s),
        fbm3D(s + float3(3.1, -1.7, 2.4)),
        fbm3D(s + float3(-2.6, 2.9, -1.3))
    );
    float ridge = ridgedFbm3D(s * 1.35 + warp * 0.95);
    float billow = 0.5 + 0.5 * fbm3D(s * 2.60 - warp * 0.60);
    return clamp(pow(ridge * 0.84 + billow * 0.24, 1.28), 0.0, 1.0);
}

float evalChromaticContoursPotential3D(float3 q, float3 qGradMag) {
    float3 x = q * 2.15;
    float3 baseCell = floor(x);
    float3 fracPos = fract(x);
    float kSmooth = 6.4;
    float accumExp = 0.0;
    for (int dz = -1; dz <= 1; dz++) {
        for (int dy = -1; dy <= 1; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
                float3 offset = float3(float(dx), float(dy), float(dz));
                float3 jitter = 0.18 + 0.64 * hash33(baseCell + offset);
                float3 diff = offset + jitter - fracPos;
                accumExp += exp(-kSmooth * length(diff));
            }
        }
    }
    float smoothDist = -log(max(accumExp, 1e-6)) / kSmooth;
    float waveUndulation = 0.035 * (sin(x.x * 2.2) * cos(x.y * 2.2) + sin(x.y * 2.2) * cos(x.z * 2.2));
    float d = clamp((smoothDist + waveUndulation) * 1.48, 0.0, 1.0);
    float dfw = clamp((qGradMag.x + qGradMag.y + qGradMag.z) * 1.85, 0.008, 0.045);

    float idx = 0.0;
    idx += linStep(0.14 - dfw, 0.21 + dfw, d);
    idx += linStep(0.23 - dfw, 0.30 + dfw, d);
    idx += linStep(0.31 - dfw, 0.38 + dfw, d);
    idx += linStep(0.45 - dfw, 0.52 + dfw, d);
    idx += linStep(0.56 - dfw, 0.63 + dfw, d);
    float bgMix = 0.5 + 0.5 * sin(x.x * 1.7 - x.z * 1.5);
    idx += linStep(0.64 - dfw, 0.74 + dfw, d) * (1.0 + bgMix);
    return clamp(idx / 7.0, 0.0, 1.0);
}

float3 evalBauhausColor3D(float3 q, float3 qGradMag, float weight) {
    float3 gs = q * 1.72 - 0.5;
    float3 cell = floor(gs);
    float3 f = fract(gs);
    float3 fw = max(qGradMag * 1.72, float3(1e-3));

    float3 halfEdge = mix(float3(0.46), clamp(fw * 0.85, float3(0.004), float3(0.46)), weight * weight);
    float3 blend = smoothstep(float3(0.5) - halfEdge, float3(0.5) + halfEdge, f);

    float3 c000 = voxelColor(cell);
    float3 c100 = voxelColor(cell + float3(1.0, 0.0, 0.0));
    float3 c010 = voxelColor(cell + float3(0.0, 1.0, 0.0));
    float3 c110 = voxelColor(cell + float3(1.0, 1.0, 0.0));
    float3 c001 = voxelColor(cell + float3(0.0, 0.0, 1.0));
    float3 c101 = voxelColor(cell + float3(1.0, 0.0, 1.0));
    float3 c011 = voxelColor(cell + float3(0.0, 1.0, 1.0));
    float3 c111 = voxelColor(cell + float3(1.0, 1.0, 1.0));

    float3 cx00 = mix(c000, c100, blend.x);
    float3 cx10 = mix(c010, c110, blend.x);
    float3 cx01 = mix(c001, c101, blend.x);
    float3 cx11 = mix(c011, c111, blend.x);
    return mix(mix(cx00, cx10, blend.y), mix(cx01, cx11, blend.y), blend.z);
}

half4 main(float2 fragCoord) {
    float w = max(uResolution.x, 1.0);
    float h = max(uResolution.y, 1.0);
    float minDim = min(w, h);
    float maxDim = max(w, h);
    float isoRefDim;
    float2 opticalCenter;
    if (uFadeStart >= 0.999) {
        isoRefDim = max(1.0, mix(minDim, maxDim, 0.22) * 0.72);
        opticalCenter = float2(0.5 * w, 0.5 * h);
    } else {
        float lowBound = h * 0.72;
        float highBound = max(lowBound, w * 0.48);
        isoRefDim = max(1.0, clamp(sqrt(w * h) * 0.42, lowBound, highBound));
        opticalCenter = float2(0.5 * w, 0.32 * h);
    }

    float wTorus = uW0 + uW1 + uW2 + uW3;
    float wVor = uW4 + uW5;
    float kappa = clamp(4.0 * wTorus * wVor, 0.0, 1.0);

    float2 uvTiled = float2(fragCoord.x - opticalCenter.x, opticalCenter.y - fragCoord.y) * (uTileScale / isoRefDim);
    float2 uvStepX = uvTiled + float2(uTileScale / isoRefDim, 0.0);
    float2 uvStepY = uvTiled + float2(0.0, -uTileScale / isoRefDim);

    float3 q0 = float3(0.0);
    float3 qGradMag = float3(1e-3);
    if (wTorus > 0.0005) {
        q0 = projectToDupin3D(rotateSO4(liftClifford(uvTiled), uTime));
        float3 qDx = projectToDupin3D(rotateSO4(liftClifford(uvStepX), uTime)) - q0;
        float3 qDy = projectToDupin3D(rotateSO4(liftClifford(uvStepY), uTime)) - q0;
        qGradMag = max(abs(qDx) + abs(qDy), float3(1e-4));
    }

    float3 vorRgb = float3(0.0);
    float polarBorderAmt = 0.0;
    float3 vorDisp = float3(0.0);

    if (wVor > 0.0005) {
        float mWave = uW5 / max(wVor, 1e-4);
        float safeDensity = max(uDensity, 1.0);
        float2 vorCoord = fragCoord + (kappa * 0.28 * isoRefDim) * q0.xy;

        float d1 = 1e9;
        float d2 = 1e9;
        float2 grad1 = float2(0.0);
        float2 grad2 = float2(0.0);
        int bestSeed = 0;
        int secondSeed = 0;

        for (int i = 0; i < 37; i++) {
            float2 diff = vorCoord - uSeeds[i];
            float r = sqrt(dot(diff, diff));
            float d = 0.0;
            float2 g = float2(0.0);
            if (r > 0.0001) {
                float theta = atan(diff.y, diff.x);
                float c12 = cos(12.0 * theta);
                float s12 = sin(12.0 * theta);
                float hubT = clamp((r - 2.5 * safeDensity) / (11.5 * safeDensity), 0.0, 1.0);
                float hubFade = hubT * hubT * (3.0 - 2.0 * hubT);
                float dHubFadeDr = (hubT > 0.0 && hubT < 1.0)
                    ? (6.0 * hubT * (1.0 - hubT) / (11.5 * safeDensity))
                    : 0.0;
                float M = 1.0 + 0.8 * hubFade * c12;
                float dM = -9.6 * hubFade * s12;
                float dM_dr = 0.8 * dHubFadeDr * c12;

                float dPolar = r * M;
                float dWave = r + uAmplitudePx * sin(uFrequencyPerPx * r);
                float seedPenalty = (i >= 32) ? (mWave * 4000.0) : 0.0;
                d = mix(dPolar, dWave, mWave) + seedPenalty;

                float2 gPolar = (diff * (M + r * dM_dr) + float2(-diff.y, diff.x) * dM) / r;
                float2 gWave = (diff / r) * (1.0 + uAmplitudePx * uFrequencyPerPx * cos(uFrequencyPerPx * r));
                g = mix(gPolar, gWave, mWave);
            }
            if (d < d1) {
                d2 = d1;
                grad2 = grad1;
                secondSeed = bestSeed;
                d1 = d;
                grad1 = g;
                bestSeed = i;
            } else if (d < d2) {
                d2 = d;
                grad2 = g;
                secondSeed = i;
            }
        }

        // Bounded analytical gradient norm prevents Wave Voronoi zero-slope crest blowups
        // and eliminates interior streak artifacts across 2nd-order bisectors.
        float gradDiffMin = mix(0.45, 1.0, mWave);
        float edgeDistPx = (d2 - d1) / max(length(grad2 - grad1), gradDiffMin);
        float cellSoftPx = mix(14.0 * safeDensity, 1.25 * safeDensity, wVor * wVor);
        float cellBlend = smoothstep(0.0, cellSoftPx, edgeDistPx);

        // Direct two-cell RGB anti-aliasing prevents false-color palette ramp sweeps along seams.
        float3 vorCol1 = voronoiSeedColor(bestSeed);
        float3 vorCol2 = voronoiSeedColor(secondSeed);
        vorRgb = mix(mix(vorCol2, vorCol1, 0.5), vorCol1, cellBlend);

        // Polar Voronoi (#281000) border only; Wave Voronoi remains 100% borderless.
        float polarEdgeMask = smoothstep(0.45 * safeDensity, 1.75 * safeDensity, edgeDistPx);
        polarBorderAmt = (1.0 - polarEdgeMask) * uW4;
        vorDisp = float3(
            grad1 / max(length(grad1), 1.0),
            clamp(edgeDistPx / max(0.18 * isoRefDim, 1.0), 0.0, 1.0) - 0.5
        );
    }

    float3 q = q0 + (kappa * 0.24) * vorDisp;

    float3 col0 = (uW0 > 0.0005) ? evalVennColor3D(q, qGradMag, uW0) : float3(0.0);
    float3 col1 = (uW1 > 0.0005) ? sampleRamp8(evalSolarCausticsPotential3D(q)) : float3(0.0);
    float3 col2 = (uW2 > 0.0005) ? sampleRamp8(evalChromaticContoursPotential3D(q, qGradMag)) : float3(0.0);
    float3 col3 = (uW3 > 0.0005) ? evalBauhausColor3D(q, qGradMag, uW3) : float3(0.0);

    float3 col = clamp(
        uW0 * col0 + uW1 * col1 + uW2 * col2 + uW3 * col3 + wVor * vorRgb,
        0.0,
        1.0
    );
    col = mix(col, float3(0.157, 0.063, 0.000), clamp(polarBorderAmt, 0.0, 1.0));
    col = mix(col, uScrimColor, clamp(uScrimAlpha, 0.0, 0.85));

    float dither = (fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float alpha = 1.0;
    if (uFadeStart < 0.999) {
        float yNorm = fragCoord.y / max(uResolution.y, 1.0);
        float fadeT = clamp((yNorm - uFadeStart) / max(1.0 - uFadeStart, 1e-4), 0.0, 1.0);
        alpha = clamp(1.0 - smoothstep(0.0, 1.0, fadeT) + dither, 0.0, 1.0);
    }
    col = clamp(col + float3(dither), 0.0, 1.0);

    return half4(half3(col * alpha), half(alpha));
}
"""

const val BACKDROP_ENGINE_CROSS_DISSOLVE_MS_KT = 220
const val MATH_BACKDROP_MORPH_DURATION_MS_KT = 580

private val UnifiedMathMorphEasingKt = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

private object SharedUnifiedVoronoiSeedsKt {
    const val NUM_SEEDS = 37
    val seedCoords: FloatArray = run {
        val arr = FloatArray(NUM_SEEDS * 2)
        var s = (42 * 7919 + 104729) xor 0x5A3C91
        fun nextRand(): Float {
            s = (s * 1664525 + 1013904223)
            return ((s ushr 8) and 0xFFFFFF).toFloat() / 16777216f
        }
        for (i in 0 until NUM_SEEDS) {
            arr[i * 2] = nextRand() * 960f
            arr[i * 2 + 1] = nextRand() * 140f
        }
        arr
    }

    val seedVels: FloatArray = run {
        val arr = FloatArray(NUM_SEEDS * 2)
        var s = (42 * 3571 + 65537) xor 0x1F2E3D
        fun nextSigned(): Float {
            s = (s * 1664525 + 1013904223)
            return (((s ushr 8) and 0xFFFFFF).toFloat() / 8388608f) - 1f
        }
        for (i in 0 until NUM_SEEDS) {
            arr[i * 2] = nextSigned() * 0.42f
            arr[i * 2 + 1] = nextSigned() * 0.28f
        }
        arr
    }

    var lastSteppedMs: Long = -1L

    fun stepIfDue(nowMs: Long, speedMul: Float) {
        if (lastSteppedMs >= 0L && nowMs - lastSteppedMs < 4L) return
        val dtScale = (if (lastSteppedMs < 0L) 1f else ((nowMs - lastSteppedMs) / 16.6667f).coerceIn(0.25f, 2.2f)) * speedMul
        lastSteppedMs = nowMs
        for (i in 0 until NUM_SEEDS) {
            val ix = i * 2
            val iy = ix + 1
            var nx = seedCoords[ix] + seedVels[ix] * dtScale
            var ny = seedCoords[iy] + seedVels[iy] * dtScale
            if (nx < 0f || nx > 960f) {
                seedVels[ix] = -seedVels[ix]
                nx = nx.coerceIn(0f, 960f)
            }
            if (ny < 0f || ny > 140f) {
                seedVels[iy] = -seedVels[iy]
                ny = ny.coerceIn(0f, 140f)
            }
            seedCoords[ix] = nx
            seedCoords[iy] = ny
        }
    }
}

private class UnifiedMathMorphControllerKt(initial: SlotBackdropConfig) {
    val weightsCurrent = FloatArray(6)
    private val weightsFrom = FloatArray(6)
    private val weightsTarget = FloatArray(6)

    val paletteCurrent = FloatArray(24)
    private val paletteFrom = FloatArray(24)
    private val paletteTarget = FloatArray(24)

    var tileScaleCurrent: Float = initial.tileScale.coerceIn(0.75f, 5.0f)
    private var tileScaleFrom: Float = tileScaleCurrent
    private var tileScaleTarget: Float = tileScaleCurrent

    var scrimAlphaCurrent: Float = 0.30f
    private var scrimAlphaFrom: Float = 0.30f
    private var scrimAlphaTarget: Float = 0.30f

    val scrimColorCurrent = FloatArray(3)
    private val scrimColorFrom = FloatArray(3)
    private val scrimColorTarget = FloatArray(3)

    private var targetMode: BackdropAnimationMode =
        if (initial.animation.usesUnifiedMathShader) initial.animation else BackdropAnimationMode.TORUS_VENN_MOSAIC
    private var targetPalette: CliffordPalettePreset = initial.palette
    private var morphElapsedMs: Float = MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()
    var timeSec: Float = 0f

    init {
        val idx = targetMode.agslModeIndex.coerceIn(0, 5)
        weightsCurrent[idx] = 1f
        weightsFrom[idx] = 1f
        weightsTarget[idx] = 1f

        val sw = CliffordPaletteTable.swatchesFor(targetPalette, targetMode)
        sw.copyInto(paletteCurrent)
        sw.copyInto(paletteFrom)
        sw.copyInto(paletteTarget)

        val (sa, sc) = CliffordPaletteTable.scrimFor(targetMode, initial.scrimAlpha)
        scrimAlphaCurrent = sa
        scrimAlphaFrom = sa
        scrimAlphaTarget = sa
        sc.copyInto(scrimColorCurrent)
        sc.copyInto(scrimColorFrom)
        sc.copyInto(scrimColorTarget)
    }

    val isMorphSettled: Boolean
        get() = morphElapsedMs >= MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()

    fun retargetIfNeeded(next: SlotBackdropConfig, instantSnap: Boolean = true): Boolean {
        val nextMode =
            if (next.animation.usesUnifiedMathShader) next.animation else targetMode
        val nextPal = next.palette
        val nextTile = next.tileScale.coerceIn(0.75f, 5.0f)
        val (nextSa, nextSc) = CliffordPaletteTable.scrimFor(nextMode, next.scrimAlpha)

        if (
            nextMode == targetMode &&
            nextPal == targetPalette &&
            kotlin.math.abs(nextTile - tileScaleTarget) < 1e-4f &&
            kotlin.math.abs(nextSa - scrimAlphaTarget) < 1e-4f
        ) {
            if (instantSnap && !isMorphSettled) {
                weightsTarget.copyInto(weightsFrom)
                weightsTarget.copyInto(weightsCurrent)
                paletteTarget.copyInto(paletteFrom)
                paletteTarget.copyInto(paletteCurrent)
                tileScaleFrom = tileScaleTarget
                tileScaleCurrent = tileScaleTarget
                scrimAlphaFrom = scrimAlphaTarget
                scrimAlphaCurrent = scrimAlphaTarget
                scrimColorTarget.copyInto(scrimColorFrom)
                scrimColorTarget.copyInto(scrimColorCurrent)
                morphElapsedMs = MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()
                return true
            }
            return false
        }

        if (instantSnap) {
            weightsTarget.fill(0f)
            weightsTarget[nextMode.agslModeIndex.coerceIn(0, 5)] = 1f
            weightsTarget.copyInto(weightsFrom)
            weightsTarget.copyInto(weightsCurrent)

            CliffordPaletteTable.swatchesFor(nextPal, nextMode).copyInto(paletteTarget)
            paletteTarget.copyInto(paletteFrom)
            paletteTarget.copyInto(paletteCurrent)

            tileScaleFrom = nextTile
            tileScaleCurrent = nextTile
            tileScaleTarget = nextTile

            scrimAlphaFrom = nextSa
            scrimAlphaCurrent = nextSa
            scrimAlphaTarget = nextSa

            nextSc.copyInto(scrimColorTarget)
            scrimColorTarget.copyInto(scrimColorFrom)
            scrimColorTarget.copyInto(scrimColorCurrent)

            targetMode = nextMode
            targetPalette = nextPal
            morphElapsedMs = MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()
            return true
        }

        weightsCurrent.copyInto(weightsFrom)
        weightsTarget.fill(0f)
        weightsTarget[nextMode.agslModeIndex.coerceIn(0, 5)] = 1f

        paletteCurrent.copyInto(paletteFrom)
        CliffordPaletteTable.swatchesFor(nextPal, nextMode).copyInto(paletteTarget)

        tileScaleFrom = tileScaleCurrent
        tileScaleTarget = nextTile

        scrimAlphaFrom = scrimAlphaCurrent
        scrimAlphaTarget = nextSa

        scrimColorCurrent.copyInto(scrimColorFrom)
        nextSc.copyInto(scrimColorTarget)

        targetMode = nextMode
        targetPalette = nextPal
        morphElapsedMs = 0f
        return true
    }

    fun step(dtMs: Float, speedMul: Float) {
        timeSec += (dtMs / 1000f) * speedMul
        if (morphElapsedMs >= MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()) {
            return
        }
        morphElapsedMs = (morphElapsedMs + dtMs).coerceAtMost(MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat())
        val rawT = (morphElapsedMs / MATH_BACKDROP_MORPH_DURATION_MS_KT.toFloat()).coerceIn(0f, 1f)
        if (rawT >= 1f) {
            weightsTarget.copyInto(weightsCurrent)
            paletteTarget.copyInto(paletteCurrent)
            tileScaleCurrent = tileScaleTarget
            scrimAlphaCurrent = scrimAlphaTarget
            scrimColorTarget.copyInto(scrimColorCurrent)
            return
        }

        val eased = UnifiedMathMorphEasingKt.transform(rawT)
        var sumW = 0f
        for (i in 0 until 6) {
            val w = max(0f, weightsFrom[i] + (weightsTarget[i] - weightsFrom[i]) * eased)
            weightsCurrent[i] = w
            sumW += w
        }
        if (sumW > 1e-6f) {
            val inv = 1f / sumW
            for (i in 0 until 6) {
                weightsCurrent[i] *= inv
            }
        } else {
            weightsTarget.copyInto(weightsCurrent)
        }

        for (j in 0 until 24) {
            paletteCurrent[j] = paletteFrom[j] + (paletteTarget[j] - paletteFrom[j]) * eased
        }
        tileScaleCurrent = tileScaleFrom + (tileScaleTarget - tileScaleFrom) * eased
        scrimAlphaCurrent = scrimAlphaFrom + (scrimAlphaTarget - scrimAlphaFrom) * eased
        for (c in 0 until 3) {
            scrimColorCurrent[c] = scrimColorFrom[c] + (scrimColorTarget[c] - scrimColorFrom[c]) * eased
        }
    }
}

@Composable
fun CliffordTorusBackdropSurface(
    config: SlotBackdropConfig,
    fullBleedBackdrop: Boolean,
    isTouchScrollYielding: Boolean = false,
    renderStaticFrostedGradient: Boolean = false,
    pauseWhenMorphSettled: Boolean = false,
    instantRetarget: Boolean = true,
    modifier: Modifier = Modifier
) {
    val shouldRenderStatic =
        renderStaticFrostedGradient || !config.animation.usesUnifiedMathShader

    if (shouldRenderStatic) {
        val staticBrush = remember(config.palette, config.animation, config.scrimAlpha) {
            CliffordPaletteTable.buildStaticFrostedHeaderBrush(
                config.palette,
                config.animation,
                config.scrimAlpha
            )
        }
        Canvas(modifier = modifier.fillMaxSize()) {
            drawRect(brush = staticBrush, size = size)
        }
        return
    }

    val morphController = remember { UnifiedMathMorphControllerKt(config) }
    var morphWakeToken by remember { mutableIntStateOf(0) }
    if (morphController.retargetIfNeeded(config, instantSnap = instantRetarget)) {
        morphWakeToken = (morphWakeToken + 1) and 0x3FFFFFFF
    }

    var frameTick by remember { mutableIntStateOf(0) }
    val scaledSeeds = remember { FloatArray(SharedUnifiedVoronoiSeedsKt.NUM_SEEDS * 2) }
    val nativeDensity = LocalDensity.current.density.coerceIn(1.25f, 4.0f)

    LaunchedEffect(config.speed, isTouchScrollYielding, pauseWhenMorphSettled, morphWakeToken) {
        if (isTouchScrollYielding) return@LaunchedEffect
        var lastMs = -1L
        var keepStepping = true
        while (keepStepping) {
            withInfiniteAnimationFrameMillis { nowMs ->
                val dtMs = if (lastMs < 0L) 16f else (nowMs - lastMs).coerceIn(1L, 50L).toFloat()
                lastMs = nowMs
                val safeSpeed = config.speed.coerceIn(0.25f, 2.5f)
                morphController.step(dtMs, safeSpeed)
                if (morphController.weightsCurrent[4] + morphController.weightsCurrent[5] > 0.0005f) {
                    SharedUnifiedVoronoiSeedsKt.stepIfDue(nowMs, safeSpeed)
                }
                frameTick = (frameTick + 1) and 0x3FFFFFFF
                if (pauseWhenMorphSettled && morphController.isMorphSettled) {
                    keepStepping = false
                }
            }
        }
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val runtimeShader = remember { RuntimeShader(CLIFFORD_TORUS_AGSL_SHADER) }
        val brush = remember(runtimeShader) { ShaderBrush(runtimeShader) }

        Canvas(modifier = modifier.fillMaxSize()) {
            val readTick = frameTick
            val w = size.width.coerceAtLeast(1f)
            val h = size.height.coerceAtLeast(1f)
            if (readTick >= 0) {
                runtimeShader.setFloatUniform("uResolution", w, h)
                runtimeShader.setFloatUniform("uTime", morphController.timeSec)
                runtimeShader.setFloatUniform("uW0", morphController.weightsCurrent[0])
                runtimeShader.setFloatUniform("uW1", morphController.weightsCurrent[1])
                runtimeShader.setFloatUniform("uW2", morphController.weightsCurrent[2])
                runtimeShader.setFloatUniform("uW3", morphController.weightsCurrent[3])
                runtimeShader.setFloatUniform("uW4", morphController.weightsCurrent[4])
                runtimeShader.setFloatUniform("uW5", morphController.weightsCurrent[5])
                runtimeShader.setFloatUniform("uTileScale", morphController.tileScaleCurrent)
                runtimeShader.setFloatUniform("uFadeStart", if (fullBleedBackdrop) 1.0f else 0.50f)
                runtimeShader.setFloatUniform("uScrimAlpha", morphController.scrimAlphaCurrent)
                runtimeShader.setFloatUniform(
                    "uScrimColor",
                    morphController.scrimColorCurrent[0],
                    morphController.scrimColorCurrent[1],
                    morphController.scrimColorCurrent[2]
                )
                runtimeShader.setFloatUniform("uDensity", nativeDensity)

                if (morphController.weightsCurrent[4] + morphController.weightsCurrent[5] > 0.0005f) {
                    val customTileRatio = (morphController.tileScaleCurrent / 2.35f).coerceIn(0.32f, 2.2f)
                    val densityScale = (nativeDensity * 0.80f) / customTileRatio
                    val amplitudePx = 45f * densityScale
                    val frequencyPerPx = 0.25f / densityScale.coerceAtLeast(0.2f)
                    runtimeShader.setFloatUniform("uAmplitudePx", amplitudePx)
                    runtimeShader.setFloatUniform("uFrequencyPerPx", frequencyPerPx)
                    val sx = w / 960f
                    val sy = h / 140f
                    for (i in 0 until SharedUnifiedVoronoiSeedsKt.NUM_SEEDS) {
                        scaledSeeds[i * 2] = SharedUnifiedVoronoiSeedsKt.seedCoords[i * 2] * sx
                        scaledSeeds[i * 2 + 1] = SharedUnifiedVoronoiSeedsKt.seedCoords[i * 2 + 1] * sy
                    }
                    runtimeShader.setFloatUniform("uSeeds", scaledSeeds)
                }

                for (i in 0 until 8) {
                    runtimeShader.setFloatUniform(
                        "uC$i",
                        morphController.paletteCurrent[i * 3],
                        morphController.paletteCurrent[i * 3 + 1],
                        morphController.paletteCurrent[i * 3 + 2]
                    )
                }
                drawRect(brush = brush, size = size)
            }
        }
    } else {
        Canvas(modifier = modifier.fillMaxSize()) {
            val readTick = frameTick
            val cols = 20
            val rows = 14
            val w = size.width.coerceAtLeast(1f)
            val h = size.height.coerceAtLeast(1f)
            val cellW = w / cols
            val cellH = h / rows
            val minDim = min(w, h)
            val maxDim = max(w, h)
            val fadeStart = if (fullBleedBackdrop) 1.0f else 0.50f
            val isoRefDim = if (fadeStart >= 0.999f) {
                max(1f, (minDim + (maxDim - minDim) * 0.22f) * 0.72f)
            } else {
                val lowB = h * 0.72f
                val highB = max(lowB, w * 0.48f)
                max(1f, (sqrt(w * h) * 0.42f).coerceIn(lowB, highB))
            }
            val centerX = 0.5f * w
            val centerY = if (fadeStart >= 0.999f) 0.5f * h else 0.32f * h
            val invSqrt2 = (1.0 / sqrt(2.0)).toFloat()
            val sw = morphController.paletteCurrent
            val sa = morphController.scrimAlphaCurrent

            if (readTick >= 0) {
                for (ry in 0 until rows) {
                    val cy = (ry + 0.5f) * cellH
                    val yNorm = cy / h
                    val alpha = if (fadeStart < 0.999f) {
                        (1f - ((yNorm - fadeStart) / (1f - fadeStart)).coerceIn(0f, 1f))
                    } else 1f
                    for (cxIdx in 0 until cols) {
                        val cx = (cxIdx + 0.5f) * cellW
                        val uAng = (((cx - centerX) / isoRefDim) * morphController.tileScaleCurrent * 2.0 * PI).toFloat()
                        val vAng = (((centerY - cy) / isoRefDim) * morphController.tileScaleCurrent * 2.0 * PI).toFloat()
                        val a1 = morphController.timeSec * 0.44f
                        val px = (cos(uAng) * cos(a1) - sin(vAng) * sin(a1)) * invSqrt2
                        val py = (sin(uAng) * cos(a1 * 0.7f)) * invSqrt2
                        val pz = (cos(vAng) * cos(a1) + cos(uAng) * sin(a1)) * invSqrt2
                        val pw = (sin(vAng) * cos(a1) + cos(uAng) * sin(a1)) * invSqrt2
                        val invD = 1f / max(0.50f, 1.92f - pw)
                        val qx = px * invD * 1.55f
                        val qy = py * invD * 1.55f
                        val qz = pz * invD * 1.55f
                        val ix = floor(qx).toInt()
                        val iy = floor(qy).toInt()
                        val iz = floor(qz).toInt()
                        val sp = if (hypot(qx - ix - 0.5f, qz - iz - 0.5f) < 0.56f) 3 else 0
                        val idx = (((ix * 3 + iy * 5 + iz * 7 + sp) % 8) + 8) % 8
                        val sr = sw[idx * 3] * (1f - sa) + morphController.scrimColorCurrent[0] * sa
                        val sg = sw[idx * 3 + 1] * (1f - sa) + morphController.scrimColorCurrent[1] * sa
                        val sb = sw[idx * 3 + 2] * (1f - sa) + morphController.scrimColorCurrent[2] * sa
                        drawRect(
                            color = Color(sr.coerceIn(0f, 1f), sg.coerceIn(0f, 1f), sb.coerceIn(0f, 1f), alpha),
                            topLeft = Offset(cxIdx * cellW, ry * cellH),
                            size = Size(cellW + 1f, cellH + 1f)
                        )
                    }
                }
            }
        }
    }
}
