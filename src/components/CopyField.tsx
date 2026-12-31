"use client";

import { useState } from "react";

interface CopyFieldProps {
  label: string;
  value: string;
  copyValue?: string;
  buttonLabel: string;
}

export function CopyField({ label, value, copyValue, buttonLabel }: CopyFieldProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText((copyValue ?? value).trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Text remains selectable when clipboard permissions are unavailable.
    }
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="code-row">
        <code className="box">{value}</code>
        <button className="copy-btn" type="button" onClick={handleCopy}>
          {copied ? "Copied" : buttonLabel}
        </button>
      </div>
    </div>
  );
}
