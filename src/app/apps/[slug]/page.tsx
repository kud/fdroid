import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  formatBytes,
  getAllAppSlugs,
  getAppBetaLatest,
  getAppBySlug,
} from "@/lib/repo";

export const dynamic = "force-static";

interface AppPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllAppSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: AppPageProps): Promise<Metadata> {
  const { slug } = await params;
  const app = getAppBySlug(slug);
  if (!app) return { title: "App not found" };
  return {
    title: app.name,
    description: app.summary || `${app.name} on the Beans on Toast F-Droid repository.`,
  };
}

export default async function AppDetailPage({ params }: AppPageProps) {
  const { slug } = await params;
  const app = getAppBySlug(slug);
  if (!app) notFound();

  const latestSize = formatBytes(app.latest.size);
  const betaLatest = getAppBetaLatest(app.id);
  const hasNewerBeta =
    betaLatest !== null && betaLatest.versionCode > app.latest.versionCode;

  return (
    <>
      <Link className="back-link" href="/">
        &larr; All apps
      </Link>

      <section className="detail-card">
        <div className="detail-head">
          {app.iconPath ? (
            <img
              className="app-icon app-icon-lg"
              src={app.iconPath}
              alt=""
              width={72}
              height={72}
            />
          ) : (
            <span
              className="app-icon app-icon-lg app-icon-fallback"
              aria-hidden="true"
            >
              {app.name.slice(0, 1).toUpperCase()}
            </span>
          )}

          <div className="app-title">
            <h1>{app.name}</h1>
            <p className="app-id">{app.id}</p>
          </div>
        </div>

        {app.summary && <p className="lead">{app.summary}</p>}

        <div className="app-meta" style={{ marginBottom: 18 }}>
          {app.latest.versionName && (
            <span className="tag">v{app.latest.versionName}</span>
          )}
          {app.latest.isPrerelease && (
            <span className="tag tag-beta">Preview</span>
          )}
          {app.license && <span className="tag tag-soft">{app.license}</span>}
          {latestSize && <span className="tag tag-soft">{latestSize}</span>}
        </div>

        <div className="repo-actions" style={{ marginBottom: 0 }}>
          {app.latest.apkPath && (
            <a className="btn" href={app.latest.apkPath}>
              Download v{app.latest.versionName} APK
            </a>
          )}
          {app.website && (
            <a className="btn btn-secondary" href={app.website}>
              Website
            </a>
          )}
          {app.sourceCode && (
            <a className="btn btn-secondary" href={app.sourceCode}>
              Source code
            </a>
          )}
          {app.issueTracker && (
            <a className="btn btn-secondary" href={app.issueTracker}>
              Issues
            </a>
          )}
          {app.donateUrl && (
            <a className="btn btn-secondary" href={app.donateUrl}>
              Donate
            </a>
          )}
        </div>
      </section>

      {hasNewerBeta && betaLatest && (
        <section className="detail-section">
          <h2>Latest preview (Beta channel)</h2>
          <div className="release-row">
            <div>
              <strong>v{betaLatest.versionName}</strong>{" "}
              <span className="tag tag-beta">Preview</span>{" "}
              <span className="release-sha">
                (code {betaLatest.versionCode}
                {betaLatest.size ? ` · ${formatBytes(betaLatest.size)}` : ""})
              </span>
              {betaLatest.sha256 && (
                <div className="release-sha">
                  SHA-256: {betaLatest.sha256.slice(0, 16)}&hellip;
                </div>
              )}
            </div>
            <div className="app-links" style={{ paddingTop: 0 }}>
              <Link className="app-link" href="/beta">
                Beta channel
              </Link>
              {betaLatest.apkPath && (
                <a className="app-link app-link-apk" href={betaLatest.apkPath}>
                  Download preview APK
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {app.latest.whatsNew && (
        <section className="detail-section">
          <h2>What&apos;s new in v{app.latest.versionName}</h2>
          <div className="prose">
            <p>{app.latest.whatsNew}</p>
          </div>
        </section>
      )}

      {app.screenshots.length > 0 && (
        <section className="detail-section">
          <h2>Screenshots</h2>
          <div className="shots">
            {app.screenshots.map((shot, idx) => (
              <img
                key={shot}
                src={shot}
                alt={`${app.name} screenshot ${idx + 1}`}
                loading="lazy"
              />
            ))}
          </div>
        </section>
      )}

      {app.description && (
        <section className="detail-section">
          <h2>About</h2>
          <div className="prose">
            <p>{app.description}</p>
          </div>
        </section>
      )}

      {app.antiFeatures.length > 0 && (
        <section className="detail-section">
          <h2>Anti-features</h2>
          <div className="af-list">
            {app.antiFeatures.map((af) => (
              <div className="af-item" key={af.id}>
                <strong>{af.id}</strong>
                <p>{af.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="detail-section">
        <h2>Signed releases</h2>
        <div className="release-list">
          {app.versions.map((ver) => (
            <div className="release-row" key={ver.versionCode}>
              <div>
                <strong>v{ver.versionName}</strong>{" "}
                <span className="release-sha">
                  (code {ver.versionCode}
                  {ver.size ? ` · ${formatBytes(ver.size)}` : ""})
                </span>
                {ver.sha256 && (
                  <div className="release-sha">
                    SHA-256: {ver.sha256.slice(0, 16)}&hellip;
                  </div>
                )}
              </div>
              {ver.apkPath && (
                <a className="app-link app-link-apk" href={ver.apkPath}>
                  Download APK
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
