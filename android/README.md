# Rescripting House Vault — 100% Native Kotlin & Jetpack Compose Android Project (`v3.0.0` · Build `300`)

This directory contains the 100% native Kotlin and Jetpack Compose Android Studio / Gradle project for `com.rescriptinghouse.apothecary` (`versionCode 300`, `versionName "3.0.0"`), engineered with zero WebViews, zero iframes, and zero network permissions (`android.permission.INTERNET` is absent).

## State-of-the-Art Native Library Stack

- **Build Toolchain**: Android Gradle Plugin `8.9.1`, Kotlin `2.1.20`, Kotlin Compose Compiler Plugin `2.1.20`, `compileSdk 35`, `targetSdk 35`, `minSdk 26`, R8 release minification & resource shrinking (`proguard-rules.pro`).
- **UI & 120Hz Graphics**: `androidx.compose:compose-bom:2025.04.01` (`ui`, `ui-graphics`, `animation`, `foundation`, `material3`, `material-icons-extended`), Android API 33+ AGSL `RuntimeShader` (`ui/HxNativeShaders.kt`), and `androidx.profileinstaller:profileinstaller:1.4.1` for AOT 120Hz startup.
- **Lifecycle, Storage & Hardware Security**: `androidx.core:core-ktx:1.16.0`, `androidx.lifecycle:lifecycle-runtime-ktx` / `lifecycle-runtime-compose` / `lifecycle-viewmodel-compose:2.9.0`, `androidx.activity:activity-compose:1.10.1`, `androidx.documentfile:documentfile:1.1.0` (Scoped Storage SAF atomic `"wt"` + `fd.sync()`), and `androidx.biometric:biometric:1.1.0` (StrongBox/TEE hardware authentication).
- **Concurrency & Post-Quantum Cryptography**: `org.jetbrains.kotlinx:kotlinx-coroutines-core` & `kotlinx-coroutines-android:1.10.2` and `org.bouncycastle:bcprov-jdk18on:1.80` (`ML-KEM-1024 (FIPS 203) + AES-256-GCM + PBKDF2-HMAC-SHA512 (620,000+ iterations) + SHA3-512 + SHAKE256`), maintaining byte-for-byte parity with `/src/utils/quantumCrypto.ts`.

## Building the Pure Native Release APK

On any machine with JDK 17 and the Android SDK (`ANDROID_HOME` configured):

```bash
cd android
gradle :app:assembleRelease
```

`scripts/build_android_apk.sh` automatically invokes Gradle to build the pure native Kotlin/Compose release APK whenever JDK + Android SDK + Gradle are available on the host.
