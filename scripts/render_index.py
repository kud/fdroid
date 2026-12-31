#!/usr/bin/env python3
"""Render the Beans on Toast F-Droid repository landing page from index-v2.json."""

from __future__ import annotations

import argparse
import html
import io
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import segno


def pick_localized(value: Any, default: str = "") -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        for lang in ("en-US", "en", "fr-FR", "fr"):
            if lang in value and value[lang]:
                return str(value[lang])
        for v in value.values():
            if v:
                return str(v)
    return default


def pick_icon_path(meta: dict[str, Any]) -> str | None:
    icon = meta.get("icon")
    if isinstance(icon, dict):
        for lang in ("en-US", "en", "fr-FR", "fr"):
            entry = icon.get(lang)
            if isinstance(entry, dict) and entry.get("name"):
                return "repo/" + str(entry["name"]).lstrip("/")
        for entry in icon.values():
            if isinstance(entry, dict) and entry.get("name"):
                return "repo/" + str(entry["name"]).lstrip("/")
    return None


def format_fingerprint(fp: str) -> str:
    clean = fp.replace(":", "").replace(" ", "").upper()
    return " ".join(clean[i : i + 4] for i in range(0, len(clean), 4))


def format_size(num_bytes: int | None) -> str:
    if not num_bytes:
        return ""
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.0f} KB"
    return f"{num_bytes / (1024 * 1024):.1f} MB"


def make_qr_svg(payload: str) -> str:
    qr = segno.make(payload, error="m")
    buf = io.BytesIO()
    qr.save(buf, kind="svg", xmldecl=False, scale=5, border=2, dark="#2b1d14", light="#fffdf7")
    svg = buf.getvalue().decode("utf-8").strip()
    svg = svg.replace(
        "<svg ",
        '<svg role="img" aria-label="QR code to add the Beans on Toast F-Droid repository" ',
        1,
    )
    return svg


def render_app_cards(packages: dict[str, Any]) -> str:
    cards: list[str] = []
    for app_id, pkg in sorted(packages.items()):
        meta = pkg.get("metadata", {})
        versions = pkg.get("versions", {})
        if not versions:
            continue

        latest = max(
            versions.values(),
            key=lambda v: int(v.get("manifest", {}).get("versionCode", 0)),
        )
        manifest = latest.get("manifest", {})
        file_info = latest.get("file", {})

        name = pick_localized(meta.get("name"), app_id)
        summary = pick_localized(meta.get("summary"), "")
        version_name = str(manifest.get("versionName", ""))
        license_id = str(meta.get("license", ""))
        website = str(meta.get("webSite", ""))
        source_code = str(meta.get("sourceCode", ""))
        apk_rel = "repo/" + str(file_info.get("name", "")).lstrip("/")
        size_label = format_size(file_info.get("size"))
        icon_rel = pick_icon_path(meta)

        if icon_rel:
            icon_html = (
                f'<img class="app-icon" src="{html.escape(icon_rel)}" '
                f'alt="" width="56" height="56" loading="lazy">'
            )
        else:
            icon_html = (
                f'<span class="app-icon app-icon-fallback" aria-hidden="true">'
                f"{html.escape(name[:1].upper())}</span>"
            )

        meta_bits = []
        if version_name:
            meta_bits.append(f'<span class="tag">v{html.escape(version_name)}</span>')
        if license_id:
            meta_bits.append(f'<span class="tag tag-soft">{html.escape(license_id)}</span>')
        if size_label:
            meta_bits.append(f'<span class="tag tag-soft">{html.escape(size_label)}</span>')

        links = []
        if website:
            links.append(f'<a class="app-link" href="{html.escape(website)}">Website</a>')
        if source_code:
            links.append(f'<a class="app-link" href="{html.escape(source_code)}">Source</a>')
        if file_info.get("name"):
            links.append(f'<a class="app-link app-link-apk" href="{html.escape(apk_rel)}">APK</a>')

        cards.append(
            f"""      <article class="app-card">
        <div class="app-head">
          {icon_html}
          <div class="app-title">
            <h3>{html.escape(name)}</h3>
            <p class="app-id">{html.escape(app_id)}</p>
          </div>
        </div>
        <p class="app-summary">{html.escape(summary)}</p>
        <div class="app-meta">{"".join(meta_bits)}</div>
        <div class="app-links">{"".join(links)}</div>
      </article>"""
        )

    return "\n".join(cards)


def build_html(
    *,
    repo_name: str,
    repo_description: str,
    repo_url: str,
    fingerprint: str,
    updated_iso: str,
    packages: dict[str, Any],
    dry_run: bool,
) -> str:
    clean_fp = fingerprint.replace(":", "").replace(" ", "").upper()
    spaced_fp = format_fingerprint(clean_fp)
    qr_url = f"{repo_url}?fingerprint={clean_fp}"
    fdroid_intent = f"fdroidrepos://{repo_url.removeprefix('https://').removeprefix('http://')}?fingerprint={clean_fp}"
    qr_svg = make_qr_svg(qr_url)
    app_cards = render_app_cards(packages)
    app_count = len(packages)
    count_label = "1 app" if app_count == 1 else f"{app_count} apps"
    dry_banner = (
        '<p class="notice" role="status">Preview build with a temporary signing key — not for production use.</p>'
        if dry_run
        else ""
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(repo_name)} — F-Droid repository</title>
  <meta name="description" content="{html.escape(repo_description)}">
  <link rel="icon" type="image/svg+xml" href="favicon.svg">
  <style>
    :root {{
      color-scheme: light;
      --cream: #fdf5e1;
      --counter: #fae6bb;
      --ink: #2b1d14;
      --ink-soft: #5e4a3a;
      --toast: #ffcf5c;
      --paper: #fffdf7;
      --line: #f0dcae;
      --accent: #1d3f8f;
      --sun: #f5a524;
      --serif: ui-serif, "New York", "Iowan Old Style", Charter, Georgia, serif;
      --sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }}

    *, *::before, *::after {{
      box-sizing: border-box;
    }}

    body {{
      margin: 0;
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      background: var(--cream);
      color: var(--ink);
      font-family: var(--sans);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }}

    a {{
      color: inherit;
    }}

    a:focus-visible,
    button:focus-visible {{
      outline: 3px solid var(--accent);
      outline-offset: 2px;
    }}

    .bar {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px 20px;
      max-width: 960px;
      width: 100%;
      margin: 0 auto;
      padding: 16px 20px;
    }}

    .site-header {{
      border-bottom: 2px solid var(--line);
    }}

    .brand {{
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      text-decoration: none;
    }}

    .brand-mark {{
      width: 30px;
      height: 30px;
      image-rendering: pixelated;
    }}

    .brand-name {{
      font-family: var(--serif);
      font-weight: 600;
      font-size: 1.2rem;
      letter-spacing: -0.01em;
    }}

    .sticker {{
      display: inline-block;
      padding: 3px 10px;
      background: var(--toast);
      border: 2px solid var(--ink);
      border-radius: 6px;
      box-shadow: 2px 2px 0 var(--ink);
      font-family: var(--serif);
      font-weight: 600;
      font-size: 0.9rem;
      transform: rotate(-2.5deg);
    }}

    main {{
      flex: 1;
      max-width: 960px;
      width: 100%;
      margin: 0 auto;
      padding: 28px 20px 48px;
    }}

    .notice {{
      margin: 0 0 20px;
      padding: 12px 14px;
      background: var(--counter);
      border: 2px solid var(--ink);
      border-radius: 8px;
      font-weight: 600;
    }}

    h1 {{
      margin: 0 0 10px;
      font-family: var(--serif);
      font-size: clamp(1.9rem, 4vw, 2.5rem);
      line-height: 1.15;
      letter-spacing: -0.02em;
    }}

    .lead {{
      margin: 0 0 24px;
      max-width: 62ch;
      color: var(--ink-soft);
      font-size: 1.05rem;
    }}

    .repo-card {{
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 24px;
      align-items: center;
      padding: 22px;
      background: var(--paper);
      border: 2px solid var(--ink);
      border-radius: 8px;
      box-shadow: 4px 4px 0 var(--sun);
    }}

    .repo-actions {{
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 18px;
    }}

    .btn {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 16px;
      background: var(--toast);
      color: var(--ink);
      border: 2px solid var(--ink);
      border-radius: 6px;
      box-shadow: 3px 3px 0 var(--ink);
      font-family: var(--sans);
      font-weight: 700;
      font-size: 0.95rem;
      text-decoration: none;
      cursor: pointer;
      transition: transform 80ms ease, box-shadow 80ms ease, background 120ms ease;
    }}

    .btn:hover {{
      background: var(--sun);
    }}

    .btn:active {{
      transform: translate(3px, 3px);
      box-shadow: 0 0 0 var(--ink);
    }}

    .btn-secondary {{
      background: var(--cream);
      font-weight: 600;
    }}

    .btn-secondary:hover {{
      background: var(--toast);
    }}

    .field {{
      margin-top: 14px;
    }}

    .field-label {{
      display: block;
      margin-bottom: 4px;
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--ink-soft);
    }}

    .code-row {{
      display: flex;
      flex-wrap: wrap;
      align-items: stretch;
      gap: 8px;
    }}

    code.box {{
      flex: 1 1 220px;
      display: block;
      padding: 9px 12px;
      background: var(--cream);
      border: 2px solid var(--ink);
      border-radius: 6px;
      font-family: var(--mono);
      font-size: 0.86rem;
      line-height: 1.45;
      overflow-wrap: anywhere;
      user-select: all;
    }}

    .copy-btn {{
      min-height: 40px;
      padding: 0 12px;
      background: var(--paper);
      color: var(--ink);
      border: 2px solid var(--ink);
      border-radius: 6px;
      box-shadow: 2px 2px 0 var(--ink);
      font-family: var(--sans);
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
    }}

    .copy-btn:hover {{
      background: var(--toast);
    }}

    .copy-btn:active {{
      transform: translate(2px, 2px);
      box-shadow: 0 0 0 var(--ink);
    }}

    .qr-wrap {{
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background: var(--paper);
      border: 2px solid var(--ink);
      border-radius: 8px;
      box-shadow: 2px 2px 0 var(--ink);
    }}

    .qr-wrap svg {{
      display: block;
      width: 180px;
      height: 180px;
    }}

    .qr-caption {{
      margin: 0;
      font-size: 0.8rem;
      color: var(--ink-soft);
      text-align: center;
    }}

    .hint {{
      margin: 16px 0 0;
      font-size: 0.9rem;
      color: var(--ink-soft);
    }}

    .section-head {{
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px 16px;
      margin: 40px 0 16px;
    }}

    h2 {{
      margin: 0;
      font-family: var(--serif);
      font-size: 1.45rem;
      letter-spacing: -0.01em;
    }}

    .section-count {{
      color: var(--ink-soft);
      font-size: 0.92rem;
    }}

    .apps {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
      gap: 18px;
    }}

    .app-card {{
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 18px;
      background: var(--paper);
      border: 2px solid var(--ink);
      border-radius: 8px;
      box-shadow: 3px 3px 0 var(--ink);
    }}

    .app-head {{
      display: flex;
      align-items: center;
      gap: 12px;
    }}

    .app-icon {{
      width: 52px;
      height: 52px;
      flex: 0 0 52px;
      border: 2px solid var(--ink);
      border-radius: 8px;
      background: var(--cream);
      object-fit: cover;
    }}

    .app-icon-fallback {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-family: var(--serif);
      font-weight: 700;
      font-size: 1.4rem;
      background: var(--toast);
    }}

    .app-title h3 {{
      margin: 0;
      font-family: var(--serif);
      font-size: 1.2rem;
      line-height: 1.2;
    }}

    .app-id {{
      margin: 2px 0 0;
      font-family: var(--mono);
      font-size: 0.78rem;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }}

    .app-summary {{
      margin: 0;
      flex: 1;
      font-size: 0.95rem;
      color: var(--ink);
    }}

    .app-meta {{
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }}

    .tag {{
      display: inline-block;
      padding: 2px 8px;
      background: var(--toast);
      border: 2px solid var(--ink);
      border-radius: 5px;
      font-size: 0.78rem;
      font-weight: 700;
    }}

    .tag-soft {{
      background: var(--cream);
      font-weight: 600;
    }}

    .app-links {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 4px;
    }}

    .app-link {{
      display: inline-flex;
      align-items: center;
      min-height: 36px;
      padding: 0 11px;
      background: var(--cream);
      border: 2px solid var(--ink);
      border-radius: 6px;
      box-shadow: 2px 2px 0 var(--ink);
      font-size: 0.86rem;
      font-weight: 600;
      text-decoration: none;
    }}

    .app-link:hover {{
      background: var(--toast);
    }}

    .app-link-apk {{
      background: var(--toast);
    }}

    .site-footer {{
      border-top: 2px solid var(--line);
      color: var(--ink-soft);
      font-size: 0.88rem;
    }}

    .footer-links {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
    }}

    @media (max-width: 720px) {{
      .repo-card {{
        grid-template-columns: 1fr;
      }}
      .qr-wrap {{
        justify-self: start;
      }}
    }}

    @media (prefers-reduced-motion: reduce) {{
      .btn, .copy-btn {{
        transition: none;
      }}
      .sticker {{
        transform: none;
      }}
    }}
  </style>
</head>
<body>
  <header class="site-header">
    <div class="bar">
      <a class="brand" href="https://beansontoast.app/">
        <img class="brand-mark" src="favicon.svg" alt="" width="30" height="30">
        <span class="brand-name">{html.escape(repo_name)}</span>
      </a>
      <span class="sticker">F-Droid repo</span>
    </div>
  </header>

  <main>
    {dry_banner}
    <h1>Direct F-Droid updates for Beans on Toast apps.</h1>
    <p class="lead">{html.escape(repo_description)}</p>

    <section class="repo-card" aria-label="Add this F-Droid repository">
      <div>
        <div class="repo-actions">
          <a class="btn" href="{html.escape(fdroid_intent)}">Add in F-Droid</a>
          <a class="btn btn-secondary" href="repo/index-v2.json">Inspect index-v2.json</a>
        </div>

        <div class="field">
          <span class="field-label">Repository address</span>
          <div class="code-row">
            <code class="box" id="repo-url">{html.escape(repo_url)}</code>
            <button class="copy-btn" type="button" data-copy-target="repo-url">Copy URL</button>
          </div>
        </div>

        <div class="field">
          <span class="field-label">Signing key fingerprint (SHA-256)</span>
          <div class="code-row">
            <code class="box" id="repo-fp">{html.escape(spaced_fp)}</code>
            <button class="copy-btn" type="button" data-copy-target="repo-fp">Copy fingerprint</button>
          </div>
        </div>

        <p class="hint">Works with F-Droid, Droid-ify, Neo Store, and Obtainium. Tap <strong>Add in F-Droid</strong> on Android, or scan the QR code.</p>
      </div>

      <div class="qr-wrap">
        {qr_svg}
        <p class="qr-caption">Scan in your F-Droid client</p>
      </div>
    </section>

    <section aria-labelledby="apps-heading">
      <div class="section-head">
        <h2 id="apps-heading">Available apps</h2>
        <span class="section-count">{html.escape(count_label)}</span>
      </div>
      <div class="apps">
{app_cards}
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="bar">
      <span>Updated {html.escape(updated_iso)}</span>
      <nav class="footer-links" aria-label="Repository links">
        <a href="https://beansontoast.app/">beansontoast.app</a>
        <a href="https://github.com/kud/fdroid">Repository source</a>
        <a href="repo/index-v2.json">index-v2.json</a>
      </nav>
    </div>
  </footer>

  <script>
    for (const btn of document.querySelectorAll("[data-copy-target]")) {{
      btn.addEventListener("click", async () => {{
        const target = document.getElementById(btn.dataset.copyTarget);
        if (!target || !navigator.clipboard) return;
        const original = btn.textContent;
        try {{
          await navigator.clipboard.writeText(target.textContent.trim());
          btn.textContent = "Copied";
          window.setTimeout(() => {{ btn.textContent = original; }}, 1800);
        }} catch {{
          // Leave text selectable if clipboard permission is unavailable.
        }}
      }});
    }}
  </script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--index", type=Path, required=True, help="Path to repo/index-v2.json")
    parser.add_argument("--fingerprint", required=True, help="SHA-256 fingerprint of repo signing cert")
    parser.add_argument("--out", type=Path, required=True, help="Output site directory")
    parser.add_argument("--domain", default="fdroid.beansontoast.app", help="Custom Pages domain")
    parser.add_argument("--dry-run", action="store_true", help="Mark page as ephemeral dry-run preview")
    args = parser.parse_args()

    data = json.loads(args.index.read_text(encoding="utf-8"))
    repo_meta = data.get("repo", {})
    packages = data.get("packages", {})

    repo_name = pick_localized(repo_meta.get("name"), "Beans on Toast")
    repo_description = pick_localized(
        repo_meta.get("description"),
        "Small Android apps by Beans on Toast, signed directly by the author.",
    )
    repo_url = str(repo_meta.get("address", f"https://{args.domain}/repo")).rstrip("/")

    ts_ms = repo_meta.get("timestamp")
    if isinstance(ts_ms, (int, float)) and ts_ms > 0:
        updated_dt = datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc)
    else:
        updated_dt = datetime.now(tz=timezone.utc)
    updated_iso = updated_dt.strftime("%Y-%m-%d %H:%M UTC")

    page = build_html(
        repo_name=repo_name,
        repo_description=repo_description,
        repo_url=repo_url,
        fingerprint=args.fingerprint,
        updated_iso=updated_iso,
        packages=packages,
        dry_run=args.dry_run,
    )

    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "index.html").write_text(page, encoding="utf-8")
    (args.out / "CNAME").write_text(args.domain.strip() + "\n", encoding="utf-8")
    (args.out / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Rendered {args.out / 'index.html'} with {len(packages)} app(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
