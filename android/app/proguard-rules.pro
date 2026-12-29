# QVault Native Android v3.0.0 (Build 300) R8 Release Rules

# Preserve BouncyCastle FIPS 203 ML-KEM-1024, SHA3-512, SHAKE256, and PBKDF2-HMAC-SHA512 providers
-keep class org.bouncycastle.pqc.crypto.mlkem.** { *; }
-keep class org.bouncycastle.crypto.digests.** { *; }
-keep class org.bouncycastle.crypto.generators.** { *; }
-keep class org.bouncycastle.crypto.params.** { *; }
-dontwarn org.bouncycastle.**

# Preserve Native Quantum Crypto & SAF Atomic Repository contracts
-keep class com.rescriptinghouse.apothecary.crypto.NativeQuantumCrypto** { *; }
-keep class com.rescriptinghouse.apothecary.storage.SafVaultRepository** { *; }
-keep class com.rescriptinghouse.apothecary.ui.HxSkslLibrary** { *; }

# Preserve AndroidX BiometricPrompt & Kotlin Coroutines runtime metadata
-keep class androidx.biometric.** { *; }
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
