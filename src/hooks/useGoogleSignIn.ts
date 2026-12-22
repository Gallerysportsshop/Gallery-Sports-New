import { useCallback, useRef, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

export type GooglePortal = 'customer' | 'admin';

export interface GoogleAuthStatus {
  configured: boolean;
  provider: 'firebase';
  previewAllowed: boolean;
  adminPreviewAllowed: boolean;
}

interface UseGoogleSignInOptions {
  portal: GooglePortal;
  onSuccess: (payload: Record<string, unknown>) => void;
  onError: (message: string) => void;
}

function mapFirebaseAuthError(err: unknown, portal: GooglePortal): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return `Domain "${window.location.hostname}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google. Please check your connection and try again.';
    default:
      return portal === 'admin'
        ? 'Could not complete Google sign-in for Studio Admin. Please try again.'
        : 'Could not complete Google sign-in. Please try again.';
  }
}

export function useGoogleSignIn({
  portal,
  onSuccess,
  onError,
}: UseGoogleSignInOptions) {
  const [status] = useState<GoogleAuthStatus>({
    configured: true,
    provider: 'firebase',
    previewAllowed: false,
    adminPreviewAllowed: false,
  });
  const [connecting, setConnecting] = useState(false);
  const [showPreviewPicker, setShowPreviewPicker] = useState(false);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  const startGoogleSignIn = useCallback(async () => {
    setConnecting(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const idToken = await credential.user.getIdToken();

      const res = await fetch('/api/auth/firebase/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, portal }),
      });

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || !data.token) {
        if (portal === 'admin') {
          // Do not leave an unauthorized Google account signed in on Firebase client state
          await signOut(auth).catch(() => {});
        }
        onErrorRef.current(
          typeof data.error === 'string'
            ? data.error
            : portal === 'admin'
            ? 'Access denied: This Google account is not authorized for Gallery Sports® Studio.'
            : 'Unable to complete Google sign-in.'
        );
        return;
      }

      onSuccessRef.current(data);
    } catch (err) {
      onErrorRef.current(mapFirebaseAuthError(err, portal));
    } finally {
      setConnecting(false);
    }
  }, [portal]);

  const submitPreviewGoogleAccount = useCallback(
    async (_email: string, _fullName?: string) => false,
    []
  );

  return {
    status,
    connecting,
    showPreviewPicker,
    setShowPreviewPicker,
    startGoogleSignIn,
    submitPreviewGoogleAccount,
  };
}
