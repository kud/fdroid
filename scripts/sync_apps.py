#!/usr/bin/env python3
"""Sync signed *-fdroid.apk releases and Fastlane metadata from GitHub."""

from __future__ import annotations

import argparse
import io
import json
import os
import shutil
import sys
import tarfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import yaml

API_HEADERS = {
    "Accept": "application/vnd.github+json",
    "User-Agent": "beansontoast-fdroid-sync/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
}

STRIP_METADATA_KEYS = {
    "Builds",
    "Binaries",
    "RepoType",
    "Repo",
    "AllowedAPKSigningKeys",
    "AutoUpdateMode",
    "UpdateCheckMode",
    "CurrentVersion",
    "CurrentVersionCode",
}


def api_get_json(url: str, token: str | None) -> Any:
    headers = dict(API_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": API_HEADERS["User-Agent"]})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def download_file(url: str, dest: Path) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": API_HEADERS["User-Agent"]})
    total = 0
    with urllib.request.urlopen(req, timeout=120) as resp, dest.open("wb") as fh:
        while True:
            chunk = resp.read(65536)
            if not chunk:
                break
            fh.write(chunk)
            total += len(chunk)
    return total


def clean_fdroid_yaml(
    raw_yaml: str,
    app_cfg: dict[str, Any],
    repo_cfg: dict[str, Any],
) -> str:
    data = yaml.safe_load(raw_yaml) or {}
    cleaned = {k: v for k, v in data.items() if k not in STRIP_METADATA_KEYS}
    author_name = app_cfg.get("authorName") or repo_cfg.get("authorName")
    author_email = app_cfg.get("authorEmail") or repo_cfg.get("authorEmail")
    author_website = app_cfg.get("authorWebSite") or repo_cfg.get("authorWebSite")
    if author_name:
        cleaned["AuthorName"] = author_name
    if author_email:
        cleaned["AuthorEmail"] = author_email
    if author_website:
        cleaned["AuthorWebSite"] = author_website
    if "WebSite" not in cleaned and app_cfg.get("website"):
        cleaned["WebSite"] = app_cfg["website"]
    if "SourceCode" not in cleaned:
        cleaned["SourceCode"] = f"https://github.com/{app_cfg['repo']}"
    return yaml.safe_dump(cleaned, sort_keys=False, allow_unicode=True)


def extract_metadata_from_tarball(
    tar_bytes: bytes,
    app_cfg: dict[str, Any],
    repo_cfg: dict[str, Any],
    metadata_root: Path,
) -> tuple[bool, int]:
    app_id = app_cfg["id"]
    metadata_file = app_cfg.get("metadataFile", f"docs/fdroid/{app_id}.yml")
    fastlane_prefix = "fastlane/metadata/android/"
    app_meta_dir = metadata_root / app_id
    if app_meta_dir.exists():
        shutil.rmtree(app_meta_dir)

    wrote_yml = False
    fastlane_files = 0

    with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode="r:gz") as tf:
        for member in tf.getmembers():
            if not member.isfile():
                continue
            parts = member.name.split("/", 1)
            if len(parts) < 2:
                continue
            rel = parts[1]

            if rel == metadata_file:
                f = tf.extractfile(member)
                if f is not None:
                    raw = f.read().decode("utf-8")
                    (metadata_root / f"{app_id}.yml").write_text(
                        clean_fdroid_yaml(raw, app_cfg, repo_cfg),
                        encoding="utf-8",
                    )
                    wrote_yml = True
            elif rel.startswith(fastlane_prefix):
                sub = rel[len(fastlane_prefix):]
                if not sub or ".." in Path(sub).parts:
                    continue
                target = app_meta_dir / sub
                target.parent.mkdir(parents=True, exist_ok=True)
                f = tf.extractfile(member)
                if f is not None:
                    target.write_bytes(f.read())
                    fastlane_files += 1

    return wrote_yml, fastlane_files


def sync_app(
    app_cfg: dict[str, Any],
    repo_cfg: dict[str, Any],
    out_dir: Path,
    token: str | None,
) -> int:
    app_id = app_cfg["id"]
    repo = app_cfg["repo"]
    suffix = app_cfg.get("assetSuffix", "-fdroid.apk")
    max_versions = int(app_cfg.get("maxVersions", 3))

    releases_url = f"https://api.github.com/repos/{repo}/releases?per_page=20"
    try:
        releases = api_get_json(releases_url, token)
    except urllib.error.HTTPError as exc:
        print(f"WARN {repo}: failed to list releases ({exc.code}); skipping", file=sys.stderr)
        return 0

    matched: list[tuple[dict[str, Any], dict[str, Any]]] = []
    for rel in releases:
        if rel.get("draft") or rel.get("prerelease"):
            continue
        for asset in rel.get("assets", []):
            name = asset.get("name", "")
            if name.endswith(suffix):
                matched.append((rel, asset))
                break
        if len(matched) >= max_versions:
            break

    if not matched:
        print(f"SKIP {repo} ({app_id}): no stable release with *{suffix} asset yet")
        return 0

    repo_dir = out_dir / "repo"
    metadata_dir = out_dir / "metadata"
    repo_dir.mkdir(parents=True, exist_ok=True)
    metadata_dir.mkdir(parents=True, exist_ok=True)

    for rel, asset in matched:
        asset_name = asset["name"]
        dest = repo_dir / asset_name
        size = download_file(asset["browser_download_url"], dest)
        print(f"APK  {repo} {rel['tag_name']} -> {asset_name} ({size:,} bytes)")

    latest_tag = matched[0][0]["tag_name"]
    tar_url = f"https://github.com/{repo}/archive/refs/tags/{latest_tag}.tar.gz"
    tar_bytes = download_bytes(tar_url)
    wrote_yml, fastlane_count = extract_metadata_from_tarball(
        tar_bytes,
        app_cfg,
        repo_cfg,
        metadata_dir,
    )

    if not wrote_yml:
        fallback_yml = {
            "Categories": ["System"],
            "AuthorName": app_cfg.get("authorName") or repo_cfg.get("authorName", "Beans on Toast"),
            "AuthorEmail": app_cfg.get("authorEmail") or repo_cfg.get("authorEmail", "support@beansontoast.app"),
            "AuthorWebSite": app_cfg.get("authorWebSite") or repo_cfg.get("authorWebSite", "https://beansontoast.app"),
            "WebSite": app_cfg.get("website", f"https://github.com/{repo}"),
            "SourceCode": f"https://github.com/{repo}",
            "IssueTracker": f"https://github.com/{repo}/issues",
            "Changelog": f"https://github.com/{repo}/releases",
        }
        (metadata_dir / f"{app_id}.yml").write_text(
            yaml.safe_dump(fallback_yml, sort_keys=False, allow_unicode=True),
            encoding="utf-8",
        )
        print(f"META {app_id}: used fallback metadata (no {app_cfg.get('metadataFile')} in {latest_tag})")
    else:
        print(f"META {app_id}: synced YAML + {fastlane_count} Fastlane files from {latest_tag}")

    return len(matched)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=Path("apps.json"))
    parser.add_argument("--out", type=Path, default=Path("build"))
    args = parser.parse_args()

    cfg = json.loads(args.config.read_text(encoding="utf-8"))
    repo_cfg = cfg.get("repo", {})
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")

    total_apks = 0
    for app_cfg in cfg.get("apps", []):
        total_apks += sync_app(app_cfg, repo_cfg, args.out, token)

    if total_apks == 0:
        print("ERROR: no APKs were synced from any configured repository.", file=sys.stderr)
        return 1

    print(f"Done: synced {total_apks} APK(s) into {args.out / 'repo'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
