"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_AUTH_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="google-mark" viewBox="0 0 48 48">
      <path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15.3Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
    </svg>
  );
}

export default function GoogleSignInButton({ onCredential, theme, busy = false }) {
  const buttonRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const [scriptReady, setScriptReady] = useState(false);
  const [providerError, setProviderError] = useState("");
  const configured = Boolean(GOOGLE_CLIENT_ID && GOOGLE_AUTH_ENABLED);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!configured || !scriptReady || !buttonRef.current) return undefined;
    const button = buttonRef.current;
    const identity = window.google?.accounts?.id;
    if (!identity) return undefined;

    button.replaceChildren();
    identity.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => callbackRef.current(response),
      auto_select: false,
    });
    identity.renderButton(buttonRef.current, {
      theme: theme === "dark" ? "filled_black" : "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "left",
      width: Math.min(400, Math.floor(button.getBoundingClientRect().width)),
    });
    return () => button.replaceChildren();
  }, [configured, scriptReady, theme]);

  return (
    <div className="auth-google-area">
      {configured && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onReady={() => {
            if (!window.google?.accounts?.id) {
              setProviderError("Google sign-in could not be initialized. Please try again later.");
              return;
            }
            setProviderError("");
            setScriptReady(true);
          }}
          onError={() => setProviderError("Google sign-in could not load. Check your connection and try again.")}
        />
      )}
      {configured ? (
        <div
          aria-busy={busy || !scriptReady}
          aria-label="Continue with Google"
          className={`auth-google-mount${busy ? " is-busy" : ""}`}
          ref={buttonRef}
        >
          {!scriptReady && !providerError && <span className="auth-provider-status" role="status">Loading Google sign-in…</span>}
        </div>
      ) : (
        <button className="auth-google-button" type="button" disabled>
          <GoogleMark />
          <span>Continue with Google</span>
        </button>
      )}
      {!configured && (
        <p className="auth-provider-note">
          Google sign-in is unavailable until Google OAuth and the server verification endpoint are configured.
        </p>
      )}
      {providerError && <p className="auth-error" role="alert">{providerError}</p>}
    </div>
  );
}
