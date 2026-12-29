using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace RescriptingHouse
{
    internal static class Launcher
    {
        // Fixed loopback port 49871 to preserve existing IndexedDB origin (http://127.0.0.1:49871). Never 0.
        private const int Port = 49871;
        private const string PingPath = "/api/ping";
        private const string PingResponseText = "RESCRIPTING_HOUSE_VAULT_PONG_V1";
        private const string ChromiumFallbackPath = "/chromium-required";
        private const double SseDisconnectGraceSeconds = 15.0;
        private const double PortInactivityTimeoutSeconds = 45.0;
        private const double InitialLaunchTimeoutSeconds = 60.0;
        private const int SilhouetteFadeShadeDurationMs = 620;
        private const int LiquidGlassSilhouetteDurationMs = 620;
        private const double LiquidGlassTaperingWakeRatio = 0.0;
        private const double DiagonalRefractiveVeilPeakAlpha = 0.0;
        private const double CornerBloomPeakAlpha = 0.0;
        private const double LiquidGlassEdgeHairlinePx = 0.65;
        private const double LiquidGlassAberrationMinPx = 2.4;
        private const double LiquidGlassAberrationMaxPx = 3.2;
        private const double LiquidGlassLensMagnificationScale = 1.09;
        private const double TabActiveFrostOpacity = 0.88;
        private const double TabInactiveFrostOpacity = 0.54;
        private const int IconShadeInDurationMs = 350;
        private const int PostUnlockAutoLockGraceWindowMs = 3500;
        private const bool SuppressPasswordKeeperAndAutofillPrompts = true;
        private const bool FullStrainNameColorDifferentiation = true;
        private const bool ElevatedFrosted3dLiquidGlassDepth = true;
        private const bool NativeFluidViewportFrameLock = true;
        private const bool DeepPrismatic3dLiquidGlassAberration = true;
        private const bool Pixel9ProXl120HzNativeFramePacing = true;
        private const bool StaggeredFrostedLiquidCascade520Ms = true;
        private const bool LaserThinDesktopNavigationBar28Px = true;
        private const bool StrictWillChangeNavPillAndModalsOnly = true;
        private const bool TransientCascadeFlatCardLock = true;
        private const bool PureUnchamfered3dFrostedHomeCards = true;
        private const int MonochromaticFrostedHairlineGaugeLoadUpMs = 640;
        private const bool DesktopTopNavLeftJustifiedFilterHarmony = true;
        private const bool DesktopTopNavSmokedRoseFrost3dGlassPink = true;
        private const int FrostedLiquidCascadeSettleGateMs = 760;
        private const bool PersistentDeepened3dFrostedGlassSurfaces = true;
        private const bool UnifiedPdfFormatSelectorAndFramelessToggles = true;
        private const bool CenteredSpotlightSearchAltSpaceShortcut = true;
        private const bool ZoomIndependentGpuLogoAntiAliasing = true;
        private const bool FlattenedDesktop3dLayersAndWheelCalm = true;
        private const bool FramelessDesktopPinkOpticalLens = true;
        private const bool ContinuousNested3dCardTiltChain = true;
        private const bool UnifiedVolumetric3dNestedGlassCards = true;
        private const bool AltSpaceDesktopSpotlightShortcutGuard = true;
        private const bool ZeroLag120HzPostTransitionTouchEngine = true;
        private const bool DirectionalHorizontal3dFrostedSlideIn = true;
        private const bool PersistedPerPageSectionCollapseMemory = true;
        private const bool BidirectionalDesktopSearchCloseClearsQuery = true;
        private const bool StationaryOpticalLiquidFrostedGlass = true;
        private const bool EnterSearchCommitAndAltSpaceRevert = true;
        private const bool SinglePlaneSearchNoResultsReadout = true;
        private const bool StationaryZeroSlidePageTransitions = true;
        private const bool UnifiedFallThanksgivingLoginTheme = true;
        private const bool PerceptualAntiBandingDesktopColorPipeline = true;
        private const bool ScrollStableSinglePlayPageTransitions = true;
        private const bool ExpandedPdfSubheaderInfoAbovePricing = true;
        private const bool UnifiedPdfThreeSectionPreRenderedCrossFade = true;
        private const bool NativeHighDpiVoronoiAndCompactPdfStudio = true;
        private const bool DiffuseLiquidGlassSigilNoOuterHalo = true;
        private const bool ExpandedStrainHierarchyAndWholeDbTaxonomySync = true;
        private const bool LowStockToggleScopedToEditModalOnly = true;
        private const bool ManageIconGatesRowEditAndDeletePencils = true;
        private const bool Pass15PdfDvhStrainInsetAndCompactVaultBar = true;
        private const bool Pass16UnboxedProductTypeAndAndroidStrainInset = true;
        private const bool Pass17AllHierarchyWindowsProductTypeAndStrainInset = true;
        private const bool Pass18DesktopSearchFixProceduralSnowAndSnowDaySledding = true;
        private const bool Pass19NakayaCellularSnowFsiAndZeroEllipsisStrains = true;
        private const bool Pass20FrostRimGlintDownhillSledBoostAndSpotlightHints = true;
        private const bool Pass21NakayaMicroInspectorCarveTracksAndShortcutRemapper = true;
        private const bool Pass22StationaryLoginHoverLockVectorAngleSigilAndFluidMicroscope = true;
        private const bool Pass23ClickToInspectSnowflakeAndAuroraBorealisCurtain = true;
        private const bool Pass24UnderLoginDynamicScaleMogulHopAnd120HzBatch = true;
        private const bool Pass25DelicateNaturalSnowfallAndSnowDayRemoval = true;
        private const bool Pass26GeometricSigilDesktop100MicroscopeAndSecurityCleanup = true;
        private const bool Pass27EtherealFrostedSigilPinkNavHarmonyAnd120HzSmoothing = true;
        private const bool Pass28HxLaglessEngineVerticalColumnsAndAntiAliasedSigil = true;
        private const bool Pass29MarginsOnlyChartsMinimalTopBarAndCollapsibleConciseSidebar = true;
        private const bool Pass30TagContrastCatalogDropdownUnpinnedHeaderAnd2400msIntro = true;
        private const bool Pass31PortalDropdownLaglessTouchIceMatrixAndFrostHxTicker = true;
        private const bool Pass32AndroidScrollUnlockAndFramelessSoloSigilIntro = true;
        private const bool Pass33MixedPersonalReserveStrainsAndProportionalMargins = true;
        private const bool Pass34FixedAxisSidebarPullOutSearchAndOutfitTypography = true;
        private const bool Pass35ExtendedVoronoiInvisibleLensSidebarAndZeroFlickerIntro = true;
        private const bool Pass36RemoveAvailableStockAndItemBreakdownDonutPieChart = true;
        private const bool Pass37UnifiedMarginsStockRingRealLedgerSpacingAndStability = true;
        private const bool Pass38MobileHeaderMarginsResponsiveLedgersVerbosityAnd120HzAudit = true;
        private const bool Pass39CliffordTorusBackdropZeroLagMobileStaticHeadersAndSlotCustomizer = true;
        private const bool Pass40BackdropCrossDissolveUnmountAndIsotropicScaling = true;
        private const bool Pass41UnifiedSingleShaderMathMorphAndCleanParticleSwap = true;
        private const bool Pass42AndroidMorphAndRestZeroFlickerAndSmoothNavGlide = true;
        private const bool Pass43AndroidStaticWorkspaceHeadersAndInstantShaderSwitch = true;
        private const bool Pass44ModernPrismFuturisticTypographyAntiAliasingAndSecurityAudit = true;
        private const bool Pass45InheritedDetailBackdropPhysicalSearchDockAndFrostedFocus = true;
        private const bool Pass46SmoothSpotlightSimplifiedOptionsSideShortcutsAndSpecularSidebar = true;
        private const bool Pass47ZeroTrustBatchMergerLlmPlainTextAndAutoEncrypt = true;
        private const bool Pass48CleanDirectRgbVoronoiAndUnifiedLockSelector = true;
        private const bool Pass49Android120HzTouchYieldUnpinnedHeaderAndCompositorKinematics = true;
        private const bool Pass50MobileStrainWrapStationaryModalsBottomNavAndOptInSnapshots = true;
        private const bool Pass51FrostedEmeraldOpticalParitySolidMintChipsAndUnboxedSections = true;
        private const bool Pass52DesktopLockScreenUnlockPickerFallbackAndFocusHandoff = true;
        private const bool Pass53ChromeExeMasterPasswordUnlockTickZeroPickerAndPermission = true;
        private const bool Pass54ChromeExePostPickerUnlockFreezeAndNonBlockingLoopback = true;
        private const bool Pass55ChromeExeZeroHangUnlockAndBoundedPermissionQueue = true;
        private const bool Pass56SmoothEncryptedBatchMergerRemainingStockRestoreCleanExportAndSlimApk = true;
        private const bool Pass57LoopbackZeroTraceHardeningAndDesktopUnlockZeroHang = true;
        private const bool Pass60AppWideSpacingFluidDesktopLensAndSmallDesktopScaling = true;
        private const bool Pass61StableSearchShortcutsAndArchitecturalSpecularDesktopNav = true;
        private const bool Pass88RamCacheLoginSurfaceAndWindowsIsolationHardening = true;
        private const string ReleaseVersion = "3.0.0";
        private const bool Pass36UnifiedV300ReleaseVerified = true;
        private const bool StrictLoopbackHostAndOriginAntiDnsRebinding = true;
        private const bool ZeroTraceNoStoreNoKeepAliveSoLingerZeroAndRamScrub = true;
        private const bool HardwareAcceleratedStockGaugeRatioLock = true;
        private const bool FloatingAndroidNavBarZeroScrollBounce = true;
        private const bool ZeroLagLoginToHomeUnlockTransition = true;
        private const bool AlwaysBlockOsScreenshotsAndPreviews = true;
        private const bool RamOnlyZeroDiskLauncherLog = true;
        private const bool EmbeddedWebView2HostWithChromiumFallback = true;
        private const bool WindowBlurFrostedEmeraldPrivacyVeil = true;
        private const bool InstantUnfocusAutoLockWithEncryptedModalContinuity = true;
        private const bool ArchitecturalSilhouetteChiaroscuroShading = true;

        private const string ChromeDownloadUrl = "https://www.google.com/chrome/";
        private const string EdgeDownloadUrl = "https://www.microsoft.com/edge";
        private const string BraveDownloadUrl = "https://brave.com/download/";

        private static readonly string BaseUrl = "http://127.0.0.1:49871/";
        private static readonly string PingUrl = "http://127.0.0.1:49871/api/ping";
        private static readonly object LogLock = new object();
        private static readonly object StateLock = new object();
        private const int MaxRamLogEntries = 200;
        private static readonly Queue<string> _ramLogRing = new Queue<string>(MaxRamLogEntries);
        private static IntPtr _lastShieldedHwnd = IntPtr.Zero;

        private static string _exeDir;
        private static string _distDir;
        private static HttpListener _listener;

        private static int _openSseConnections = 0;
        private static bool _everConnected = false;
        private static long _disconnectDeadlineTicks = 0;
        private static long _lastPortActivityTicks = 0;
        private static int _pendingSpotlightToggleCount = 0;
        private static int _pendingAffinityTamperSealCount = 0;
        private static volatile bool _altSpaceKeyDownLatch = false;
        private static int _activeWrites = 0;
        private static volatile bool _exiting = false;
        private static DateTime _launchTimeUtc;
        private static IntPtr _keyboardHookHandle = IntPtr.Zero;
        private static LowLevelKeyboardProc _keyboardHookDelegate;

        private const int WH_KEYBOARD_LL = 13;
        private const int WM_KEYDOWN = 0x0100;
        private const int WM_KEYUP = 0x0101;
        private const int WM_SYSKEYDOWN = 0x0104;
        private const int WM_SYSKEYUP = 0x0105;
        private const int WM_SYSCOMMAND = 0x0112;
        private const int SC_KEYMENU = 0xF100;
        private const int WM_HOTKEY = 0x0312;
        private const int VK_SPACE = 0x20;
        private const byte VK_MENU = 0x12;
        private const byte VK_F19 = 0x82;
        private const uint KEYEVENTF_KEYUP = 0x0002;
        private const uint MOD_ALT_NOREPEAT = 0x4001;
        private const int LLKHF_ALTDOWN = 0x20;

        private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        private struct KBDLLHOOKSTRUCT
        {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        private const uint WDA_NONE = 0x00000000;
        private const uint WDA_MONITOR = 0x00000001;
        private const uint WDA_EXCLUDEFROMCAPTURE = 0x00000011;
        private const int ProcessExtensionPointDisablePolicy = 6;
        private const uint SE_KERNEL_OBJECT = 6;
        private const uint DACL_SECURITY_INFORMATION = 0x00000004;
        private const uint PROTECTED_DACL_SECURITY_INFORMATION = 0x80000000;
        private const uint SDDL_REVISION_1 = 1;

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint dwAffinity);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetWindowDisplayAffinity(IntPtr hWnd, out uint pdwAffinity);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("kernel32.dll")]
        private static extern IntPtr GetCurrentProcess();

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetProcessMitigationPolicy(int mitigationPolicy, ref uint lpBuffer, UIntPtr dwLength);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr LocalFree(IntPtr hMem);

        [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool ConvertStringSecurityDescriptorToSecurityDescriptorW(
            string stringSecurityDescriptor,
            uint stringSDRevision,
            out IntPtr securityDescriptor,
            out uint securityDescriptorSize
        );

        [DllImport("advapi32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetSecurityDescriptorDacl(
            IntPtr pSecurityDescriptor,
            [MarshalAs(UnmanagedType.Bool)] out bool lpbDaclPresent,
            out IntPtr pDacl,
            [MarshalAs(UnmanagedType.Bool)] out bool lpbDaclDefaulted
        );

        [DllImport("advapi32.dll", SetLastError = true)]
        private static extern uint SetSecurityInfo(
            IntPtr handle,
            uint objectType,
            uint securityInfo,
            IntPtr psidOwner,
            IntPtr psidGroup,
            IntPtr pDacl,
            IntPtr pSacl
        );

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool VirtualLock(IntPtr lpAddress, UIntPtr dwSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool VirtualUnlock(IntPtr lpAddress, UIntPtr dwSize);

        [DllImport("kernel32.dll", EntryPoint = "RtlZeroMemory")]
        private static extern void RtlZeroMemory(IntPtr dest, UIntPtr size);

        private static readonly HashSet<IntPtr> _shieldedHwnds = new HashSet<IntPtr>();

        /// <summary>
        /// Hardens the current process DACL at startup to strip PROCESS_CREATE_THREAD (0x0002),
        /// PROCESS_VM_OPERATION (0x0008), PROCESS_VM_READ (0x0010), and PROCESS_VM_WRITE (0x0020)
        /// from non-elevated same-user processes (retaining SYNCHRONIZE | QUERY_LIMITED | TERMINATE = 0x00101001 for owner).
        /// </summary>
        private static void HardenCurrentProcessDacl()
        {
            IntPtr sdPtr = IntPtr.Zero;
            try
            {
                // Protected DACL: Owner (OW) limited to SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE (0x00101001);
                // strips PROCESS_CREATE_THREAD, PROCESS_VM_WRITE, PROCESS_VM_OPERATION, PROCESS_VM_READ from non-elevated same-user code.
                const string restrictedSddl = "D:P(A;;0x00101001;;;OW)(A;;GA;;;SY)(A;;GA;;;BA)";
                uint sdSize;
                if (!ConvertStringSecurityDescriptorToSecurityDescriptorW(restrictedSddl, SDDL_REVISION_1, out sdPtr, out sdSize))
                {
                    return;
                }
                bool daclPresent;
                bool daclDefaulted;
                IntPtr pDacl;
                if (GetSecurityDescriptorDacl(sdPtr, out daclPresent, out pDacl, out daclDefaulted) && daclPresent && pDacl != IntPtr.Zero)
                {
                    SetSecurityInfo(
                        GetCurrentProcess(),
                        SE_KERNEL_OBJECT,
                        DACL_SECURITY_INFORMATION | PROTECTED_DACL_SECURITY_INFORMATION,
                        IntPtr.Zero,
                        IntPtr.Zero,
                        pDacl,
                        IntPtr.Zero
                    );
                }
            }
            catch
            {
            }
            finally
            {
                if (sdPtr != IntPtr.Zero)
                {
                    try { LocalFree(sdPtr); } catch { }
                }
            }
        }

        /// <summary>
        /// Enables ProcessExtensionPointDisablePolicy via SetProcessMitigationPolicy to block third-party
        /// legacy extension-point DLL injection (AppInit_DLLs, Winsock LSPs, global hooks).
        /// </summary>
        private static void ApplyProcessMitigationPolicies()
        {
            try
            {
                uint disableExtensionPoints = 1u;
                SetProcessMitigationPolicy(ProcessExtensionPointDisablePolicy, ref disableExtensionPoints, (UIntPtr)sizeof(uint));
            }
            catch
            {
            }
        }

        /// <summary>
        /// Periodic GetWindowDisplayAffinity watchdog that verifies every shielded vault window retains
        /// WDA_EXCLUDEFROMCAPTURE or WDA_MONITOR. If affinity is stripped or tampered with externally,
        /// immediately re-applies capture exclusion and signals immediate RAM seal via SSE.
        /// </summary>
        private static void DisplayAffinityWatchdogLoop()
        {
            while (!_exiting)
            {
                try
                {
                    Thread.Sleep(1500);
                    if (_exiting || !AlwaysBlockOsScreenshotsAndPreviews) continue;

                    ShieldAllMatchingVaultWindows();

                    List<IntPtr> snapshot;
                    lock (StateLock)
                    {
                        snapshot = new List<IntPtr>(_shieldedHwnds);
                    }

                    foreach (IntPtr hWnd in snapshot)
                    {
                        if (hWnd == IntPtr.Zero || !IsWindow(hWnd))
                        {
                            lock (StateLock) { _shieldedHwnds.Remove(hWnd); }
                            continue;
                        }
                        if (!IsWindowVisible(hWnd)) continue;

                        uint currentAffinity = WDA_NONE;
                        if (GetWindowDisplayAffinity(hWnd, out currentAffinity))
                        {
                            bool validAffinity = (currentAffinity == WDA_EXCLUDEFROMCAPTURE || currentAffinity == WDA_MONITOR);
                            if (!validAffinity)
                            {
                                TryShieldWindowFromScreenCapture(hWnd);
                                Interlocked.Increment(ref _pendingAffinityTamperSealCount);
                                Log("Display affinity tamper detected (affinity=0x" + currentAffinity.ToString("X") + "); triggered immediate RAM seal.");
                            }
                        }
                    }
                }
                catch
                {
                }
            }
        }

        private static void PurgeLegacyDiskLogIfPresent()
        {
            try
            {
                if (String.IsNullOrEmpty(_exeDir)) return;
                string staleLog = Path.Combine(_exeDir, "launcher.log");
                if (File.Exists(staleLog))
                {
                    File.Delete(staleLog);
                }
            }
            catch
            {
            }
        }

        private static void TryShieldWindowFromScreenCapture(IntPtr hWnd)
        {
            if (!AlwaysBlockOsScreenshotsAndPreviews || hWnd == IntPtr.Zero) return;
            try
            {
                if (!SetWindowDisplayAffinity(hWnd, WDA_EXCLUDEFROMCAPTURE))
                {
                    SetWindowDisplayAffinity(hWnd, WDA_MONITOR);
                }
                _lastShieldedHwnd = hWnd;
                lock (StateLock)
                {
                    _shieldedHwnds.Add(hWnd);
                }
            }
            catch
            {
            }
        }

        private static void ShieldAllMatchingVaultWindows()
        {
            if (!AlwaysBlockOsScreenshotsAndPreviews) return;
            try
            {
                EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
                {
                    if (hWnd == IntPtr.Zero || !IsWindowVisible(hWnd)) return true;
                    lock (StateLock)
                    {
                        if (_shieldedHwnds.Contains(hWnd)) return true;
                    }
                    StringBuilder sb = new StringBuilder(256);
                    if (GetWindowText(hWnd, sb, sb.Capacity) > 0)
                    {
                        string title = sb.ToString();
                        if (title.IndexOf("Vault — Dispensary Stash", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            title.IndexOf("Rescripting House", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            title.IndexOf("127.0.0.1:49871", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            TryShieldWindowFromScreenCapture(hWnd);
                        }
                    }
                    return true;
                }, IntPtr.Zero);
            }
            catch
            {
            }
        }

        private static bool TryLaunchEmbeddedWebView2HostWindow(string url)
        {
            if (!EmbeddedWebView2HostWithChromiumFallback || String.IsNullOrEmpty(_exeDir))
            {
                return false;
            }

            try
            {
                string wv2WinFormsDll = Path.Combine(_exeDir, "Microsoft.Web.WebView2.WinForms.dll");
                string wv2CoreDll = Path.Combine(_exeDir, "Microsoft.Web.WebView2.Core.dll");
                if (!File.Exists(wv2WinFormsDll) || !File.Exists(wv2CoreDll))
                {
                    return false;
                }

                Assembly.LoadFrom(wv2CoreDll);
                Assembly winFormsAsm = Assembly.LoadFrom(wv2WinFormsDll);
                Type webView2Type = winFormsAsm.GetType("Microsoft.Web.WebView2.WinForms.WebView2", false);
                if (webView2Type == null)
                {
                    return false;
                }

                ManualResetEvent hostReadySignal = new ManualResetEvent(false);
                bool hostCreatedOk = false;

                Thread uiThread = new Thread(delegate()
                {
                    try
                    {
                        Application.EnableVisualStyles();
                        Application.SetCompatibleTextRenderingDefault(false);

                        Form hostForm = new Form();
                        hostForm.Text = "Rescripting House — Vault";
                        hostForm.Width = 1440;
                        hostForm.Height = 920;
                        hostForm.StartPosition = FormStartPosition.CenterScreen;
                        hostForm.BackColor = System.Drawing.Color.FromArgb(3, 8, 6);

                        hostForm.HandleCreated += delegate(object sender, EventArgs e)
                        {
                            // Kernel-guaranteed WDA_EXCLUDEFROMCAPTURE applied directly by owning HWND process before first paint
                            TryShieldWindowFromScreenCapture(hostForm.Handle);
                        };
                        hostForm.FormClosed += delegate(object sender, FormClosedEventArgs e)
                        {
                            InitiateGracefulExit("Embedded WebView2 host window closed by user.");
                        };

                        Control webViewControl = (Control)Activator.CreateInstance(webView2Type);
                        webViewControl.Dock = DockStyle.Fill;
                        AttachWebView2SecurityLockdownHandler(webView2Type, webViewControl);
                        PropertyInfo sourceProp = webView2Type.GetProperty("Source");
                        if (sourceProp != null)
                        {
                            sourceProp.SetValue(webViewControl, new Uri(url), null);
                        }
                        hostForm.Controls.Add(webViewControl);

                        hostCreatedOk = true;
                        hostReadySignal.Set();
                        Application.Run(hostForm);
                    }
                    catch (Exception ex)
                    {
                        Log("Embedded WebView2 UI thread fallback: " + ex.Message);
                        hostReadySignal.Set();
                    }
                });
                uiThread.SetApartmentState(ApartmentState.STA);
                uiThread.IsBackground = true;
                uiThread.Name = "LauncherEmbeddedWebView2Host";
                uiThread.Start();

                hostReadySignal.WaitOne(2500);
                if (hostCreatedOk)
                {
                    Log("Launched in-process Embedded WebView2 host window with direct HWND WDA_EXCLUDEFROMCAPTURE.");
                    return true;
                }
            }
            catch (Exception ex)
            {
                Log("Embedded WebView2 probe skipped, falling back to Chromium app window: " + ex.Message);
            }
            return false;
        }

        private static void AttachWebView2SecurityLockdownHandler(Type webView2Type, Control webViewControl)
        {
            try
            {
                EventInfo initEvent = webView2Type.GetEvent("CoreWebView2InitializationCompleted");
                if (initEvent == null) return;
                MethodInfo handlerMethod = typeof(Launcher).GetMethod(
                    "OnCoreWebView2InitializationCompleted",
                    BindingFlags.Static | BindingFlags.NonPublic
                );
                if (handlerMethod == null) return;
                Delegate handler = Delegate.CreateDelegate(initEvent.EventHandlerType, handlerMethod);
                initEvent.AddEventHandler(webViewControl, handler);
            }
            catch (Exception ex)
            {
                Log("WebView2 security handler attach skipped: " + ex.Message);
            }
        }

        private static void OnCoreWebView2InitializationCompleted(object sender, EventArgs e)
        {
            try
            {
                if (sender == null) return;
                PropertyInfo coreProp = sender.GetType().GetProperty("CoreWebView2");
                object core = coreProp != null ? coreProp.GetValue(sender, null) : null;
                if (core == null) return;
                PropertyInfo settingsProp = core.GetType().GetProperty("Settings");
                object settings = settingsProp != null ? settingsProp.GetValue(core, null) : null;
                if (settings == null) return;

                string[] disabledFlags = new string[] {
                    "AreDevToolsEnabled",
                    "IsGeneralAutofillEnabled",
                    "IsPasswordAutosaveEnabled",
                    "AreDefaultContextMenusEnabled",
                    "IsStatusBarEnabled"
                };
                foreach (string flagName in disabledFlags)
                {
                    PropertyInfo prop = settings.GetType().GetProperty(flagName);
                    if (prop != null && prop.CanWrite)
                    {
                        prop.SetValue(settings, false, null);
                    }
                }
                Log("WebView2 hardened: DevTools, Autofill, PasswordAutosave, DefaultContextMenus, and StatusBar disabled.");
            }
            catch (Exception ex)
            {
                Log("WebView2 settings hardening error: " + ex.Message);
            }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            HardenCurrentProcessDacl();
            ApplyProcessMitigationPolicies();
            _exeDir = AppDomain.CurrentDomain.BaseDirectory;
            _distDir = Path.GetFullPath(Path.Combine(_exeDir, "dist"));
            PurgeLegacyDiskLogIfPresent();
            _launchTimeUtc = DateTime.UtcNow;
            Interlocked.Exchange(ref _lastPortActivityTicks, _launchTimeUtc.Ticks);

            Log(String.Format("=== Launcher starting (PID={0}, Target={1}, DiskLog=Disabled) ===", Process.GetCurrentProcess().Id, BaseUrl));

            // 0. Scan Windows Registry and common installation paths strictly for Chromium browsers (chrome.exe, msedge.exe, brave.exe).
            //    Never rely on the system default browser (e.g., Firefox) which lacks File System Access API (showOpenFilePicker).
            string chromiumExe = ResolveInstalledChromiumBrowser();
            if (String.IsNullOrEmpty(chromiumExe))
            {
                Log("Launch intercepted: No Chromium-based browser (chrome.exe, msedge.exe, brave.exe) found on system.");
                ShowChromiumDependencyFallbackMessageBox();
                Log("Exit: Missing required Chromium browser dependency for File System Access API.");
                return 2;
            }

            Log("Resolved Chromium executable for File System Access API: " + chromiumExe);

            // 1a. Probe 127.0.0.1:49871 and verify GET /api/ping fixed string.
            if (IsExistingLauncherInstanceAnswering(800))
            {
                Log("Single-instance probe to " + PingUrl + " verified fixed pong string. Force-launching Chromium and exiting.");
                OpenChromiumBrowser(chromiumExe, BaseUrl);
                Log("Exit: Reused existing running instance on port " + Port + ".");
                return 0;
            }

            // 1b. Strictly bind exclusively to 127.0.0.1 (rejecting 0.0.0.0, LAN NICs, and wildcards).
            try
            {
                if (!BaseUrl.StartsWith("http://127.0.0.1:", StringComparison.OrdinalIgnoreCase) ||
                    BaseUrl.IndexOf("0.0.0.0", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    BaseUrl.IndexOf('*') >= 0 ||
                    BaseUrl.IndexOf('+') >= 0)
                {
                    throw new InvalidOperationException("Loopback policy violation: listener must bind strictly to 127.0.0.1.");
                }

                ServicePointManager.UseNagleAlgorithm = false;
                ServicePointManager.Expect100Continue = false;

                _listener = new HttpListener();
                _listener.Prefixes.Add(BaseUrl);
                _listener.Start();

                if (!_listener.IsListening)
                {
                    throw new InvalidOperationException("HttpListener.Start() returned but IsListening is false.");
                }

                Log("Bind result: SUCCESS listening strictly on " + BaseUrl);
            }
            catch (Exception ex)
            {
                // Race condition check: if Start() failed because another instance bound first, re-probe /api/ping.
                Thread.Sleep(150);
                if (IsExistingLauncherInstanceAnswering(1000))
                {
                    Log("Start() failed during concurrent launch, but re-probe to " + PingUrl + " succeeded. Force-launching Chromium and exiting without error dialog.");
                    OpenChromiumBrowser(chromiumExe, BaseUrl);
                    Log("Exit: Reused concurrent instance on port " + Port + " after re-probe.");
                    return 0;
                }

                // 1d. If the bind fails and no instance answers /api/ping, show a message box with the exact exception text and exit. Never open the browser at a dead port.
                string exText = ex.ToString();
                Log("Bind result: FAILED on " + BaseUrl + " — " + exText);
                Log("Exit: Bind failure.");
                try
                {
                    MessageBox.Show(
                        exText,
                        "Rescripting House Launcher - Bind Error",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                }
                catch
                {
                    // Ignore UI display error in headless environments
                }
                return 1;
            }

            // 1c. Prefer in-process Embedded WebView2 host window when present (direct HWND capture shield),
            //     otherwise open the resolved Chromium browser after the server is confirmed listening.
            if (!TryLaunchEmbeddedWebView2HostWindow(BaseUrl))
            {
                OpenChromiumBrowser(chromiumExe, BaseUrl);
            }

            // Start native Win32 low-level keyboard hook thread to intercept Alt+Space before Chrome window controls open.
            Thread hookThread = new Thread(KeyboardHookMessageLoop);
            hookThread.IsBackground = true;
            hookThread.Name = "LauncherAltSpaceKeyboardHook";
            hookThread.Start();

            // Start lifecycle watchdog thread for 45s port-inactivity auto-close, 60s initial connection timeout, and 15s post-disconnect grace timeout.
            Thread watchdogThread = new Thread(LifecycleWatchdogLoop);
            watchdogThread.IsBackground = true;
            watchdogThread.Name = "LauncherLifecycleWatchdog";
            watchdogThread.Start();

            // Start periodic GetWindowDisplayAffinity tamper watchdog thread.
            Thread affinityWatchdogThread = new Thread(DisplayAffinityWatchdogLoop);
            affinityWatchdogThread.IsBackground = true;
            affinityWatchdogThread.Name = "LauncherDisplayAffinityWatchdog";
            affinityWatchdogThread.Start();

            // 4. Persistent request loop (never exits after N requests; each request handled on its own ThreadPool task).
            while (!_exiting && _listener != null && _listener.IsListening)
            {
                HttpListenerContext ctx = null;
                try
                {
                    ctx = _listener.GetContext();
                }
                catch (HttpListenerException)
                {
                    if (_exiting) break;
                    continue;
                }
                catch (ObjectDisposedException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    if (_exiting) break;
                    Log("GetContext error: " + ex.Message);
                    continue;
                }

                if (ctx != null)
                {
                    ThreadPool.QueueUserWorkItem(HandleRequestCallback, ctx);
                }
            }

            return 0;
        }

        /// <summary>
        /// Actively scans the Windows Registry (HKCU + HKLM App Paths &amp; WOW6432Node) and common
        /// installation directories (ProgramFiles, ProgramFiles(x86), LocalAppData) strictly for
        /// known Chromium executables (chrome.exe, msedge.exe, brave.exe) that support the
        /// File System Access API (showOpenFilePicker / showSaveFilePicker).
        /// Never returns firefox.exe or non-Chromium browsers.
        /// </summary>
        internal static string ResolveInstalledChromiumBrowser()
        {
            string[] chromiumBinaries = new string[] {
                "chrome.exe",
                "msedge.exe",
                "brave.exe"
            };

            // 1. Scan Windows Registry App Paths (HKCU and HKLM, 64-bit and WOW6432Node)
            string[] registryPrefixes = new string[] {
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\",
                @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\"
            };

            foreach (string exeName in chromiumBinaries)
            {
                foreach (string prefix in registryPrefixes)
                {
                    string subKeyPath = prefix + exeName;

                    string fromHkcu = TryReadRegistryExecutablePath(Registry.CurrentUser, subKeyPath, exeName);
                    if (!String.IsNullOrEmpty(fromHkcu))
                    {
                        return fromHkcu;
                    }

                    string fromHklm = TryReadRegistryExecutablePath(Registry.LocalMachine, subKeyPath, exeName);
                    if (!String.IsNullOrEmpty(fromHklm))
                    {
                        return fromHklm;
                    }
                }
            }

            // 2. Scan common installation directories (Program Files, Program Files (x86), LocalAppData)
            List<string> baseRoots = new List<string>();
            AddRootIfPresent(baseRoots, Environment.GetEnvironmentVariable("ProgramW6432"));
            AddRootIfPresent(baseRoots, Environment.GetEnvironmentVariable("ProgramFiles"));
            AddRootIfPresent(baseRoots, Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles));
            AddRootIfPresent(baseRoots, Environment.GetEnvironmentVariable("ProgramFiles(x86)"));
            AddRootIfPresent(baseRoots, Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86));
            AddRootIfPresent(baseRoots, Environment.GetEnvironmentVariable("LOCALAPPDATA"));
            AddRootIfPresent(baseRoots, Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));

            string[] relativeSubPaths = new string[] {
                @"Google\Chrome\Application\chrome.exe",
                @"Microsoft\Edge\Application\msedge.exe",
                @"BraveSoftware\Brave-Browser\Application\brave.exe"
            };

            foreach (string rel in relativeSubPaths)
            {
                foreach (string root in baseRoots)
                {
                    try
                    {
                        string candidate = Path.Combine(root, rel);
                        if (File.Exists(candidate) && IsAllowedChromiumExecutableName(candidate))
                        {
                            return candidate;
                        }
                    }
                    catch
                    {
                    }
                }
            }

            return null;
        }

        private static void AddRootIfPresent(List<string> roots, string candidateRoot)
        {
            if (String.IsNullOrEmpty(candidateRoot)) return;
            string trimmed = candidateRoot.Trim();
            if (trimmed.Length == 0) return;
            foreach (string existing in roots)
            {
                if (String.Equals(existing, trimmed, StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }
            }
            roots.Add(trimmed);
        }

        private static string TryReadRegistryExecutablePath(RegistryKey hive, string subKeyPath, string expectedExeName)
        {
            if (hive == null) return null;
            try
            {
                using (RegistryKey key = hive.OpenSubKey(subKeyPath, false))
                {
                    if (key == null) return null;
                    object rawVal = key.GetValue(null) ?? key.GetValue("");
                    if (rawVal == null) return null;
                    string cleaned = CleanExecutablePathString(rawVal.ToString());
                    if (String.IsNullOrEmpty(cleaned)) return null;
                    if (!String.Equals(Path.GetFileName(cleaned), expectedExeName, StringComparison.OrdinalIgnoreCase))
                    {
                        return null;
                    }
                    if (File.Exists(cleaned) && IsAllowedChromiumExecutableName(cleaned))
                    {
                        return cleaned;
                    }
                }
            }
            catch
            {
            }
            return null;
        }

        private static string CleanExecutablePathString(string raw)
        {
            if (String.IsNullOrEmpty(raw)) return null;
            string s = raw.Trim();
            if (s.StartsWith("\""))
            {
                int closingQuote = s.IndexOf('"', 1);
                if (closingQuote > 1)
                {
                    return s.Substring(1, closingQuote - 1).Trim();
                }
            }
            int exeIdx = s.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
            if (exeIdx > 0)
            {
                return s.Substring(0, exeIdx + 4).Trim().Trim('"');
            }
            return s.Trim('"');
        }

        private static bool IsAllowedChromiumExecutableName(string filePath)
        {
            if (String.IsNullOrEmpty(filePath)) return false;
            string leaf = Path.GetFileName(filePath);
            return String.Equals(leaf, "chrome.exe", StringComparison.OrdinalIgnoreCase) ||
                   String.Equals(leaf, "msedge.exe", StringComparison.OrdinalIgnoreCase) ||
                   String.Equals(leaf, "brave.exe", StringComparison.OrdinalIgnoreCase);
        }

        private static void OpenChromiumBrowser(string chromiumExe, string url)
        {
            if (String.IsNullOrEmpty(chromiumExe) || !File.Exists(chromiumExe) || !IsAllowedChromiumExecutableName(chromiumExe))
            {
                Log("OpenChromiumBrowser aborted: No valid Chromium executable path.");
                ShowChromiumDependencyFallbackMessageBox();
                return;
            }

            try
            {
                Uri validatedUri;
                if (!Uri.TryCreate(url, UriKind.Absolute, out validatedUri) ||
                    !String.Equals(validatedUri.Scheme, "http", StringComparison.OrdinalIgnoreCase) ||
                    !String.Equals(validatedUri.Host, "127.0.0.1", StringComparison.OrdinalIgnoreCase) ||
                    validatedUri.Port != Port)
                {
                    throw new InvalidOperationException("Blocked non-loopback browser launch target.");
                }
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = chromiumExe;
                psi.Arguments = "--new-window --enable-gpu-rasterization --enable-zero-copy --enable-hardware-overlays --ignore-gpu-blocklist --enable-features=CanvasOopRasterization --disable-save-password-bubble --disable-features=AutofillServerCommunication,PasswordManagerOnboarding \"" + validatedUri.AbsoluteUri + "\"";
                psi.UseShellExecute = false;
                Process.Start(psi);
                Log("Force-launched Chromium executable to strict loopback target.");
            }
            catch (Exception ex)
            {
                Log("Chromium launch error: " + ex.GetType().Name);
                ShowChromiumDependencyFallbackMessageBox();
            }
        }

        private static void ShowChromiumDependencyFallbackMessageBox()
        {
            string message =
                "Rescripting House Vault strictly requires a Chromium-based desktop browser " +
                "(Google Chrome, Microsoft Edge, or Brave) to support the synchronous local " +
                "File System Access API (showOpenFilePicker / showSaveFilePicker) for encrypted " +
                ".qvault.json disk binding.\r\n\r\n" +
                "Non-Chromium browsers (such as Mozilla Firefox) do not implement the native " +
                "File System Access API required for zero-plaintext atomic file overwrites.\r\n\r\n" +
                "Official Secure Download Links:\r\n" +
                "• Google Chrome: " + ChromeDownloadUrl + "\r\n" +
                "• Microsoft Edge: " + EdgeDownloadUrl + "\r\n" +
                "• Brave Browser: " + BraveDownloadUrl + "\r\n\r\n" +
                "Click OK to copy the official download links to your clipboard.";

            try
            {
                DialogResult result = MessageBox.Show(
                    message,
                    "Rescripting House Vault — Chromium Browser Required (File System Access API)",
                    MessageBoxButtons.OKCancel,
                    MessageBoxIcon.Warning
                );
                if (result == DialogResult.OK)
                {
                    try
                    {
                        Clipboard.SetText(
                            "Google Chrome: " + ChromeDownloadUrl + Environment.NewLine +
                            "Microsoft Edge: " + EdgeDownloadUrl + Environment.NewLine +
                            "Brave Browser: " + BraveDownloadUrl
                        );
                    }
                    catch
                    {
                    }
                }
            }
            catch
            {
                // Ignore UI display error in headless environments
            }
        }

        private static string GetChromiumRequiredFallbackHtml()
        {
            return "<!DOCTYPE html>\r\n" +
                "<html lang=\"en\" class=\"dark\">\r\n" +
                "<head>\r\n" +
                "<meta charset=\"UTF-8\" />\r\n" +
                "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\r\n" +
                "<title>Chromium Browser Required — Rescripting House Vault</title>\r\n" +
                "<style>\r\n" +
                "  body { background-color: #030605; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }\r\n" +
                "  .card { max-width: 560px; width: 100%; background: #0c1512; border: 1px solid rgba(169, 242, 213, 0.35); padding: 28px; box-sizing: border-box; }\r\n" +
                "  .badge { display: inline-block; font-family: monospace; font-size: 11px; color: #a9f2d5; background: rgba(169, 242, 213, 0.12); border: 1px solid rgba(169, 242, 213, 0.3); padding: 4px 8px; margin-bottom: 12px; }\r\n" +
                "  h1 { font-size: 20px; margin: 0 0 12px 0; color: #ffffff; }\r\n" +
                "  p { font-size: 13px; line-height: 1.6; color: #cbd5e1; margin: 0 0 16px 0; }\r\n" +
                "  .links { display: flex; flex-direction: column; gap: 10px; margin-top: 18px; }\r\n" +
                "  a.btn { display: flex; align-items: center; justify-content: space-between; text-decoration: none; padding: 12px 16px; background: rgba(169, 242, 213, 0.14); border: 1px solid rgba(169, 242, 213, 0.4); color: #a9f2d5; font-weight: 700; font-size: 13px; }\r\n" +
                "  a.btn:hover { background: rgba(169, 242, 213, 0.24); }\r\n" +
                "  code { font-family: monospace; color: #a9f2d5; }\r\n" +
                "</style>\r\n" +
                "</head>\r\n" +
                "<body>\r\n" +
                "  <div class=\"card\">\r\n" +
                "    <div class=\"badge\">FILE SYSTEM ACCESS API DEPENDENCY CHECK</div>\r\n" +
                "    <h1>Chromium-Based Browser Required</h1>\r\n" +
                "    <p>Rescripting House Vault strictly requires a Chromium-based desktop browser (<strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or <strong>Brave</strong>) to utilize the native <code>showOpenFilePicker</code> and <code>showSaveFilePicker</code> File System Access APIs for synchronous local <code>.qvault.json</code> disk encryption.</p>\r\n" +
                "    <p>Install one of the supported Chromium browsers below and relaunch <code>RescriptingHouse_Vault.exe</code>:</p>\r\n" +
                "    <div class=\"links\">\r\n" +
                "      <a class=\"btn\" href=\"" + ChromeDownloadUrl + "\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Download Google Chrome</span><span>https://www.google.com/chrome/</span></a>\r\n" +
                "      <a class=\"btn\" href=\"" + EdgeDownloadUrl + "\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Download Microsoft Edge</span><span>https://www.microsoft.com/edge</span></a>\r\n" +
                "      <a class=\"btn\" href=\"" + BraveDownloadUrl + "\" target=\"_blank\" rel=\"noopener noreferrer\"><span>Download Brave Browser</span><span>https://brave.com/download/</span></a>\r\n" +
                "    </div>\r\n" +
                "  </div>\r\n" +
                "</body>\r\n" +
                "</html>";
        }

        private static bool IsNonChromiumUserAgent(HttpListenerRequest req)
        {
            if (req == null) return false;
            string ua = req.UserAgent;
            if (String.IsNullOrEmpty(ua)) return false;
            bool isFirefox = ua.IndexOf("Firefox/", StringComparison.OrdinalIgnoreCase) >= 0;
            bool hasChromiumToken =
                ua.IndexOf("Chrome/", StringComparison.OrdinalIgnoreCase) >= 0 ||
                ua.IndexOf("Chromium/", StringComparison.OrdinalIgnoreCase) >= 0 ||
                ua.IndexOf("Edg/", StringComparison.OrdinalIgnoreCase) >= 0 ||
                ua.IndexOf("Brave", StringComparison.OrdinalIgnoreCase) >= 0;
            return isFirefox && !hasChromiumToken;
        }

        private static bool IsExistingLauncherInstanceAnswering(int timeoutMs)
        {
            if (!IsTcpPortOpen("127.0.0.1", Port, timeoutMs))
            {
                return false;
            }

            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(PingUrl);
                req.Method = "GET";
                req.Timeout = timeoutMs;
                req.ReadWriteTimeout = timeoutMs;
                req.KeepAlive = false;

                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    if ((int)resp.StatusCode != 200)
                    {
                        return false;
                    }
                    using (Stream s = resp.GetResponseStream())
                    {
                        if (s == null) return false;
                        using (StreamReader reader = new StreamReader(s, Encoding.UTF8))
                        {
                            string body = reader.ReadToEnd();
                            return body != null && body.Trim() == PingResponseText;
                        }
                    }
                }
            }
            catch
            {
                return false;
            }
        }

        private static bool IsTcpPortOpen(string host, int port, int timeoutMs)
        {
            if (!String.Equals(host, "127.0.0.1", StringComparison.Ordinal))
            {
                return false;
            }
            try
            {
                using (TcpClient client = new TcpClient())
                {
                    client.NoDelay = true; // TCP_NODELAY
                    client.LingerState = new LingerOption(true, 0); // SO_LINGER = 0 immediate RST/release
                    IAsyncResult ar = client.BeginConnect(IPAddress.Loopback, port, null, null);
                    bool signaled = ar.AsyncWaitHandle.WaitOne(timeoutMs, false);
                    if (!signaled)
                    {
                        return false;
                    }
                    client.EndConnect(ar);
                    return client.Connected;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void TriggerNativeSpotlightToggle()
        {
            // Pass 61: Deliver via local SSE spotlight channel without injecting synthetic Alt+K
            // (which previously corrupted physical Alt modifier state and double-toggled or triggered Chrome's menu).
            // Only fall back to clean non-Alt VK_F19 if no SSE listener is connected.
            Interlocked.Increment(ref _pendingSpotlightToggleCount);
            Interlocked.Exchange(ref _lastPortActivityTicks, DateTime.UtcNow.Ticks);
            if (Volatile.Read(ref _openSseConnections) <= 0)
            {
                keybd_event(VK_F19, 0, 0, UIntPtr.Zero);
                keybd_event(VK_F19, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            }
        }

        private sealed class AltSpaceHotkeyMessageFilter : IMessageFilter
        {
            public bool PreFilterMessage(ref Message m)
            {
                if (m.Msg == WM_SYSCOMMAND && ((int)m.WParam & 0xFFF0) == SC_KEYMENU)
                {
                    if (IsVaultBrowserForegroundWindow())
                    {
                        return true;
                    }
                }
                if (m.Msg == WM_HOTKEY && m.WParam == (IntPtr)1)
                {
                    if (IsVaultBrowserForegroundWindow() && !_altSpaceKeyDownLatch)
                    {
                        _altSpaceKeyDownLatch = true;
                        TriggerNativeSpotlightToggle();
                    }
                    return true;
                }
                return false;
            }
        }

        private static void KeyboardHookMessageLoop()
        {
            try
            {
                _keyboardHookDelegate = LowLevelKeyboardCallback;
                _keyboardHookHandle = SetWindowsHookEx(WH_KEYBOARD_LL, _keyboardHookDelegate, IntPtr.Zero, 0);
                RegisterHotKey(IntPtr.Zero, 1, MOD_ALT_NOREPEAT, VK_SPACE);
                Application.AddMessageFilter(new AltSpaceHotkeyMessageFilter());
                Application.Run();
            }
            catch
            {
            }
            finally
            {
                try
                {
                    UnregisterHotKey(IntPtr.Zero, 1);
                }
                catch
                {
                }
                if (_keyboardHookHandle != IntPtr.Zero)
                {
                    UnhookWindowsHookEx(_keyboardHookHandle);
                    _keyboardHookHandle = IntPtr.Zero;
                }
            }
        }

        private static bool IsVaultBrowserForegroundWindow()
        {
            try
            {
                IntPtr fg = GetForegroundWindow();
                if (fg == IntPtr.Zero) return false;
                StringBuilder sb = new StringBuilder(256);
                if (GetWindowText(fg, sb, sb.Capacity) > 0)
                {
                    string title = sb.ToString();
                    bool isVaultWindow =
                        title.IndexOf("Vault", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        title.IndexOf("Rescripting House", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        title.IndexOf("127.0.0.1:49871", StringComparison.OrdinalIgnoreCase) >= 0;
                    if (isVaultWindow && fg != _lastShieldedHwnd)
                    {
                        TryShieldWindowFromScreenCapture(fg);
                    }
                    return isVaultWindow;
                }
            }
            catch
            {
            }
            return false;
        }

        private static IntPtr LowLevelKeyboardCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0)
            {
                try
                {
                    KBDLLHOOKSTRUCT kb = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
                    if (wParam == (IntPtr)WM_KEYUP || wParam == (IntPtr)WM_SYSKEYUP)
                    {
                        if (kb.vkCode == VK_SPACE || kb.vkCode == VK_MENU || kb.vkCode == 0xA4 || kb.vkCode == 0xA5)
                        {
                            _altSpaceKeyDownLatch = false;
                        }
                    }
                    else if (wParam == (IntPtr)WM_SYSKEYDOWN || wParam == (IntPtr)WM_KEYDOWN)
                    {
                        bool altDown = (kb.flags & LLKHF_ALTDOWN) != 0;
                        if (altDown && kb.vkCode == VK_SPACE && IsVaultBrowserForegroundWindow())
                        {
                            if (!_altSpaceKeyDownLatch)
                            {
                                _altSpaceKeyDownLatch = true;
                                TriggerNativeSpotlightToggle();
                            }
                            return (IntPtr)1; // Suppress Windows SC_KEYMENU / key-repeat double-toggle
                        }
                    }
                }
                catch
                {
                }
            }
            return CallNextHookEx(_keyboardHookHandle, nCode, wParam, lParam);
        }

        private static void LifecycleWatchdogLoop()
        {
            while (!_exiting)
            {
                Thread.Sleep(250);
                IsVaultBrowserForegroundWindow();
                ShieldAllMatchingVaultWindows();

                string exitReason = null;
                DateTime nowUtc = DateTime.UtcNow;
                long lastPortTicks = Interlocked.Read(ref _lastPortActivityTicks);
                double portIdleSeconds = lastPortTicks > 0
                    ? (nowUtc - new DateTime(lastPortTicks, DateTimeKind.Utc)).TotalSeconds
                    : (nowUtc - _launchTimeUtc).TotalSeconds;

                lock (StateLock)
                {
                    // Auto-close background task if no ports on 127.0.0.1:49871 are actively accessed within Chrome for 45 seconds
                    if (portIdleSeconds >= PortInactivityTimeoutSeconds && _openSseConnections == 0)
                    {
                        exitReason = "No ports actively accessed within Chrome for 45 seconds (PortInactivityTimeoutSeconds = 45.0).";
                    }
                    else if (!_everConnected)
                    {
                        double elapsedSec = (nowUtc - _launchTimeUtc).TotalSeconds;
                        if (elapsedSec >= PortInactivityTimeoutSeconds || elapsedSec >= InitialLaunchTimeoutSeconds)
                        {
                            exitReason = "No /api/alive SSE or port connection arrived within 45 seconds of launch.";
                        }
                    }
                    else if (_openSseConnections == 0 && _disconnectDeadlineTicks > 0)
                    {
                        if (nowUtc.Ticks >= _disconnectDeadlineTicks)
                        {
                            exitReason = "Open /api/alive SSE connection count remained 0 and port idle threshold elapsed.";
                        }
                    }
                }

                if (exitReason != null)
                {
                    InitiateGracefulExit(exitReason);
                    return;
                }
            }
        }

        private static void InitiateGracefulExit(string reason)
        {
            if (_exiting) return;
            _exiting = true;

            // 5. Do not exit mid-write: wait for any in-flight write operations to finish.
            int waitIterations = 0;
            while (Interlocked.CompareExchange(ref _activeWrites, 0, 0) > 0 && waitIterations < 200)
            {
                Thread.Sleep(50);
                waitIterations++;
            }

            Log("Exit: " + reason);

            lock (LogLock)
            {
                _ramLogRing.Clear();
            }

            try
            {
                if (_listener != null && _listener.IsListening)
                {
                    _listener.Stop();
                    _listener.Close();
                }
            }
            catch
            {
            }

            Environment.Exit(0);
        }

        /// <summary>
        /// Non-optimizable RtlSecureZeroMemory equivalent: dual-pass CSPRNG noise overwrite followed by
        /// pinned kernel32 RtlZeroMemory, managed Array.Clear, and full Thread.MemoryBarrier().
        /// </summary>
        [MethodImpl(MethodImplOptions.NoInlining | MethodImplOptions.NoOptimization)]
        private static void RtlSecureZeroMemoryManaged(byte[] buffer, IntPtr pinnedPtr)
        {
            if (buffer == null || buffer.Length == 0) return;
            try
            {
                using (RNGCryptoServiceProvider rng = new RNGCryptoServiceProvider())
                {
                    rng.GetBytes(buffer);
                }
            }
            catch
            {
            }
            Thread.MemoryBarrier();
            if (pinnedPtr != IntPtr.Zero)
            {
                try { RtlZeroMemory(pinnedPtr, (UIntPtr)buffer.Length); } catch { }
            }
            Array.Clear(buffer, 0, buffer.Length);
            Thread.MemoryBarrier();
        }

        [MethodImpl(MethodImplOptions.NoInlining | MethodImplOptions.NoOptimization)]
        private static void ZeroMemoryBuffer(byte[] buffer)
        {
            if (buffer == null || buffer.Length == 0) return;
            GCHandle handle = default(GCHandle);
            IntPtr ptr = IntPtr.Zero;
            try
            {
                handle = GCHandle.Alloc(buffer, GCHandleType.Pinned);
                ptr = handle.AddrOfPinnedObject();
            }
            catch
            {
            }
            finally
            {
                RtlSecureZeroMemoryManaged(buffer, ptr);
                if (handle.IsAllocated)
                {
                    handle.Free();
                }
            }
        }

        /// <summary>
        /// Pins and page-locks a sensitive byte buffer via kernel32 VirtualLock so Windows
        /// will not swap it to pagefile.sys during use, then scrubs via RtlSecureZeroMemory semantics and VirtualUnlock in finally.
        /// </summary>
        [MethodImpl(MethodImplOptions.NoInlining | MethodImplOptions.NoOptimization)]
        private static void RunWithLockedSensitiveBuffer(byte[] buffer, Action<byte[]> operation)
        {
            if (buffer == null || buffer.Length == 0 || operation == null) return;
            GCHandle handle = default(GCHandle);
            bool locked = false;
            IntPtr ptr = IntPtr.Zero;
            UIntPtr size = (UIntPtr)buffer.Length;
            try
            {
                handle = GCHandle.Alloc(buffer, GCHandleType.Pinned);
                ptr = handle.AddrOfPinnedObject();
                locked = VirtualLock(ptr, size);
                operation(buffer);
            }
            finally
            {
                RtlSecureZeroMemoryManaged(buffer, ptr);
                if (locked && ptr != IntPtr.Zero)
                {
                    try { VirtualUnlock(ptr, size); } catch { }
                }
                if (handle.IsAllocated)
                {
                    handle.Free();
                }
            }
        }

        private static bool ValidateLoopbackRequestOriginAndHost(HttpListenerRequest req)
        {
            if (req == null) return false;

            // 1. Verify TCP peer is strictly loopback (reject any external NIC / non-loopback peer)
            IPEndPoint remote = req.RemoteEndPoint;
            if (remote == null || remote.Address == null || !IPAddress.IsLoopback(remote.Address))
            {
                return false;
            }

            // 2. Strict Host header validation (anti-DNS-rebinding: exact bound 127.0.0.1:49871 or localhost:49871)
            string hostHeader = req.Headers["Host"];
            if (String.IsNullOrEmpty(hostHeader))
            {
                hostHeader = req.UserHostName;
            }
            if (String.IsNullOrEmpty(hostHeader))
            {
                return false;
            }
            string expectedIpHost = "127.0.0.1:" + Port;
            string expectedLocalHost = "localhost:" + Port;
            if (!String.Equals(hostHeader, expectedIpHost, StringComparison.OrdinalIgnoreCase) &&
                !String.Equals(hostHeader, expectedLocalHost, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            // 3. Strict Origin header whitelist validation (when supplied on CORS/POST/EventSource requests)
            string originHeader = req.Headers["Origin"];
            if (!String.IsNullOrEmpty(originHeader))
            {
                string allowedIpOrigin = "http://127.0.0.1:" + Port;
                string allowedLocalOrigin = "http://localhost:" + Port;
                if (!String.Equals(originHeader, allowedIpOrigin, StringComparison.OrdinalIgnoreCase) &&
                    !String.Equals(originHeader, allowedLocalOrigin, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
            }

            // 4. Strict fail-closed Fetch Metadata validation: when Sec-Fetch-Site is supplied,
            //    only same-origin, same-site, and none are permitted (rejects cross-site and unknown values).
            string secFetchSite = req.Headers["Sec-Fetch-Site"];
            if (!String.IsNullOrEmpty(secFetchSite) &&
                !String.Equals(secFetchSite, "same-origin", StringComparison.OrdinalIgnoreCase) &&
                !String.Equals(secFetchSite, "same-site", StringComparison.OrdinalIgnoreCase) &&
                !String.Equals(secFetchSite, "none", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            return true;
        }

        private static void HandleRequestCallback(object state)
        {
            HttpListenerContext ctx = (HttpListenerContext)state;
            HttpListenerRequest req = ctx.Request;
            HttpListenerResponse res = ctx.Response;

            if (!ValidateLoopbackRequestOriginAndHost(req))
            {
                SendForbidden(res);
                return;
            }

            Interlocked.Exchange(ref _lastPortActivityTicks, DateTime.UtcNow.Ticks);

            string rawPath = req.Url != null ? req.Url.AbsolutePath : "/";

            if (String.Equals(rawPath, PingPath, StringComparison.OrdinalIgnoreCase))
            {
                HandlePing(res);
                return;
            }

            if (String.Equals(rawPath, "/api/client-closed", StringComparison.OrdinalIgnoreCase))
            {
                lock (StateLock)
                {
                    _openSseConnections = 0;
                    _disconnectDeadlineTicks = DateTime.UtcNow.AddSeconds(PortInactivityTimeoutSeconds).Ticks;
                }
                HandlePing(res);
                return;
            }

            if (String.Equals(rawPath, "/api/alive", StringComparison.OrdinalIgnoreCase))
            {
                HandleAliveSse(res);
                return;
            }

            // Track active write/response operations so auto-exit never interrupts a response or write mid-stream.
            Interlocked.Increment(ref _activeWrites);
            try
            {
                ServeStaticAsset(rawPath, req, res);
            }
            catch (Exception ex)
            {
                Log("Request error (" + ex.GetType().Name + ")");
                try
                {
                    ApplyLoopbackSecurityHeaders(res, false);
                    res.StatusCode = 500;
                    res.Close();
                }
                catch
                {
                }
            }
            finally
            {
                Interlocked.Decrement(ref _activeWrites);
            }
        }

        private static void ApplyLoopbackSecurityHeaders(HttpListenerResponse res, bool isSseStream)
        {
            res.Headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline' data:; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
            res.Headers["X-Content-Type-Options"] = "nosniff";
            res.Headers["Referrer-Policy"] = "no-referrer";
            res.Headers["X-Frame-Options"] = "DENY";
            res.Headers["Cross-Origin-Resource-Policy"] = "same-origin";
            res.Headers["Cross-Origin-Opener-Policy"] = "same-origin";
            res.Headers["Cross-Origin-Embedder-Policy"] = "require-corp";
            res.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
            res.Headers["Pragma"] = "no-cache";
            res.Headers["Expires"] = "0";
            if (isSseStream)
            {
                res.KeepAlive = true;
                res.Headers["Connection"] = "keep-alive";
            }
            else
            {
                // Disable HTTP keep-alive connection pooling on all non-SSE loopback exchanges
                res.KeepAlive = false;
                res.Headers["Connection"] = "close";
            }
        }

        private static void SendForbidden(HttpListenerResponse res)
        {
            byte[] body = null;
            try
            {
                body = Encoding.UTF8.GetBytes("403 Forbidden\n");
                res.StatusCode = 403;
                res.ContentType = "text/plain; charset=utf-8";
                ApplyLoopbackSecurityHeaders(res, false);
                res.ContentLength64 = body.LongLength;
                res.OutputStream.Write(body, 0, body.Length);
                res.OutputStream.Flush();
            }
            catch
            {
            }
            finally
            {
                ZeroMemoryBuffer(body);
                try
                {
                    res.Close();
                }
                catch
                {
                }
            }
        }

        private static void HandlePing(HttpListenerResponse res)
        {
            Interlocked.Exchange(ref _lastPortActivityTicks, DateTime.UtcNow.Ticks);
            byte[] body = null;
            try
            {
                body = Encoding.UTF8.GetBytes(PingResponseText);
                res.StatusCode = 200;
                res.ContentType = "text/plain; charset=utf-8";
                ApplyLoopbackSecurityHeaders(res, false);
                res.ContentLength64 = body.LongLength;
                res.OutputStream.Write(body, 0, body.Length);
                res.OutputStream.Flush();
            }
            catch
            {
            }
            finally
            {
                ZeroMemoryBuffer(body);
                try
                {
                    res.Close();
                }
                catch
                {
                }
            }
        }

        private static void HandleAliveSse(HttpListenerResponse res)
        {
            int currentCount;
            lock (StateLock)
            {
                _everConnected = true;
                _openSseConnections++;
                _disconnectDeadlineTicks = 0;
                currentCount = _openSseConnections;
            }
            Interlocked.Exchange(ref _lastPortActivityTicks, DateTime.UtcNow.Ticks);
            Log("SSE /api/alive connected (open connections=" + currentCount + ")");

            byte[] initialBeat = null;
            byte[] pingBytes = null;
            byte[] spotlightBytes = null;
            byte[] affinityTamperSealBytes = null;
            try
            {
                res.StatusCode = 200;
                res.ContentType = "text/event-stream";
                ApplyLoopbackSecurityHeaders(res, true);
                res.Headers["X-Accel-Buffering"] = "no";
                res.SendChunked = true;

                initialBeat = Encoding.UTF8.GetBytes(": connected\n\ndata: alive\n\n");
                res.OutputStream.Write(initialBeat, 0, initialBeat.Length);
                res.OutputStream.Flush();

                pingBytes = Encoding.UTF8.GetBytes(": ping\n\n");
                spotlightBytes = Encoding.UTF8.GetBytes("event: spotlight\ndata: toggle\n\n");
                affinityTamperSealBytes = Encoding.UTF8.GetBytes("event: affinity-tamper-seal\ndata: seal\n\n");
                while (!_exiting)
                {
                    Thread.Sleep(250);
                    if (Interlocked.Exchange(ref _pendingAffinityTamperSealCount, 0) > 0)
                    {
                        res.OutputStream.Write(affinityTamperSealBytes, 0, affinityTamperSealBytes.Length);
                        res.OutputStream.Flush();
                    }
                    else if (Interlocked.Exchange(ref _pendingSpotlightToggleCount, 0) > 0)
                    {
                        res.OutputStream.Write(spotlightBytes, 0, spotlightBytes.Length);
                        res.OutputStream.Flush();
                    }
                    else
                    {
                        res.OutputStream.Write(pingBytes, 0, pingBytes.Length);
                        res.OutputStream.Flush();
                    }
                }
            }
            catch
            {
                // Client closed tab, navigated away, or reloaded.
            }
            finally
            {
                ZeroMemoryBuffer(initialBeat);
                ZeroMemoryBuffer(pingBytes);
                ZeroMemoryBuffer(spotlightBytes);
                ZeroMemoryBuffer(affinityTamperSealBytes);
                int remaining;
                lock (StateLock)
                {
                    _openSseConnections--;
                    if (_openSseConnections < 0)
                    {
                        _openSseConnections = 0;
                    }
                    remaining = _openSseConnections;
                    if (remaining == 0)
                    {
                        _disconnectDeadlineTicks = DateTime.UtcNow.AddSeconds(SseDisconnectGraceSeconds).Ticks;
                    }
                }
                Log("SSE /api/alive disconnected (open connections=" + remaining + ")");
                try
                {
                    res.Close();
                }
                catch
                {
                }
            }
        }

        private static void ServeStaticAsset(string urlPath, HttpListenerRequest req, HttpListenerResponse res)
        {
            string httpMethod = req.HttpMethod != null ? req.HttpMethod : "GET";

            // Serve static fallback HTML page if explicitly requested or if a non-Chromium browser (e.g. Firefox) navigates to the loopback server
            if (String.Equals(urlPath, ChromiumFallbackPath, StringComparison.OrdinalIgnoreCase) ||
                ((String.IsNullOrEmpty(urlPath) || urlPath == "/" || String.Equals(urlPath, "/index.html", StringComparison.OrdinalIgnoreCase)) && IsNonChromiumUserAgent(req)))
            {
                byte[] fallbackBytes = null;
                try
                {
                    fallbackBytes = Encoding.UTF8.GetBytes(GetChromiumRequiredFallbackHtml());
                    res.StatusCode = 200;
                    res.ContentType = "text/html; charset=utf-8";
                    ApplyLoopbackSecurityHeaders(res, false);
                    res.ContentLength64 = fallbackBytes.LongLength;
                    if (!String.Equals(httpMethod, "HEAD", StringComparison.OrdinalIgnoreCase))
                    {
                        res.OutputStream.Write(fallbackBytes, 0, fallbackBytes.Length);
                        res.OutputStream.Flush();
                    }
                }
                finally
                {
                    ZeroMemoryBuffer(fallbackBytes);
                    try
                    {
                        res.Close();
                    }
                    catch
                    {
                    }
                }
                return;
            }

            string relativePath = urlPath;
            if (String.IsNullOrEmpty(relativePath) || relativePath == "/")
            {
                relativePath = "index.html";
            }
            else
            {
                relativePath = Uri.UnescapeDataString(relativePath.TrimStart(new char[] { '/' }));
            }

            // Reject any path containing traversal sequences, encoded-traversal remnants, null bytes, volume colons, or revoked .apk installer downloads
            if (relativePath.Contains("..") || relativePath.Contains(":") || relativePath.Contains("%") || relativePath.IndexOf('\0') >= 0 || relativePath.EndsWith(".apk", StringComparison.OrdinalIgnoreCase))
            {
                SendNotFound(res);
                return;
            }

            string normalizedRel = relativePath.Replace('\\', '/');
            byte[] payload = LoadAssetBytes(normalizedRel);

            // SPA fallback to index.html for navigation requests (GET/HEAD without file extension or accepting text/html)
            if (payload == null && IsNavigationRequest(normalizedRel, req))
            {
                normalizedRel = "index.html";
                payload = LoadAssetBytes("index.html");
            }

            if (payload == null)
            {
                SendNotFound(res);
                return;
            }

            try
            {
                string contentType = GetContentType(normalizedRel);
                res.StatusCode = 200;
                res.ContentType = contentType;
                ApplyLoopbackSecurityHeaders(res, false);
                res.ContentLength64 = payload.LongLength;

                if (!String.Equals(httpMethod, "HEAD", StringComparison.OrdinalIgnoreCase))
                {
                    res.OutputStream.Write(payload, 0, payload.Length);
                    res.OutputStream.Flush();
                }
            }
            finally
            {
                ZeroMemoryBuffer(payload);
                try
                {
                    res.Close();
                }
                catch
                {
                }
            }
        }

        private static bool IsNavigationRequest(string normalizedRel, HttpListenerRequest req)
        {
            string method = req.HttpMethod != null ? req.HttpMethod : "GET";
            if (!String.Equals(method, "GET", StringComparison.OrdinalIgnoreCase) &&
                !String.Equals(method, "HEAD", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            if (normalizedRel.StartsWith("api/", StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            string ext = Path.GetExtension(normalizedRel);
            if (!String.IsNullOrEmpty(ext))
            {
                return false;
            }

            string accept = req.Headers["Accept"];
            if (!String.IsNullOrEmpty(accept) &&
                accept.IndexOf("text/html", StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return true;
            }

            return true;
        }

        private static void SendNotFound(HttpListenerResponse res)
        {
            byte[] body = null;
            try
            {
                body = Encoding.UTF8.GetBytes("404 Not Found\n");
                res.StatusCode = 404;
                res.ContentType = "text/plain; charset=utf-8";
                ApplyLoopbackSecurityHeaders(res, false);
                res.ContentLength64 = body.LongLength;
                res.OutputStream.Write(body, 0, body.Length);
                res.OutputStream.Flush();
            }
            catch
            {
            }
            finally
            {
                ZeroMemoryBuffer(body);
                try
                {
                    res.Close();
                }
                catch
                {
                }
            }
        }

        private static byte[] LoadAssetBytes(string normalizedRelPath)
        {
            if (normalizedRelPath.EndsWith(".apk", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            // 1. Serve from dist/ folder beside the EXE first, strictly rejecting paths escaping dist/
            string osRelPath = normalizedRelPath.Replace('/', Path.DirectorySeparatorChar);
            if (Directory.Exists(_distDir))
            {
                try
                {
                    string candidatePath = Path.GetFullPath(Path.Combine(_distDir, osRelPath));
                    string distPrefix = _distDir.EndsWith(Path.DirectorySeparatorChar.ToString())
                        ? _distDir
                        : _distDir + Path.DirectorySeparatorChar;

                    if (!candidatePath.StartsWith(distPrefix, StringComparison.OrdinalIgnoreCase))
                    {
                        return null;
                    }

                    if (File.Exists(candidatePath))
                    {
                        return File.ReadAllBytes(candidatePath);
                    }
                }
                catch
                {
                    return null;
                }
            }

            // 2. Fallback to embedded assembly manifest resources ("web/<path>" or legacy "dist.<path>")
            Assembly asm = Assembly.GetExecutingAssembly();
            string resourceName = "web/" + normalizedRelPath;
            using (Stream s = asm.GetManifestResourceStream(resourceName) ?? asm.GetManifestResourceStream("dist." + normalizedRelPath.Replace('/', '.')))
            {
                if (s != null)
                {
                    using (MemoryStream ms = new MemoryStream())
                    {
                        try
                        {
                            s.CopyTo(ms);
                            return ms.ToArray();
                        }
                        finally
                        {
                            try
                            {
                                ZeroMemoryBuffer(ms.GetBuffer());
                            }
                            catch
                            {
                            }
                        }
                    }
                }
            }

            return null;
        }

        private static string GetContentType(string path)
        {
            string ext = Path.GetExtension(path);
            if (String.IsNullOrEmpty(ext)) return "application/octet-stream";
            switch (ext.ToLowerInvariant())
            {
                case ".html":
                case ".htm":
                    return "text/html; charset=utf-8";
                case ".js":
                case ".mjs":
                    return "application/javascript; charset=utf-8";
                case ".css":
                    return "text/css; charset=utf-8";
                case ".json":
                case ".webmanifest":
                    return "application/json; charset=utf-8";
                case ".svg":
                    return "image/svg+xml";
                case ".ico":
                    return "image/x-icon";
                case ".png":
                    return "image/png";
                case ".jpg":
                case ".jpeg":
                    return "image/jpeg";
                case ".woff":
                    return "font/woff";
                case ".woff2":
                    return "font/woff2";
                case ".ttf":
                    return "font/ttf";
                case ".exe":
                    return "application/vnd.microsoft.portable-executable";
                case ".cer":
                    return "application/pkix-cert";
                default:
                    return "application/octet-stream";
            }
        }

        private static void Log(string message)
        {
            if (!RamOnlyZeroDiskLauncherLog) return;
            try
            {
                string line = String.Format("[{0:yyyy-MM-dd HH:mm:ss.fff} UTC] {1}", DateTime.UtcNow, message);
                lock (LogLock)
                {
                    if (_ramLogRing.Count >= MaxRamLogEntries)
                    {
                        _ramLogRing.Dequeue();
                    }
                    _ramLogRing.Enqueue(line);
                }
            }
            catch
            {
            }
        }
    }
}
