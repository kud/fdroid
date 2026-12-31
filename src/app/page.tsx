import Link from "next/link";
import { CopyField } from "@/components/CopyField";
import { QrCode } from "@/components/QrCode";
import { formatBytes, loadRepoData } from "@/lib/repo";

export const dynamic = "force-static";

export default async function HomePage() {
  const repo = loadRepoData();
  const countLabel =
    repo.apps.length === 1 ? "1 app" : `${repo.apps.length} apps`;

  return (
    <>
      {repo.dryRun && (
        <p className="notice" role="status">
          Preview build signed with a temporary key — not for production use.
        </p>
      )}

      <h1>Direct F-Droid updates for Beans on Toast apps.</h1>
      <p className="lead">{repo.description}</p>

      <section className="repo-card" aria-label="Add this F-Droid repository">
        <div>
          <div className="repo-actions">
            <a className="btn" href={repo.fdroidIntentUrl}>
              Add in F-Droid
            </a>
            <a className="btn btn-secondary" href="/repo/index-v2.json">
              Inspect index-v2.json
            </a>
          </div>

          <CopyField
            label="Repository address"
            value={repo.repoUrl}
            buttonLabel="Copy URL"
          />

          {repo.formattedFingerprint && (
            <CopyField
              label="Signing key fingerprint (SHA-256)"
              value={repo.formattedFingerprint}
              copyValue={repo.fingerprint}
              buttonLabel="Copy fingerprint"
            />
          )}

          <p className="hint">
            Works with F-Droid, Droid-ify, Neo Store, and Obtainium. Tap{" "}
            <strong>Add in F-Droid</strong> on Android, or scan the QR code.
          </p>
        </div>

        <QrCode
          value={repo.qrPayload}
          label="QR code to add the Beans on Toast F-Droid repository"
        />
      </section>

      <section aria-labelledby="apps-heading">
        <div className="section-head">
          <h2 id="apps-heading">Available apps</h2>
          <span className="section-count">{countLabel}</span>
        </div>

        {repo.apps.length === 0 ? (
          <p className="notice">
            No indexed APKs in <code>public/repo/</code> yet. Run the sync and
            F-Droid build pipeline to populate the repository.
          </p>
        ) : (
          <div className="apps">
            {repo.apps.map((app) => {
              const sizeLabel = formatBytes(app.latest.size);
              return (
                <article className="app-card" key={app.id}>
                  <div className="app-head">
                    {app.iconPath ? (
                      <img
                        className="app-icon"
                        src={app.iconPath}
                        alt=""
                        width={52}
                        height={52}
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="app-icon app-icon-fallback"
                        aria-hidden="true"
                      >
                        {app.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="app-title">
                      <h3>
                        <Link href={`/apps/${app.slug}`}>{app.name}</Link>
                      </h3>
                      <p className="app-id">{app.id}</p>
                    </div>
                  </div>

                  <p className="app-summary">{app.summary}</p>

                  <div className="app-meta">
                    {app.latest.versionName && (
                      <span className="tag">v{app.latest.versionName}</span>
                    )}
                    {app.license && (
                      <span className="tag tag-soft">{app.license}</span>
                    )}
                    {sizeLabel && (
                      <span className="tag tag-soft">{sizeLabel}</span>
                    )}
                  </div>

                  <div className="app-links">
                    <Link className="app-link" href={`/apps/${app.slug}`}>
                      Details
                    </Link>
                    {app.website && (
                      <a className="app-link" href={app.website}>
                        Website
                      </a>
                    )}
                    {app.sourceCode && (
                      <a className="app-link" href={app.sourceCode}>
                        Source
                      </a>
                    )}
                    {app.latest.apkPath && (
                      <a
                        className="app-link app-link-apk"
                        href={app.latest.apkPath}
                      >
                        APK
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
