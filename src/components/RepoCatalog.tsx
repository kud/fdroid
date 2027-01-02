import Link from "next/link";
import { ChannelSwitch } from "@/components/ChannelSwitch";
import { CopyField } from "@/components/CopyField";
import { QrCode } from "@/components/QrCode";
import { formatBytes, loadRepoData, type RepoChannel } from "@/lib/repo";

interface RepoCatalogProps {
  channel: RepoChannel;
}

export async function RepoCatalog({ channel }: RepoCatalogProps) {
  const isBeta = channel === "beta";
  const repo = loadRepoData(channel);
  const betaAvailable = isBeta ? repo.hasIndex : loadRepoData("beta").hasIndex;
  const countLabel =
    repo.apps.length === 1 ? "1 app" : `${repo.apps.length} apps`;

  return (
    <>
      {repo.dryRun && (
        <p className="notice" role="status">
          Preview build signed with a temporary key — not for production use.
        </p>
      )}

      <ChannelSwitch active={channel} betaAvailable={betaAvailable} />

      <h1>
        {isBeta
          ? "Preview builds for Beans on Toast apps."
          : "Direct F-Droid updates for Beans on Toast apps."}
      </h1>
      <p className="lead">{repo.description}</p>

      {isBeta && !repo.hasIndex ? (
        <section className="notice" role="status">
          <p style={{ margin: "0 0 8px" }}>
            The Beta F-Droid repository is not published yet — its dedicated
            signing key needs to be configured first.
          </p>
          <p style={{ margin: 0, fontWeight: 500 }}>
            In the meantime, you can use the{" "}
            <Link href="/">Stable repository</Link> or download pre-release APKs
            from GitHub Releases.
          </p>
        </section>
      ) : (
        <>
          {isBeta && (
            <p className="beta-banner" role="note">
              <strong>Same app keys, zero data loss:</strong> Beta uses its own
              F-Droid repository key so it sits cleanly alongside Stable. Your
              app data stays intact, and if you disable the Beta repository
              later, the next final release takes over automatically without
              uninstalling.
            </p>
          )}

          <section
            className="repo-card"
            aria-label={
              isBeta
                ? "Add the Beans on Toast Beta F-Droid repository"
                : "Add the Beans on Toast F-Droid repository"
            }
          >
            <div>
              <div className="repo-actions">
                <a className="btn" href={repo.fdroidIntentUrl}>
                  {isBeta ? "Add Beta in F-Droid" : "Add in F-Droid"}
                </a>
                <a className="btn btn-secondary" href={repo.indexPath}>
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
                <strong>
                  {isBeta ? "Add Beta in F-Droid" : "Add in F-Droid"}
                </strong>{" "}
                on Android, or scan the QR code.
              </p>
            </div>

            <QrCode
              value={repo.qrPayload}
              label={
                isBeta
                  ? "QR code to add the Beans on Toast Beta F-Droid repository"
                  : "QR code to add the Beans on Toast F-Droid repository"
              }
            />
          </section>

          <section aria-labelledby="apps-heading">
            <div className="section-head">
              <h2 id="apps-heading">
                {isBeta ? "Apps on the Beta channel" : "Available apps"}
              </h2>
              <span className="section-count">{countLabel}</span>
            </div>

            {repo.apps.length === 0 ? (
              <p className="notice">
                No indexed APKs in{" "}
                <code>{isBeta ? "public/beta/repo/" : "public/repo/"}</code>{" "}
                yet. Run the sync and F-Droid build pipeline to populate the
                repository.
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
                        {app.latest.isPrerelease && (
                          <span className="tag tag-beta">Preview</span>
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
      )}
    </>
  );
}
