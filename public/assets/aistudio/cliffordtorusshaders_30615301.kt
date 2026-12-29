package com.rescriptinghouse.apothecary.ui

import android.graphics.RuntimeShader
import android.os.Build
import androidx.compose.animation.core.withInfiniteAnimationFrameMillis
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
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
 * Native Kotlin Android API 33+ AGSL (`RuntimeShader`) + API 26-32 Canvas Fallback
 * for the 4D Clifford Torus -> Stereographic 3D Dupin Cyclide Solid-Field Slicing
 * Animation Library, plus Per-Tab & Lock-Screen Customization Models.
 *
 * Synchronized 1:1 with `cliffordTorusShaderLibrary.ts`:
 *   - Mode 0 (`torus_venn_mosaic`): Nearest-boundary XOR bit-flip Venn parity mosaic
 *   - Mode 1 (`torus_solar_caustics`): 3D domain-warped ridged multifractal caustics
 *   - Mode 2 (`torus_chromatic_contours`): 3D cellular mitosis concentric bullseyes
 *   - Mode 3 (`torus_bauhaus_patchwork`): 3D axis-aligned cubic voxel quilt
 *   - Keeps Polar Voronoi & Wave Voronoi 100% intact while replacing `voronoi_polar`
 *     on the Lock Screen when selected and supporting per-tab customization.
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
    VORONOI_POLAR("voronoi_polar", "Polar Voronoi", -1, false),
    VORONOI_WAVE("voronoi_wave", "Wave Voronoi", -2, false),
    NONE("none", "Off", -3, false);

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
    DETAIL("detail", "Product Detail"),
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

object CliffordPaletteTable {
    fun swatchesFor(
        palette: CliffordPalettePreset,
        mode: BackdropAnimationMode
    ): FloatArray {
        val rows: Array<FloatArray> = when (palette) {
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
        val flat = FloatArray(24)
        for (i in 0 until 8) {
            flat[i * 3] = rows[i][0]
            flat[i * 3 + 1] = rows[i][1]
            flat[i * 3 + 2] = rows[i][2]
        }
        return flat
    }
}

const val CLIFFORD_TORUS_AGSL_SHADER = """
uniform float2 uResolution;
uniform float uTime;
uniform int uMode;
uniform float uTileScale;
uniform float uFadeStart;
uniform float uScrimAlpha;
uniform float3 uScrimColor;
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

int xorBit3(int a, int b) {
    int r = 0;
    if (((a / 1) % 2) != ((b / 1) % 2)) r += 1;
    if (((a / 2) % 2) != ((b / 2) % 2)) r += 2;
    if (((a / 4) % 2) != ((b / 4) % 2)) r += 4;
    return r;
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

float3 swatchForVoxel(float3 cell) {
    float parity = mod(cell.x + cell.y * 2.0 + cell.z * 3.0, 4.0);
    float h = floor(hash31(cell) * 2.0);
    int idx = int(mod(parity * 2.0 + h, 8.0));
    return getSwatch(idx);
}

half4 main(float2 fragCoord) {
    float minDim = max(min(uResolution.x, uResolution.y), 1.0);
    float2 uvTiled = ((fragCoord - 0.5 * uResolution) / minDim) * uTileScale;
    float2 uvStepX = (((fragCoord + float2(1.0, 0.0)) - 0.5 * uResolution) / minDim) * uTileScale;
    float2 uvStepY = (((fragCoord + float2(0.0, 1.0)) - 0.5 * uResolution) / minDim) * uTileScale;

    float3 q = projectToDupin3D(rotateSO4(liftClifford(uvTiled), uTime));
    float3 qDx = projectToDupin3D(rotateSO4(liftClifford(uvStepX), uTime)) - q;
    float3 qDy = projectToDupin3D(rotateSO4(liftClifford(uvStepY), uTime)) - q;

    float3 col;
    if (uMode == 0) {
        float3 g = q * 1.55;
        float3 gStep = max(abs(qDx * 1.55) + abs(qDy * 1.55), float3(1e-4));
        float s0 = sin(g.x * PI);
        float s1 = sin(g.y * PI);
        float s2 = sin(g.z * PI);
        float s3 = (cos(g.x * TAU) + cos(g.y * TAU) + cos(g.z * TAU)) + 0.35;
        float s4 = (cos((g.x + 0.5) * TAU) + cos((g.y + 0.5) * TAU) + cos((g.z + 0.5) * TAU)) + 0.55;

        int id = 0;
        if (s0 >= 0.0) id = xorBit3(id, 1);
        if (s1 >= 0.0) id = xorBit3(id, 2);
        if (s2 >= 0.0) id = xorBit3(id, 4);
        if (s3 >= 0.0) id = xorBit3(id, 3);
        if (s4 >= 0.0) id = xorBit3(id, 6);

        float fw0 = max(abs(cos(g.x * PI)) * PI * gStep.x, 1e-4);
        float fw1 = max(abs(cos(g.y * PI)) * PI * gStep.y, 1e-4);
        float fw2 = max(abs(cos(g.z * PI)) * PI * gStep.z, 1e-4);
        float fw3 = max(TAU * (abs(sin(g.x * TAU)) * gStep.x + abs(sin(g.y * TAU)) * gStep.y + abs(sin(g.z * TAU)) * gStep.z), 1e-4);
        float fw4 = max(TAU * (abs(sin((g.x + 0.5) * TAU)) * gStep.x + abs(sin((g.y + 0.5) * TAU)) * gStep.y + abs(sin((g.z + 0.5) * TAU)) * gStep.z), 1e-4);

        float minPx = abs(s0) / fw0;
        int flipMask = 1;
        float d1 = abs(s1) / fw1;
        float d2 = abs(s2) / fw2;
        float d3 = abs(s3) / fw3;
        float d4 = abs(s4) / fw4;
        if (d1 < minPx) { minPx = d1; flipMask = 2; }
        if (d2 < minPx) { minPx = d2; flipMask = 4; }
        if (d3 < minPx) { minPx = d3; flipMask = 3; }
        if (d4 < minPx) { minPx = d4; flipMask = 6; }

        int neighborId = xorBit3(id, flipMask);
        col = mix(getSwatch(neighborId), getSwatch(id), smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
    } else if (uMode == 1) {
        float3 s = q * 2.05;
        float3 warp = float3(
            fbm3D(s),
            fbm3D(s + float3(3.1, -1.7, 2.4)),
            fbm3D(s + float3(-2.6, 2.9, -1.3))
        );
        float ridge = ridgedFbm3D(s * 1.35 + warp * 0.95);
        float billow = 0.5 + 0.5 * fbm3D(s * 2.60 - warp * 0.60);
        col = sampleRamp8(clamp(pow(ridge * 0.84 + billow * 0.24, 1.28), 0.0, 1.0));
    } else if (uMode == 2) {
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

        col = uC5;
        col = mix(col, uC4, smoothstep(0.14, 0.21, d));
        col = mix(col, uC3, smoothstep(0.23, 0.30, d));
        col = mix(col, uC2, smoothstep(0.31, 0.38, d));
        col = mix(col, uC1, smoothstep(0.45, 0.52, d));
        col = mix(col, uC6, smoothstep(0.56, 0.63, d));
        float3 matrixBg = mix(uC0, uC7, 0.5 + 0.5 * sin(x.x * 1.7 - x.z * 1.5));
        col = mix(col, matrixBg, smoothstep(0.64, 0.74, d));
    } else {
        float3 g = q * 1.72;
        float3 cell = floor(g);
        float3 f = fract(g);
        float3 fw = max(abs(qDx * 1.72) + abs(qDy * 1.72), float3(1e-4));

        float3 dLow = f / fw;
        float3 dHigh = (float3(1.0) - f) / fw;

        float minPx = dLow.x;
        float3 neighborStep = float3(-1.0, 0.0, 0.0);
        if (dHigh.x < minPx) { minPx = dHigh.x; neighborStep = float3(1.0, 0.0, 0.0); }
        if (dLow.y < minPx)  { minPx = dLow.y;  neighborStep = float3(0.0, -1.0, 0.0); }
        if (dHigh.y < minPx) { minPx = dHigh.y; neighborStep = float3(0.0, 1.0, 0.0); }
        if (dLow.z < minPx)  { minPx = dLow.z;  neighborStep = float3(0.0, 0.0, -1.0); }
        if (dHigh.z < minPx) { minPx = dHigh.z; neighborStep = float3(0.0, 0.0, 1.0); }

        float3 colSelf = swatchForVoxel(cell);
        float3 colNeighbor = swatchForVoxel(cell + neighborStep);
        float3 patchCol = mix(colNeighbor, colSelf, smoothstep(0.0, 1.0, minPx * 0.5 + 0.5));
        col = patchCol * (0.90 + 0.10 * smoothstep(0.0, 1.15, minPx));
    }

    col = mix(col, uScrimColor, clamp(uScrimAlpha, 0.0, 0.85));

    float alpha = 1.0;
    if (uFadeStart < 0.999) {
        float yNorm = fragCoord.y / max(uResolution.y, 1.0);
        float fadeT = clamp((yNorm - uFadeStart) / max(1.0 - uFadeStart, 1e-4), 0.0, 1.0);
        float dither = (fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        alpha = clamp(1.0 - smoothstep(0.0, 1.0, fadeT) + dither, 0.0, 1.0);
    }

    return half4(half3(col * alpha), half(alpha));
}
"""

@Composable
fun CliffordTorusBackdropSurface(
    config: SlotBackdropConfig,
    fullBleedBackdrop: Boolean,
    isTouchScrollYielding: Boolean = false,
    modifier: Modifier = Modifier
) {
    if (!config.animation.usesCliffordEngine) return

    var timeSec by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(config.speed, isTouchScrollYielding) {
        if (isTouchScrollYielding) return@LaunchedEffect
        var lastMs = -1L
        while (true) {
            withInfiniteAnimationFrameMillis { nowMs ->
                if (lastMs >= 0L) {
                    val dt = ((nowMs - lastMs).coerceIn(0L, 50L) / 1000f)
                    timeSec += dt * config.speed
                }
                lastMs = nowMs
            }
        }
    }

    val swatches = remember(config.palette, config.animation) {
        CliffordPaletteTable.swatchesFor(config.palette, config.animation)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val runtimeShader = remember { RuntimeShader(CLIFFORD_TORUS_AGSL_SHADER) }
        val brush = remember(runtimeShader) { ShaderBrush(runtimeShader) }

        Canvas(modifier = modifier) {
            runtimeShader.setFloatUniform("uResolution", size.width, size.height)
            runtimeShader.setFloatUniform("uTime", timeSec)
            runtimeShader.setIntUniform("uMode", config.animation.agslModeIndex)
            runtimeShader.setFloatUniform("uTileScale", config.tileScale)
            runtimeShader.setFloatUniform("uFadeStart", if (fullBleedBackdrop) 1.0f else 0.50f)
            runtimeShader.setFloatUniform("uScrimAlpha", config.scrimAlpha)
            runtimeShader.setFloatUniform("uScrimColor", 0.016f, 0.043f, 0.031f)
            for (i in 0 until 8) {
                runtimeShader.setFloatUniform(
                    "uC$i",
                    swatches[i * 3],
                    swatches[i * 3 + 1],
                    swatches[i * 3 + 2]
                )
            }
            drawRect(brush = brush, size = size)
        }
    } else {
        // API 26-32 Coarse Grid Canvas Fallback
        Canvas(modifier = modifier) {
            val cols = 20
            val rows = 14
            val cellW = size.width / cols
            val cellH = size.height / rows
            val minDim = min(size.width, size.height).coerceAtLeast(1f)
            val invSqrt2 = (1.0 / sqrt(2.0)).toFloat()
            val fadeStart = if (fullBleedBackdrop) 1.0f else 0.50f

            for (ry in 0 until rows) {
                val cy = (ry + 0.5f) * cellH
                val yNorm = cy / size.height.coerceAtLeast(1f)
                val alpha = if (fadeStart < 0.999f) {
                    (1f - ((yNorm - fadeStart) / (1f - fadeStart)).coerceIn(0f, 1f))
                } else 1f
                for (cxIdx in 0 until cols) {
                    val cx = (cxIdx + 0.5f) * cellW
                    val uAng = (((cx - 0.5f * size.width) / minDim) * config.tileScale * 2.0 * PI).toFloat()
                    val vAng = (((cy - 0.5f * size.height) / minDim) * config.tileScale * 2.0 * PI).toFloat()
                    val a1 = timeSec * 0.44f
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
                    val sr = swatches[idx * 3] * (1f - config.scrimAlpha) + 0.016f * config.scrimAlpha
                    val sg = swatches[idx * 3 + 1] * (1f - config.scrimAlpha) + 0.043f * config.scrimAlpha
                    val sb = swatches[idx * 3 + 2] * (1f - config.scrimAlpha) + 0.031f * config.scrimAlpha
                    drawRect(
                        color = Color(sr, sg, sb, alpha),
                        topLeft = Offset(cxIdx * cellW, ry * cellH),
                        size = Size(cellW + 1f, cellH + 1f)
                    )
                }
            }
        }
    }
}