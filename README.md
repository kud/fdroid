# Beans on Toast — F-Droid repository

Next.js web app and static F-Droid repository for [Beans on Toast](https://beansontoast.app) Android apps, deployed on Vercel at [`https://fdroid.beansontoast.app`](https://fdroid.beansontoast.app/).

Every APK is pulled directly from its official GitHub Release (`*-fdroid.apk`), signed by the author, and indexed with `fdroidserver`.

## Included apps

Configured in [`apps.json`](apps.json):

- **tutti** (`app.beansontoast.tutti`) — [`kud/tutti`](https://github.com/kud/tutti)
- **Brume** (`app.beansontoast.brume`) — [`kud/brume`](https://github.com/kud/brume)
- **Pastille** (`app.beansontoast.pastille`) — [`kud/pastille`](https://github.com/kud/pastille)

An app appears in the repository automatically as soon as it publishes a stable GitHub Release with a `*-fdroid.apk` asset.

## How it works

`.github/workflows/publish.yml` runs on every push to `main`, daily at `04:00 UTC`, on manual dispatch, or via `repository_dispatch` (`app-release`).

1. `scripts/sync_apps.py` fetches up to the latest 3 stable `*-fdroid.apk` releases per app along with its `docs/fdroid/<appId>.yml` and `fastlane/metadata/android/` metadata.
2. `fdroid update` generates and signs `public/repo/index-v2.json`, `public/repo/entry.jar`, and `public/repo/index-v1.jar`.
3. Next.js statically builds the landing page (`/`) and per-app pages (`/apps/[slug]`) directly from `public/repo/index-v2.json`.
4. `vercel build --prod && vercel deploy --prebuilt --prod` publishes the Next.js app and `public/repo/` together to Vercel (`fdroid.beansontoast.app`).

## Local development

```bash
npm install
npm run dev
```

## One-time setup

### 1. Repository signing key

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

Keep an offline backup of `fdroid-repo.p12` and its password. Losing the repository signing key requires every user to remove and re-add the repository.

### 2. Vercel deploy token

`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are already stored as repository variables on `kud/fdroid`. Create a personal token on Vercel (**Account Settings → Tokens**) and save it as a secret:

```bash
gh secret set VERCEL_TOKEN -R kud/fdroid
```

## Licence

MIT
