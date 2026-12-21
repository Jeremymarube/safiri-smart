"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../ui/Icon";
import AuthLayout from "./AuthLayout";
import { apiRequest } from "../../services/api";

const PASSWORD_RESET_ENABLED = process.env.NEXT_PUBLIC_PASSWORD_RESET_ENABLED === "true";

function PasswordInput({ id, name, label, value, onChange, visible, onToggle, autoComplete }) {
  return (
    <div className="field auth-field auth-field-wide">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password-wrap">
        <input
          autoComplete={autoComplete}
          id={id}
          maxLength={128}
          minLength={12}
          name={name}
          onChange={onChange}
          required
          type={visible ? "text" : "password"}
          value={value}
        />
        <button
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="auth-password-toggle"
          onClick={onToggle}
          type="button"
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={18} />
        </button>
      </div>
    </div>
  );
}

function resetErrorMessage(error, action) {
  if (error?.status === 404) {
    return "Password reset is not configured on the server yet. Contact SafiriSmart support for help.";
  }
  return error instanceof Error ? error.message : `The ${action} could not be completed.`;
}

export default function PasswordResetForm({ mode, token = "" }) {
  const router = useRouter();
  const isRequest = mode === "request";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function requestReset(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiRequest("/api/v1/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setSuccess(true);
    } catch (requestError) {
      setError(resetErrorMessage(requestError, "reset request"));
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmReset(event) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please check both password fields.");
      return;
    }
    if (!token) {
      setError("This reset link is invalid or expired. Request a new reset link.");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("/api/v1/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setSuccess(true);
      window.history.replaceState(null, "", "/reset-password");
    } catch (requestError) {
      setError(resetErrorMessage(requestError, "password reset"));
    } finally {
      setSubmitting(false);
    }
  }

  const topLinkHref = isRequest ? "/login" : "/forgot-password";
  const topLinkText = isRequest ? "Sign in" : "Request a new link";

  return (
    <AuthLayout
      topPrompt={isRequest ? "Remembered your password?" : "Reset link expired?"}
      topLinkHref={topLinkHref}
      topLinkText={topLinkText}
    >
      <div className="auth-card-heading">
        <span className="auth-eyebrow"><span />ACCOUNT RECOVERY</span>
        <h1 id="auth-title">
          {success
            ? isRequest ? "Check your inbox" : "Password updated"
            : isRequest ? "Reset your password" : "Choose a new password"}
        </h1>
        <p>
          {success
            ? isRequest
              ? "If an account exists for that email, a reset link will be sent."
              : "Your password has been changed. Sign in with your new password."
            : isRequest
              ? "Enter the email address associated with your SafiriSmart account."
              : "Set a new password to regain access to your account."}
        </p>
      </div>

      {success ? (
        <div className="auth-success" role="status">
          <Icon name="check" size={18} />
          <span>
            {isRequest
              ? "Check your email for next steps. If it does not arrive, contact SafiriSmart support."
              : "Password reset completed successfully."}
          </span>
        </div>
      ) : isRequest ? (
        <form className="auth-form" onSubmit={requestReset}>
          <div className="auth-fields">
            <div className="field auth-field auth-field-wide">
              <label htmlFor="reset-email">Email address</label>
              <input
                autoComplete="email"
                id="reset-email"
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </div>
          </div>
          {!PASSWORD_RESET_ENABLED && (
            <p className="auth-config-note" role="note">
              Password reset email delivery is not configured for this service yet.
            </p>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={submitting || !PASSWORD_RESET_ENABLED}>
            <span>{submitting ? "Sending…" : "Send reset link"}</span>
            {!submitting && <Icon name="arrowRight" size={18} />}
          </button>
        </form>
      ) : token ? (
        <form className="auth-form" onSubmit={confirmReset}>
          <div className="auth-fields">
            <PasswordInput
              id="new-password"
              name="password"
              label="New password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              visible={passwordVisible}
              onToggle={() => setPasswordVisible((visible) => !visible)}
            />
            <PasswordInput
              id="confirm-new-password"
              name="confirm_password"
              label="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              visible={confirmPasswordVisible}
              onToggle={() => setConfirmPasswordVisible((visible) => !visible)}
            />
          </div>
          <p className="auth-field-note">Use at least 12 characters.</p>
          {!PASSWORD_RESET_ENABLED && (
            <p className="auth-config-note" role="note">
              Password reset is not enabled on the server yet. Contact SafiriSmart support.
            </p>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={submitting || !PASSWORD_RESET_ENABLED}>
            <span>{submitting ? "Updating…" : "Update password"}</span>
            {!submitting && <Icon name="arrowRight" size={18} />}
          </button>
        </form>
      ) : (
        <div className="auth-config-note" role="alert">
          This reset link is missing its token. Request a new link to continue.
        </div>
      )}

      <p className="auth-switch">
        <Link href="/login">Return to sign in</Link>
      </p>
      <p className="auth-secure-note">
        <Icon name="shield" size={15} />
        Reset links should be single-use and expire automatically.
      </p>
    </AuthLayout>
  );
}
