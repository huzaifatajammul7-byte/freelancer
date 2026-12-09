const PREVIEW_TOKEN_KEY = 'fh_verification_preview_token';

/**
 * No email provider is configured in this project, so the server returns the
 * one-time verification code on the authenticated session. Keeping it in
 * sessionStorage lets the verify screen prefill it without ever exposing it to
 * other tabs or a long-lived store.
 */
export function readVerificationPreviewToken(): string | null {
  try {
    return window.sessionStorage.getItem(PREVIEW_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeVerificationPreviewToken(value: string | null): void {
  try {
    if (value) {
      window.sessionStorage.setItem(PREVIEW_TOKEN_KEY, value);
    } else {
      window.sessionStorage.removeItem(PREVIEW_TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability in private/restricted browser contexts
  }
}
