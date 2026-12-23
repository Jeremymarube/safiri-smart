"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const FORM_SAVED_EVENT = "safiri:form-saved";
const TRACKED_CONTROL_SELECTOR = [
  "form input:not([type='button']):not([type='submit']):not([type='reset']):not([type='hidden'])",
  "form select",
  "form textarea",
  "input[type='file']",
].join(", ");

function isTrackableControl(control) {
  return !control.disabled;
}

function controlSnapshot(control) {
  if (control instanceof HTMLInputElement) {
    if (control.type === "checkbox" || control.type === "radio") {
      return JSON.stringify([control.type, control.value, control.checked]);
    }
    if (control.type === "file") {
      return JSON.stringify(Array.from(control.files || [], (file) => [
        file.name,
        file.size,
        file.lastModified,
      ]));
    }
    return control.value;
  }
  if (control instanceof HTMLSelectElement && control.multiple) {
    return JSON.stringify(Array.from(control.selectedOptions, (option) => option.value));
  }
  return control.value;
}

export function markFormClean(form) {
  if (typeof window === "undefined" || !form) return;
  window.dispatchEvent(new CustomEvent(FORM_SAVED_EVENT, { detail: form }));
}

export default function BackButton({ fallbackHref = "/" }) {
  const router = useRouter();
  const pathname = usePathname();
  const baselines = useRef(new WeakMap());

  useEffect(() => {
    const controlBaselines = new WeakMap();
    baselines.current = controlBaselines;

    function captureControls(root, overwrite = false) {
      const controls = [];
      if (typeof root.matches === "function" && root.matches(TRACKED_CONTROL_SELECTOR)) {
        controls.push(root);
      }
      if (typeof root.querySelectorAll === "function") {
        controls.push(...root.querySelectorAll(TRACKED_CONTROL_SELECTOR));
      }
      for (const control of controls) {
        if (isTrackableControl(control) && (overwrite || !controlBaselines.has(control))) {
          controlBaselines.set(control, controlSnapshot(control));
        }
      }
    }

    captureControls(document);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) captureControls(node);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    function handleFormSaved(event) {
      const form = event.detail;
      if (form?.isConnected) {
        window.requestAnimationFrame(() => captureControls(form, true));
      }
    }
    window.addEventListener(FORM_SAVED_EVENT, handleFormSaved);

    return () => {
      observer.disconnect();
      window.removeEventListener(FORM_SAVED_EVENT, handleFormSaved);
    };
  }, [pathname]);

  function hasUnsavedChanges() {
    const controls = document.querySelectorAll(TRACKED_CONTROL_SELECTOR);
    return Array.from(controls).some((control) => {
      if (!isTrackableControl(control)) return false;
      const currentValue = controlSnapshot(control);
      if (!baselines.current.has(control)) {
        baselines.current.set(control, currentValue);
        return false;
      }
      return baselines.current.get(control) !== currentValue;
    });
  }

  function handleBack() {
    if (hasUnsavedChanges() && !window.confirm("You have unsaved changes. Leave this page and discard them?")) {
      return;
    }
    if (window.history.length > 1) {
      router.back();
    } else {
      router.replace(fallbackHref);
    }
  }

  return (
    <button aria-label="Go back" className="btn btn-secondary app-back-button" onClick={handleBack} type="button">
      <span aria-hidden="true">←</span>
      <span className="back-button-label">Back</span>
    </button>
  );
}
