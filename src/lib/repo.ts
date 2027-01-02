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

export type RepoChannel = "stable" | "beta";

interface AppsRegistryRepo {
  url?: string;
  domain?: string;
  name?: string;
  description?: string;
}

interface AppsRegistry {
  repo?: AppsRegistryRepo;
  betaRepo?: AppsRegistryRepo;
}

export interface AppVersion {
  versionName: string;
  versionCode: number;
  isPrerelease: boolean;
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
  channel: RepoChannel;
  name: string;
  description: string;
  repoUrl: string;
  indexPath: string;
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

function toRepoPath(rawName: string | undefined, basePath: string): string | null {
  if (!rawName) return null;
  return `${basePath}/${rawName.replace(/^\/+/, "")}`;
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

export function loadRepoData(channel: RepoChannel = "stable"): RepoData {
  const cwd = process.cwd();
  const isBeta = channel === "beta";
  const publicDir = isBeta
    ? path.join(cwd, "public", "beta", "repo")
    : path.join(cwd, "public", "repo");
  const basePath = isBeta ? "/beta/repo" : "/repo";

  const registry = readJsonIfExists<AppsRegistry>(path.join(cwd, "apps.json"));
  const index = readJsonIfExists<IndexV2>(path.join(publicDir, "index-v2.json"));
  const meta = readJsonIfExists<RepoMetaFile>(path.join(publicDir, "repo-meta.json"));

  const regRepo = isBeta ? registry?.betaRepo : registry?.repo;
  const defaultName = regRepo?.name ?? (isBeta ? "Beans on Toast (Beta)" : "Beans on Toast");
  const defaultDesc =
    regRepo?.description ??
    (isBeta
      ? "Preview builds (-dev) and stable releases of Beans on Toast Android apps, signed with the same app keys so you can switch between Stable and Beta without losing data."
      : "Small Android apps by Beans on Toast, signed directly by the studio and built reproducibly from open-source releases.");
  const defaultUrl = (
    regRepo?.url ??
    (isBeta
      ? "https://fdroid.beansontoast.app/beta/repo"
      : "https://fdroid.beansontoast.app/repo")
  ).replace(/\/+$/, "");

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
      .map((v) => {
        const versionName = v.manifest?.versionName ?? "";
        return {
          versionName,
          versionCode: Number(v.manifest?.versionCode ?? 0),
          isPrerelease: versionName.includes("-"),
          size: Number(v.file?.size ?? 0),
          sha256: v.file?.sha256 ?? "",
          apkPath: toRepoPath(v.file?.name, basePath) ?? "",
          whatsNew: pickLocalized(v.whatsNew, ""),
          addedIso: v.added ? new Date(v.added).toISOString().slice(0, 10) : null,
        };
      })
      .sort((a, b) => b.versionCode - a.versionCode);

    const appMeta = pkg.metadata ?? {};
    const iconEntry = pickLocalizedMedia(appMeta.icon);
    const phoneShots = pickLocalizedMedia(appMeta.screenshots?.phone) ?? [];
    const screenshots = phoneShots
      .map((s) => toRepoPath(s.name, basePath))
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
      iconPath: toRepoPath(iconEntry?.name, basePath),
      screenshots,
      antiFeatures,
      latest: versions[0],
      versions,
    });
  }

  apps.sort((a, b) => a.name.localeCompare(b.name));

  return {
    channel,
    name,
    description,
    repoUrl,
    indexPath: `${basePath}/index-v2.json`,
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
  const stable = loadRepoData("stable").apps.find((app) => app.slug === slug);
  if (stable) return stable;
  return loadRepoData("beta").apps.find((app) => app.slug === slug) ?? null;
}

export function getAppBetaLatest(appId: string): AppVersion | null {
  const beta = loadRepoData("beta");
  if (!beta.hasIndex) return null;
  const match = beta.apps.find((app) => app.id === appId);
  return match?.latest ?? null;
}

export function getAllAppSlugs(): string[] {
  const slugs = new Set<string>();
  for (const app of loadRepoData("stable").apps) slugs.add(app.slug);
  for (const app of loadRepoData("beta").apps) slugs.add(app.slug);
  return Array.from(slugs);
}
