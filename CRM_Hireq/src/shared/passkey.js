// Passkeys (fingerprint / face / phone PIN) with @simplewebauthn/browser, as the brief asks (section 3A).
// With the Django API, the server sends the WebAuthn options and checks the answer (py_webauthn).
// In demo mode (VITE_USE_MOCK) there is no server key, so the device prompt is shown as a demo sheet.
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';

export const demoPasskeys = String(import.meta.env.VITE_USE_MOCK ?? 'true') === 'true';
export const passkeySupported = () => demoPasskeys || browserSupportsWebAuthn();

// options come from the API (/auth/passkey/options/); the result goes back to the API to verify
export async function getAssertion(optionsJSON) {
  if (demoPasskeys) return { demo: true, at: Date.now() };
  return startAuthentication({ optionsJSON });
}
export async function createPasskey(optionsJSON) {
  if (demoPasskeys) return { demo: true, at: Date.now() };
  return startRegistration({ optionsJSON });
}
