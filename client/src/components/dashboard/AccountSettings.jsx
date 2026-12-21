"use client";

import { useState } from "react";
import { apiRequest } from "../../services/api";

export default function AccountSettings({ user, onUpdated }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState(user.email);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (newPassword && newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    const values = new FormData(event.currentTarget);
    const payload = {};
    const name = values.get("name").trim();
    const email = values.get("email").trim();
    if (name !== user.name) payload.name = name;
    if (email !== user.email) payload.email = email;
    if (newPassword) payload.password = newPassword;
    if (payload.email || payload.password) payload.current_password = currentPassword;
    if (!Object.keys(payload).length) {
      setMessage("Your account details are already up to date.");
      return;
    }

    setSaving(true);
    try {
      const response = await apiRequest("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      onUpdated(response.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Your account details have been updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Account details could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dash-card detail-card" aria-labelledby="account-settings-title">
      <h2 id="account-settings-title">Personal account settings</h2>
      <p>Changes to your email address or password require your current password.</p>
      <form className="dash-form" onSubmit={handleSubmit}>
        <label className="dash-form-field">
          <span>Full name</span>
          <input name="name" autoComplete="name" defaultValue={user.name} maxLength={120} required />
        </label>
        <label className="dash-form-field">
          <span>Email address</span>
          <input name="email" type="email" autoComplete="email" onChange={(event) => setEmail(event.target.value)} value={email} maxLength={254} required />
        </label>
        <label className="dash-form-field">
          <span>Current password</span>
          <input
            autoComplete="current-password"
            onChange={(event) => setCurrentPassword(event.target.value)}
            required={Boolean(newPassword || email !== user.email)}
            type="password"
            value={currentPassword}
          />
        </label>
        <label className="dash-form-field">
          <span>New password (optional)</span>
          <input
            autoComplete="new-password"
            minLength={12}
            onChange={(event) => setNewPassword(event.target.value)}
            type="password"
            value={newPassword}
          />
        </label>
        {newPassword && (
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
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-hint" role="status">{message}</p>}
        <button className="dash-primary-button" disabled={saving} type="submit">
          {saving ? "Saving…" : "Save account changes"}
        </button>
      </form>
    </section>
  );
}
