/**
 * Client-side privacy & security helpers for Feloosy PWA.
 * Uses Web Crypto API (PBKDF2-SHA256 with random salt) and WebAuthn Platform Biometrics.
 * No plaintext passwords are ever stored in IndexedDB.
 */

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const pad = base64url.length % 4 === 0 ? '' : '='.repeat(4 - (base64url.length % 4));
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(): string {
  const buf = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(buf);
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterialBytes = encoder.encode(password);
  const saltBytes = encoder.encode(salt);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        keyMaterialBytes,
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const derived = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return bytesToHex(new Uint8Array(derived));
    } catch {
      const digest = await crypto.subtle.digest(
        'SHA-256',
        encoder.encode(`${salt}:${password}`)
      );
      return bytesToHex(new Uint8Array(digest));
    }
  }

  // Fallback non-WebCrypto hash (only if subtle is unavailable in insecure test context)
  const combined = `${salt}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    const c = combined.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPasswordHash(
  candidatePassword: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!candidatePassword || !salt || !expectedHash) return false;
  const derived = await hashPasswordWithSalt(candidatePassword, salt);
  if (derived.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < derived.length; i++) {
    diff |= derived.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export async function isPlatformBiometricSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export async function registerLocalBiometric(
  userName?: string
): Promise<{ ok: true; credentialId: string } | { ok: false; error: string }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return { ok: false, error: 'المتصفح الحالي لا يدعم البصمة أو المصادقة البيومترية.' };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const rpId = window.location.hostname || 'localhost';
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'فلوسي - إدارة المصاريف',
          id: rpId,
        },
        user: {
          id: userId,
          name: userName?.trim() || 'feloosy-local-user',
          displayName: userName?.trim() || 'مستخدم فلوسي',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, error: 'اتلغى تسجيل البصمة قبل ما يكتمل.' };
    }

    return { ok: true, credentialId: bufferToBase64Url(credential.rawId) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('notallowed') || msg.toLowerCase().includes('security')) {
      return {
        ok: false,
        error: 'تعذر تفعيل البصمة في نافذة المعاينة أو المتصفح ده. تقدر تستخدم كلمة السر عادي.',
      };
    }
    return {
      ok: false,
      error: 'معرفناش نفعل البصمة على الجهاز ده. جرب تستخدم كلمة السر المخصصة.',
    };
  }
}

export async function authenticateLocalBiometric(
  credentialId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials ||
    !credentialId
  ) {
    return { ok: false, error: 'البصمة غير متاحة حالياً؛ اكتب كلمة السر.' };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const rawId = base64UrlToUint8Array(credentialId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: rawId as BufferSource,
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return { ok: false, error: 'متأكدناش من البصمة. جرب تاني أو اكتب كلمة السر.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ملقتش تحقق بالبصمة دلوقتي؛ استخدم كلمة السر.' };
  }
}
