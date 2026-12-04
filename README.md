# AJ MoneyPro

Personal Finance, Expense Tracker, Multi-Wallet Accounts, Budgets, Loans & Debts, Financial Reports, and Installable PWA / Android APK.

## Quick Start (Local Development)

Requires **Node.js 20+** (Node 22 recommended).

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Build & Type Check

```bash
npm run lint
npm run build
npm run preview
```

## Publish Live Website on GitHub Pages

1. Push this repository to GitHub (`main` or `master` branch).
2. In your GitHub repository go to **Settings -> Pages**.
3. Under **Build and deployment -> Source**, select **GitHub Actions**.
4. The workflow `.github/workflows/deploy-pages.yml` automatically builds and publishes your app to `https://<your-username>.github.io/<repo-name>/`.

## Build Installable Android APK on GitHub

1. Open the **Actions** tab in your GitHub repository.
2. Select **Build AJ MoneyPro Android APK** (`.github/workflows/build-apk.yml`) and click **Run workflow** (or push to `main`).
3. Download the **`AJMoneyPro-Android-APK`** artifact when the job completes.
