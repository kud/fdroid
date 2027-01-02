# Beans on Toast — F-Droid repository

Next.js web app and static F-Droid repository for [Beans on Toast](https://beansontoast.app) Android apps, deployed on Vercel at [`https://fdroid.beansontoast.app`](https://fdroid.beansontoast.app/).

Every APK is pulled directly from its official GitHub Release (`*-fdroid.apk`), signed by the author, and indexed with `fdroidserver`.

## Included apps

Configured in [`apps.json`](apps.json):

- **tutti** (`app.beansontoast.tutti`) — [`kud/tutti`](https://github.com/kud/tutti)
- **Brume** (`app.beansontoast.brume`) — [`kud/brume`](https://github.com/kud/brume)
- **Pastille** (`app.beansontoast.pastille`) — [`kud/pastille`](https://github.com/kud/pastille)

An app appears in the repository automatically as soon as it publishes a stable GitHub Release with a `*-fdroid.apk` asset.

## Channels

The site serves two separate F-Droid repositories signed with distinct repository keys (F-Droid treats two URLs sharing one repository key as mirrors):

- **Stable** (`https://fdroid.beansontoast.app/repo`) — final `vX.Y.Z` releases only. Recommended default.
- **Beta** (`https://fdroid.beansontoast.app/beta/repo`, page `/beta`) — `-dev.N` pre-releases plus the latest stable release fallback. Uses the same app signing keys, so switching between Stable and Beta keeps app data intact.

## How it works

`.github/workflows/publish.yml` runs on every push to `main`, on pull requests (dry-run validation), daily at `04:00 UTC`, on manual dispatch, or via `repository_dispatch` (`app-release`).

1. `scripts/sync_apps.py --channel stable` fetches up to the latest 3 stable `*-fdroid.apk` releases per app along with its `docs/fdroid/<appId>.yml` and `fastlane/metadata/android/` metadata; `--channel beta` includes pre-releases (deduplicating colliding `versionCode`s).
2. `fdroid update` generates and signs `public/repo/` (Stable) and `public/beta/repo/` (Beta, once the beta signing key secrets are configured).
3. Next.js statically builds `/`, `/beta`, and `/apps/[slug]` directly from the generated `index-v2.json` files.
4. `vercel build --prod && vercel deploy --prebuilt --prod` publishes the Next.js app and both repositories together to Vercel (`fdroid.beansontoast.app`).

## Local development

```bash
npm install
npm run dev
```

## One-time setup

### 1. Stable repository signing key

Generate and back up the repository signing keystore on your own machine (never commit it):

```bash
keytool -genkeypair \
  -storetype PKCS12 \
  -keystore fdroid-repo.p12 \
  -alias beansontoast-fdroid \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000 \
  -dname "CN=Beans on Toast F-Droid Repo, O=Beans on Toast"
```

Store the four keystore secrets in `kud/fdroid`:

```bash
base64 -i fdroid-repo.p12 | tr -d '\n' | gh secret set FDROID_KEYSTORE_BASE64 -R kud/fdroid
gh secret set FDROID_KEY_ALIAS -R kud/fdroid -b "beansontoast-fdroid"
gh secret set FDROID_KEYSTORE_PASSWORD -R kud/fdroid
gh secret set FDROID_KEY_PASSWORD -R kud/fdroid
```

> On Linux, use `base64 -w 0 fdroid-repo.p12` instead of `base64 -i fdroid-repo.p12 | tr -d '\n'`.

### 2. Beta repository signing key

The Beta channel (`/beta/repo`) requires a **distinct** repository signing key so F-Droid clients let users add Stable and Beta independently. You can either add a second key alias inside your existing `fdroid-repo.p12` or create a separate `fdroid-beta.p12`:

```bash
keytool -genkeypair \
  -storetype PKCS12 \
  -keystore fdroid-beta.p12 \
  -alias beansontoast-fdroid-beta \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000 \
  -dname "CN=Beans on Toast Beta F-Droid Repo, O=Beans on Toast"

base64 -i fdroid-beta.p12 | tr -d '\n' | gh secret set FDROID_BETA_KEYSTORE_BASE64 -R kud/fdroid
gh secret set FDROID_BETA_KEY_ALIAS -R kud/fdroid -b "beansontoast-fdroid-beta"
gh secret set FDROID_BETA_KEYSTORE_PASSWORD -R kud/fdroid
gh secret set FDROID_BETA_KEY_PASSWORD -R kud/fdroid
```

(If you instead add the `beansontoast-fdroid-beta` alias into `fdroid-repo.p12`, re-upload `FDROID_KEYSTORE_BASE64` and set `FDROID_BETA_KEY_ALIAS` and `FDROID_BETA_KEY_PASSWORD`.)

Keep an offline backup of your keystores and passwords. Losing a repository signing key requires users on that channel to remove and re-add the repository.

### 3. Vercel deploy token

`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already stored as repository variables on `kud/fdroid`. Create a personal token on Vercel (**Account Settings → Tokens**) and save it as a secret:

```bash
gh secret set VERCEL_TOKEN -R kud/fdroid
```

## Licence

MIT
