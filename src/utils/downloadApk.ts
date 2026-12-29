import {
  suppressWindowBlurPrivacyVeilTemporarily,
  registerEphemeralBlobUrl,
  revokeEphemeralBlobUrl,
} from './platform.ts';

const APK_FILENAME = 'rescripting-house.apk';
const APK_MIN_VALID_BYTES = 4096;

let apkDownloadInFlight: Promise<boolean> | null = null;

/**
 * Verifies that a downloaded ArrayBuffer is a real ZIP/APK archive
 * (Local File Header magic `PK\x03\x04`) and never an HTML fallback/interstitial page.
 */
export function isValidApkBinaryBuffer(buffer: ArrayBuffer): boolean {
  if (!buffer || buffer.byteLength < APK_MIN_VALID_BYTES) {
    return false;
  }
  const header = new Uint8Array(buffer, 0, 4);
  return (
    header[0] === 0x50 && // 'P'
    header[1] === 0x4b && // 'K'
    header[2] === 0x03 &&
    header[3] === 0x04
  );
}

/**
 * Downloads strictly the native Android `.apk` binary via authenticated same-origin
 * fetch -> ZIP/APK magic-byte verification -> binary Blob object URL.
 *
 * Never triggers a raw `<a href="/rescripting-house.apk">` navigation or
 * `window.location.href` fallback, preventing preview proxies or browser MIME
 * sniffers from saving an `.html` document before or instead of the `.apk`.
 */
export async function downloadAndroidApk(): Promise<boolean> {
  if (apkDownloadInFlight) {
    return apkDownloadInFlight;
  }

  apkDownloadInFlight = (async () => {
    suppressWindowBlurPrivacyVeilTemporarily(5000);
    const apkUrl = `/rescripting-house.apk?v=3.0.0&build=300&t=${Date.now()}`;

    const response = await fetch(apkUrl, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/vnd.android.package-archive, application/octet-stream',
      },
    });

    if (!response.ok) {
      throw new Error(`APK download failed with HTTP ${response.status}`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error('Blocked non-APK HTML response');
    }

    const arrayBuf = await response.arrayBuffer();
    if (!isValidApkBinaryBuffer(arrayBuf)) {
      throw new Error('Blocked invalid APK payload (missing PK\\x03\\x04 archive signature)');
    }

    const apkBlob = new Blob([arrayBuf], {
      type: 'application/octet-stream',
    });

    const blobUrl = registerEphemeralBlobUrl(window.URL.createObjectURL(apkBlob));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = APK_FILENAME;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    window.setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      revokeEphemeralBlobUrl(blobUrl);
    }, 15000);

    return true;
  })();

  try {
    return await apkDownloadInFlight;
  } finally {
    apkDownloadInFlight = null;
  }
}
