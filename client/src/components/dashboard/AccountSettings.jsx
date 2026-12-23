"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../services/api";
import { markFormClean } from "../navigation/BackButton";

const PREFERENCE_LABELS = [
  ["travel_alerts", "Travel alerts", "Important updates that may affect your usual routes."],
  ["service_updates", "Service updates", "Changes to route and transport information."],
  ["product_updates", "SafiriSmart news", "Occasional news about features and improvements."],
];

export default function AccountSettings({ user, onUpdated }) {
  const router = useRouter();
  const [preferences, setPreferences] = useState({
    travel_alerts: true,
    service_updates: true,
    product_updates: false,
    ...user.preferences,
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [accountAction, setAccountAction] = useState("");
  const dialogRef = useRef(null);
  const [actionPassword, setActionPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (!accountAction) return undefined;
    if (!actionBusy) dialogRef.current?.querySelector("input")?.focus();
    function handleDialogKeydown(event) {
      if (event.key === "Escape" && !actionBusy) {
        setAccountAction("");
        setActionPassword("");
        setConfirmation("");
        setActionError("");
      }
    }
    document.addEventListener("keydown", handleDialogKeydown);
    return () => document.removeEventListener("keydown", handleDialogKeydown);
  }, [accountAction, actionBusy]);

  async function savePreferences(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPreferencesError("");
    setPreferencesMessage("");
    setSavingPreferences(true);
    try {
      const response = await apiRequest("/api/v1/auth/me/preferences", {
        method: "PATCH",
        body: JSON.stringify(preferences),
      });
      setPreferences(response.preferences);
      onUpdated({ ...user, preferences: response.preferences });
      markFormClean(form);
      setPreferencesMessage("Your notification preferences have been saved.");
    } catch (requestError) {
      setPreferencesError(requestError instanceof Error ? requestError.message : "Preferences could not be saved.");
    } finally {
      setSavingPreferences(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const response = await apiRequest("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          current_password: currentPassword,
          password: newPassword,
        }),
      });
      onUpdated(response.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Your password has been updated.");
    } catch (requestError) {
      setPasswordError(requestError instanceof Error ? requestError.message : "Your password could not be updated.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function submitAccountAction(event) {
    event.preventDefault();
    setActionError("");
    if (confirmation !== (accountAction === "delete" ? "DELETE" : "DEACTIVATE")) {
      setActionError(`Type ${accountAction === "delete" ? "DELETE" : "DEACTIVATE"} exactly to confirm.`);
      return;
    }
    setActionBusy(true);
    try {
      await apiRequest(`/api/v1/auth/me/${accountAction}`, {
        method: "POST",
        body: JSON.stringify({
          current_password: actionPassword,
          confirmation,
        }),
      });
      router.replace(`/login?account=${accountAction === "delete" ? "deleted" : "deactivated"}`);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : "The account action could not be completed.");
      setActionBusy(false);
    }
  }

  function closeActionDialog() {
    if (actionBusy) return;
    setAccountAction("");
    setActionPassword("");
    setConfirmation("");
    setActionError("");
  }

  return (
    <div className="account-settings-stack">
      <section className="dash-card detail-card" aria-labelledby="notification-settings-title">
        <div className="account-section-heading">
          <div>
            <h2 id="notification-settings-title">Notifications</h2>
            <p>Choose the updates you want SafiriSmart to associate with your account.</p>
          </div>
        </div>
        <form onSubmit={savePreferences}>
          <div className="preference-list">
            {PREFERENCE_LABELS.map(([key, label, description]) => (
              <label className="preference-row" key={key}>
                <span><strong>{label}</strong><small>{description}</small></span>
                <input
                  checked={Boolean(preferences[key])}
                  onChange={(event) => setPreferences((current) => ({
                    ...current,
                    [key]: event.target.checked,
                  }))}
                  type="checkbox"
                />
              </label>
            ))}
          </div>
          <p className="settings-disclosure">
            These choices are saved to your account. SafiriSmart does not currently send notification emails.
          </p>
          {preferencesError && <p className="form-error" role="alert">{preferencesError}</p>}
          {preferencesMessage && <p className="form-hint" role="status">{preferencesMessage}</p>}
          <button className="dash-primary-button settings-save-button" disabled={savingPreferences} type="submit">
            {savingPreferences ? "Saving…" : "Save preferences"}
          </button>
        </form>
      </section>

      <section className="dash-card detail-card" aria-labelledby="security-settings-title">
        <div className="account-section-heading">
          <div>
            <h2 id="security-settings-title">Security</h2>
            <p>Use a strong, unique password to help protect your account.</p>
          </div>
        </div>
        <form className="dash-form" onSubmit={changePassword}>
          <label className="dash-form-field dash-form-field-wide">
            <span>Current password</span>
            <input
              autoComplete="current-password"
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              type="password"
              value={currentPassword}
            />
          </label>
          <label className="dash-form-field">
            <span>New password</span>
            <input
              autoComplete="new-password"
              minLength={12}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              type="password"
              value={newPassword}
            />
          </label>
          <label className="dash-form-field">
            <span>Confirm new password</span>
            <input
              autoComplete="new-password"
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>
          <div className="settings-inline-actions">
            <button className="dash-primary-button" disabled={savingPassword} type="submit">
              {savingPassword ? "Updating…" : "Change password"}
            </button>
          </div>
        </form>
        {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
        {passwordMessage && <p className="form-hint" role="status">{passwordMessage}</p>}
      </section>

      <section className="dash-card detail-card account-danger-zone" aria-labelledby="account-actions-title">
        <h2 id="account-actions-title">Account actions</h2>
        <p>Review how SafiriSmart handles your information in our <Link href="/privacy-policy">Privacy Policy</Link>.</p>
        <div className="account-action-row">
          <div><strong>Deactivate account</strong><span>Temporarily disable sign-in. Your account data will be retained.</span></div>
          <button className="account-danger-button" onClick={() => setAccountAction("deactivate")} type="button">Deactivate</button>
        </div>
        <div className="account-action-row">
          <div><strong>Delete account</strong><span>Permanently delete your account and associated saved data. This cannot be undone.</span></div>
          <button className="account-danger-button" onClick={() => setAccountAction("delete")} type="button">Delete account</button>
        </div>
      </section>

      {accountAction && (
        <div className="account-dialog-backdrop">
          <section
            aria-labelledby="account-dialog-title"
            aria-modal="true"
            className="account-dialog"
            ref={dialogRef}
            role="dialog"
          >
            <button aria-label="Close confirmation" className="account-dialog-close" onClick={closeActionDialog} type="button">×</button>
            <span className="account-dialog-kicker">Please read carefully</span>
            <h2 id="account-dialog-title">
              {accountAction === "delete" ? "Delete your account?" : "Deactivate your account?"}
            </h2>
            <p>
              {accountAction === "delete"
                ? "This permanently removes your sign-in and account data. Your saved routes, journeys, and searches will be deleted. Submitted community reports may remain without an account link. This action cannot be undone."
                : "You will be signed out immediately and cannot sign in again unless SafiriSmart support restores your account. Your account information will remain stored while it is deactivated."}
            </p>
            <form className="account-dialog-form" onSubmit={submitAccountAction}>
              <label className="dash-form-field">
                <span>Confirm with your current password</span>
                <input
                  autoComplete="current-password"
                  onChange={(event) => setActionPassword(event.target.value)}
                  required
                  type="password"
                  value={actionPassword}
                />
              </label>
              <label className="dash-form-field">
                <span>Type {accountAction === "delete" ? "DELETE" : "DEACTIVATE"} to continue</span>
                <input
                  autoComplete="off"
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                  value={confirmation}
                />
              </label>
              {actionError && <p className="form-error" role="alert">{actionError}</p>}
              <div className="account-dialog-actions">
                <button className="account-secondary-button" disabled={actionBusy} onClick={closeActionDialog} type="button">Cancel</button>
                <button className="account-danger-button" disabled={actionBusy} type="submit">
                  {actionBusy ? "Processing…" : accountAction === "delete" ? "Delete permanently" : "Deactivate account"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
