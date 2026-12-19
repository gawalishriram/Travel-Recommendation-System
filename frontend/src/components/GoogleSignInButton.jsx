import { useEffect, useRef, useState } from 'react';
import { authService } from '../services/authService';

let gsiScriptPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window !== 'undefined' && window.google?.accounts?.id) {
    return Promise.resolve(true);
  }
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}

export default function GoogleSignInButton({
  onSuccess,
  onError,
  disabled = false,
  text = 'continue_with',
}) {
  const buttonRef = useRef(null);
  const [clientId, setClientId] = useState(
    (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
  );
  const [sdkReady, setSdkReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!clientId) {
      authService
        .getGoogleConfig()
        .then((cfg) => {
          if (active && cfg?.enabled && cfg?.clientId) {
            setClientId(cfg.clientId);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;
    let active = true;

    loadGoogleIdentityScript().then((loaded) => {
      if (!active || !loaded || !window.google?.accounts?.id || !buttonRef.current) {
        return;
      }

      window.google.accounts.id.initialize({
        client_id: clientId,
        auto_select: false,
        callback: async (response) => {
          if (!response?.credential) {
            if (onError) onError('Google did not return an identity credential.');
            return;
          }
          setLoading(true);
          try {
            const authData = await authService.googleLogin(response.credential);
            if (onSuccess) onSuccess(authData);
          } catch (err) {
            if (onError) onError(err?.message || 'Google sign-in verification failed.');
          } finally {
            setLoading(false);
          }
        },
      });

      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text,
        width: Math.max(220, Math.min(360, buttonRef.current.offsetWidth || 260)),
      });
      setSdkReady(true);
    });

    return () => {
      active = false;
    };
  }, [clientId, text, onSuccess, onError]);

  const handleFallbackClick = () => {
    if (!clientId) {
      if (onError) {
        onError(
          'Google Sign-In is ready once GOOGLE_CLIENT_ID (and VITE_GOOGLE_CLIENT_ID) is configured in environment variables.'
        );
      }
      return;
    }
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else if (onError) {
      onError('Unable to load Google Identity Services. Check your internet connection.');
    }
  };

  return (
    <div className="w-100">
      {loading && (
        <div className="text-center small text-primary fw-semibold mb-2">
          <i className="fa-solid fa-spinner fa-spin me-1" /> Verifying Google account...
        </div>
      )}
      <div
        ref={buttonRef}
        className={`d-flex justify-content-center mw-100 overflow-hidden ${sdkReady ? '' : 'd-none'}`}
      />
      {!sdkReady && (
        <button
          type="button"
          className="btn btn-outline-secondary w-100 rounded-pill py-2 fw-semibold d-flex align-items-center justify-content-center gap-2"
          onClick={handleFallbackClick}
          disabled={disabled || loading}
        >
          <i className="fa-brands fa-google text-danger" />
          <span>Continue with Google</span>
        </button>
      )}
    </div>
  );
}
