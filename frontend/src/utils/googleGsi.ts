interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleOAuth2Namespace {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
}

interface GoogleGsiGlobal {
  accounts?: {
    oauth2?: GoogleOAuth2Namespace;
  };
}

const GSI_SCRIPT_ID = 'google-gsi-client-script';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gsiLoadPromise: Promise<void> | null = null;

function getGoogleNamespace(): GoogleOAuth2Namespace | undefined {
  return (window as Window & { google?: GoogleGsiGlobal }).google?.accounts?.oauth2;
}

export function isGoogleGsiReady(): boolean {
  return Boolean(getGoogleNamespace());
}

/**
 * Load Google Identity Services client script once (async) so clicking "Continue with Google"
 * can trigger the OAuth popup synchronously without triggering browser popup blockers.
 */
export function preloadGoogleGsi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (isGoogleGsiReady()) {
    return Promise.resolve();
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (isGoogleGsiReady()) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gsiLoadPromise = null;
          reject(new Error('Failed to load Google Sign-In script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Failed to load Google Sign-In script.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export function requestGoogleAccessTokenPopup(
  clientId: string,
  onSuccess: (accessToken: string) => void,
  onError: (message: string) => void
): void {
  const oauth2 = getGoogleNamespace();
  if (!oauth2) {
    onError('Google Sign-In library is still loading. Please try again in a moment.');
    return;
  }

  const client = oauth2.initTokenClient({
    client_id: clientId,
    scope: 'openid email profile',
    prompt: 'select_account',
    callback: (response) => {
      if (response.error) {
        onError(response.error_description || 'Google Sign-In was cancelled or failed.');
        return;
      }
      if (!response.access_token) {
        onError('Google did not return a sign-in token.');
        return;
      }
      onSuccess(response.access_token);
    },
    error_callback: (err) => {
      if (err?.type === 'popup_closed') {
        onError('Google Sign-In popup was closed before completing login.');
      } else if (err?.type === 'popup_failed_to_open') {
        onError('Popup blocked by browser. Please allow popups for this site and try again.');
      } else {
        onError(err?.message || 'Unable to open Google Sign-In popup.');
      }
    },
  });

  client.requestAccessToken({ prompt: 'select_account' });
}
