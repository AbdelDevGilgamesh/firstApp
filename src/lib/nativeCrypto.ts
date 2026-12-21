import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';
import { Platform } from 'react-native';

// Supabase Auth uses Web Crypto to generate the PKCE verifier and SHA-256 challenge.
if (Platform.OS !== 'web') {
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  if (!globalThis.crypto.getRandomValues) Object.assign(globalThis.crypto, { getRandomValues });
  if (!globalThis.crypto.subtle) {
    Object.assign(globalThis.crypto, {
      subtle: {
        digest(algorithm: string, data: BufferSource) {
          if (algorithm !== 'SHA-256') throw new Error('Unsupported digest');
          return digest(CryptoDigestAlgorithm.SHA256, data);
        },
      },
    });
  }
}
