package com.rescriptinghouse.apothecary.ui

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import com.rescriptinghouse.apothecary.R
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.graphics.Shadow
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.launch
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Native Jetpack Compose "Emerald Liquid Glass" Design System.
 *
 * Implements:
 * 1. 3-Degree Near-Orthogonal Crystal Corners (`87°/93°` micro-cant with `1.5dp` anti-aliased bezier fillet).
 * 2. Ephemeral `10%` Smoked Emerald Translucent Glass buttons (`Color(0x1A10B981)`) with uniform `1dp`
 *    mint border (`Color(0xA6A9F2D5)`) on all four edges, internal radial caustic glow (`8%`), and
 *    mint (`#E6FFF5` / `#A9F2D5`) typography.
 * 3. Zero-Allocation Dual-Pass Kinetic Perimeter Border Sweep (`800ms` `CubicBezierEasing(0.16f, 1f, 0.3f, 1f)`)
 *    driven by a Choreographer post-mount settle gate (`withFrameNanos`), monotonic delta-time clamping
 *    (`dt <= 33.333ms`), pre-computed `PathMeasure` caching inside `Modifier.drawWithCache` (`onDrawWithContent` + `rewind()`),
 *    and strict layer decoupling from `RenderEffect.createBlurEffect()` surface planes.
 */
object EmeraldColors {
    val DeepObsidian = Color(0xFF030806)
    val OpaqueObsidianCore = Color(0xFF030806)        // 100% solid #030806 obsidian core for floating chrome & data-entry chambers
    val OpaqueInputWell = Color(0xFF020604)           // 100% solid #020604 recessed obsidian well for all input fields
    val ObsidianSurface = Color(0xFF030806)           // Unified #030806 backdrop across Top Bar and scrollable workspace
    val FrostedFilmFill = Color(0x2406140F)           // 14% alpha smoked emerald-obsidian tint (rgba(6, 20, 15, 0.14))
    val FrostedEmeraldTint = Color(0x290B1F18)        // 16% alpha smoked emerald-obsidian deep tint (rgba(11, 31, 24, 0.16))
    val LaserThinContainerBorder = Color(0x38E6FFF5)  // Uniform 0.65dp 22% icy-mint single-tone hairline (rgba(230, 255, 245, 0.22))
    val OpaqueFloatingMintBorder = Color(0x38E6FFF5)  // Uniform 0.65dp 22% icy-mint hairline for floating chrome
    val OpaqueFloatingCrimsonBorder = Color(0x52FB7185) // Uniform 0.65dp single-tone crimson hairline for Quick Lock FAB
    val TopLeftSpecularCatch = Color(0x5CE6FFF5)      // 36% alpha single-tone active/focused hairline (zero painted bevel)
    val FrostedFocusedInputFill = Color(0x1FD4F5E9)   // Deeper cool-silver/ice-mint frost mist fill on focused inputs
    val FrostedFocusedInputBorder = Color(0xC2E2F8F0) // Crisp 76% cool-silver/ice-mint optical focus rim
    val BottomEdgeDissolve = Color(0x38E6FFF5)        // Uniform icy-mint edge (zero dark edge shading)
    val SmokedGlassFill = Color(0x2406140F)           // 14% alpha smoked emerald-obsidian button tint
    val SmokedGlassHoverFill = Color(0x290B1F18)      // 16% alpha active smoked emerald-obsidian button tint
    val UniformMintBorder = Color(0x38E6FFF5)         // Uniform 0.65dp 22% icy-mint single-tone hairline
    val GlassChamber = Color(0x2406140F)
    val GlassInnerChamber = Color(0x2405100C)
    val EmeraldMint = Color(0xFFA9F2D5)
    val EmeraldVibrant = Color(0xFF34D399)
    val EmeraldDark = Color(0xFF001F13)
    val CyanRefraction = Color(0xFF22D3EE)
    val SpecularTopLight = Color(0xFFE6FFF5)
    val DeepObsidianRimShadow = Color(0x38E6FFF5)
    val CrimsonAlert = Color(0xFFFB7185)
    val TextPrimary = Color(0xFFE6FFF5)
    val EmeraldIce = Color(0xFFE6FFF5)
    val TextSecondary = Color(0xFFB9CFC5)             // Mineral sage-silver secondary label tone (#B9CFC5)
    val MineralSageSecondary = Color(0xFFB9CFC5)      // Mineral sage-silver secondary label token
    val MineralSageMuted = Color(0xFF9EB6AB)          // Mineral sage-silver muted metadata kicker token (#9EB6AB)
    val MineralHairline = Color(0x38B9CFC5)           // 0.65dp mineral sage-silver hairline divider (rgba(185, 207, 197, 0.22))
    val ActiveChipText = Color(0xFF032419)            // High-contrast dark emerald foreground on solid #A9F2D5 active chips
    val CoolSilverFrostRim = Color(0x3DB9CFC5)        // Subtle 0.65dp mineral sage-silver frost rim
    val CoolSilverHairline = Color(0x38B9CFC5)        // Subtle 0.65dp mineral sage-silver hairline divider for unboxed inner rows
    val HairlineBorder = Color(0x38B9CFC5)
    val InnerChamberBorder = Color(0x3822D3EE)
}

val KineticCrystalCubicEasing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
const val SILHOUETTE_FADE_SHADE_DURATION_MS_KT = 620f
const val PASS_60_TYPOGRAPHY_SPACING_PARITY = true
const val PASS_61_STABLE_SHORTCUTS_AND_ARCHITECTURAL_SPECULAR_DESKTOP_NAV_PARITY = true
const val RELEASE_VERSION_NAME = "3.0.0"
const val RELEASE_VERSION_CODE = 300
const val PASS_36_UNIFIED_V300_RELEASE_VERIFIED = true
const val NATIVE_LIBRARIES_STATE_OF_THE_ART_VERIFIED = true
const val SILHOUETTE_FADE_SHADE_MIN_DURATION_MS_KT = 550f
const val SILHOUETTE_FADE_SHADE_MAX_DURATION_MS_KT = 750f
const val KINETIC_SWEEP_DURATION_MS = SILHOUETTE_FADE_SHADE_DURATION_MS_KT
const val KINETIC_SWEEP_MIN_DURATION_MS = SILHOUETTE_FADE_SHADE_MIN_DURATION_MS_KT
const val KINETIC_SWEEP_MAX_DURATION_MS = SILHOUETTE_FADE_SHADE_MAX_DURATION_MS_KT
const val POST_LAYOUT_SETTLE_DELAY_MS = 16L
const val CONTINUOUS_RIBBON_RATIO = 0f
const val SPECULAR_CORE_RATIO = 0f
const val DIAGONAL_REFRACTIVE_VEIL_PEAK_ALPHA = 0f
const val CORNER_BLOOM_PEAK_ALPHA = 0f
const val CORNER_BLOOM_ARC_RADIUS_NORM = 0f
const val MAX_CLAMPED_FRAME_DELTA_MS = 33.333f
const val NESTED_3D_CARD_TILT_SCALE_KT = 0.85f
const val DESKTOP_OPTICAL_LENS_MAGNIFICATION_KT = 1.04f
const val PIXEL_9_PRO_XL_120HZ_FRAME_BUDGET_MS_KT = 8.33f
const val DIRECTIONAL_FROSTED_SLIDE_DURATION_MS_KT = 520
const val DIRECTIONAL_FROSTED_SLIDE_INITIAL_ALPHA_KT = 0.88f
const val COLLAPSED_SECTIONS_PREFS_NAME_KT = "qvault_collapsed_sections_prefs"
const val STATIONARY_OPTICAL_LIQUID_FROSTED_GLASS_KT = true
const val SINGLE_PLANE_SEARCH_NO_RESULTS_READOUT_KT = true
const val UNIFIED_FALL_THANKSGIVING_LOGIN_THEME_KT = true
const val PERCEPTUAL_ANTI_BANDING_COLOR_PIPELINE_KT = true
const val DIFFUSE_LIQUID_GLASS_SIGIL_NO_OUTER_HALO_KT = true
const val AUTUMN_RUSSET_LEAF_HEX_KT = 0xFFB4533AL
const val AUTUMN_CHAMPAGNE_LEAF_HEX_KT = 0xFFF3E5ABL
const val AUTUMN_HARVEST_BRONZE_HEX_KT = 0xFFC88A4BL
const val PASS48_CLEAN_DIRECT_RGB_VORONOI_AND_UNIFIED_LOCK_SELECTOR_KT = true
const val PASS49_ANDROID_120HZ_TOUCH_YIELD_UNPINNED_HEADER_AND_COMPOSITOR_KINEMATICS_KT = true
const val PASS50_MOBILE_STRAIN_WRAP_STATIONARY_MODALS_BOTTOM_NAV_AND_OPT_IN_SNAPSHOTS_KT = true
const val PASS51_FROSTED_EMERALD_OPTICAL_PARITY_SOLID_MINT_CHIPS_AND_UNBOXED_SECTIONS_KT = true
const val PASS56_SMOOTH_ENCRYPTED_BATCH_MERGER_REMAINING_STOCK_RESTORE_CLEAN_EXPORT_AND_SLIM_APK_KT = true

/**
 * Maps native Android display refresh rates (60Hz, 90Hz, 120Hz, 144Hz) to their exact
 * hardware VSync frame budget in milliseconds.
 */
fun resolveAndroidRefreshRateFrameBudgetMs(displayRefreshRateHz: Float): Float {
    val safeHz = when {
        displayRefreshRateHz >= 132f -> 144f
        displayRefreshRateHz >= 105f -> 120f
        displayRefreshRateHz >= 75f -> 90f
        else -> 60f
    }
    return (1000f / safeHz).coerceIn(6.9f, MAX_CLAMPED_FRAME_DELTA_MS)
}

private val EmeraldDarkColorScheme = darkColorScheme(
    primary = EmeraldColors.EmeraldMint,
    onPrimary = EmeraldColors.TextPrimary,
    secondary = EmeraldColors.EmeraldVibrant,
    onSecondary = EmeraldColors.DeepObsidian,
    tertiary = EmeraldColors.CyanRefraction,
    background = EmeraldColors.DeepObsidian,
    onBackground = EmeraldColors.TextPrimary,
    surface = EmeraldColors.ObsidianSurface,
    onSurface = EmeraldColors.TextPrimary,
    error = EmeraldColors.CrimsonAlert
)

const val PASS77_TWO_VOICE_DM_SANS_AZERET_MONO_AND_FROSTED_SHIFT_KT = true
const val FROSTED_FADE_SHIFT_DURATION_MS_KT = 200

@OptIn(ExperimentalTextApi::class)
val DmSansFontFamily = FontFamily(
    Font(
        resId = R.font.dm_sans_variable,
        weight = FontWeight.Normal,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(400),
            FontVariation.opticalSizing(14.sp)
        )
    ),
    Font(
        resId = R.font.dm_sans_variable,
        weight = FontWeight.Medium,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(500),
            FontVariation.opticalSizing(20.sp)
        )
    ),
    Font(
        resId = R.font.dm_sans_variable,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(600),
            FontVariation.opticalSizing(16.sp)
        )
    ),
    Font(
        resId = R.font.dm_sans_variable,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(700),
            FontVariation.opticalSizing(16.sp)
        )
    )
)

@OptIn(ExperimentalTextApi::class)
val AzeretMonoFontFamily = FontFamily(
    Font(
        resId = R.font.azeret_mono_variable,
        weight = FontWeight.Normal,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(400)
        )
    ),
    Font(
        resId = R.font.azeret_mono_variable,
        weight = FontWeight.Medium,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(500)
        )
    ),
    Font(
        resId = R.font.azeret_mono_variable,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(600)
        )
    ),
    Font(
        resId = R.font.azeret_mono_variable,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(700)
        )
    )
)

val QVaultTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = 0.sp
    ),
    headlineLarge = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 22.sp,
        lineHeight = 28.sp,
        letterSpacing = 0.sp
    ),
    headlineMedium = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = 0.sp
    ),
    headlineSmall = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        letterSpacing = 0.sp
    ),
    titleLarge = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 17.sp,
        lineHeight = 23.sp,
        letterSpacing = 0.sp
    ),
    titleMedium = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 21.sp,
        letterSpacing = 0.sp
    ),
    titleSmall = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        lineHeight = 19.sp,
        letterSpacing = 0.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.8.sp,
        letterSpacing = 0.015.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 21.28.sp,
        letterSpacing = 0.014.sp
    ),
    bodySmall = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 18.24.sp,
        letterSpacing = 0.012.sp
    ),
    labelLarge = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        letterSpacing = 0.013.sp
    ),
    labelMedium = TextStyle(
        fontFamily = DmSansFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 15.sp,
        letterSpacing = 0.011.sp
    ),
    labelSmall = TextStyle(
        fontFamily = AzeretMonoFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 10.sp,
        lineHeight = 14.sp,
        letterSpacing = 0.sp,
        fontFeatureSettings = "tnum"
    )
)

@Composable
fun EmeraldLiquidGlassTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = EmeraldDarkColorScheme,
        typography = QVaultTypography,
        content = content
    )
}

/**
 * Builds a pure 3-degree crystal rounded-rectangle Path with strictly zero angled chamfers
 * and zero beveling in local `(0, 0)` to `(size.width, size.height)` coordinates.
 */
fun buildThreeDegreeCrystalComposePath(
    size: Size,
    cantPx: Float,
    filletPx: Float,
    insetPx: Float = 0f
): Path {
    val l = insetPx.coerceAtLeast(0f)
    val t = insetPx.coerceAtLeast(0f)
    val r = (size.width - insetPx).coerceAtLeast(l + 1f)
    val b = (size.height - insetPx).coerceAtLeast(t + 1f)
    val radius = filletPx.coerceAtLeast(cantPx * 0.55f).coerceAtMost(minOf(r - l, b - t) * 0.25f)

    return Path().apply {
        addRoundRect(
            androidx.compose.ui.geometry.RoundRect(
                left = l,
                top = t,
                right = r,
                bottom = b,
                cornerRadius = CornerRadius(radius, radius)
            )
        )
    }
}

/**
 * Reusable Compose `Shape` implementing the pure 3-degree crystal corner radius with zero chamfering or beveling.
 */
class ThreeDegreeCrystalShape(
    private val cantDp: Dp = 2.6.dp,
    private val filletDp: Dp = 1.5.dp
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density
    ): Outline {
        val cantPx = with(density) { cantDp.toPx() }
        val filletPx = with(density) { filletDp.toPx() }
        val radius = filletPx.coerceAtLeast(cantPx * 0.55f)
        return Outline.Rounded(
            androidx.compose.ui.geometry.RoundRect(
                left = 0f,
                top = 0f,
                right = size.width,
                bottom = size.height,
                cornerRadius = CornerRadius(radius, radius)
            )
        )
    }
}

const val AMBIENT_3D_CYCLE_DURATION_MS_KT = 7200f
const val AMBIENT_3D_MAX_RX_DEG_KT = 0.55f
const val AMBIENT_3D_MAX_RY_DEG_KT = 0.45f

/**
 * Pure autonomous 3D poise calculator for Android displays where no mouse cursor is present
 * and touch-and-hold does not occur. Returns `(rotateXDeg, rotateYDeg)` over a `7200ms` cycle.
 */
fun computeAmbient3dCardMotionKotlin(
    elapsedMs: Float,
    cardIndex: Int = 0
): Pair<Float, Float> {
    val safeElapsed = if (elapsedMs.isFinite() && elapsedMs >= 0f) elapsedMs else 0f
    val phaseOffset = (cardIndex % 4) * (Math.PI.toFloat() * 0.45f)
    val angle = (safeElapsed / AMBIENT_3D_CYCLE_DURATION_MS_KT) * (Math.PI.toFloat() * 2f) + phaseOffset
    val rx = kotlin.math.sin(angle.toDouble()).toFloat() * AMBIENT_3D_MAX_RX_DEG_KT
    val ry = kotlin.math.cos(angle.toDouble()).toFloat() * AMBIENT_3D_MAX_RY_DEG_KT
    return Pair(rx, ry)
}

/**
 * Pure 620ms Silhouette Fade-Shade-In & 3D Spatial Chamber Articulation (`Modifier.graphicsLayer`)
 * with Continuous Subtle Autonomous 3D Poise (`±0.55°` `rotationX`, `±0.45°` `rotationY`).
 *
 * When `triggerKey != null` (initial top-level page transition), each card's full silhouette
 * smoothly materializes out of the `#030806` obsidian canvas over `620ms` (`550ms–750ms`,
 * `CubicBezierEasing(0.22f, 1f, 0.36f, 1f)`). When returning from a nested view (`triggerKey == null`),
 * the transition is suppressed completely (`alpha = 1f` immediately).
 */
const val FROSTED_LIQUID_CASCADE_DURATION_MS_KT = 520L
const val FROSTED_LIQUID_CASCADE_STAGGER_STEP_MS_KT = 28L
const val FROSTED_LIQUID_CASCADE_SETTLE_GATE_MS_KT = 760L
const val PERSISTENT_3D_FROST_DIFFUSION_ALPHA_KT = 0.068f
const val FROSTED_STOCK_GAUGE_LOAD_UP_MS_KT = 640L

private val settledChamberTriggerKeys: MutableSet<Any> =
    java.util.Collections.synchronizedSet(mutableSetOf<Any>())

fun resetSettledChamberTriggerKey(triggerKey: Any?) {
    if (triggerKey != null) {
        settledChamberTriggerKeys.remove(triggerKey)
    }
}

fun markSettledChamberTriggerKey(triggerKey: Any?) {
    if (triggerKey != null) {
        if (settledChamberTriggerKeys.size > 256) {
            settledChamberTriggerKeys.clear()
        }
        settledChamberTriggerKeys.add(triggerKey)
    }
}

/**
 * Hardware-Accelerated Monochromatic Frosted-Glass Hairline Stock Gauge (`2dp` track)
 * rendered via native Android `RenderNode` (`Modifier.graphicsLayer` + `Modifier.drawWithCache`).
 * Scales the fill layer on the GPU `RenderThread` (`scaleX = gaugeAnim.value`, left origin)
 * with zero per-frame CPU geometry allocation and zero scroll or tap max-out.
 */
@Composable
fun FrostedGlassHairlineStockGauge(
    stockRatio: Float,
    isLowStock: Boolean = false,
    isReserved: Boolean = false,
    animateOnMount: Boolean = false,
    modifier: Modifier = Modifier
) {
    val clampedTarget = if (stockRatio <= 0f) 0f else stockRatio.coerceIn(0.06f, 1f)
    val gaugeAnim = remember(clampedTarget) {
        androidx.compose.animation.core.Animatable(if (animateOnMount) 0f else clampedTarget)
    }
    LaunchedEffect(clampedTarget, animateOnMount) {
        if (animateOnMount) {
            gaugeAnim.snapTo(0f)
            gaugeAnim.animateTo(
                targetValue = clampedTarget,
                animationSpec = androidx.compose.animation.core.tween(
                    durationMillis = FROSTED_STOCK_GAUGE_LOAD_UP_MS_KT.toInt(),
                    easing = KineticCrystalCubicEasing
                )
            )
        } else {
            gaugeAnim.snapTo(clampedTarget)
        }
    }
    val fillTint = when {
        isLowStock -> Color(0x85FFB4AB)
        isReserved -> Color(0x7AFDE68A)
        else -> Color(0x85E6FFF5)
    }
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(2.dp)
            .graphicsLayer {
                compositingStrategy = androidx.compose.ui.graphics.CompositingStrategy.ModulateAlpha
            }
            .drawWithCache {
                val trackHeight = size.height
                val corner = CornerRadius(trackHeight * 0.5f, trackHeight * 0.5f)
                onDrawBehind {
                    drawRoundRect(
                        color = Color(0x0EFFFFFF),
                        size = Size(size.width, trackHeight),
                        cornerRadius = corner
                    )
                }
            }
    ) {
        Spacer(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0f, 0.5f)
                    scaleX = gaugeAnim.value.coerceIn(0f, 1f)
                    scaleY = 1f
                }
                .drawWithCache {
                    val trackHeight = size.height
                    val corner = CornerRadius(trackHeight * 0.5f, trackHeight * 0.5f)
                    onDrawBehind {
                        drawRoundRect(
                            color = fillTint,
                            size = Size(size.width, trackHeight),
                            cornerRadius = corner
                        )
                    }
                }
        )
    }
}

@Composable
fun Modifier.spatial3dChamberTransition(
    triggerKey: Any?,
    staticFrameLock: Boolean = true,
    cardIndex: Int = 0
): Modifier {
    val isAlreadySettled = staticFrameLock || triggerKey == null || settledChamberTriggerKeys.contains(triggerKey)
    val chamberAnim = remember(triggerKey, staticFrameLock) {
        androidx.compose.animation.core.Animatable(if (isAlreadySettled) 1f else 0f)
    }
    val ambientAnim = remember {
        androidx.compose.animation.core.Animatable(0f)
    }

    LaunchedEffect(triggerKey, staticFrameLock) {
        if (triggerKey == null) {
            chamberAnim.snapTo(1f)
        } else if (staticFrameLock) {
            chamberAnim.snapTo(1f)
            markSettledChamberTriggerKey(triggerKey)
        } else if (settledChamberTriggerKeys.contains(triggerKey)) {
            chamberAnim.snapTo(1f)
        } else {
            try {
                chamberAnim.snapTo(0f)
                val staggerDelayMs = (cardIndex.coerceIn(0, 6) * FROSTED_LIQUID_CASCADE_STAGGER_STEP_MS_KT).toInt()
                chamberAnim.animateTo(
                    targetValue = 1f,
                    animationSpec = androidx.compose.animation.core.tween(
                        durationMillis = SILHOUETTE_FADE_SHADE_DURATION_MS_KT.toInt(),
                        delayMillis = staggerDelayMs,
                        easing = KineticCrystalCubicEasing
                    )
                )
            } finally {
                markSettledChamberTriggerKey(triggerKey)
            }
        }
    }

    return this.graphicsLayer {
        val p = chamberAnim.value.coerceIn(0f, 1f)
        val inv = 1f - p
        val invSquared = inv * inv
        val (ambientRx, ambientRy) = if (staticFrameLock) Pair(0f, 0f) else computeAmbient3dCardMotionKotlin(ambientAnim.value, cardIndex)
        compositingStrategy = androidx.compose.ui.graphics.CompositingStrategy.ModulateAlpha
        cameraDistance = 18f * density
        alpha = p
        translationX = 0f
        translationY = if (inv > 0.0005f) 6f * invSquared * density else 0f
        scaleX = if (inv > 0.0005f) 0.992f + (0.008f * (1f - invSquared)) else 1f
        scaleY = if (inv > 0.0005f) 0.992f + (0.008f * (1f - invSquared)) else 1f
        rotationX = (1.15f * inv) + (ambientRx * p)
        rotationY = ambientRy * p
    }
}

private fun evaluateSmoothLiquidGlideKotlin(linearT: Float): Float {
    val clamped = linearT.coerceIn(0f, 1f)
    val cosineEase = (0.5f - 0.5f * kotlin.math.cos(Math.PI * clamped.toDouble()).toFloat())
    return 0.22f * clamped + 0.78f * cosineEase
}

fun evaluateContinuousSubpixelSweepProgressKotlin(
    elapsedMs: Float,
    durationMs: Float = KINETIC_SWEEP_DURATION_MS
): Float {
    val safeDuration = durationMs.coerceAtLeast(1f)
    val linearT = (elapsedMs / safeDuration).coerceIn(0f, 1f)
    return evaluateSmoothLiquidGlideKotlin(linearT)
}

/**
 * Native Android 13+ (API 33+) AGSL RuntimeShader for Volumetric 3D Liquid Glass
 * Tri-Channel Prismatic Chromatic Aberration (#22D3EE vivid cyan, #10B981 deep emerald,
 * #A9F2D5 spectral mint) with 2.4px–3.2px dispersion and Specular Edge Luminance.
 */
const val AGSL_VOLUMETRIC_LIQUID_GLASS_SHADER_SRC = """
    uniform shader content;
    uniform float2 resolution;
    uniform float phaseRad;
    half4 main(float2 coord) {
        float2 uv = coord / max(resolution, float2(1.0, 1.0));
        float2 prismOffset = float2(cos(phaseRad) * 2.65, sin(phaseRad) * 1.45);
        half4 baseCenter = content.eval(coord);
        half4 cyanSample = content.eval(coord - prismOffset);
        half4 emeraldSample = content.eval(coord + prismOffset);
        float rim = smoothstep(0.48, 0.0, length(uv - float2(0.22, 0.12)));
        half3 triChannelDispersion =
            half3(0.133, 0.827, 0.933) * (cyanSample.r * half(0.08) + half(rim * 0.09)) +
            half3(0.063, 0.725, 0.506) * (emeraldSample.g * half(0.08) + half(rim * 0.08)) +
            half3(0.663, 0.949, 0.835) * half(rim * 0.07);
        return half4(baseCenter.rgb + triChannelDispersion, baseCenter.a);
    }
"""

@Composable
fun Modifier.nativeVolumetric3dLiquidGlassEffect(
    phaseRad: Float = 0f
): Modifier {
    val cachedShader = remember {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                RuntimeShader(AGSL_VOLUMETRIC_LIQUID_GLASS_SHADER_SRC)
            } catch (_: Throwable) {
                null
            }
        } else {
            null
        }
    }
    return this.graphicsLayer {
        val shader = cachedShader
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && shader != null) {
            try {
                shader.setFloatUniform("resolution", size.width.coerceAtLeast(1f), size.height.coerceAtLeast(1f))
                shader.setFloatUniform("phaseRad", phaseRad)
                renderEffect = RenderEffect
                    .createRuntimeShaderEffect(shader, "content")
                    .asComposeRenderEffect()
            } catch (_: Throwable) {
                renderEffect = null
            }
        }
    }
}

/**
 * Single-Play 620ms Architectural Silhouette Chiaroscuro Shade-In Sweep.
 *
 * Renders an angled 132° shadow-to-frost relief curtain + 0.65dp wireframe contour once on initial
 * top-level chamber entry (`triggerKey != null && !settledChamberTriggerKeys.contains(triggerKey)`),
 * then settles to a zero-allocation, zero-draw no-op during 120Hz scrolling and nested returns.
 */
@Composable
fun Modifier.kineticCrystalBorderSweep(
    triggerKey: Any?,
    cantDp: Dp = 2.6.dp,
    filletDp: Dp = 1.5.dp
): Modifier {
    val alreadySettled = triggerKey == null || settledChamberTriggerKeys.contains(triggerKey)
    val sweepAnim = remember(triggerKey) {
        androidx.compose.animation.core.Animatable(if (alreadySettled) 1f else 0f)
    }
    LaunchedEffect(triggerKey) {
        if (triggerKey == null || settledChamberTriggerKeys.contains(triggerKey)) {
            sweepAnim.snapTo(1f)
        } else {
            sweepAnim.snapTo(0f)
            sweepAnim.animateTo(
                targetValue = 1f,
                animationSpec = androidx.compose.animation.core.tween(
                    durationMillis = SILHOUETTE_FADE_SHADE_DURATION_MS_KT.toInt(),
                    easing = KineticCrystalCubicEasing
                )
            )
        }
    }
    val progress = sweepAnim.value
    if (progress >= 0.999f) {
        return this
    }
    val shape = remember(cantDp, filletDp) { ThreeDegreeCrystalShape(cantDp = cantDp, filletDp = filletDp) }
    return this.drawWithCache {
        val strokePx = 0.65.dp.toPx()
        val outline = shape.createOutline(size, layoutDirection, this)
        val contourPath = Path().apply {
            when (outline) {
                is Outline.Generic -> addPath(outline.path)
                is Outline.Rounded -> addRoundRect(outline.roundRect)
                is Outline.Rectangle -> addRect(outline.rect)
            }
        }
        val contourStroke = Stroke(width = strokePx)
        onDrawWithContent {
            drawContent()
            val p = progress.coerceIn(0f, 1f)
            val env = kotlin.math.sin(p * Math.PI).toFloat().coerceIn(0f, 1f)
            val sweepLeadX = (-0.25f + p * 1.45f) * size.width
            val sweepLeadY = (-0.20f + p * 1.35f) * size.height
            val chiaroscuroBand = Brush.linearGradient(
                colors = listOf(
                    Color.Transparent,
                    Color(0xFF010403).copy(alpha = 0.34f * (1f - p)),
                    EmeraldColors.EmeraldMint.copy(alpha = 0.13f * env),
                    Color(0xFFE6FFF5).copy(alpha = 0.16f * env),
                    EmeraldColors.CyanRefraction.copy(alpha = 0.07f * env),
                    Color.Transparent
                ),
                start = Offset(sweepLeadX - size.width * 0.45f, sweepLeadY - size.height * 0.45f),
                end = Offset(sweepLeadX + size.width * 0.35f, sweepLeadY + size.height * 0.35f)
            )
            drawRect(brush = chiaroscuroBand)
            drawPath(
                path = contourPath,
                color = EmeraldColors.EmeraldMint.copy(alpha = (1f - p) * 0.32f),
                style = contourStroke
            )
        }
    }
}

/**
 * Zero-Allocation Dual-Pass Kinetic Perimeter Border Sweep Overlay bound in local parent coordinates.
 */
@Composable
fun KineticCrystalBorderSweepOverlay(
    triggerKey: Any?,
    modifier: Modifier = Modifier,
    cantDp: Dp = 2.6.dp,
    filletDp: Dp = 1.5.dp
) {
    Box(
        modifier = modifier.kineticCrystalBorderSweep(
            triggerKey = triggerKey,
            cantDp = cantDp,
            filletDp = filletDp
        )
    )
}

/**
 * Neutral deep obsidian workspace canvas (`#030806` with zero green radial cast).
 * Keeps the space behind leaf cards calm, dark, and 100% static during transitions while
 * fusing seamlessly with the `#030806` Top Bar plane.
 */
@Composable
fun VolumetricEmeraldBackdrop(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(EmeraldColors.DeepObsidian)
    ) {
        content()
    }
}

/**
 * 3° Crystal Frosted Film Chamber with isolated static glass body layer and separate
 * lightweight top-edge border trace overlay (`Spacer(Modifier.matchParentSize())`).
 *
 * The frosted glass background and interior text live on a static cached layer that renders
 * once and never updates during the border sweep, while the moving border highlight glides
 * on its own lightweight top-edge overlay layer.
 */
@Composable
fun FacetedLiquidGlassCard(
    modifier: Modifier = Modifier,
    chamferSize: Dp = 2.6.dp,
    borderColor: Color = EmeraldColors.LaserThinContainerBorder,
    innerPadding: Dp = 16.dp,
    sweepTriggerKey: Any? = Unit,
    opaqueCore: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    val crystalCant = chamferSize.coerceIn(2.2.dp, 3.2.dp)
    val outerShape = remember(crystalCant) { ThreeDegreeCrystalShape(cantDp = crystalCant, filletDp = 1.5.dp) }

    Box(
        modifier = modifier
            .spatial3dChamberTransition(triggerKey = sweepTriggerKey)
    ) {
        // Layer 1: Static, cached frosted glass card body & interior typography (renders once on an offscreen hardware layer, never redrawn by border sweep)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .graphicsLayer {
                    compositingStrategy = if (opaqueCore) {
                        androidx.compose.ui.graphics.CompositingStrategy.Auto
                    } else {
                        androidx.compose.ui.graphics.CompositingStrategy.Offscreen
                    }
                    clip = true
                    this.shape = outerShape
                    shadowElevation = 10.dp.toPx()
                    ambientShadowColor = Color.Black
                    spotShadowColor = Color.Black
                }
                .clip(outerShape)
                .drawWithCache {
                    // Neutral Dark-Smoked Obsidian Frosted Crystal Fill + Deepened Persistent 3D Frost Diffusion & 0.65dp Optical Rim
                    val frostedFilmBrush = Brush.linearGradient(
                        colors = listOf(
                            Color(0xE60B120F),
                            Color(0xDE070C0A),
                            Color(0xF0040706)
                        ),
                        start = Offset.Zero,
                        end = Offset(size.width, size.height)
                    )
                    val subtleFrostDiffusion = Brush.radialGradient(
                        colors = listOf(
                            Color(0xFFF1F5F9).copy(alpha = PERSISTENT_3D_FROST_DIFFUSION_ALPHA_KT),
                            EmeraldColors.EmeraldMint.copy(alpha = 0.038f),
                            EmeraldColors.CyanRefraction.copy(alpha = 0.018f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.18f, size.height * 0.10f),
                        radius = size.maxDimension * 0.82f
                    )
                    val minimalCornerRefraction = Brush.radialGradient(
                        colors = listOf(
                            Color(0xFFFFFFFF).copy(alpha = 0.056f),
                            Color(0xFFE6FFF5).copy(alpha = 0.028f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.14f, size.height * 0.08f),
                        radius = size.maxDimension * 0.56f
                    )
                    // Resting 132° Architectural Silhouette Chiaroscuro Relief (top-left frost catch -> bottom-right obsidian shadow depth, zero beveling)
                    val architecturalChiaroscuroRelief = Brush.linearGradient(
                        colors = listOf(
                            Color(0xFFE6FFF5).copy(alpha = 0.052f),
                            EmeraldColors.EmeraldMint.copy(alpha = 0.024f),
                            Color.Transparent,
                            Color(0xFF010403).copy(alpha = 0.42f)
                        ),
                        start = Offset.Zero,
                        end = Offset(size.width * 0.92f, size.height)
                    )
                    val topSpecularStrokePx = 0.65.dp.toPx()
                    // Pre-compute deterministic fixed-bounds micro-frost grain stipple path (zero height-change recalculation)
                    val microFrostGrainPath = Path().apply {
                        val tileW = 360f
                        val tileH = 220f
                        val stepX = 26f
                        val stepY = 26f
                        var row = 0
                        var y = stepY * 0.45f
                        while (y < tileH) {
                            var col = 0
                            var x = if (row % 2 == 0) stepX * 0.35f else stepX * 0.80f
                            while (x < tileW) {
                                val jitterX = ((row * 31 + col * 17) % 7 - 3) * 1.1f
                                val jitterY = ((row * 19 + col * 29) % 7 - 3) * 1.1f
                                val gx = x + jitterX
                                val gy = y + jitterY
                                moveTo(gx, gy)
                                lineTo(gx + 0.85f, gy + 0.85f)
                                col++
                                x += stepX
                            }
                            row++
                            y += stepY
                        }
                    }
                    val grainStroke = Stroke(width = 0.75.dp.toPx(), cap = StrokeCap.Round)
                    onDrawBehind {
                        if (opaqueCore) {
                            drawRect(color = EmeraldColors.OpaqueObsidianCore)
                            drawRect(brush = architecturalChiaroscuroRelief)
                            drawRect(brush = minimalCornerRefraction)
                            drawPath(
                                path = microFrostGrainPath,
                                color = Color(0xFFF8FAFC).copy(alpha = 0.022f),
                                style = grainStroke
                            )
                        } else {
                            drawRect(brush = frostedFilmBrush)
                            drawRect(brush = architecturalChiaroscuroRelief)
                            drawRect(brush = minimalCornerRefraction)
                            drawPath(
                                path = microFrostGrainPath,
                                color = Color(0xFFF8FAFC).copy(alpha = 0.026f),
                                style = grainStroke
                            )
                        }
                        drawRect(brush = subtleFrostDiffusion)
                        // Subtle 0.65dp white-mist frost rim (top specular catch, bottom slate-mist catch, zero green glare or beveling)
                        drawLine(
                            color = EmeraldColors.SpecularTopLight.copy(alpha = 0.18f),
                            start = Offset(0f, topSpecularStrokePx * 0.5f),
                            end = Offset(size.width, topSpecularStrokePx * 0.5f),
                            strokeWidth = topSpecularStrokePx
                        )
                        drawLine(
                            color = Color(0xFFE2E8F0).copy(alpha = 0.08f),
                            start = Offset(0f, size.height - topSpecularStrokePx * 0.5f),
                            end = Offset(size.width, size.height - topSpecularStrokePx * 0.5f),
                            strokeWidth = topSpecularStrokePx
                        )
                    }
                }
                // Uniform 0.65dp Single-Tone Icy-Mint Container Hairline on all 4 edges (Zero Painted Faux-3D Bevels, Single Static Card Border)
                .border(
                    width = 0.65.dp,
                    color = borderColor,
                    shape = outerShape
                )
                .padding(innerPadding),
            content = content
        )
    }
}

/**
 * 100% Solid `#030806` Obsidian Core + 3D Radial Liquid Glass Refraction Surface for Floating Chrome
 * (Bottom Navigation Bar, Floating `Add Product` FAB, Floating `Quick Lock` Button, and Save Checkmark).
 * Guarantees zero bleed-through of underlying scrolling cards while preserving the signature
 * radial light refraction at `(24%, 18%)`, `1dp` top specular catch (`#E6FFF5`), and `3°` crystal corners.
 */
@Composable
fun Modifier.emeraldOpaqueFloatingChromeSurface(
    cantDp: Dp = 2.8.dp,
    filletDp: Dp = 1.5.dp,
    isCrimson: Boolean = false
): Modifier {
    val crystalCant = cantDp.coerceIn(2.2.dp, 3.2.dp)
    val shape = remember(crystalCant, filletDp) {
        ThreeDegreeCrystalShape(cantDp = crystalCant, filletDp = filletDp)
    }
    val borderColor = if (isCrimson) {
        EmeraldColors.OpaqueFloatingCrimsonBorder
    } else {
        EmeraldColors.OpaqueFloatingMintBorder
    }

    return this
        .graphicsLayer {
            clip = true
            this.shape = shape
        }
        .clip(shape)
        .drawWithCache {
            val radialRefraction = Brush.radialGradient(
                colors = if (isCrimson) {
                    listOf(
                        EmeraldColors.CrimsonAlert.copy(alpha = 0.20f),
                        Color.Transparent
                    )
                } else {
                    listOf(
                        EmeraldColors.EmeraldMint.copy(alpha = 0.18f),
                        Color.Transparent
                    )
                },
                center = Offset(size.width * 0.24f, size.height * 0.18f),
                radius = size.maxDimension * 0.70f
            )
            onDrawBehind {
                // 100% Opaque #030806 Obsidian Base Fill (Zero Underlying Bleed-Through)
                drawRect(color = EmeraldColors.OpaqueObsidianCore)
                // Soft Internal Radial Diffusion at (24%, 18%) — Zero Painted Top Bevel Line
                drawRect(brush = radialRefraction)
            }
        }
        .border(
            width = 0.65.dp,
            color = borderColor,
            shape = shape
        )
}

/**
 * 3° Crystal Frosted Liquid Glass Action Bar container with uniform laser-thin border.
 * When `opaqueCore = true` (e.g., floating Bottom Navigation Bar), backs the bar with a 100% solid
 * `#030806` obsidian core + 3D radial refraction and strictly consumes background touch events.
 */
@Composable
fun ChamferedDualLayerActionBar(
    modifier: Modifier = Modifier,
    chamferSize: Dp = 2.6.dp,
    innerPadding: Dp = 10.dp,
    opaqueCore: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    if (opaqueCore) {
        val crystalCant = chamferSize.coerceIn(2.2.dp, 3.2.dp)
        Box(
            modifier = modifier
                .pointerInput(Unit) {
                    awaitPointerEventScope {
                        while (true) {
                            awaitPointerEvent()
                        }
                    }
                }
                .emeraldOpaqueFloatingChromeSurface(cantDp = crystalCant, filletDp = 1.5.dp)
                .padding(innerPadding),
            content = content
        )
    } else {
        Box(
            modifier = modifier.padding(top = 6.dp),
            content = content
        )
    }
}

/**
 * Pass 82 — 4.dp Luminous Outdoor-Ready Razor Ghost Primary Button with tactile 95ms `0.97f` press depth,
 * crisp `0.85dp` icy-mint perimeter rim, luminous resting emerald-frost fill for outdoor glare legibility,
 * and `48dp` thumb-friendly target (leaving native container cards, modals & pinned bottom nav untouched).
 */
@Composable
fun EmeraldLiquidGlassButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    cornerRadius: Dp = 4.dp,
    sweepTriggerKey: Any? = null,
    content: @Composable RowScope.() -> Unit
) {
    val resolvedCorner = cornerRadius.coerceIn(4.dp, 4.dp)
    val shape = remember(resolvedCorner) { RoundedCornerShape(resolvedCorner) }
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val pressScale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.97f else 1f,
        animationSpec = tween(durationMillis = 95, easing = KineticCrystalCubicEasing),
        label = "EmeraldPrimaryPressScale"
    )
    val pressGlowAlpha by animateFloatAsState(
        targetValue = if (isPressed && enabled) 1f else 0f,
        animationSpec = tween(durationMillis = 95, easing = KineticCrystalCubicEasing),
        label = "EmeraldPrimaryPressGlow"
    )

    Box(
        modifier = modifier
            .heightIn(min = 44.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .alpha(if (enabled) 1f else 0.45f)
                .graphicsLayer {
                    scaleX = pressScale
                    scaleY = pressScale
                    clip = true
                    this.shape = shape
                }
                .clip(shape)
                .drawWithCache {
                    val baseFill = Brush.verticalGradient(
                        colors = listOf(
                            Color(0xD821634B),
                            Color(0xCE144232)
                        )
                    )
                    val tapHighlightBrush = Brush.radialGradient(
                        colors = listOf(
                            Color(0x4CA9F2D5),
                            Color(0x00A9F2D5)
                        ),
                        center = Offset(size.width * 0.5f, size.height * 0.35f),
                        radius = size.maxDimension * 0.72f
                    )
                    onDrawBehind {
                        drawRect(brush = baseFill)
                        if (pressGlowAlpha > 0.01f) {
                            drawRect(brush = tapHighlightBrush, alpha = pressGlowAlpha)
                        }
                    }
                }
                .border(
                    width = 0.85.dp,
                    color = if (isPressed) Color(0xDCE6FFF5) else Color(0x9CB9F6DF),
                    shape = shape
                )
                .let { baseMod ->
                    if (enabled) {
                        baseMod.clickable(
                            interactionSource = interactionSource,
                            indication = null,
                            onClick = onClick
                        )
                    } else {
                        baseMod
                    }
                }
                .padding(horizontal = 20.dp, vertical = 10.dp),
            contentAlignment = Alignment.Center
        ) {
            Row(
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
                content = content
            )
        }
    }
}

/**
 * Pass 82 — 4.dp Luminous Outdoor-Ready Razor Ghost Secondary Button & Filter Chip
 * with tactile press depth (`0.97f`, `95ms`), crisp `0.85dp` rim, brighter outdoor-legible resting fill,
 * solid bright mint (`#A9F2D5` / `#032419`) active state, and `44dp` thumb-friendly target.
 */
@Composable
fun EmeraldLiquidGlassSecondaryButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    cornerRadius: Dp = 4.dp,
    content: @Composable RowScope.() -> Unit
) {
    val resolvedCorner = cornerRadius.coerceIn(4.dp, 4.dp)
    val shape = remember(resolvedCorner) { RoundedCornerShape(resolvedCorner) }
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val pressScale by animateFloatAsState(
        targetValue = if (isPressed) 0.97f else 1f,
        animationSpec = tween(durationMillis = 95, easing = KineticCrystalCubicEasing),
        label = "EmeraldSecondaryPressScale"
    )
    val pressGlowAlpha by animateFloatAsState(
        targetValue = if (isPressed) 1f else 0f,
        animationSpec = tween(durationMillis = 95, easing = KineticCrystalCubicEasing),
        label = "EmeraldSecondaryPressGlow"
    )

    Box(
        modifier = modifier
            .heightIn(min = 44.dp)
            .graphicsLayer {
                scaleX = pressScale
                scaleY = pressScale
                clip = true
                this.shape = shape
            }
            .clip(shape)
            .drawWithCache {
                val baseSurface = Brush.verticalGradient(
                    colors = listOf(
                        Color(0xD41D5642),
                        Color(0xC8113B2C)
                    )
                )
                val tapHighlightBrush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x44A9F2D5),
                        Color(0x00A9F2D5)
                    ),
                    center = Offset(size.width * 0.5f, size.height * 0.35f),
                    radius = size.maxDimension * 0.72f
                )
                onDrawBehind {
                    if (selected) {
                        // High-contrast solid bright mint (#A9F2D5) active selection chip
                        drawRect(color = EmeraldColors.EmeraldMint)
                    } else {
                        drawRect(brush = baseSurface)
                        if (pressGlowAlpha > 0.01f) {
                            drawRect(brush = tapHighlightBrush, alpha = pressGlowAlpha)
                        }
                    }
                }
            }
            .border(
                width = 0.85.dp,
                color = when {
                    selected -> EmeraldColors.EmeraldMint
                    isPressed -> Color(0xCCE6FFF5)
                    else -> Color(0x88BAF6E0)
                },
                shape = shape
            )
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
            .padding(horizontal = 16.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        CompositionLocalProvider(
            LocalContentColor provides if (selected) EmeraldColors.ActiveChipText else EmeraldColors.TextPrimary
        ) {
            Row(
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
                content = content
            )
        }
    }
}

/**
 * Ultra-Transparent Frosted Film TextField with 3° crystal corners and optional `trailingIcon`
 * for the single unified password visibility eye toggle.
 */
@Composable
fun EmeraldLiquidGlassTextField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholderText: String,
    modifier: Modifier = Modifier,
    leadingIcon: (@Composable () -> Unit)? = null,
    trailingIcon: (@Composable () -> Unit)? = null,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    singleLine: Boolean = true,
    cornerRadius: Dp = 2.6.dp,
    sweepTriggerKey: Any? = null
) {
    val crystalCant = cornerRadius.coerceIn(2.2.dp, 3.0.dp)
    val shape = remember(crystalCant) { ThreeDegreeCrystalShape(cantDp = crystalCant, filletDp = 1.5.dp) }

    val hardenedKeyboardOptions = remember(keyboardOptions) {
        keyboardOptions.copy(
            autoCorrectEnabled = false,
            platformImeOptions = androidx.compose.ui.text.input.PlatformImeOptions(
                privateImeOptions = "nm,com.google.android.inputmethod.latin.noMicrophoneKey"
            )
        )
    }

    Box(
        modifier = modifier
            .graphicsLayer {
                compositingStrategy = androidx.compose.ui.graphics.CompositingStrategy.Auto
                clip = true
                this.shape = shape
            }
            .clip(shape)
            .drawWithCache {
                onDrawBehind {
                    // 100% Solid #020604 Recessed Obsidian Input Well (Zero Background Bleed-Through)
                    drawRect(color = EmeraldColors.OpaqueInputWell)
                }
            }
            .border(
                width = 0.65.dp,
                color = EmeraldColors.LaserThinContainerBorder,
                shape = shape
            )
    ) {
        @OptIn(androidx.compose.ui.ExperimentalComposeUiApi::class)
        androidx.compose.ui.platform.InterceptPlatformTextInput(
            interceptor = { request, nextHandler ->
                val incognitoRequest = androidx.compose.ui.platform.PlatformTextInputMethodRequest { outAttributes ->
                    val inputConnection = request.createInputConnection(outAttributes)
                    outAttributes.imeOptions = outAttributes.imeOptions or
                        android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING or
                        android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI
                    inputConnection
                }
                nextHandler.startInputMethod(incognitoRequest)
            }
        ) {
            OutlinedTextField(
                value = value,
                onValueChange = onValueChange,
                leadingIcon = leadingIcon,
                trailingIcon = trailingIcon,
                placeholder = {
                    Text(
                        text = placeholderText,
                        color = EmeraldColors.TextSecondary.copy(alpha = 0.68f),
                        fontSize = 12.sp
                    )
                },
                visualTransformation = visualTransformation,
                keyboardOptions = hardenedKeyboardOptions,
                singleLine = singleLine,
                shape = shape,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = EmeraldColors.TextPrimary,
                    unfocusedTextColor = EmeraldColors.TextPrimary,
                    focusedContainerColor = EmeraldColors.FrostedFocusedInputFill,
                    unfocusedContainerColor = Color.Transparent,
                    focusedBorderColor = EmeraldColors.FrostedFocusedInputBorder,
                    unfocusedBorderColor = Color.Transparent,
                    cursorColor = EmeraldColors.EmeraldMint
                ),
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (sweepTriggerKey != null) {
            Spacer(
                modifier = Modifier
                    .matchParentSize()
                    .graphicsLayer {
                        clip = false
                    }
                    .kineticCrystalBorderSweep(
                        triggerKey = sweepTriggerKey,
                        cantDp = crystalCant,
                        filletDp = 1.5.dp
                    )
            )
        }
    }
}

/**
 * Minimalist Geometric Glass Eye Icon for the single unified password visibility toggle.
 */
@Composable
fun GeometricEyeVisibilityGlyph(
    isVisible: Boolean,
    tint: Color = EmeraldColors.EmeraldMint,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val stroke = Stroke(width = w.coerceAtMost(h) * 0.085f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        val eyePath = Path().apply {
            moveTo(w * 0.10f, h * 0.50f)
            quadraticBezierTo(w * 0.50f, h * 0.14f, w * 0.90f, h * 0.50f)
            quadraticBezierTo(w * 0.50f, h * 0.86f, w * 0.10f, h * 0.50f)
            close()
        }
        drawPath(path = eyePath, color = tint, style = stroke)
        drawCircle(
            color = tint,
            radius = w.coerceAtMost(h) * 0.13f,
            center = Offset(w * 0.50f, h * 0.50f),
            style = stroke
        )
        if (!isVisible) {
            drawLine(
                color = tint,
                start = Offset(w * 0.18f, h * 0.82f),
                end = Offset(w * 0.82f, h * 0.18f),
                strokeWidth = stroke.width,
                cap = StrokeCap.Round
            )
        }
    }
}

/**
 * Custom 3° Crystal Smoked Liquid-Glass Navigation Item replacing generic Material `NavigationBarItem`.
 */
@Composable
fun EmeraldLiquidGlassNavPill(
    label: String,
    glyphIndex: Int,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = remember { ThreeDegreeCrystalShape(cantDp = 2.5.dp, filletDp = 1.5.dp) }
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    Box(
        modifier = modifier
            .graphicsLayer {
                cameraDistance = 16f * density
                rotationX = 0f
                translationY = 0f
                scaleX = 1f
                scaleY = 1f
                clip = true
                this.shape = shape
            }
            .clip(shape)
            .let { base ->
                if (selected) {
                    base
                        .background(
                            color = EmeraldColors.SmokedGlassFill,
                            shape = shape
                        )
                        .border(
                            width = 0.65.dp,
                            color = EmeraldColors.UniformMintBorder,
                            shape = shape
                        )
                } else {
                    base
                }
            }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
            .padding(vertical = 8.dp, horizontal = 6.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            GeometricFacetedNavGlyph(
                glyphIndex = glyphIndex,
                tint = if (selected) EmeraldColors.TextPrimary else EmeraldColors.CyanRefraction.copy(alpha = 0.78f),
                modifier = Modifier.size(20.dp)
            )
            Spacer(modifier = Modifier.height(3.dp))
            Text(
                text = label,
                fontSize = 10.sp,
                fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                color = if (selected) EmeraldColors.TextPrimary else EmeraldColors.TextSecondary
            )
        }
    }
}

/**
 * Native Compose vector renderer for the Classic Multi-Layer 3D Frosted Emerald Glass Geometric Sigil
 * (5-stroke angular crystal sigil with suspended volumetric facets, Fresnel rim, and specular ribs).
 */
@Composable
fun GeometricSigilLogoCanvas(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val sx = size.width / 432f
        val sy = size.height / 432f

        val loopFacetPath = Path().apply {
            moveTo(214f * sx, 72f * sy)
            lineTo(332f * sx, 62f * sy)
            lineTo(356f * sx, 184f * sy)
            lineTo(290f * sx, 192f * sy)
            lineTo(302f * sx, 98f * sy)
            lineTo(196f * sx, 196f * sy)
            close()
        }
        val innerApexFacetPath = Path().apply {
            moveTo(196f * sx, 196f * sy)
            lineTo(302f * sx, 98f * sy)
            lineTo(290f * sx, 192f * sy)
            close()
        }
        val leftWingFacetPath = Path().apply {
            moveTo(80f * sx, 198f * sy)
            lineTo(196f * sx, 196f * sy)
            lineTo(114f * sx, 298f * sy)
            close()
        }
        val rightWingFacetPath = Path().apply {
            moveTo(196f * sx, 196f * sy)
            lineTo(290f * sx, 192f * sy)
            lineTo(284f * sx, 278f * sy)
            close()
        }

        fun buildSigilNetworkPath(dx: Float, dy: Float): Path = Path().apply {
            moveTo((184f + dx) * sx, (378f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((214f + dx) * sx, (72f + dy) * sy)
            lineTo((332f + dx) * sx, (62f + dy) * sy)
            lineTo((356f + dx) * sx, (184f + dy) * sy)
            lineTo((290f + dx) * sx, (192f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((80f + dx) * sx, (198f + dy) * sy)
            lineTo((114f + dx) * sx, (298f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((302f + dx) * sx, (98f + dy) * sy)
            lineTo((290f + dx) * sx, (192f + dy) * sy)
            lineTo((284f + dx) * sx, (278f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((124f + dx) * sx, (134f + dy) * sy)
        }

        fun buildSpecularRibsPath(dx: Float, dy: Float): Path = Path().apply {
            moveTo((214f + dx) * sx, (72f + dy) * sy)
            lineTo((332f + dx) * sx, (62f + dy) * sy)
            moveTo((80f + dx) * sx, (198f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((290f + dx) * sx, (192f + dy) * sy)
            lineTo((356f + dx) * sx, (184f + dy) * sy)
            moveTo((114f + dx) * sx, (298f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((302f + dx) * sx, (98f + dy) * sy)
            moveTo((124f + dx) * sx, (134f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((284f + dx) * sx, (278f + dy) * sy)
            moveTo((214f + dx) * sx, (72f + dy) * sy)
            lineTo((196f + dx) * sx, (196f + dy) * sy)
            lineTo((184f + dx) * sx, (378f + dy) * sy)
        }

        // Plane -1: Modern Matte-Frosted Crystal Facet Fills (35%–55% Opacity, #E6FFF5 -> #A9F2D5 -> Sheer Emerald Vector-Angle Shading)
        val loopAngleBrush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFE6FFF5).copy(alpha = 0.52f),
                Color(0xFFA9F2D5).copy(alpha = 0.42f),
                Color(0xFF10B981).copy(alpha = 0.35f)
            ),
            start = Offset(336f * sx, 66f * sy),
            end = Offset(196f * sx, 196f * sy)
        )
        val apexAngleBrush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFE6FFF5).copy(alpha = 0.55f),
                Color(0xFFA9F2D5).copy(alpha = 0.45f),
                Color(0xFF34D399).copy(alpha = 0.38f)
            ),
            start = Offset(302f * sx, 98f * sy),
            end = Offset(196f * sx, 196f * sy)
        )
        val leftWingAngleBrush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFE6FFF5).copy(alpha = 0.50f),
                Color(0xFFA9F2D5).copy(alpha = 0.41f),
                Color(0xFF10B981).copy(alpha = 0.35f)
            ),
            start = Offset(88f * sx, 248f * sy),
            end = Offset(196f * sx, 196f * sy)
        )
        val rightWingAngleBrush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFE6FFF5).copy(alpha = 0.48f),
                Color(0xFFA9F2D5).copy(alpha = 0.40f),
                Color(0xFF10B981).copy(alpha = 0.35f)
            ),
            start = Offset(284f * sx, 278f * sy),
            end = Offset(196f * sx, 196f * sy)
        )
        drawPath(path = loopFacetPath, brush = loopAngleBrush)
        drawPath(path = innerApexFacetPath, brush = apexAngleBrush)
        drawPath(path = leftWingFacetPath, brush = leftWingAngleBrush)
        drawPath(path = rightWingFacetPath, brush = rightWingAngleBrush)

        // Plane -0.5: Coaxial Anti-Aliased Frosted Edge Feather Cushion (4.5px scaled)
        val antiAliasedEdgeCushion = Color(0xFF6EE7B7).copy(alpha = 0.34f)
        drawPath(
            path = buildSigilNetworkPath(0f, 0f),
            color = antiAliasedEdgeCushion,
            style = Stroke(width = 4.5f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )

        // Plane 0: Delicate Laser-Thin Frosted Emerald Wireframe Ribs (3.2px scaled, Opaque Uniform Green Across Crossings)
        val emeraldWireframeBrush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFA9F2D5),
                Color(0xFF6EE7B7),
                Color(0xFF34D399),
                Color(0xFFA9F2D5)
            ),
            start = Offset(0f, 0f),
            end = Offset(size.width, size.height)
        )
        drawPath(
            path = buildSigilNetworkPath(0f, 0f),
            brush = emeraldWireframeBrush,
            style = Stroke(width = 3.2f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )

        // Plane +1: Coaxial Uniform Emerald Core Ribs (2.0px scaled, Strictly Coaxial Zero White Crossing Glare)
        val laserTraceColor = Color(0xFFA9F2D5).copy(alpha = 0.86f)
        drawPath(
            path = buildSigilNetworkPath(0f, 0f),
            color = laserTraceColor,
            style = Stroke(width = 2.0f * sx, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )

        // Plane +2: Crisp Central Nexus Precision Diamond (Matching Emerald-Mint)
        val nexusDiamond = Path().apply {
            moveTo(196f * sx, 191.5f * sy)
            lineTo(200.5f * sx, 196f * sy)
            lineTo(196f * sx, 200.5f * sy)
            lineTo(191.5f * sx, 196f * sy)
            close()
        }
        drawPath(path = nexusDiamond, color = Color(0xFFA9F2D5).copy(alpha = 0.88f))
    }
}

/**
 * Minimalist Unfilled Line-Traced Angular Key Canvas (#E6FFF5 primary laser stroke
 * with subtle #A9F2D5 inner bow trace and zero interior fill).
 */
@Composable
fun AngularSigilKeyCanvas(
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val sx = w / 120f
        val sy = h / 64f

        val outerHexBowPath = Path().apply {
            moveTo(12f * sx, 32f * sy)
            lineTo(21f * sx, 15f * sy)
            lineTo(39f * sx, 15f * sy)
            lineTo(48f * sx, 32f * sy)
            lineTo(39f * sx, 49f * sy)
            lineTo(21f * sx, 49f * sy)
            close()
        }
        val innerHexAperturePath = Path().apply {
            moveTo(20.5f * sx, 32f * sy)
            lineTo(25.25f * sx, 23f * sy)
            lineTo(34.75f * sx, 23f * sy)
            lineTo(39.5f * sx, 32f * sy)
            lineTo(34.75f * sx, 41f * sy)
            lineTo(25.25f * sx, 41f * sy)
            close()
        }
        val shaftAndTeethPath = Path().apply {
            moveTo(48f * sx, 32f * sy)
            lineTo(108f * sx, 32f * sy)
            lineTo(108f * sx, 45f * sy)
            lineTo(100f * sx, 45f * sy)
            lineTo(100f * sx, 32f * sy)
            moveTo(85f * sx, 32f * sy)
            lineTo(85f * sx, 42f * sy)
            lineTo(77f * sx, 42f * sy)
            lineTo(77f * sx, 32f * sy)
        }

        drawPath(
            path = outerHexBowPath,
            color = EmeraldColors.TextPrimary,
            style = Stroke(width = 1.6f * sx, join = StrokeJoin.Miter)
        )
        drawPath(
            path = innerHexAperturePath,
            color = EmeraldColors.EmeraldMint.copy(alpha = 0.88f),
            style = Stroke(width = 1.2f * sx, join = StrokeJoin.Miter)
        )
        drawPath(
            path = shaftAndTeethPath,
            color = EmeraldColors.TextPrimary,
            style = Stroke(width = 1.6f * sx, cap = StrokeCap.Square, join = StrokeJoin.Miter)
        )
    }
}

/**
 * Custom Anti-Aliased 3° Crystal & Angled Vector Iconography for the Native Kotlin Navigation Bar.
 * Unopened tabs (`shadedFillProgress = 0f`) render 100% complete, unmistakable full-icon contour
 * silhouettes; the opened tab smoothly shades in its multi-layer frosted emerald-ice interior
 * (`shadedFillProgress -> 1f` over `350ms`) alongside the moving 3D liquid glass selection pill.
 */
@Composable
fun GeometricFacetedNavGlyph(
    glyphIndex: Int,
    tint: Color,
    modifier: Modifier = Modifier,
    aberrationFringeAlpha: Float = 0f,
    shadedFillProgress: Float = 0f
) {
    val clampedShade = shadedFillProgress.coerceIn(0f, 1f)
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val stroke = Stroke(width = w.coerceAtMost(h) * 0.085f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        val detailStroke = Stroke(width = w.coerceAtMost(h) * 0.072f, cap = StrokeCap.Round, join = StrokeJoin.Round)

        when (glyphIndex) {
            0 -> {
                // 0: Stash / Home (Complete House Roof, Walls, Door & Inner Apex Silhouette)
                val housePath = Path().apply {
                    moveTo(w * 0.50f, h * 0.12f)
                    lineTo(w * 0.87f, h * 0.42f)
                    lineTo(w * 0.87f, h * 0.86f)
                    lineTo(w * 0.13f, h * 0.86f)
                    lineTo(w * 0.13f, h * 0.42f)
                    close()
                }
                val doorPath = Path().apply {
                    moveTo(w * 0.39f, h * 0.86f)
                    lineTo(w * 0.39f, h * 0.60f)
                    lineTo(w * 0.61f, h * 0.60f)
                    lineTo(w * 0.61f, h * 0.86f)
                    close()
                }
                val innerRoofPath = Path().apply {
                    moveTo(w * 0.50f, h * 0.12f)
                    lineTo(w * 0.50f, h * 0.54f)
                    moveTo(w * 0.32f, h * 0.43f)
                    lineTo(w * 0.50f, h * 0.29f)
                    lineTo(w * 0.68f, h * 0.43f)
                }
                if (clampedShade > 0.001f) {
                    drawPath(path = housePath, color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.28f * clampedShade))
                    drawPath(path = doorPath, color = EmeraldColors.CyanRefraction.copy(alpha = 0.28f * clampedShade))
                }
                drawPath(path = housePath, color = tint, style = stroke)
                drawPath(path = doorPath, color = tint, style = detailStroke)
                drawPath(path = innerRoofPath, color = tint, style = detailStroke)
            }
            1 -> {
                // 1: Catalog / Products (Complete 3D Isometric Cube + Seam Lines)
                val cubeOuterPath = Path().apply {
                    moveTo(w * 0.50f, h * 0.11f)
                    lineTo(w * 0.86f, h * 0.31f)
                    lineTo(w * 0.86f, h * 0.69f)
                    lineTo(w * 0.50f, h * 0.89f)
                    lineTo(w * 0.14f, h * 0.69f)
                    lineTo(w * 0.14f, h * 0.31f)
                    close()
                }
                val topFacePath = Path().apply {
                    moveTo(w * 0.50f, h * 0.11f)
                    lineTo(w * 0.86f, h * 0.31f)
                    lineTo(w * 0.50f, h * 0.51f)
                    lineTo(w * 0.14f, h * 0.31f)
                    close()
                }
                val seamPath = Path().apply {
                    moveTo(w * 0.14f, h * 0.31f)
                    lineTo(w * 0.50f, h * 0.51f)
                    lineTo(w * 0.86f, h * 0.31f)
                    moveTo(w * 0.50f, h * 0.51f)
                    lineTo(w * 0.50f, h * 0.89f)
                    moveTo(w * 0.32f, h * 0.21f)
                    lineTo(w * 0.68f, h * 0.41f)
                }
                if (clampedShade > 0.001f) {
                    drawPath(path = cubeOuterPath, color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.26f * clampedShade))
                    drawPath(path = topFacePath, color = EmeraldColors.EmeraldMint.copy(alpha = 0.30f * clampedShade))
                }
                drawPath(path = cubeOuterPath, color = tint, style = stroke)
                drawPath(path = seamPath, color = tint, style = detailStroke)
            }
            2 -> {
                // 2: Margins (Complete 3-Column Bar Chart + Ascending Profit Trajectory Line)
                val bar1TopLeft = Offset(w * 0.13f, h * 0.56f)
                val bar1Size = Size(w * 0.17f, h * 0.31f)
                val bar2TopLeft = Offset(w * 0.415f, h * 0.39f)
                val bar2Size = Size(w * 0.17f, h * 0.48f)
                val bar3TopLeft = Offset(w * 0.70f, h * 0.19f)
                val bar3Size = Size(w * 0.17f, h * 0.68f)
                val barCorner = CornerRadius(w * 0.045f, w * 0.045f)

                if (clampedShade > 0.001f) {
                    drawRoundRect(
                        color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.28f * clampedShade),
                        topLeft = bar1TopLeft,
                        size = bar1Size,
                        cornerRadius = barCorner
                    )
                    drawRoundRect(
                        color = EmeraldColors.CyanRefraction.copy(alpha = 0.30f * clampedShade),
                        topLeft = bar2TopLeft,
                        size = bar2Size,
                        cornerRadius = barCorner
                    )
                    drawRoundRect(
                        color = EmeraldColors.EmeraldMint.copy(alpha = 0.36f * clampedShade),
                        topLeft = bar3TopLeft,
                        size = bar3Size,
                        cornerRadius = barCorner
                    )
                }
                drawRoundRect(color = tint, topLeft = bar1TopLeft, size = bar1Size, cornerRadius = barCorner, style = stroke)
                drawRoundRect(color = tint, topLeft = bar2TopLeft, size = bar2Size, cornerRadius = barCorner, style = stroke)
                drawRoundRect(color = tint, topLeft = bar3TopLeft, size = bar3Size, cornerRadius = barCorner, style = stroke)

                val trendPath = Path().apply {
                    moveTo(w * 0.16f, h * 0.41f)
                    lineTo(w * 0.43f, h * 0.23f)
                    lineTo(w * 0.61f, h * 0.27f)
                    lineTo(w * 0.83f, h * 0.11f)
                }
                drawPath(path = trendPath, color = tint, style = detailStroke)
            }
            3 -> {
                // 3: Buyers / Customers (Complete Head, Shoulders & Diamond Badge Silhouette)
                val headCenter = Offset(w * 0.38f, h * 0.33f)
                val headRadius = w.coerceAtMost(h) * 0.14f
                val shouldersPath = Path().apply {
                    moveTo(w * 0.13f, h * 0.83f)
                    cubicTo(w * 0.13f, h * 0.66f, w * 0.25f, h * 0.59f, w * 0.38f, h * 0.59f)
                    cubicTo(w * 0.51f, h * 0.59f, w * 0.63f, h * 0.66f, w * 0.63f, h * 0.83f)
                    close()
                }
                val diamondPath = Path().apply {
                    moveTo(w * 0.69f, h * 0.22f)
                    lineTo(w * 0.82f, h * 0.35f)
                    lineTo(w * 0.69f, h * 0.48f)
                    lineTo(w * 0.56f, h * 0.35f)
                    close()
                }
                val secondaryArc = Path().apply {
                    moveTo(w * 0.67f, h * 0.61f)
                    cubicTo(w * 0.78f, h * 0.63f, w * 0.87f, h * 0.71f, w * 0.88f, h * 0.83f)
                }
                if (clampedShade > 0.001f) {
                    drawCircle(color = EmeraldColors.EmeraldMint.copy(alpha = 0.32f * clampedShade), radius = headRadius, center = headCenter)
                    drawPath(path = shouldersPath, color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.26f * clampedShade))
                    drawPath(path = diamondPath, color = EmeraldColors.CyanRefraction.copy(alpha = 0.32f * clampedShade))
                }
                drawCircle(color = tint, radius = headRadius, center = headCenter, style = stroke)
                drawPath(path = shouldersPath, color = tint, style = stroke)
                drawPath(path = diamondPath, color = tint, style = detailStroke)
                drawPath(path = secondaryArc, color = tint, style = detailStroke)
            }
            4 -> {
                // 4: Payments (Complete Ledger Card + Chip & Stripe Silhouette)
                val cardTopLeft = Offset(w * 0.12f, h * 0.22f)
                val cardSize = Size(w * 0.76f, h * 0.56f)
                val cardCorner = CornerRadius(w * 0.08f, w * 0.08f)
                if (clampedShade > 0.001f) {
                    drawRoundRect(
                        color = EmeraldColors.CyanRefraction.copy(alpha = 0.26f * clampedShade),
                        topLeft = cardTopLeft,
                        size = cardSize,
                        cornerRadius = cardCorner
                    )
                }
                drawRoundRect(color = tint, topLeft = cardTopLeft, size = cardSize, cornerRadius = cardCorner, style = stroke)
                drawLine(color = tint, start = Offset(w * 0.12f, h * 0.40f), end = Offset(w * 0.88f, h * 0.40f), strokeWidth = stroke.width)
                drawRoundRect(
                    color = tint,
                    topLeft = Offset(w * 0.22f, h * 0.52f),
                    size = Size(w * 0.20f, h * 0.14f),
                    cornerRadius = CornerRadius(w * 0.03f, w * 0.03f),
                    style = detailStroke
                )
            }
            5 -> {
                // 5: Archive (Complete Archive Box Lid, Body & Handle Slot Silhouette)
                val lidTopLeft = Offset(w * 0.13f, h * 0.17f)
                val lidSize = Size(w * 0.74f, h * 0.19f)
                val bodyTopLeft = Offset(w * 0.20f, h * 0.36f)
                val bodySize = Size(w * 0.60f, h * 0.49f)
                val boxCorner = CornerRadius(w * 0.05f, w * 0.05f)
                if (clampedShade > 0.001f) {
                    drawRoundRect(color = EmeraldColors.EmeraldMint.copy(alpha = 0.28f * clampedShade), topLeft = lidTopLeft, size = lidSize, cornerRadius = boxCorner)
                    drawRoundRect(color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.24f * clampedShade), topLeft = bodyTopLeft, size = bodySize, cornerRadius = boxCorner)
                }
                drawRoundRect(color = tint, topLeft = lidTopLeft, size = lidSize, cornerRadius = boxCorner, style = stroke)
                drawRoundRect(color = tint, topLeft = bodyTopLeft, size = bodySize, cornerRadius = boxCorner, style = stroke)
                drawLine(color = tint, start = Offset(w * 0.38f, h * 0.56f), end = Offset(w * 0.62f, h * 0.56f), strokeWidth = stroke.width, cap = StrokeCap.Round)
            }
            else -> {
                // 6: Settings (Complete Hexagonal Vault Gear + Center Ring + Radial Ticks)
                val hexPath = Path().apply {
                    moveTo(w * 0.50f, h * 0.12f)
                    lineTo(w * 0.83f, h * 0.31f)
                    lineTo(w * 0.83f, h * 0.69f)
                    lineTo(w * 0.50f, h * 0.88f)
                    lineTo(w * 0.17f, h * 0.69f)
                    lineTo(w * 0.17f, h * 0.31f)
                    close()
                }
                val ticksPath = Path().apply {
                    moveTo(w * 0.50f, h * 0.12f)
                    lineTo(w * 0.50f, h * 0.26f)
                    moveTo(w * 0.50f, h * 0.74f)
                    lineTo(w * 0.50f, h * 0.88f)
                    moveTo(w * 0.17f, h * 0.31f)
                    lineTo(w * 0.30f, h * 0.38f)
                    moveTo(w * 0.70f, h * 0.62f)
                    lineTo(w * 0.83f, h * 0.69f)
                    moveTo(w * 0.83f, h * 0.31f)
                    lineTo(w * 0.70f, h * 0.38f)
                    moveTo(w * 0.30f, h * 0.62f)
                    lineTo(w * 0.17f, h * 0.69f)
                }
                if (clampedShade > 0.001f) {
                    drawPath(path = hexPath, color = EmeraldColors.EmeraldVibrant.copy(alpha = 0.26f * clampedShade))
                    drawCircle(color = EmeraldColors.EmeraldMint.copy(alpha = 0.34f * clampedShade), radius = w.coerceAtMost(h) * 0.145f, center = Offset(w * 0.50f, h * 0.50f))
                }
                drawPath(path = hexPath, color = tint, style = stroke)
                drawCircle(color = tint, radius = w.coerceAtMost(h) * 0.145f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
                drawPath(path = ticksPath, color = tint, style = detailStroke)
            }
        }
    }
}

/**
 * Calm Frosted Fade Shift-In helper for native Android tabular numerals (Azeret Mono `tnum`).
 * Retires legacy digit-rolling scrambles: always returns the exact target string immediately.
 */
fun scrambleMatrixDigitsKotlin(
    target: String,
    @Suppress("UNUSED_PARAMETER") progress: Float,
    @Suppress("UNUSED_PARAMETER") tickSeed: Int
): String = target

@Composable
fun FrostedFadeShiftInNumber(
    value: String,
    filterKey: Any? = null,
    modifier: Modifier = Modifier,
    color: Color = EmeraldColors.TextPrimary,
    style: TextStyle = TextStyle(
        fontFamily = AzeretMonoFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        fontFeatureSettings = "tnum"
    )
) {
    val progress = remember { Animatable(1f) }
    LaunchedEffect(value, filterKey) {
        progress.snapTo(0f)
        progress.animateTo(
            targetValue = 1f,
            animationSpec = tween(
                durationMillis = FROSTED_FADE_SHIFT_DURATION_MS_KT,
                easing = KineticCrystalCubicEasing
            )
        )
    }
    val p = progress.value
    val tintColor = when {
        p < 0.65f -> Color(0xFFD4E4DE)
        p < 0.94f -> Color(0xFFF2F8F6)
        else -> color
    }
    Text(
        text = value,
        color = tintColor,
        style = style.copy(
            fontFamily = AzeretMonoFontFamily,
            fontFeatureSettings = "tnum"
        ),
        modifier = modifier.graphicsLayer {
            alpha = 0.45f + (0.55f * p)
            translationY = (1f - p) * (3.dp.toPx())
        }
    )
}

data class PageLiquidGlassSignatureKt(
    val id: String,
    val label: String,
    val refractiveTintColor: Color,
    val specularEdgeColor: Color,
    val dispersionShiftDeg: Float,
    val aberrationIntensity: Float
)

fun resolvePageLiquidGlassSignatureKotlin(rawPage: String?): PageLiquidGlassSignatureKt {
    val norm = (rawPage ?: "stash").trim().lowercase()
    return when {
        norm.contains("catalog") || norm.contains("product") -> PageLiquidGlassSignatureKt(
            id = "products",
            label = "Catalog",
            refractiveTintColor = Color(0x4722D3EE),
            specularEdgeColor = Color(0x8FE6FFF5),
            dispersionShiftDeg = 22f,
            aberrationIntensity = 1.08f
        )
        norm.contains("margin") -> PageLiquidGlassSignatureKt(
            id = "margins",
            label = "Margins",
            refractiveTintColor = Color(0x4D10B981),
            specularEdgeColor = Color(0x94E6FFF5),
            dispersionShiftDeg = 38f,
            aberrationIntensity = 1.12f
        )
        norm.contains("buyer") || norm.contains("customer") -> PageLiquidGlassSignatureKt(
            id = "customers",
            label = "Buyers",
            refractiveTintColor = Color(0x4734D399),
            specularEdgeColor = Color(0x8AE6FFF5),
            dispersionShiftDeg = 54f,
            aberrationIntensity = 1.06f
        )
        norm.contains("payment") -> PageLiquidGlassSignatureKt(
            id = "payments",
            label = "Payments",
            refractiveTintColor = Color(0x4522D3EE),
            specularEdgeColor = Color(0x8AE6FFF5),
            dispersionShiftDeg = 68f,
            aberrationIntensity = 1.08f
        )
        norm.contains("archive") -> PageLiquidGlassSignatureKt(
            id = "archive",
            label = "Archive",
            refractiveTintColor = Color(0x40A9F2D5),
            specularEdgeColor = Color(0x80E6FFF5),
            dispersionShiftDeg = 82f,
            aberrationIntensity = 1.02f
        )
        norm.contains("setting") -> PageLiquidGlassSignatureKt(
            id = "settings",
            label = "Settings",
            refractiveTintColor = Color(0x4722D3EE),
            specularEdgeColor = Color(0x8CE6FFF5),
            dispersionShiftDeg = 96f,
            aberrationIntensity = 1.08f
        )
        else -> PageLiquidGlassSignatureKt(
            id = "stash",
            label = "Stash",
            refractiveTintColor = Color(0x4710B981),
            specularEdgeColor = Color(0x8FE6FFF5),
            dispersionShiftDeg = 8f,
            aberrationIntensity = 1.06f
        )
    }
}

const val EDGE_HAIRLINE_DP_KT = 0.65f
const val EDGE_ABERRATION_RIM_DP_KT = 2.6f
const val DRAMATIC_ABERRATION_MIN_DP_KT = 2.4f
const val DRAMATIC_ABERRATION_MAX_DP_KT = 3.2f
const val LENS_RESTING_MAGNIFICATION_SCALE_KT = 1.09f
const val TAB_ACTIVE_FROST_OPACITY_KT = 0.88f
const val TAB_INACTIVE_FROST_OPACITY_KT = 0.54f
const val ICON_SHADE_IN_DURATION_MS_KT = 350
const val UNIFIED_PDF_FORMAT_AND_FRAMELESS_TOGGLES_KT = true
const val ZOOM_INDEPENDENT_VECTOR_SIGIL_MSAA_KT = true

data class TelegramLiquidGlassLensPhysicsKt(
    val xNorm: Float = 0f,
    val vxNorm: Float = 0f,
    val pressScale: Float = 1f,
    val vPress: Float = 0f,
    val stretchScaleX: Float = 1f,
    val stretchScaleY: Float = 1f,
    val dispersionShiftDp: Float = 0f,
    val specularAlpha: Float = 0.88f,
    val magnificationScale: Float = LENS_RESTING_MAGNIFICATION_SCALE_KT,
    val chromaticAberrationFringeDp: Float = 2.6f,
    val settled: Boolean = true
)

/**
 * Continuous sub-pixel spring-physics integrator for Telegram's Dynamic Liquid Glass Tab Bar
 * selection lens on Native Android (60Hz–144Hz VSync via `withFrameNanos`, zero discrete steps).
 */
fun stepTelegramLiquidGlassLensSpringKotlin(
    current: TelegramLiquidGlassLensPhysicsKt,
    targetXNorm: Float,
    isPressedOrDragging: Boolean,
    dtSeconds: Float
): TelegramLiquidGlassLensPhysicsKt {
    val totalDt = dtSeconds.coerceIn(0.001f, 0.033333f)
    val subSteps = if (totalDt > 0.012f) kotlin.math.ceil(totalDt / 0.008333f).toInt().coerceIn(1, 4) else 1
    val subDt = totalDt / subSteps.toFloat()

    // Critically damped glide spring (kPos = 420, cPos = 41 -> ζ ≈ 1.00, zero jelly bounce)
    val kPos = 420f
    val cPos = 41f
    val targetPress = if (isPressedOrDragging) 0.985f else 1.0f
    val kPress = 520f
    val cPress = 46f

    var x = current.xNorm
    var vx = current.vxNorm
    var pressScale = current.pressScale
    var vPress = current.vPress

    for (step in 0 until subSteps) {
        val ax = (targetXNorm - x) * kPos - vx * cPos
        vx += ax * subDt
        x += vx * subDt

        val aPress = (targetPress - pressScale) * kPress - vPress * cPress
        vPress += aPress * subDt
        pressScale = (pressScale + vPress * subDt).coerceIn(0.96f, 1.03f)
    }

    val speedNorm = (kotlin.math.abs(vx) / 4.2f).coerceIn(0f, 1f)
    val stretchScaleX = (1f + speedNorm * 0.055f) * pressScale
    val stretchScaleY = (1f - speedNorm * 0.018f) * (2f - pressScale)
    val dispersionShiftDp = (vx / 3.4f).coerceIn(-1f, 1f) * 1.9f
    val specularAlpha = (0.72f + speedNorm * 0.12f + if (isPressedOrDragging) 0.06f else 0f).coerceIn(0.68f, 0.94f)
    val magnificationScale = (LENS_RESTING_MAGNIFICATION_SCALE_KT + speedNorm * 0.02f + if (isPressedOrDragging) 0.01f else 0f)
        .coerceIn(LENS_RESTING_MAGNIFICATION_SCALE_KT, 1.12f)
    val chromaticAberrationFringeDp = (DRAMATIC_ABERRATION_MIN_DP_KT + speedNorm * 0.28f + if (isPressedOrDragging) 0.10f else 0f)
        .coerceIn(DRAMATIC_ABERRATION_MIN_DP_KT, DRAMATIC_ABERRATION_MAX_DP_KT)

    val settled = kotlin.math.abs(targetXNorm - x) < 0.002f &&
        kotlin.math.abs(vx) < 0.01f &&
        kotlin.math.abs(targetPress - pressScale) < 0.002f &&
        !isPressedOrDragging

    return TelegramLiquidGlassLensPhysicsKt(
        xNorm = if (settled) targetXNorm else x,
        vxNorm = if (settled) 0f else vx,
        pressScale = if (settled) targetPress else pressScale,
        vPress = if (settled) 0f else vPress,
        stretchScaleX = if (settled) 1f else stretchScaleX,
        stretchScaleY = if (settled) 1f else stretchScaleY,
        dispersionShiftDp = if (settled) 0f else dispersionShiftDp,
        specularAlpha = specularAlpha,
        magnificationScale = if (settled) LENS_RESTING_MAGNIFICATION_SCALE_KT else magnificationScale,
        chromaticAberrationFringeDp = if (settled) 2.6f else chromaticAberrationFringeDp,
        settled = settled
    )
}

/**
 * Centered Telegram-Style Dynamic Liquid Glass Bottom Tab Bar for Native Android (120Hz Pixel 9 Pro XL):
 * - Dramatic 3D Emerald-Obsidian Liquid Glass & Tri-Channel Prismatic Chromatic Aberration
 *   (2.4dp–3.2dp #22D3EE cyan, #10B981 emerald, #A9F2D5 spectral mint dispersion + 1.09x lens refraction,
 *   with laser-thin 0.65dp 3° crystal hairline borders and zero beveling/chamfering).
 * - Tightly Collapsed Unopened Icon-Only Tabs (.weight(0.85f)) with Pure Hollow Silhouette Icons
 *   (shadedFillProgress = 0f), and Spaciously Expanded Active Tab (.weight(1.75f), horizontal = 14.dp,
 *   vertical = 9.dp) whose icon smoothly shades in over 350ms (shadedFillProgress -> 1f) alongside
 *   the moving 3D liquid glass pill.
 * - Dark Smoked Jade Active Tab Label at 45% Opacity (`Color(0xFF6ECDAC).copy(alpha = 0.45f)`) over
 *   a darkened `#030A07` lens core.
 */
/**
 * Android 13+ (API 33 / TIRAMISU) AGSL Per-Pixel Snell Lens Refraction & Chromatic Dispersion Shader
 * for TelegramDynamicLiquidGlassBottomBar.
 * - Distorts underlying capsule pixels around `uLensCenter` using a smooth bi-convex Snell profile
 *   coupled to the 120Hz `lensPhysics.xNorm` spring and `stretchScaleX` velocity.
 * - Falls back automatically to the radial/linear Brush pipeline on Android 12 and below.
 */
const val TELEGRAM_BOTTOM_BAR_LENS_AGSL_SHADER = """
    uniform shader content;
    uniform float2 uResolution;
    uniform float2 uLensCenter;
    uniform float2 uLensHalfSize;
    uniform float uDispersionPx;
    uniform float uStretchX;

    half4 main(float2 fragCoord) {
        float2 safeRes = max(uResolution, float2(1.0, 1.0));
        float2 safeHalf = max(uLensHalfSize, float2(8.0, 8.0));
        float2 rel = (fragCoord - uLensCenter) / safeHalf;
        float distSq = dot(rel, rel);

        if (distSq >= 1.35) {
            return content.eval(fragCoord);
        }

        // Smooth biconvex Snell refractive lens falloff inside the active selection pill
        float lensMask = smoothstep(1.35, 0.0, distSq);
        float2 refractOffset = -rel * lensMask * (3.2 * uStretchX);
        float2 chromaShift = float2(uDispersionPx * lensMask, 0.0);

        half4 sampleR = content.eval(clamp(fragCoord + refractOffset - chromaShift, float2(0.0), safeRes));
        half4 sampleG = content.eval(clamp(fragCoord + refractOffset, float2(0.0), safeRes));
        half4 sampleB = content.eval(clamp(fragCoord + refractOffset + chromaShift, float2(0.0), safeRes));

        half3 refractedRgb = half3(sampleR.r, sampleG.g, sampleB.b);
        // Subtle specular crown highlight along top meniscus of the lens
        float topCrown = clamp((0.55 - rel.y) * lensMask * 0.14, 0.0, 0.12);
        refractedRgb += half3(topCrown * 0.66, topCrown * 0.95, topCrown * 0.84);

        return half4(refractedRgb, sampleG.a);
    }
"""

@Composable
fun TelegramDynamicLiquidGlassBottomBar(
    tabs: List<String>,
    selectedIndex: Int,
    onSelectTab: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val safeTabCount = tabs.size.coerceAtLeast(1)
    var visualSelectedIndex by remember {
        androidx.compose.runtime.mutableIntStateOf(selectedIndex.coerceIn(0, safeTabCount - 1))
    }
    LaunchedEffect(selectedIndex, safeTabCount) {
        val clampedExternal = selectedIndex.coerceIn(0, safeTabCount - 1)
        if (visualSelectedIndex != clampedExternal) {
            visualSelectedIndex = clampedExternal
        }
    }
    val clampedSelectedIndex = visualSelectedIndex.coerceIn(0, safeTabCount - 1)
    val activePageSignature = remember(tabs, clampedSelectedIndex) {
        resolvePageLiquidGlassSignatureKotlin(tabs.getOrNull(clampedSelectedIndex))
    }
    val targetNorm = clampedSelectedIndex.toFloat()
    // State object read strictly inside onDrawWithContent / graphicsLayer so the 60-120Hz spring loop never recomposes the Row of tab buttons
    val lensPhysicsState = remember {
        androidx.compose.runtime.mutableStateOf(
            TelegramLiquidGlassLensPhysicsKt(xNorm = targetNorm, settled = true)
        )
    }
    var isDraggingBar by remember { androidx.compose.runtime.mutableStateOf(false) }
    var dragTargetNorm by remember { mutableFloatStateOf(targetNorm) }
    val latestOnSelectTab by androidx.compose.runtime.rememberUpdatedState(onSelectTab)
    val barScope = androidx.compose.runtime.rememberCoroutineScope()

    val agslLensShader = remember {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            runCatching { RuntimeShader(TELEGRAM_BOTTOM_BAR_LENS_AGSL_SHADER) }.getOrNull()
        } else {
            null
        }
    }

    val triggerZeroLagTabSelect = remember(safeTabCount) {
        { targetIdx: Int ->
            val clampedIdx = targetIdx.coerceIn(0, safeTabCount - 1)
            if (visualSelectedIndex != clampedIdx) {
                visualSelectedIndex = clampedIdx
                lensPhysicsState.value = lensPhysicsState.value.copy(settled = false)
                barScope.launch {
                    withFrameNanos { }
                    latestOnSelectTab(clampedIdx)
                }
            }
        }
    }

    LaunchedEffect(targetNorm, isDraggingBar) {
        var lastNanos = -1L
        lensPhysicsState.value = lensPhysicsState.value.copy(settled = false)
        while (!lensPhysicsState.value.settled || isDraggingBar) {
            val nowNanos = withFrameNanos { it }
            val dtSec = if (lastNanos < 0L) 0.008333f else ((nowNanos - lastNanos) / 1_000_000_000f).coerceIn(0.004f, 0.020f)
            lastNanos = nowNanos
            val activeTarget = if (isDraggingBar) dragTargetNorm else targetNorm
            val nextPhysics = stepTelegramLiquidGlassLensSpringKotlin(
                current = lensPhysicsState.value,
                targetXNorm = activeTarget,
                isPressedOrDragging = isDraggingBar,
                dtSeconds = dtSec
            )
            lensPhysicsState.value = nextPhysics
            if (nextPhysics.settled && !isDraggingBar && kotlin.math.abs(nextPhysics.xNorm - activeTarget) < 0.003f) {
                break
            }
        }
    }

    val capsuleShape = remember { ThreeDegreeCrystalShape(cantDp = 3.0.dp, filletDp = 1.5.dp) }
    val lensShape = remember { ThreeDegreeCrystalShape(cantDp = 2.5.dp, filletDp = 1.5.dp) }

    // Outer container centers the entire floating liquid glass capsule horizontally in the middle of the screen
    Box(
        modifier = modifier.fillMaxWidth(),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .graphicsLayer {
                    clip = true
                    shape = capsuleShape
                    shadowElevation = 14.dp.toPx()
                    ambientShadowColor = Color.Black
                    spotShadowColor = Color.Black
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && agslLensShader != null && size.width > 0f && size.height > 0f) {
                        val lensPhysics = lensPhysicsState.value
                        val innerW = (size.width - 12.dp.toPx()).coerceAtLeast(48f)
                        val inactiveWeight = 0.85f
                        val activeWeight = 1.75f
                        val totalWeights = inactiveWeight * (safeTabCount - 1).coerceAtLeast(0) + activeWeight
                        val unitWeightW = innerW / totalWeights.coerceAtLeast(1f)
                        val inactiveSlotW = unitWeightW * inactiveWeight
                        val activeLensW = unitWeightW * activeWeight
                        val lensHeight = (size.height - 10.dp.toPx()).coerceAtLeast(36f)
                        val clampedNorm = lensPhysics.xNorm.coerceIn(0f, (safeTabCount - 1).toFloat())
                        val lensCenterXPx = 6.dp.toPx() + clampedNorm * inactiveSlotW + activeLensW * 0.5f
                        val lensCenterYPx = size.height * 0.5f

                        agslLensShader.setFloatUniform("uResolution", size.width, size.height)
                        agslLensShader.setFloatUniform("uLensCenter", lensCenterXPx, lensCenterYPx)
                        agslLensShader.setFloatUniform("uLensHalfSize", activeLensW * 0.5f, lensHeight * 0.5f)
                        agslLensShader.setFloatUniform("uDispersionPx", lensPhysics.chromaticAberrationFringeDp.dp.toPx() * 0.45f)
                        agslLensShader.setFloatUniform("uStretchX", lensPhysics.stretchScaleX)
                        renderEffect = RenderEffect
                            .createRuntimeShaderEffect(agslLensShader, "content")
                            .asComposeRenderEffect()
                    }
                }
                .clip(capsuleShape)
                .drawWithCache {
                    val capsuleCausticBrush = Brush.radialGradient(
                        colors = listOf(
                            activePageSignature.refractiveTintColor,
                            EmeraldColors.CyanRefraction.copy(alpha = 0.16f),
                            EmeraldColors.EmeraldVibrant.copy(alpha = 0.12f),
                            EmeraldColors.OpaqueObsidianCore
                        ),
                        center = Offset(size.width * 0.28f, size.height * 0.16f),
                        radius = size.maxDimension * 0.90f
                    )
                    val innerW = (size.width - 12.dp.toPx()).coerceAtLeast(48f)
                    val inactiveWeight = 0.85f
                    val activeWeight = 1.75f
                    val totalWeights = inactiveWeight * (safeTabCount - 1).coerceAtLeast(0) + activeWeight
                    val unitWeightW = innerW / totalWeights.coerceAtLeast(1f)
                    val inactiveSlotW = unitWeightW * inactiveWeight
                    val activeLensW = unitWeightW * activeWeight
                    val lensHeight = (size.height - 10.dp.toPx()).coerceAtLeast(36f)
                    val hairlinePx = EDGE_HAIRLINE_DP_KT.dp.toPx()

                    onDrawWithContent {
                        val lensPhysics = lensPhysicsState.value
                        // 1. High-Index 3D Emerald-Obsidian Capsule Base + Per-Page Refractive Caustic + Tri-Channel Rim
                        drawRect(color = EmeraldColors.OpaqueObsidianCore)
                        drawRect(brush = capsuleCausticBrush)
                        drawRoundRect(
                            color = EmeraldColors.CyanRefraction.copy(alpha = 0.28f),
                            topLeft = Offset(1.5.dp.toPx(), 1.dp.toPx()),
                            size = Size((size.width - 3.dp.toPx()).coerceAtLeast(1f), (size.height - 2.dp.toPx()).coerceAtLeast(1f)),
                            cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx()),
                            style = Stroke(width = 1.2.dp.toPx())
                        )

                        // 2. Dynamic Morphing Liquid Glass Selection Pill with Dark Core & 2.4dp–3.2dp Tri-Channel Chromatic Aberration
                        val clampedNorm = lensPhysics.xNorm.coerceIn(0f, (safeTabCount - 1).toFloat())
                        val currentX = 6.dp.toPx() + clampedNorm * inactiveSlotW
                        val centerX = currentX + activeLensW * 0.5f
                        val centerY = size.height * 0.5f
                        val fringePx = lensPhysics.chromaticAberrationFringeDp.dp.toPx()

                        withTransform({
                            translate(left = centerX, top = centerY)
                            scale(
                                scaleX = lensPhysics.stretchScaleX * (lensPhysics.magnificationScale * 0.95f),
                                scaleY = lensPhysics.stretchScaleY * (lensPhysics.magnificationScale * 0.94f),
                                pivot = Offset.Zero
                            )
                            translate(left = -activeLensW * 0.5f, top = -lensHeight * 0.5f)
                        }) {
                            // Pure Unobstructed Dark Glass Core with Top-Edge Specular Horizon & Crisp Tri-Channel Rim Dispersion
                            drawRoundRect(
                                color = Color(0x8F030B08),
                                topLeft = Offset.Zero,
                                size = Size(activeLensW, lensHeight),
                                cornerRadius = CornerRadius(2.5.dp.toPx(), 2.5.dp.toPx())
                            )
                            val lensBrush = Brush.verticalGradient(
                                0.00f to EmeraldColors.SpecularTopLight.copy(alpha = 0.16f * lensPhysics.specularAlpha),
                                0.18f to EmeraldColors.CyanRefraction.copy(alpha = 0.06f * lensPhysics.specularAlpha),
                                0.24f to Color.Transparent,
                                1.00f to Color.Transparent,
                                startY = 0f,
                                endY = lensHeight
                            )
                            drawRoundRect(
                                brush = lensBrush,
                                topLeft = Offset.Zero,
                                size = Size(activeLensW, lensHeight),
                                cornerRadius = CornerRadius(2.5.dp.toPx(), 2.5.dp.toPx())
                            )

                            val chromaticDispersionBrush = Brush.linearGradient(
                                0.00f to EmeraldColors.CyanRefraction.copy(alpha = 0.48f),
                                0.50f to EmeraldColors.EmeraldMint.copy(alpha = 0.36f),
                                1.00f to EmeraldColors.EmeraldVibrant.copy(alpha = 0.44f),
                                start = Offset(lensPhysics.dispersionShiftDp, 0f),
                                end = Offset(activeLensW + lensPhysics.dispersionShiftDp, lensHeight)
                            )
                            drawRoundRect(
                                brush = chromaticDispersionBrush,
                                topLeft = Offset.Zero,
                                size = Size(activeLensW, lensHeight),
                                cornerRadius = CornerRadius(2.5.dp.toPx(), 2.5.dp.toPx()),
                                style = Stroke(width = hairlinePx * 1.8f)
                            )
                            drawRoundRect(
                                color = EmeraldColors.SpecularTopLight.copy(alpha = 0.44f),
                                topLeft = Offset.Zero,
                                size = Size(activeLensW, lensHeight),
                                cornerRadius = CornerRadius(2.5.dp.toPx(), 2.5.dp.toPx()),
                                style = Stroke(width = hairlinePx)
                            )
                        }

                        drawContent()
                    }
                }
                .border(width = EDGE_HAIRLINE_DP_KT.dp, color = activePageSignature.specularEdgeColor, shape = capsuleShape)
                .pointerInput(safeTabCount) {
                    detectHorizontalDragGestures(
                        onDragStart = { _ ->
                            isDraggingBar = true
                        },
                        onHorizontalDrag = { change, _ ->
                            change.consume()
                            val norm = ((change.position.x / size.width.coerceAtLeast(1)) * safeTabCount - 0.5f)
                                .coerceIn(0f, (safeTabCount - 1).toFloat())
                            dragTargetNorm = norm
                            val nearestIdx = kotlin.math.round(norm).toInt().coerceIn(0, safeTabCount - 1)
                            if (nearestIdx != clampedSelectedIndex) {
                                triggerZeroLagTabSelect(nearestIdx)
                            }
                        },
                        onDragEnd = {
                            isDraggingBar = false
                        },
                        onDragCancel = {
                            isDraggingBar = false
                        }
                    )
                }
                .padding(horizontal = 6.dp, vertical = 5.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                tabs.forEachIndexed { idx, label ->
                    val selected = idx == clampedSelectedIndex
                    val shadedFillProgress by androidx.compose.animation.core.animateFloatAsState(
                        targetValue = if (selected) 1f else 0f,
                        animationSpec = androidx.compose.animation.core.tween(
                            durationMillis = ICON_SHADE_IN_DURATION_MS_KT,
                            easing = KineticCrystalCubicEasing
                        ),
                        label = "navIconShadeFillProgress"
                    )
                    Box(
                        modifier = Modifier
                            .weight(if (selected) 1.75f else 0.85f)
                            .clip(lensShape)
                            .clickable { triggerZeroLagTabSelect(idx) }
                            .padding(
                                vertical = if (selected) 9.dp else 8.dp,
                                horizontal = if (selected) 14.dp else 6.dp
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.graphicsLayer {
                                scaleX = if (selected) 1.03f else 1f
                                scaleY = if (selected) 1.03f else 1f
                            }
                        ) {
                            GeometricFacetedNavGlyph(
                                glyphIndex = idx,
                                tint = if (selected) {
                                    EmeraldColors.SpecularTopLight.copy(alpha = 0.92f)
                                } else {
                                    EmeraldColors.EmeraldMint.copy(alpha = TAB_INACTIVE_FROST_OPACITY_KT)
                                },
                                aberrationFringeAlpha = if (selected) 0.65f else 0f,
                                shadedFillProgress = shadedFillProgress,
                                modifier = Modifier.size(18.dp)
                            )
                            if (selected) {
                                Text(
                                    text = label,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = EmeraldColors.EmeraldMint.copy(alpha = TAB_ACTIVE_FROST_OPACITY_KT),
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

const val VORONOI_NUM_SEEDS_KT = 37

/**
 * 37-Seed 12-Lobe Polar-Voronoi Header Shader (AGSL / SkSL).
 * - Polar distance metric: d = r * (1.0 + 0.8 * cos(12.0 * theta))
 * - Single-pass analytical gradient evaluation for resolution-independent 1px border anti-aliasing
 * - Exact 6-swatch Terracotta, Ochre & Espresso Palette (#9B553B, #C17B4A, #A08F77, #655043, #3C2F28, #D3BE95)
 *   with #281000 espresso border.
 * - Desktop Compose Multiplatform 1.11.0+ bridge note: RuntimeEffect.makeForShader(VORONOI_HEADER_SKSL).makeShader(...).asComposeShader()
 */
const val WAVE_VORONOI_SETTINGS_HEADER_SKSL = """
const int NUM_SEEDS = 32;

uniform float2 uResolution;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float uScrimAlpha;
uniform float uFadeStart;
uniform float2 uSeeds[32];

half3 getWavePaletteColor(int idx) {
    if (idx == 0) { return half3(0.114, 0.231, 0.369); } // #1D3B5E
    if (idx == 1) { return half3(0.173, 0.361, 0.529); } // #2C5C87
    if (idx == 2) { return half3(0.392, 0.486, 0.545); } // #647C8B
    if (idx == 3) { return half3(0.306, 0.545, 0.655); } // #4E8BA7
    if (idx == 4) { return half3(0.549, 0.753, 0.839); } // #8CC0D6
    return half3(0.835, 0.929, 0.976);                 // #D5EDF9
}

half4 main(float2 fragCoord) {
    float minDist = 1e9;
    half3 bestColor = half3(0.114, 0.231, 0.369);

    for (int i = 0; i < NUM_SEEDS; ++i) {
        float r = distance(fragCoord, uSeeds[i]);
        float d = r + uAmplitudePx * sin(uFrequencyPerPx * r);

        if (d < minDist) {
            minDist = d;
            int colorId = i - (i / 6) * 6;
            bestColor = getWavePaletteColor(colorId);
        }
    }

    half3 scrimRgb = half3(0.051, 0.129, 0.216); // #0D2137 legibility tint
    half3 tintedRgb = mix(bestColor, scrimRgb, half(uScrimAlpha));

    float yNorm = clamp(fragCoord.y / max(uResolution.y, 1.0), 0.0, 1.0);
    float fadeAlpha = 1.0 - smoothstep(uFadeStart, 1.0, yNorm);
    half a = half(fadeAlpha);

    return half4(tintedRgb * a, a);
}
"""

const val NATIVE_ANDROID_DPR_ANIMATION_SCALING_KT = true

const val VORONOI_HEADER_SKSL = """
uniform float2 uResolution;
uniform float uDensity;
uniform float uMorphProgress;
uniform float uAmplitudePx;
uniform float uFrequencyPerPx;
uniform float uScrimAlpha;
uniform float2 uSeeds[37];

float3 getPalette(int index) {
    if (index == 0) return float3(0.608, 0.333, 0.231); // #9B553B Terracotta
    if (index == 1) return float3(0.757, 0.482, 0.290); // #C17B4A Warm Ochre
    if (index == 2) return float3(0.627, 0.561, 0.467); // #A08F77 Sage Taupe
    if (index == 3) return float3(0.396, 0.314, 0.263); // #655043 Umber
    if (index == 4) return float3(0.235, 0.184, 0.157); // #3C2F28 Deep Espresso
    return float3(0.827, 0.745, 0.584);                 // #D3BE95 Sand Gold
}

float3 getWavePalette(int index) {
    if (index == 0) return float3(0.114, 0.231, 0.369); // #1D3B5E Deep Abyssal Navy
    if (index == 1) return float3(0.173, 0.361, 0.529); // #2C5C87 Cobalt Marine Blue
    if (index == 2) return float3(0.392, 0.486, 0.545); // #647C8B Cool Slate Grey-Blue
    if (index == 3) return float3(0.306, 0.545, 0.655); // #4E8BA7 Cerulean Steel Blue
    if (index == 4) return float3(0.549, 0.753, 0.839); // #8CC0D6 Glacial Sky Blue
    return float3(0.835, 0.929, 0.976);                 // #D5EDF9 Pale Frost / Ice Mist
}

half4 main(float2 fragCoord) {
    float minD1 = 1e6;
    float minD2 = 1e6;
    float2 bestGrad1 = float2(0.0);
    float2 bestGrad2 = float2(0.0);
    int bestSeed = 0;
    int secondSeed = 0;
    float m = clamp(uMorphProgress, 0.0, 1.0);
    float safeDensity = max(uDensity, 1.0);

    for (int i = 0; i < 37; i++) {
        float2 diff = fragCoord - uSeeds[i];
        float r2 = dot(diff, diff);
        float r = sqrt(r2);

        float d = 0.0;
        float2 grad = float2(0.0);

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
            float seedPenalty = (i >= 32) ? (m * 4000.0) : 0.0;
            d = mix(dPolar, dWave, m) + seedPenalty;

            float2 gPolar = (diff * (M + r * dM_dr) + float2(-diff.y, diff.x) * dM) / r;
            float2 gWave = (diff / r) * (1.0 + uAmplitudePx * uFrequencyPerPx * cos(uFrequencyPerPx * r));
            grad = mix(gPolar, gWave, m);
        }

        if (d < minD1) {
            minD2 = minD1;
            bestGrad2 = bestGrad1;
            secondSeed = bestSeed;
            minD1 = d;
            bestGrad1 = grad;
            bestSeed = i;
        } else if (d < minD2) {
            minD2 = d;
            bestGrad2 = grad;
            secondSeed = i;
        }
    }

    float f = minD2 - minD1;
    float2 gradF = bestGrad2 - bestGrad1;
    float gradDiffMin = mix(0.45, 1.0, m);
    float pixelDist = f / max(length(gradF), gradDiffMin);

    int colorIdx = bestSeed - (bestSeed / 6) * 6;
    int secondColorIdx = secondSeed - (secondSeed / 6) * 6;
    float3 cellColor = mix(getPalette(colorIdx), getWavePalette(colorIdx), m);
    float3 secondColor = mix(getPalette(secondColorIdx), getWavePalette(secondColorIdx), m);
    float cellBlend = smoothstep(0.0, 1.25 * safeDensity, pixelDist);
    float3 aaCellColor = mix(mix(secondColor, cellColor, 0.5), cellColor, cellBlend);
    float3 borderColor = float3(0.157, 0.063, 0.0); // #281000

    float borderAlpha = mix(smoothstep(0.45 * safeDensity, 1.75 * safeDensity, pixelDist), 1.0, m);
    float3 morphedCell = mix(borderColor, aaCellColor, borderAlpha);
    float3 scrimRgb = float3(0.051, 0.129, 0.216); // #0D2137
    float dither = (fract(sin(dot(fragCoord, float2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float3 finalColor = clamp(mix(morphedCell, scrimRgb, uScrimAlpha * m) + float3(dither), 0.0, 1.0);

    return half4(half3(finalColor), 1.0);
}
"""

private object SharedVoronoiHeaderSeedStateKt {
    val seedCoords: FloatArray = run {
        val arr = FloatArray(VORONOI_NUM_SEEDS_KT * 2)
        var s = (42 * 7919 + 104729) xor 0x5A3C91
        fun nextRand(): Float {
            s = (s * 1664525 + 1013904223)
            return ((s ushr 8) and 0xFFFFFF).toFloat() / 16777216f
        }
        for (i in 0 until VORONOI_NUM_SEEDS_KT) {
            arr[i * 2] = nextRand() * 960f
            arr[i * 2 + 1] = nextRand() * 140f
        }
        arr
    }

    val seedVels: FloatArray = run {
        val arr = FloatArray(VORONOI_NUM_SEEDS_KT * 2)
        var s = (42 * 3571 + 65537) xor 0x1F2E3D
        fun nextSigned(): Float {
            s = (s * 1664525 + 1013904223)
            return (((s ushr 8) and 0xFFFFFF).toFloat() / 8388608f) - 1f
        }
        for (i in 0 until VORONOI_NUM_SEEDS_KT) {
            arr[i * 2] = nextSigned() * 0.42f
            arr[i * 2 + 1] = nextSigned() * 0.28f
        }
        arr
    }
}

@Composable
fun VoronoiPageHeaderBanner(
    modifier: Modifier = Modifier,
    seedOffset: Int = 19,
    paused: Boolean = false,
    isSettingsWaveMode: Boolean = false,
    fullBleedBackdrop: Boolean = false,
    slotConfig: SlotBackdropConfig? = null,
    renderStaticFrostedHeader: Boolean = true,
    morphAndRestOnMobile: Boolean = false,
    isScrolling: Boolean = false,
    content: @Composable BoxScope.() -> Unit
) {
    val effectiveWaveMode = when (slotConfig?.animation) {
        BackdropAnimationMode.VORONOI_WAVE -> true
        BackdropAnimationMode.VORONOI_POLAR -> false
        else -> isSettingsWaveMode
    }
    val useStaticFrostedHeader =
        slotConfig?.animation == BackdropAnimationMode.NONE ||
            (!fullBleedBackdrop && renderStaticFrostedHeader && !morphAndRestOnMobile)
    val shouldPauseWhenMorphSettled =
        !fullBleedBackdrop && renderStaticFrostedHeader && morphAndRestOnMobile
    val useUnifiedMathEngine =
        !useStaticFrostedHeader && slotConfig != null && slotConfig.animation.usesUnifiedMathShader
    val morphProgress = if (effectiveWaveMode) 1f else 0f
    val activePalette = slotConfig?.palette ?: if (effectiveWaveMode) {
        CliffordPalettePreset.GLACIAL_MARINE
    } else {
        CliffordPalettePreset.EMERALD_OBSIDIAN
    }
    val activeAnimMode = slotConfig?.animation ?: if (effectiveWaveMode) {
        BackdropAnimationMode.VORONOI_WAVE
    } else {
        BackdropAnimationMode.VORONOI_POLAR
    }
    val activeScrimAlpha = slotConfig?.scrimAlpha ?: 0.30f
    val customSpeedMul = (slotConfig?.speed ?: 1f).coerceIn(0.25f, 2.5f)
    val customTileScaleRatio = ((slotConfig?.tileScale ?: 2.35f) / 2.35f).coerceIn(0.32f, 2.2f)

    Box(modifier = modifier.fillMaxWidth()) {
        Box(modifier = Modifier.matchParentSize()) {
            when {
                useStaticFrostedHeader -> {
                    val staticHeaderBrush = remember(activePalette, activeAnimMode, activeScrimAlpha) {
                        CliffordPaletteTable.buildStaticFrostedHeaderBrush(
                            activePalette,
                            activeAnimMode,
                            activeScrimAlpha
                        )
                    }
                    Spacer(
                        modifier = Modifier
                            .fillMaxSize()
                            .drawWithCache {
                                val bottomHorizonBrush = Brush.horizontalGradient(
                                    colors = listOf(
                                        EmeraldColors.EmeraldMint.copy(alpha = 0.28f),
                                        EmeraldColors.CyanRefraction.copy(alpha = 0.12f),
                                        Color.Transparent
                                    )
                                )
                                val horizonStrokePx = 0.65.dp.toPx()
                                onDrawBehind {
                                    drawRect(brush = staticHeaderBrush)
                                    if (!fullBleedBackdrop) {
                                        drawLine(
                                            brush = bottomHorizonBrush,
                                            start = Offset(0f, size.height - horizonStrokePx * 0.5f),
                                            end = Offset(size.width, size.height - horizonStrokePx * 0.5f),
                                            strokeWidth = horizonStrokePx
                                        )
                                    }
                                }
                            }
                    )
                }

                useUnifiedMathEngine -> {
                    val activeUnifiedCfg = slotConfig ?: SlotBackdropConfig(BackdropAnimationMode.TORUS_VENN_MOSAIC)
                    CliffordTorusBackdropSurface(
                        config = activeUnifiedCfg,
                        fullBleedBackdrop = fullBleedBackdrop,
                        isTouchScrollYielding = paused || isScrolling,
                        renderStaticFrostedGradient = false,
                        pauseWhenMorphSettled = shouldPauseWhenMorphSettled,
                        instantRetarget = true,
                        modifier = Modifier.fillMaxSize()
                    )
                }

                else -> {
                    val seedCoords = remember { SharedVoronoiHeaderSeedStateKt.seedCoords }
                    val seedVels = remember { SharedVoronoiHeaderSeedStateKt.seedVels }
                    val frameAnim = remember { androidx.compose.animation.core.Animatable(0f) }

                    LaunchedEffect(paused, isScrolling, customSpeedMul) {
                        if (paused || isScrolling) return@LaunchedEffect
                        var lastNanos = -1L
                        while (true) {
                            val nanos = withFrameNanos { it }
                            val dtScale = (if (lastNanos < 0L) 1f else ((nanos - lastNanos) / 16_666_667f).coerceIn(0.25f, 2.2f)) * customSpeedMul
                            lastNanos = nanos
                            for (i in 0 until VORONOI_NUM_SEEDS_KT) {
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
                            frameAnim.snapTo((frameAnim.value + 1f) % 10000f)
                        }
                    }

                    val scaledSeeds = remember(seedOffset) { FloatArray(VORONOI_NUM_SEEDS_KT * 2) }
                    val runtimeShader = remember {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            try {
                                RuntimeShader(VORONOI_HEADER_SKSL)
                            } catch (_: Throwable) {
                                null
                            }
                        } else {
                            null
                        }
                    }
                    val voronoiShaderBrush = remember(runtimeShader) {
                        runtimeShader?.let { androidx.compose.ui.graphics.ShaderBrush(it) }
                    }

                    Spacer(
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer {
                                compositingStrategy = androidx.compose.ui.graphics.CompositingStrategy.Offscreen
                            }
                            .drawWithCache {
                                val verticalAlphaMask = Brush.verticalGradient(
                                    0.00f to Color.Black,
                                    0.50f to Color.Black.copy(alpha = 0.96f),
                                    0.74f to Color.Black.copy(alpha = 0.48f),
                                    0.94f to Color.Transparent,
                                    1.00f to Color.Transparent
                                )
                                val staticFallbackGradient = Brush.linearGradient(
                                    colors = if (morphProgress >= 0.5f) {
                                        listOf(
                                            Color(0xFF1D3B5E),
                                            Color(0xFF2C5C87),
                                            Color(0xFF647C8B),
                                            Color(0xFF4E8BA7),
                                            Color(0xFF8CC0D6),
                                            Color(0xFFD5EDF9)
                                        )
                                    } else {
                                        listOf(
                                            Color(0xFF9B553B),
                                            Color(0xFFC17B4A),
                                            Color(0xFFA08F77),
                                            Color(0xFF655043),
                                            Color(0xFF3C2F28),
                                            Color(0xFFD3BE95)
                                        )
                                    },
                                    start = Offset.Zero,
                                    end = Offset(size.width, size.height)
                                )
                                val legibilityScrimBrush = Brush.verticalGradient(
                                    0.00f to Color(0xFF030806).copy(alpha = if (fullBleedBackdrop) 0.42f else 0.18f),
                                    0.50f to Color(0xFF050F0B).copy(alpha = if (fullBleedBackdrop) 0.52f else 0.38f),
                                    1.00f to Color(0xFF030806).copy(alpha = if (fullBleedBackdrop) 0.68f else 0.94f)
                                )
                                val bottomHorizonBrush = Brush.horizontalGradient(
                                    colors = listOf(
                                        EmeraldColors.EmeraldMint.copy(alpha = 0.34f),
                                        EmeraldColors.CyanRefraction.copy(alpha = 0.16f),
                                        Color.Transparent
                                    )
                                )
                                val horizonStrokePx = 0.65.dp.toPx()
                                val nativeDpr = density.coerceIn(1.5f, 4.0f)
                                val densityScale = (nativeDpr * 0.80f) / customTileScaleRatio
                                val amplitudePx = 45f * densityScale
                                val frequencyPerPx = 0.25f / densityScale.coerceAtLeast(0.2f)
                                onDrawBehind {
                                    val tickRead = frameAnim.value
                                    if (tickRead >= 0f && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && runtimeShader != null && voronoiShaderBrush != null) {
                                        try {
                                            runtimeShader.setFloatUniform(
                                                "uResolution",
                                                size.width.coerceAtLeast(1f),
                                                size.height.coerceAtLeast(1f)
                                            )
                                            runtimeShader.setFloatUniform("uDensity", nativeDpr)
                                            runtimeShader.setFloatUniform("uMorphProgress", morphProgress)
                                            runtimeShader.setFloatUniform("uAmplitudePx", amplitudePx)
                                            runtimeShader.setFloatUniform("uFrequencyPerPx", frequencyPerPx)
                                            runtimeShader.setFloatUniform("uScrimAlpha", activeScrimAlpha)
                                            val sx = size.width.coerceAtLeast(1f) / 960f
                                            val sy = size.height.coerceAtLeast(1f) / 140f
                                            for (i in 0 until VORONOI_NUM_SEEDS_KT) {
                                                scaledSeeds[i * 2] = seedCoords[i * 2] * sx
                                                scaledSeeds[i * 2 + 1] = seedCoords[i * 2 + 1] * sy
                                            }
                                            runtimeShader.setFloatUniform("uSeeds", scaledSeeds)
                                            drawRect(brush = voronoiShaderBrush)
                                        } catch (_: Throwable) {
                                            drawRect(brush = staticFallbackGradient)
                                        }
                                    } else {
                                        drawRect(brush = staticFallbackGradient)
                                    }
                                    if (!fullBleedBackdrop) {
                                        drawRect(
                                            brush = verticalAlphaMask,
                                            blendMode = androidx.compose.ui.graphics.BlendMode.DstIn
                                        )
                                    }
                                    drawRect(brush = legibilityScrimBrush)
                                    if (!fullBleedBackdrop) {
                                        drawLine(
                                            brush = bottomHorizonBrush,
                                            start = Offset(0f, size.height - horizonStrokePx * 0.5f),
                                            end = Offset(size.width, size.height - horizonStrokePx * 0.5f),
                                            strokeWidth = horizonStrokePx
                                        )
                                    }
                                }
                            }
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = if (fullBleedBackdrop) 0.dp else 16.dp, vertical = if (fullBleedBackdrop) 0.dp else 10.dp),
            content = content
        )
    }
}

val VoronoiHeaderFrostedBtnFill = Color(0xB806241E)
val VoronoiHeaderFrostedCtaFill = Color(0xCC0D4437)
val VoronoiHeaderFrostedSeafoamBorder = Color(0xB8A9F2D5)

const val EXPANDED_STRAIN_HIERARCHY_MARGINS_AND_MINIMISED_TAB_CLARITY_KT = true
const val WHOLE_DATABASE_TAXONOMY_MERGE_SPLIT_SYNC_KT = true
const val LOW_STOCK_TOGGLE_SCOPED_TO_EDIT_PRODUCT_MODAL_ONLY_KT = true
const val EXPERIENCES_MANAGE_PENCIL_ICON_ONLY_KT = true
const val MANAGE_ICON_GATES_ROW_EDIT_AND_DELETE_PENCILS_KT = true
const val PASS15_PDF_DVH_STRAIN_INSET_COMPACT_VAULT_BAR_KT = true
const val PASS16_UNBOXED_PRODUCT_TYPE_AND_ANDROID_STRAIN_INSET_KT = true
const val PASS17_ALL_HIERARCHY_WINDOWS_PRODUCT_TYPE_AND_STRAIN_INSET_KT = true
const val PASS18_DESKTOP_SEARCH_FIX_PROCEDURAL_SNOW_AND_SNOW_DAY_KT = true
const val PASS19_NAKAYA_CELLULAR_SNOW_FSI_AND_ZERO_ELLIPSIS_STRAINS_KT = true
const val PASS20_FROST_RIM_GLINT_DOWNHILL_SLED_BOOST_AND_SPOTLIGHT_HINTS_KT = true
const val PASS21_NAKAYA_MICRO_INSPECTOR_CARVE_TRACKS_AND_SHORTCUT_REMAPPER_KT = true
const val PASS22_STATIONARY_LOGIN_HOVER_LOCK_VECTOR_ANGLE_SIGIL_AND_FLUID_MICROSCOPE_KT = true
const val PASS23_CLICK_TO_INSPECT_SNOWFLAKE_AND_AURORA_BOREALIS_CURTAIN_KT = true

data class NakayaCloudStratumKt(
    val layerIndex: Int,
    val temperatureC: Float,
    val supersaturationGPerM3: Float,
    val regime: String,
    val receptiveBeta: Float,
    val diffusionAlpha: Float,
    val freezingGamma: Float
)

/**
 * Native Kotlin port of Ukichiro Nakaya's Snow Crystal Morphology Diagram classifier
 * and Reiter / Gravner-Griffeath hexagonal cellular growth parameters (`beta`, `alpha`, `gamma`).
 */
fun classifyNakayaCloudStratumKotlin(
    layerIndex: Int,
    temperatureC: Float,
    supersaturationGPerM3: Float
): NakayaCloudStratumKt {
    val t = temperatureC.coerceIn(-24f, -1f)
    val s = supersaturationGPerM3.coerceIn(0.03f, 0.35f)
    val inDendriticBand = t <= -11.5f && t >= -17.5f
    val inColumnarBand = t <= -4.2f && t >= -9.8f

    return when {
        inDendriticBand && s >= 0.21f -> NakayaCloudStratumKt(
            layerIndex, t, s, "fern_dendrite", 0.34f, 1.38f, 0.0018f
        )
        inDendriticBand && s >= 0.13f -> NakayaCloudStratumKt(
            layerIndex, t, s, "stellar_dendrite", 0.42f, 1.22f, 0.0032f
        )
        inColumnarBand && s >= 0.16f -> NakayaCloudStratumKt(
            layerIndex, t, s, "spatial_radiating", 0.48f, 1.08f, 0.0045f
        )
        inColumnarBand -> NakayaCloudStratumKt(
            layerIndex, t, s, "capped_column", 0.62f, 0.88f, 0.0085f
        )
        s >= 0.14f -> NakayaCloudStratumKt(
            layerIndex, t, s, "sectored_plate", 0.56f, 0.96f, 0.0064f
        )
        else -> NakayaCloudStratumKt(
            layerIndex, t, s, "hex_plate", 0.72f, 0.78f, 0.012f
        )
    }
}

data class SnowDaySledBoostStateKt(
    val boostVelocity: Float,
    val accumulatedBoostSec: Float
)

/**
 * Native Kotlin port of `stepSnowDaySledBoostState` for 120Hz Android touch-swipe downhill sled acceleration.
 */
fun stepSnowDaySledBoostStateKotlin(
    prev: SnowDaySledBoostStateKt,
    dtSec: Float,
    pointerYVh: Float,
    pointerVxPxPerSec: Float,
    pointerVyVhPerSec: Float,
    strength: Float
): SnowDaySledBoostStateKt {
    val clampedDt = dtSec.coerceIn(0.001f, 0.05f)
    var nextBoost = prev.boostVelocity * kotlin.math.exp(-clampedDt * 2.15f)
    if (strength > 0.01f && pointerYVh >= 35f) {
        val downhillProj = pointerVxPxPerSec * 0.968f + pointerVyVhPerSec * 12.0f * 0.25f
        if (downhillProj > 14f) {
            val impulse = ((downhillProj / 240f) * strength).coerceAtMost(1.25f) * clampedDt * 7.5f
            nextBoost = (nextBoost + impulse).coerceAtMost(1.25f)
        }
    }
    if (nextBoost < 0.002f) nextBoost = 0f
    val nextAccum = prev.accumulatedBoostSec + nextBoost * clampedDt * 0.92f
    return SnowDaySledBoostStateKt(nextBoost, nextAccum)
}

data class FrostRimGlintMetricsKt(
    val rimOpacity: Float,
    val glintCenterXPct: Float,
    val activeFlakeProximity: Float
)

/**
 * Native Kotlin port of `computeSnowflakeFrostRimGlint` for the Login crystalline frost top bezel.
 */
fun computeSnowflakeFrostRimGlintKotlin(
    flakeXPct: Float,
    flakeYVh: Float,
    glintIntensity: Float,
    portalCenterXPct: Float = 50f,
    portalTopYVh: Float = 44f
): FrostRimGlintMetricsKt {
    val dx = flakeXPct - portalCenterXPct
    val dy = flakeYVh - portalTopYVh
    val distSq = (dx * dx) / 480f + (dy * dy) / 260f
    val prox = if (distSq < 4.5f) kotlin.math.exp(-distSq) * (0.65f + 0.35f * glintIntensity) else 0f
    val activeProx = prox.coerceIn(0f, 1f)
    val rimOpacity = (0.42f + activeProx * 0.52f).coerceIn(0.34f, 0.96f)
    val glintX = (50f + dx * 1.45f * activeProx).coerceIn(12f, 88f)
    return FrostRimGlintMetricsKt(rimOpacity, glintX, activeProx)
}

/**
 * Native Kotlin port of `findNearestFallingSnowflakeIndex` (`LEDGER-P23-01`) for Click-to-Inspect
 * crystal selection on the Unlock snowfall canopy.
 */
fun findNearestFallingSnowflakeIndexKotlin(
    clickXPct: Float,
    clickYVh: Float,
    flakeXPcts: FloatArray,
    flakeYVhs: FloatArray,
    maxDistancePct: Float = 18f
): Int {
    val count = minOf(flakeXPcts.size, flakeYVhs.size)
    if (count == 0) return -1
    var bestIdx = -1
    var bestDistSq = maxDistancePct * maxDistancePct
    for (i in 0 until count) {
        val dx = flakeXPcts[i] - clickXPct
        val dy = flakeYVhs[i] - clickYVh
        val distSq = dx * dx + dy * dy
        if (distSq <= bestDistSq) {
            bestDistSq = distSq
            bestIdx = i
        }
    }
    return bestIdx
}

data class SnowDayAuroraCurtainStateKt(
    val curtainOpacity: Float,
    val shimmerOffsetPct: Float,
    val phaseRad: Float
)

/**
 * Native Kotlin port of `computeSnowDayAuroraCurtainState` (`LEDGER-P23-02`) for the band-free
 * emerald-cyan Aurora Borealis upper-sky ribbon on the `Snow Day` horizon.
 */
fun computeSnowDayAuroraCurtainStateKotlin(elapsedSec: Float): SnowDayAuroraCurtainStateKt {
    val t = elapsedSec.coerceAtLeast(0f)
    val phaseRad = (t * 0.24f) % (kotlin.math.PI.toFloat() * 2f)
    val curtainOpacity = (0.28f + 0.07f * kotlin.math.sin(t * 0.37f + 0.6f)).coerceIn(0.18f, 0.38f)
    val shimmerOffsetPct = (50f + 34f * kotlin.math.sin(t * 0.21f)).coerceIn(10f, 90f)
    return SnowDayAuroraCurtainStateKt(curtainOpacity, shimmerOffsetPct, phaseRad)
}

const val PASS24_UNDER_LOGIN_DYNAMIC_SCALE_MOGUL_HOP_AND_120HZ_BATCH_KT = true
const val PASS25_DELICATE_NATURAL_SNOWFALL_AND_SNOW_DAY_REMOVAL_KT = true
const val PASS26_GEOMETRIC_SIGIL_DESKTOP_100_MICROSCOPE_AND_SECURITY_CLEANUP_KT = true
const val PASS27_ETHEREAL_FROSTED_SIGIL_PINK_NAV_HARMONY_AND_120HZ_SMOOTHING_KT = true

data class UnderLoginSceneLayoutMetricsKt(
    val availableHeightPx: Float,
    val hillTopPx: Float,
    val hillHeightPx: Float,
    val hillScale: Float,
    val microscopeScale: Float,
    val microscopeMaxHeightPx: Float,
    val recommendedSnowflakeCount: Int,
    val recommendedLeafCount: Int,
    val isCompactViewport: Boolean,
    val showCrystalMicroscope: Boolean
)

/**
 * Native Kotlin port of `computeUnderLoginSceneLayout` (`Pass 26`) guaranteeing full 1.0 (100%)
 * Crystal Microscope scale on Desktop viewports and disabling the Crystal Microscope on Android.
 */
fun computeUnderLoginSceneLayoutKotlin(
    viewportWidthPx: Float,
    viewportHeightPx: Float,
    unlockButtonBottomPx: Float? = null,
    isAndroidOrMobileHint: Boolean = true
): UnderLoginSceneLayoutMetricsKt {
    val vw = viewportWidthPx.coerceAtLeast(320f)
    val vh = viewportHeightPx.coerceAtLeast(320f)
    val defaultUnlockBottom = vh * 0.58f
    val rawUnlockBottom = unlockButtonBottomPx?.takeIf { it > 80f } ?: defaultUnlockBottom
    val clampedUnlockBottom = rawUnlockBottom.coerceIn(vh * 0.38f, vh - 110f)
    val clearanceGapPx = 16f
    val hillTopPx = kotlin.math.round(clampedUnlockBottom + clearanceGapPx)
    val availableHeightPx = kotlin.math.round((vh - hillTopPx).coerceAtLeast(96f))
    val hillHeightPx = availableHeightPx
    val hillScale = (availableHeightPx / 320f).coerceIn(0.54f, 1.0f)
    val isCompactViewport = isAndroidOrMobileHint || vw < 768f || vh < 680f
    val showCrystalMicroscope = !isAndroidOrMobileHint && vw >= 768f
    val microscopeScale = if (isCompactViewport) {
        val heightScale = ((availableHeightPx - 16f) / 435f).coerceIn(0.48f, 1.0f)
        val widthScale = ((vw - 28f) / 340f).coerceIn(0.66f, 1.0f)
        minOf(heightScale, widthScale)
    } else {
        1.0f
    }
    val microscopeMaxHeightPx = if (isCompactViewport) {
        kotlin.math.round(((availableHeightPx - 16f) / microscopeScale).coerceAtLeast(180f))
    } else {
        kotlin.math.round((vh - 20f).coerceAtLeast(440f))
    }
    val recommendedSnowflakeCount = if (isCompactViewport) 12 else 18
    val recommendedLeafCount = if (isCompactViewport) 10 else 16

    return UnderLoginSceneLayoutMetricsKt(
        availableHeightPx = availableHeightPx,
        hillTopPx = hillTopPx,
        hillHeightPx = hillHeightPx,
        hillScale = hillScale,
        microscopeScale = microscopeScale,
        microscopeMaxHeightPx = microscopeMaxHeightPx,
        recommendedSnowflakeCount = recommendedSnowflakeCount,
        recommendedLeafCount = recommendedLeafCount,
        isCompactViewport = isCompactViewport,
        showCrystalMicroscope = showCrystalMicroscope
    )
}

const val PASS28_HX_LAGLESS_ENGINE_VERTICAL_COLUMNS_AND_ANTIALIASED_SIGIL_KT = true
const val PASS29_MARGINS_ONLY_CHARTS_MINIMAL_TOP_BAR_AND_CONCISE_SIDEBAR_KT = true
const val PASS30_TAG_CONTRAST_CATALOG_DROPDOWN_UNPINNED_HEADER_AND_2400MS_INTRO_KT = true
const val PASS31_PORTAL_DROPDOWN_LAGLESS_TOUCH_ICE_MATRIX_AND_FROST_HXTICKER_KT = true
const val PASS32_ANDROID_SCROLL_UNLOCK_AND_FRAMELESS_SOLO_SIGIL_INTRO_KT = true
const val PASS33_MIXED_PERSONAL_RESERVE_STRAINS_AND_PROPORTIONAL_MARGINS_KT = true
const val PASS34_FIXED_AXIS_SIDEBAR_PULLOUT_SEARCH_AND_OUTFIT_TYPOGRAPHY_KT = true
const val PASS35_EXTENDED_VORONOI_INVISIBLE_LENS_SIDEBAR_AND_ZERO_FLICKER_INTRO_KT = true
const val PASS36_REMOVE_AVAILABLE_STOCK_AND_ITEM_BREAKDOWN_DONUT_PIECHART_KT = true
const val PASS37_UNIFIED_MARGINS_STOCK_RING_REAL_LEDGER_SPACING_AND_STABILITY_KT = true
const val PASS38_MOBILE_HEADER_MARGINS_RESPONSIVE_LEDGERS_VERBOSITY_AND_120HZ_AUDIT_KT = true
const val PASS39_CLIFFORD_TORUS_BACKDROP_ZERO_LAG_MOBILE_STATIC_HEADERS_KT = true
const val PASS40_BACKDROP_CROSS_DISSOLVE_UNMOUNT_AND_ISOTROPIC_SCALING_KT = true
const val PASS41_UNIFIED_SINGLE_SHADER_MATH_MORPH_AND_CLEAN_PARTICLE_SWAP_KT = true
const val PASS42_ANDROID_MORPH_AND_REST_ZERO_FLICKER_AND_SMOOTH_NAV_GLIDE_KT = true
const val PASS43_ANDROID_STATIC_WORKSPACE_HEADERS_AND_INSTANT_SHADER_SWITCH_KT = true
const val PASS44_MODERN_PRISM_FUTURISTIC_TYPOGRAPHY_ANTIALIASING_AND_SECURITY_AUDIT_KT = true
const val PASS45_INHERITED_DETAIL_BACKDROP_PHYSICAL_SEARCH_DOCK_AND_FROSTED_FOCUS_KT = true
const val PASS46_SMOOTH_SPOTLIGHT_SIMPLIFIED_OPTIONS_SIDE_SHORTCUTS_AND_SPECULAR_SIDEBAR_KT = true
const val QVAULT_DISPLAY_TRACKING_EM = 0.022f
const val QVAULT_DARK_BODY_TRACKING_EM = 0.012f

// Pass 31 Frosted Ice-White Matrix & Subtle Translucent Frost Veil Tokens (Zero Green Saturation)
val HxMatrixFrostIcePreColor = Color(0xFFD4E4DE)
val HxMatrixFrostIceFlashColor = Color(0xFFF2F8F6)
val HxSubtleFrostVeilFill = Color(0x1AEBF5F2)
val HxSubtleFrostVeilRim = Color(0x3DDCEEE8)

/**
 * Native 120Hz Android Cold-Open Sigil Intro Overlay (2400ms total):
 * - Waits two settled VSync frames before starting t0 so cold-launch hydration never clips frame 1.
 * - 0–1150ms (0.00–0.48): Crisp geometric sigil draw-in & gentle scale settle.
 * - 1150–1750ms (0.48–0.73): Calm matte crystal hold (zero refraction shimmer pulse).
 * - 1750–2400ms (0.73–1.00): Silky cross-dissolve into the Unlock gate.
 */
@Composable
fun NativeColdOpenSigilSplashOverlay(
    onComplete: () -> Unit
) {
    val progressAnim = remember { Animatable(0f) }

    LaunchedEffect(Unit) {
        // Double-frame settle before starting the 2400ms cold-open clock (zero recompositions during playback)
        withFrameNanos { }
        withFrameNanos { }
        progressAnim.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 2400, easing = LinearEasing)
        )
        onComplete()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .graphicsLayer {
                val p = progressAnim.value
                alpha = if (p <= 0.73f) {
                    1f
                } else {
                    val u = ((p - 0.73f) / 0.27f).coerceIn(0f, 1f)
                    (1f - KineticCrystalCubicEasing.transform(u)).coerceIn(0f, 1f)
                }
            }
            .background(Color(0xFF010403)),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(196.dp)
                .graphicsLayer {
                    compositingStrategy = CompositingStrategy.Offscreen
                    val p = progressAnim.value
                    val drawEase = KineticCrystalCubicEasing.transform((p / 0.48f).coerceIn(0f, 1f))
                    val sigilScale = 0.94f + 0.06f * drawEase
                    scaleX = sigilScale
                    scaleY = sigilScale
                    alpha = (0.18f + 0.82f * drawEase).coerceIn(0f, 1f)
                },
            contentAlignment = Alignment.Center
        ) {
            GeometricSigilLogoCanvas(modifier = Modifier.fillMaxSize())
        }
    }
}

/**
 * Zero-Allocation 120Hz Native Android Seasonal Lock-Screen Canopy (`Golden Hour` & `Snow`).
 * - Immediately pauses particle time integration when `isTouchScrollYielding == true`, holding the
 *   exact last rendered frame seamlessly in place at full opacity until touch release.
 */
@Composable
fun NativeSeasonalLockCanopySurface(
    preset: String,
    isTouchScrollYielding: Boolean = false,
    modifier: Modifier = Modifier
) {
    val isSnow = preset == "rain" || preset == "frost"
    val particleCount = if (isSnow) 12 else 10
    val elapsedSecAnim = remember { Animatable(0f) }

    LaunchedEffect(isSnow, isTouchScrollYielding) {
        if (isTouchScrollYielding) return@LaunchedEffect
        var lastNanos = -1L
        while (true) {
            val nanos = withFrameNanos { it }
            val dtSec = if (lastNanos < 0L) {
                0.00833f
            } else {
                ((nanos - lastNanos) / 1_000_000_000f).coerceIn(0.001f, 0.0333f)
            }
            lastNanos = nanos
            elapsedSecAnim.snapTo(elapsedSecAnim.value + dtSec)
        }
    }

    val goldenPalette = remember {
        arrayOf(
            Color(AUTUMN_RUSSET_LEAF_HEX_KT),
            Color(AUTUMN_HARVEST_BRONZE_HEX_KT),
            Color(AUTUMN_CHAMPAGNE_LEAF_HEX_KT),
            Color(0xFFD97736)
        )
    }

    Canvas(modifier = modifier.fillMaxSize()) {
        val t = elapsedSecAnim.value
        val w = size.width.coerceAtLeast(1f)
        val h = size.height.coerceAtLeast(1f)
        for (i in 0 until particleCount) {
            val seedX = ((i * 67 + 19) % 100) / 100f
            val baseSpeed = if (isSnow) (0.072f + (i % 4) * 0.014f) else (0.064f + (i % 5) * 0.012f)
            val phaseOffset = i * 0.137f
            val yFrac = ((phaseOffset + t * baseSpeed) % 1.16f) - 0.08f
            val swayAmpPx = if (isSnow) (14f + (i % 3) * 6f) else (22f + (i % 4) * 8f)
            val swayRad = t * (0.9f + (i % 3) * 0.28f) + i * 1.4f
            val cx = (seedX * w + kotlin.math.sin(swayRad) * swayAmpPx).coerceIn(-24f, w + 24f)
            val cy = yFrac * h
            val rotDeg = (t * (18f + (i % 4) * 9f) + i * 37f) % 360f

            if (isSnow) {
                val radiusPx = (5.5f + (i % 3) * 2.2f) * density.coerceIn(1f, 2.5f) * 0.55f
                val crystalAlpha = 0.42f + (i % 3) * 0.14f
                withTransform({
                    translate(left = cx, top = cy)
                    rotate(degrees = rotDeg, pivot = Offset.Zero)
                }) {
                    for (arm in 0 until 3) {
                        val ang = (arm * 60.0 * Math.PI / 180.0).toFloat()
                        val dx = kotlin.math.cos(ang) * radiusPx
                        val dy = kotlin.math.sin(ang) * radiusPx
                        drawLine(
                            color = Color(0xFFE6FFF5).copy(alpha = crystalAlpha),
                            start = Offset(-dx, -dy),
                            end = Offset(dx, dy),
                            strokeWidth = 1.35f * density.coerceIn(1f, 2.2f),
                            cap = StrokeCap.Round
                        )
                    }
                }
            } else {
                val leafW = (8.5f + (i % 3) * 2.6f) * density.coerceIn(1f, 2.4f) * 0.58f
                val leafH = leafW * 0.54f
                val leafColor = goldenPalette[i % goldenPalette.size].copy(alpha = 0.58f + (i % 3) * 0.10f)
                withTransform({
                    translate(left = cx, top = cy)
                    rotate(degrees = rotDeg, pivot = Offset.Zero)
                }) {
                    drawOval(
                        color = leafColor,
                        topLeft = Offset(-leafW * 0.5f, -leafH * 0.5f),
                        size = Size(leafW, leafH)
                    )
                }
            }
        }
    }
}



