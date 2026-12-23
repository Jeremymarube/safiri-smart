"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { apiFileUrl, apiRequest } from "../../services/api";
import { markFormClean } from "../navigation/BackButton";

const MAX_AVATAR_BYTES = 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ProfileSettings({ user, onUpdated }) {
  const pictureInputRef = useRef(null);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const avatarUrl = user.has_avatar
    ? `${apiFileUrl("/api/v1/auth/me/avatar")}?v=${encodeURIComponent(user.avatar_updated_at || "current")}`
    : "";

  function choosePicture(event) {
    const file = event.target.files?.[0];
    setError("");
    setMessage("");
    if (!file) return;
    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Profile pictures must be no larger than 1 MB.");
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function uploadPicture() {
    if (!selectedFile) return;
    setError("");
    setMessage("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("avatar", selectedFile);
      const response = await apiRequest("/api/v1/auth/me/avatar", {
        method: "POST",
        body: form,
      });
      onUpdated(response.user);
      setSelectedFile(null);
      setPreviewUrl("");
      if (pictureInputRef.current) pictureInputRef.current.value = "";
      setMessage("Your profile picture has been updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Your profile picture could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function removePicture() {
    setError("");
    setMessage("");
    setUploading(true);
    try {
      const updatedUser = await apiRequest("/api/v1/auth/me/avatar", { method: "DELETE" });
      onUpdated({ ...user, ...updatedUser, has_avatar: false, avatar_updated_at: null });
      setSelectedFile(null);
      setPreviewUrl("");
      setMessage("Your profile picture has been removed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Your profile picture could not be removed.");
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setMessage("");
    const payload = {};
    if (name.trim() !== user.name) payload.name = name.trim();
    if (email.trim() !== user.email) {
      payload.email = email.trim();
      payload.current_password = currentPassword;
    }
    if (!Object.keys(payload).length) {
      setMessage("Your personal information is already up to date.");
      return;
    }
    setSaving(true);
    try {
      const response = await apiRequest("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      onUpdated(response.user);
      setName(response.user.name);
      setEmail(response.user.email);
      setCurrentPassword("");
      markFormClean(form);
      setMessage("Your personal information has been updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Your profile could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="profile-settings-stack">
      <section className="dash-card detail-card" aria-labelledby="profile-picture-title">
        <div className="account-section-heading">
          <div>
            <h2 id="profile-picture-title">Profile picture</h2>
            <p>Choose a clear JPEG, PNG, or WebP image up to 1 MB.</p>
          </div>
        </div>
        <div className="profile-picture-editor">
          <div className="profile-picture-preview">
            {(previewUrl || avatarUrl) ? (
              <Image
                alt="Profile preview"
                className="profile-picture-image"
                crossOrigin="use-credentials"
                fill
                sizes="104px"
                src={previewUrl || avatarUrl}
                unoptimized
              />
            ) : (
              <span aria-hidden="true">{user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
            )}
          </div>
          <div className="profile-picture-actions">
            <label className="account-secondary-button profile-file-button">
              {selectedFile ? "Choose another" : user.has_avatar ? "Change picture" : "Choose picture"}
              <input accept="image/jpeg,image/png,image/webp" onChange={choosePicture} ref={pictureInputRef} type="file" />
            </label>
            {selectedFile && (
              <button className="dash-primary-button" disabled={uploading} onClick={uploadPicture} type="button">
                {uploading ? "Uploading…" : "Upload picture"}
              </button>
            )}
            {user.has_avatar && !selectedFile && (
              <button className="account-secondary-button" disabled={uploading} onClick={removePicture} type="button">
                {uploading ? "Removing…" : "Remove picture"}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="dash-card detail-card" aria-labelledby="personal-information-title">
        <div className="account-section-heading">
          <div>
            <h2 id="personal-information-title">Personal information</h2>
            <p>Keep your name and email address up to date.</p>
          </div>
        </div>
        <form className="dash-form" onSubmit={saveProfile}>
          <label className="dash-form-field">
            <span>Full name</span>
            <input autoComplete="name" maxLength={120} onChange={(event) => setName(event.target.value)} required value={name} />
          </label>
          <label className="dash-form-field">
            <span>Email address</span>
            <input autoComplete="email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
          </label>
          {email.trim() !== user.email && (
            <label className="dash-form-field dash-form-field-wide">
              <span>Current password (required to change email)</span>
              <input
                autoComplete="current-password"
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
                type="password"
                value={currentPassword}
              />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-hint" role="status">{message}</p>}
          <div className="settings-inline-actions">
            <button className="dash-primary-button" disabled={saving} type="submit">
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
