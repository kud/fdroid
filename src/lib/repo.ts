import fs from "node:fs";
import path from "node:path";

type LocalizedText = string | Record<string, string> | undefined;

interface IndexV2File {
  name?: string;
  sha256?: string;
  size?: number;
}

interface IndexV2Version {
  added?: number;
  file?: IndexV2File;
  manifest?: {
    versionName?: string;
    versionCode?: number;
  };
  whatsNew?: Record<string, string>;
}

interface IndexV2Package {
  metadata?: {
    name?: LocalizedText;
    summary?: LocalizedText;
    description?: LocalizedText;
    license?: string;
    webSite?: string;
    sourceCode?: string;
    issueTracker?: string;
    changelog?: string;
    donate?: string[];
    icon?: Record<string, { name?: string }>;
    screenshots?: {
      phone?: Record<string, Array<{ name?: string }>>;
    };
    antiFeatures?: Record<string, Record<string, string>>;
  };
  versions?: Record<string, IndexV2Version>;
}

interface IndexV2 {
  repo?: {
    name?: LocalizedText;
    description?: LocalizedText;
    address?: string;
    timestamp?: number;
  };
  packages?: Record<string, IndexV2Package>;
}

interface RepoMetaFile {
  fingerprint?: string;
  dryRun?: boolean;
  updatedAt?: string;
}

interface AppsRegistry {
  repo?: {
    url?: string;
    domain?: string;
    name?: string;
    description?: string;
  };
}

export interface AppVersion {
  versionName: string;
  versionCode: number;
  size: number;
  sha256: string;
  apkPath: string;
  whatsNew: string;
  addedIso: string | null;
}

export interface AntiFeatureNote {
  id: string;
  description: string;
}

export interface RepoApp {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  license: string;
  website: string | null;
  sourceCode: string | null;
  issueTracker: string | null;
  changelogUrl: string | null;
  donateUrl: string | null;
  iconPath: string | null;
  screenshots: string[];
  antiFeatures: AntiFeatureNote[];
  latest: AppVersion;
  versions: AppVersion[];
}

export interface RepoData {
  name: string;
  description: string;
  repoUrl: string;
  fingerprint: string;
  formattedFingerprint: string;
  qrPayload: string;
  fdroidIntentUrl: string;
  updatedIso: string;
  dryRun: boolean;
  hasIndex: boolean;
  apps: RepoApp[];
}

const LOCALE_PRIORITY = ["en-US", "en", "fr-FR", "fr"];

function pickLocalized(value: LocalizedText, fallback = ""): string {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  for (const lang of LOCALE_PRIORITY) {
    if (value[lang]) return value[lang];
  }
  const first = Object.values(value).find(Boolean);
  return first ?? fallback;
}

function pickLocalizedMedia<T>(record: Record<string, T> | undefined): T | undefined {
  if (!record) return undefined;
  for (const lang of LOCALE_PRIORITY) {
    if (record[lang]) return record[lang];
  }
  return Object.values(record)[0];
}

function toRepoPath(rawName: string | undefined): string | null {
  if (!rawName) return null;
  return `/repo/${rawName.replace(/^\/+/, "")}`;
}

export function formatFingerprint(fp: string): string {
  const clean = fp.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
  if (!clean) return "";
  return clean.match(/.{1,4}/g)?.join(" ") ?? clean;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUtcDate(ms: number | undefined): string {
  const dt = ms && ms > 0 ? new Date(ms) : new Date();
  return dt.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function loadRepoData(): RepoData {
  const cwd = process.cwd();
  const registry = readJsonIfExists<AppsRegistry>(path.join(cwd, "apps.json"));
  const index = readJsonIfExists<IndexV2>(path.join(cwd, "public", "repo", "index-v2.json"));
  const meta = readJsonIfExists<RepoMetaFile>(path.join(cwd, "public", "repo", "repo-meta.json"));

  const defaultName = registry?.repo?.name ?? "Beans on Toast";
  const defaultDesc =
    registry?.repo?.description ??
    "Small Android apps by Beans on Toast, signed directly by the author and built reproducibly from open-source releases.";
  const defaultUrl = (registry?.repo?.url ?? "https://fdroid.beansontoast.app/repo").replace(
    /\/+$/,
    "",
  );

  const name = pickLocalized(index?.repo?.name, defaultName);
  const description = pickLocalized(index?.repo?.description, defaultDesc);
  const repoUrl = (index?.repo?.address ?? defaultUrl).replace(/\/+$/, "");
  const fingerprint = (meta?.fingerprint ?? "").replace(/[^a-fA-F0-9]/g, "").toUpperCase();
  const formattedFingerprint = formatFingerprint(fingerprint);
  const query = fingerprint ? `?fingerprint=${fingerprint}` : "";
  const qrPayload = `${repoUrl}${query}`;
  const fdroidIntentUrl = `fdroidrepos://${repoUrl.replace(/^https?:\/\//, "")}${query}`;
  const updatedIso = meta?.updatedAt ?? formatUtcDate(index?.repo?.timestamp);
  const dryRun = Boolean(meta?.dryRun);

  const packages = index?.packages ?? {};
  const apps: RepoApp[] = [];

  for (const [appId, pkg] of Object.entries(packages)) {
    const rawVersions = Object.values(pkg.versions ?? {});
    if (rawVersions.length === 0) continue;

    const versions: AppVersion[] = rawVersions
      .map((v) => ({
        versionName: v.manifest?.versionName ?? "",
        versionCode: Number(v.manifest?.versionCode ?? 0),
        size: Number(v.file?.size ?? 0),
        sha256: v.file?.sha256 ?? "",
        apkPath: toRepoPath(v.file?.name) ?? "",
        whatsNew: pickLocalized(v.whatsNew, ""),
        addedIso: v.added ? new Date(v.added).toISOString().slice(0, 10) : null,
      }))
      .sort((a, b) => b.versionCode - a.versionCode);

    const appMeta = pkg.metadata ?? {};
    const iconEntry = pickLocalizedMedia(appMeta.icon);
    const phoneShots = pickLocalizedMedia(appMeta.screenshots?.phone) ?? [];
    const screenshots = phoneShots
      .map((s) => toRepoPath(s.name))
      .filter((s): s is string => Boolean(s));

    const antiFeatures: AntiFeatureNote[] = Object.entries(appMeta.antiFeatures ?? {}).map(
      ([afId, localized]) => ({
        id: afId,
        description: pickLocalized(localized, ""),
      }),
    );

    const slug = appId.split(".").pop()?.toLowerCase() ?? appId;

    apps.push({
      id: appId,
      slug,
      name: pickLocalized(appMeta.name, slug),
      summary: pickLocalized(appMeta.summary, ""),
      description: pickLocalized(appMeta.description, ""),
      license: appMeta.license ?? "",
      website: appMeta.webSite ?? null,
      sourceCode: appMeta.sourceCode ?? null,
      issueTracker: appMeta.issueTracker ?? null,
      changelogUrl: appMeta.changelog ?? null,
      donateUrl: appMeta.donate?.[0] ?? null,
      iconPath: toRepoPath(iconEntry?.name),
      screenshots,
      antiFeatures,
      latest: versions[0],
      versions,
    });
  }

  apps.sort((a, b) => a.name.localeCompare(b.name));

  return {
    name,
    description,
    repoUrl,
    fingerprint,
    formattedFingerprint,
    qrPayload,
    fdroidIntentUrl,
    updatedIso,
    dryRun,
    hasIndex: Boolean(index),
    apps,
  };
}

export function getAppBySlug(slug: string): RepoApp | null {
  const { apps } = loadRepoData();
  return apps.find((app) => app.slug === slug) ?? null;
}
