"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../ui/Icon";
import AuthLayout from "./AuthLayout";
import GoogleSignInButton from "./GoogleSignInButton";
import { apiRequest } from "../../services/api";
import useTheme from "../../hooks/useTheme";

function dashboardPath(role) {
  return `/${role}/dashboard`;
}

function PasswordControl({
  id,
  name,
  autoComplete,
  placeholder,
  minLength,
  visible,
  onToggle,
}) {
  return (
    <div className="auth-password-wrap">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        minLength={minLength}
        maxLength={128}
        required
      />
      <button
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="auth-password-toggle"
        onClick={onToggle}
        type="button"
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={18} />
      </button>
    </div>
  );
}

export default function AuthForm({ mode }) {
  const router = useRouter();
  const { theme } = useTheme();
  const isRegister = mode === "register";
  const authFormRef = useRef(null);
  const [role, setRole] = useState("passenger");
  const [error, setError] = useState("");
  const [googleError, setGoogleError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (isRegister && values.password !== values.confirm_password) {
      setError("Passwords do not match. Please check both password fields.");
      setSubmitting(false);
      return;
    }
    delete values.confirm_password;

    try {
      const { user } = await apiRequest(
        `/api/v1/auth/${isRegister ? "register" : "login"}`,
        {
          method: "POST",
          body: JSON.stringify(
            isRegister
              ? { ...values, role: role === "operator" ? "operator" : "passenger" }
              : values,
          ),
        },
      );
      router.push(dashboardPath(user.role));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to continue.");
    } finally {
      setSubmitting(false);
    }
  }

  const handleGoogleCredential = useCallback(async (response) => {
    setGoogleError("");
    if (!response?.credential) {
      setGoogleError("Google did not return a sign-in credential. Please try again.");
      return;
    }

    const payload = { credential: response.credential, flow: isRegister ? "register" : "login" };
    if (isRegister) {
      payload.role = role === "operator" ? "operator" : "passenger";
      if (role === "operator") {
        const values = new FormData(authFormRef.current);
        payload.operator_name = values.get("operator_name")?.toString().trim() || "";
        payload.license_number = values.get("license_number")?.toString().trim() || "";
        if (!payload.operator_name || !payload.license_number) {
          setGoogleError("Enter the operator name and license number before continuing with Google.");
          authFormRef.current.elements.namedItem(
            payload.operator_name ? "license_number" : "operator_name",
          ).focus();
          return;
        }
      }
    }

    setGoogleSubmitting(true);
    try {
      const { user } = await apiRequest("/api/v1/auth/google", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      router.push(dashboardPath(user.role));
    } catch (requestError) {
      setGoogleError(
        requestError?.status === 404
          ? "Google sign-in is not ready on the server. Configure the documented Google credential verification endpoint first."
          : requestError instanceof Error
            ? requestError.message
            : "Google sign-in could not be completed.",
      );
    } finally {
      setGoogleSubmitting(false);
    }
  }, [isRegister, role, router]);

  return (
    <AuthLayout
      topPrompt={isRegister ? "Already have an account?" : "New to SafiriSmart?"}
      topLinkHref={isRegister ? "/login" : "/register"}
      topLinkText={isRegister ? "Sign in" : "Create account"}
    >
      <div className="auth-card-heading">
        <span className="auth-eyebrow"><span />SECURE ACCOUNT ACCESS</span>
        <h1 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p>
          {isRegister
            ? "Join SafiriSmart to plan journeys and stay up to date."
            : "Sign in to continue to your SafiriSmart workspace."}
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} ref={authFormRef}>
        <div className="auth-fields">
          {isRegister && (
            <>
              <div className="field auth-field auth-field-wide">
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  name="name"
                  autoComplete="name"
                  maxLength={120}
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div className="field auth-field auth-field-wide">
                <label htmlFor="auth-role">Account type</label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value === "operator" ? "operator" : "passenger");
                  }}
                >
                  <option value="passenger">Passenger</option>
                  <option value="operator">Transport Operator</option>
                  <option value="admin" disabled>Admin — invitation only</option>
                </select>
                <p className="auth-field-note">
                  Admin accounts are created through an authorized administrator, not public sign-up.
                </p>
              </div>
              {role === "operator" && (
                <>
                  <div className="field auth-field">
                    <label htmlFor="operator-name">Operator / Sacco name</label>
                    <input
                      id="operator-name"
                      name="operator_name"
                      autoComplete="organization"
                      maxLength={160}
                      placeholder="Organization name"
                      required
                    />
                  </div>
                  <div className="field auth-field">
                    <label htmlFor="license-number">License number</label>
                    <input
                      id="license-number"
                      name="license_number"
                      maxLength={80}
                      placeholder="Enter license number"
                      required
                    />
                  </div>
                </>
              )}
            </>
          )}
          <div className="field auth-field auth-field-wide">
            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="field auth-field auth-field-wide">
            <div className="auth-password-label">
              <label htmlFor="auth-password">Password</label>
              {!isRegister && <Link className="auth-forgot-link" href="/forgot-password">Forgot password?</Link>}
            </div>
            <PasswordControl
              id="auth-password"
              name="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder={isRegister ? "At least 12 characters" : "Enter your password"}
              minLength={isRegister ? 12 : undefined}
              visible={passwordVisible}
              onToggle={() => setPasswordVisible((visible) => !visible)}
            />
            {isRegister && <p className="auth-field-note">Use at least 12 characters.</p>}
          </div>
          {isRegister && (
            <div className="field auth-field auth-field-wide">
              <label htmlFor="auth-confirm-password">Confirm password</label>
              <PasswordControl
                id="auth-confirm-password"
                name="confirm_password"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                minLength={12}
                visible={confirmPasswordVisible}
                onToggle={() => setConfirmPasswordVisible((visible) => !visible)}
              />
            </div>
          )}
        </div>

        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          <span>{submitting ? "Please wait…" : isRegister ? "Create account" : "Sign in"}</span>
          {!submitting && <Icon name="arrowRight" size={18} />}
        </button>
      </form>

      <div className="auth-divider"><span>OR</span></div>
      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        theme={theme}
        busy={googleSubmitting}
      />
      {googleError && <p className="auth-error" role="alert">{googleError}</p>}

      <p className="auth-switch">
        {isRegister ? "Already registered?" : "Don't have an account?"}{" "}
        <Link href={isRegister ? "/login" : "/register"}>
          {isRegister ? "Sign in" : "Create your account"}
        </Link>
      </p>
      <p className="auth-secure-note">
        <Icon name="shield" size={15} />
        Your account is protected with secure sign-in.
      </p>
    </AuthLayout>
  );
}
