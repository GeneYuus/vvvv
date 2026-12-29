import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function computeBundleSourceHash(): string {
  try {
    const hash = crypto.createHash('sha256');
    const files = [
      'src/utils/fileSync.ts',
      'src/components/VaultLockGateModal.tsx',
      'src/components/SettingsView.tsx',
      'src/components/FileSyncDiagnosticsModal.tsx',
      'src/App.tsx',
    ];
    for (const rel of files) {
      const full = path.resolve(__dirname, rel);
      if (fs.existsSync(full)) {
        hash.update(fs.readFileSync(full));
      }
    }
    return hash.digest('hex').slice(0, 12);
  } catch {
    return 'dev-local';
  }
}

export default defineConfig(() => {
  const bundleHash = computeBundleSourceHash();
  const buildTime = new Date().toISOString();
  return {
    define: {
      __APP_BUNDLE_HASH__: JSON.stringify(bundleHash),
      __APP_BUILD_TIME__: JSON.stringify(buildTime),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'native-binary-mime-middleware',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && req.url.startsWith('/RescriptingHouse_Vault.exe')) {
              res.setHeader('Content-Type', 'application/octet-stream');
              res.setHeader('Content-Disposition', 'attachment; filename="RescriptingHouse_Vault.exe"');
              res.setHeader('X-Content-Type-Options', 'nosniff');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            } else if (req.url && req.url.startsWith('/rescripting-house.apk')) {
              const apkPath = path.resolve(__dirname, 'public/rescripting-house.apk');
              res.setHeader('X-Content-Type-Options', 'nosniff');
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
              if (!fs.existsSync(apkPath)) {
                res.statusCode = 404;
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                res.end('APK artifact not found');
                return;
              }
              const stat = fs.statSync(apkPath);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/vnd.android.package-archive');
              res.setHeader('Content-Disposition', 'attachment; filename="rescripting-house.apk"');
              res.setHeader('Content-Length', String(stat.size));
              if (req.method === 'HEAD') {
                res.end();
                return;
              }
              fs.createReadStream(apkPath).pipe(res);
              return;
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        '@noble/post-quantum/ml-kem.js',
        '@noble/hashes/sha3.js',
      ],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      target: 'es2022',
      cssMinify: true,
      reportCompressedSize: false,
    },
  };
});
