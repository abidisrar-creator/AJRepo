import JSZip from 'jszip';

// Eagerly load all application source files as raw strings via Vite
const sourceFiles = import.meta.glob(
  [
    '/src/**/*.ts',
    '/src/**/*.tsx',
    '/src/**/*.css',
    '/index.html',
    '/package.json',
    '/tsconfig.json',
    '/vite.config.ts',
    '/capacitor.config.json',
    '/firebase-applet-config.json',
    '/firebase-blueprint.json',
    '/firestore.rules',
    '/eslint.config.mjs',
    '/metadata.json',
    '/README.md',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
) as Record<string, string>;

const PUBLIC_PNG_ASSETS = [
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'android-adaptive-fg.png',
  'apple-touch-icon.png',
  'brand-logo.png',
  'favicon.ico',
  'assets/aistudio/AJMoney-logo_a59b0023.png',
];

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function populateKotlinStudioProject(rootFolder: JSZip): void {
  rootFolder.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "AJMoneyPro"
include(":app")
`
  );

  rootFolder.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.3.0" apply false
    id("org.jetbrains.kotlin.android") version "1.9.22" apply false
}
`
  );

  rootFolder.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`
  );

  rootFolder.file(
    'README.md',
    `# AJ MoneyPro – Native Android Kotlin + Jetpack Compose Project

- **App Name**: AJ MoneyPro
- **Package Name / Application ID**: \`com.aj.moneypro\`
- **Primary Color**: Deep Navy Blue (\`#0F172A\` / \`#172554\`)
- **Accent Colors**: Royal Blue (\`#2563EB\`) and Emerald Green (\`#10B981\`)
- **Default Currency**: PKR (\`Rs.\`)

## Build APK in Android Studio
1. Open this folder in Android Studio.
2. Let Gradle sync finish.
3. Click **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**, or run \`./gradlew assembleDebug\` in Terminal.
`
  );

  const appDir = rootFolder.folder('app');
  if (!appDir) return;

  appDir.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("kotlin-kapt")
}

android {
    namespace = "com.aj.moneypro"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.aj.moneypro"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.8"
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.7.0")
    implementation("androidx.activity:activity-compose:1.8.2")
    implementation(platform("androidx.compose:compose-bom:2024.02.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3:1.2.0")
    implementation("androidx.navigation:navigation-compose:2.7.7")

    // Room Database
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    kapt("androidx.room:room-compiler:2.6.1")

    // Coroutines & DataStore
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3")
    implementation("androidx.datastore:datastore-preferences:1.0.0")
    implementation("androidx.work:work-runtime-ktx:2.9.0")
    implementation("androidx.biometric:biometric:1.2.0-alpha05")
}
`
  );

  const mainDir = appDir.folder('src/main');
  if (!mainDir) return;

  mainDir.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
    <uses-permission android:name="android.permission.USE_BIOMETRIC"/>
    <uses-permission android:name="android.permission.USE_FINGERPRINT"/>
    <uses-permission android:name="android.permission.VIBRATE"/>

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AJMoneyPro">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@style/Theme.AJMoneyPro">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`
  );

  const resDir = mainDir.folder('res');
  if (resDir) {
    resDir.file(
      'values/strings.xml',
      `<resources>
    <string name="app_name">AJ MoneyPro</string>
    <string name="tagline">Take Control of Your Money</string>
</resources>
`
    );

    resDir.file(
      'values/colors.xml',
      `<resources>
    <color name="primary_navy">#0F172A</color>
    <color name="deep_navy_blue">#172554</color>
    <color name="royal_blue">#2563EB</color>
    <color name="emerald_green">#10B981</color>
    <color name="expense_red">#EF4444</color>
    <color name="bg_light">#F8FAFC</color>
    <color name="bg_dark">#0F172A</color>
</resources>
`
    );

    resDir.file(
      'values/themes.xml',
      `<resources>
    <style name="Theme.AJMoneyPro" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:statusBarColor">@color/deep_navy_blue</item>
    </style>
</resources>
`
    );
  }

  const javaDir = mainDir.folder('java/com/aj/moneypro');
  if (javaDir) {
    javaDir.file(
      'MainActivity.kt',
      `package com.aj.moneypro

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.aj.moneypro.ui.screens.MainAppNavigation
import com.aj.moneypro.ui.theme.AJMoneyProTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            AJMoneyProTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    MainAppNavigation()
                }
            }
        }
    }
}
`
    );

    const dataDir = javaDir.folder('data');
    if (dataDir) {
      dataDir.file(
        'model/TransactionEntity.kt',
        `package com.aj.moneypro.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "transactions")
data class TransactionEntity(
    @PrimaryKey val id: String,
    val type: String,
    val title: String,
    val amount: Double,
    val categoryId: String,
    val accountId: String,
    val toAccountId: String? = null,
    val date: String,
    val time: String,
    val paymentMethod: String,
    val description: String? = null,
    val notes: String? = null,
    val receiptImage: String? = null,
    val isRecurring: Boolean = false,
    val createdAt: Long = System.currentTimeMillis()
)
`
      );

      dataDir.file(
        'model/AccountEntity.kt',
        `package com.aj.moneypro.data.model

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "accounts")
data class AccountEntity(
    @PrimaryKey val id: String,
    val name: String,
    val type: String,
    val openingBalance: Double,
    val balance: Double,
    val accountNumber: String? = null,
    val color: String,
    val icon: String
)
`
      );

      dataDir.file(
        'db/TransactionDao.kt',
        `package com.aj.moneypro.data.db

import androidx.room.*
import com.aj.moneypro.data.model.TransactionEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface TransactionDao {
    @Query("SELECT * FROM transactions ORDER BY date DESC, time DESC")
    fun getAllTransactions(): Flow<List<TransactionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTransaction(transaction: TransactionEntity)

    @Update
    suspend fun updateTransaction(transaction: TransactionEntity)

    @Delete
    suspend fun deleteTransaction(transaction: TransactionEntity)

    @Query("SELECT SUM(amount) FROM transactions WHERE type = 'income'")
    fun getTotalIncome(): Flow<Double?>

    @Query("SELECT SUM(amount) FROM transactions WHERE type = 'expense'")
    fun getTotalExpense(): Flow<Double?>
}
`
      );

      dataDir.file(
        'db/AppDatabase.kt',
        `package com.aj.moneypro.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.aj.moneypro.data.model.AccountEntity
import com.aj.moneypro.data.model.TransactionEntity

@Database(entities = [TransactionEntity::class, AccountEntity::class], version = 1, exportSchema = false)
abstract class AppDatabase : RoomDatabase() {
    abstract fun transactionDao(): TransactionDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getDatabase(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "aj_moneypro_database"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}
`
      );
    }

    const uiDir = javaDir.folder('ui');
    if (uiDir) {
      uiDir.file(
        'theme/Theme.kt',
        `package com.aj.moneypro.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF2563EB),
    secondary = Color(0xFF10B981),
    background = Color(0xFF0F172A),
    surface = Color(0xFF1E293B),
    onPrimary = Color.White,
    onBackground = Color(0xFFF8FAFC)
)

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF172554),
    secondary = Color(0xFF2563EB),
    tertiary = Color(0xFF10B981),
    background = Color(0xFFF8FAFC),
    surface = Color.White,
    onPrimary = Color.White,
    onBackground = Color(0xFF0F172A)
)

@Composable
fun AJMoneyProTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
`
      );

      uiDir.file(
        'screens/HomeScreen.kt',
        `package com.aj.moneypro.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun MainAppNavigation() {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text("AJ MoneyPro", style = MaterialTheme.typography.headlineLarge)
        Spacer(modifier = Modifier.height(8.dp))
        Text("Take Control of Your Money", style = MaterialTheme.typography.bodyMedium)
    }
}
`
      );
    }
  }
}

export class AndroidProjectGenerator {
  /**
   * Bundles 100% of the live AJ MoneyPro application source code, Capacitor Android wrapper config,
   * GitHub Actions cloud APK builder workflow, and native Kotlin Android Studio starter into a single ZIP.
   */
  static async downloadCompleteSourceZip(): Promise<void> {
    const zip = new JSZip();

    // 1. Add all real TypeScript/React/Vite/CSS/HTML source files
    for (const [filePath, content] of Object.entries(sourceFiles)) {
      const normalizedPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
      zip.file(normalizedPath, content);
    }

    // 2. Fetch and include binary PNG icon assets from /public
    await Promise.all(
      PUBLIC_PNG_ASSETS.map(async (assetName) => {
        try {
          const response = await fetch(`${import.meta.env.BASE_URL}${assetName}`);
          if (response.ok) {
            const buffer = await response.arrayBuffer();
            zip.file(`public/${assetName}`, buffer);
          }
        } catch {
          // Skip if asset is unavailable in dev
        }
      })
    );

    // 3. Ensure Capacitor configuration & dotfiles are included (Vite glob skips dotfiles)
    if (!zip.file('capacitor.config.json')) {
      zip.file(
        'capacitor.config.json',
        JSON.stringify(
          {
            appId: 'com.aj.moneypro',
            appName: 'AJ MoneyPro',
            webDir: 'dist',
            android: {
              allowMixedContent: false,
              backgroundColor: '#0f172a',
            },
          },
          null,
          2
        ) + '\n'
      );
    }

    zip.file(
      '.gitignore',
      `node_modules/
build/
dist/
dev-dist/
android/
ios/
.capacitor/
coverage/
.DS_Store
*.log
*.apk
*.zip
.env*
!.env.example
`
    );

    zip.file(
      '.env.example',
      `# Optional environment variables for AJ MoneyPro
VITE_BASE_PATH="/"
`
    );

    // 4. Explicitly add GitHub Actions workflows (Vite import.meta.glob ignores .github/)
    zip.file(
      '.github/workflows/ci.yml',
      `name: CI Build & Type Check

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Setup Node.js 22
        uses: actions/setup-node@v6
        with:
          node-version: '22'

      - name: Install dependencies
        run: npm install --no-audit --no-fund

      - name: TypeScript check
        run: npm run lint

      - name: Production Vite build
        run: npm run build
`
    );

    zip.file(
      '.github/workflows/deploy-pages.yml',
      `name: Publish AJ MoneyPro to GitHub Pages

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Setup Node.js 22
        uses: actions/setup-node@v6
        with:
          node-version: '22'

      - name: Setup GitHub Pages
        id: pages
        uses: actions/configure-pages@v5

      - name: Install dependencies
        run: npm install --no-audit --no-fund

      - name: TypeScript check & production build
        env:
          VITE_BASE_PATH: "\${{ steps.pages.outputs.base_path }}/"
        run: |
          npm run lint
          npm run build
          cp dist/index.html dist/404.html

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v4
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v5
`
    );

    zip.file(
      '.github/workflows/build-apk.yml',
      `name: Build AJ MoneyPro Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-android-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

      - name: Setup Node.js 22
        uses: actions/setup-node@v6
        with:
          node-version: '22'

      - name: Setup Java 21
        uses: actions/setup-java@v5
        with:
          distribution: 'temurin'
          java-version: '21'

      - name: Setup Android SDK
        uses: android-actions/setup-android@v4
        with:
          packages: 'platform-tools platforms;android-35 build-tools;35.0.0'

      - name: Ensure Android SDK Environment & Licenses
        run: |
          SDK_ROOT="\${ANDROID_HOME:-\$ANDROID_SDK_ROOT}"
          if [ -z "\$SDK_ROOT" ] && [ -d "/usr/local/lib/android/sdk" ]; then
            SDK_ROOT="/usr/local/lib/android/sdk"
          fi
          echo "ANDROID_HOME=\$SDK_ROOT" >> "\$GITHUB_ENV"
          echo "ANDROID_SDK_ROOT=\$SDK_ROOT" >> "\$GITHUB_ENV"
          if command -v sdkmanager >/dev/null 2>&1; then
            yes | sdkmanager --sdk_root="\$SDK_ROOT" --licenses > /dev/null 2>&1 || true
          fi

      - name: Install dependencies & build web bundle
        run: |
          npm install --no-audit --no-fund
          npm run lint
          npm run build

      - name: Wrap with Capacitor Android
        run: |
          npm install --no-audit --no-fund @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7
          rm -rf android
          npx --yes cap add android
          node <<'EOF'
          const fs = require('fs');
          const path = require('path');

          const sdkDir = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
          if (sdkDir) {
            fs.writeFileSync('android/local.properties', \`sdk.dir=\${sdkDir}\\n\`);
          }

          const manifestPath = 'android/app/src/main/AndroidManifest.xml';
          let manifest = fs.readFileSync(manifestPath, 'utf8');
          const permissions = [
            'android.permission.USE_BIOMETRIC',
            'android.permission.USE_FINGERPRINT',
            'android.permission.CAMERA',
          ];
          const toAdd = permissions
            .filter((perm) => !manifest.includes(perm))
            .map((perm) => \`    <uses-permission android:name="\${perm}" />\`)
            .join('\\n');
          if (toAdd) {
            manifest = manifest.replace('</manifest>', \`\${toAdd}\\n</manifest>\`);
            fs.writeFileSync(manifestPath, manifest);
          }

          const valuesDir = 'android/app/src/main/res/values';
          fs.mkdirSync(valuesDir, { recursive: true });
          fs.writeFileSync(
            path.join(valuesDir, 'ic_launcher_background.xml'),
            \`<?xml version="1.0" encoding="utf-8"?>\\n<resources>\\n    <color name="ic_launcher_background">#011C61</color>\\n</resources>\\n\`
          );

          const resDir = 'android/app/src/main/res';
          const icon512 = 'public/pwa-512x512.png';
          const icon192 = 'public/pwa-192x192.png';
          const adaptiveFg = fs.existsSync('public/android-adaptive-fg.png')
            ? 'public/android-adaptive-fg.png'
            : (fs.existsSync('public/pwa-maskable-512x512.png') ? 'public/pwa-maskable-512x512.png' : icon512);

          // Remove any default Capacitor launcher drawables (.xml/.png/.webp) that could override mipmaps
          if (fs.existsSync(resDir)) {
            for (const entry of fs.readdirSync(resDir)) {
              if (entry.startsWith('drawable')) {
                const drawableDir = path.join(resDir, entry);
                if (!fs.statSync(drawableDir).isDirectory()) continue;
                for (const file of fs.readdirSync(drawableDir)) {
                  if (file.startsWith('ic_launcher')) {
                    fs.unlinkSync(path.join(drawableDir, file));
                  }
                }
              }
            }
          }

          // Write explicit adaptive icon XMLs pointing to @color/ic_launcher_background and @mipmap/ic_launcher_foreground
          const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
          fs.mkdirSync(anydpiDir, { recursive: true });
          const adaptiveXml = \`<?xml version="1.0" encoding="utf-8"?>\\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\\n    <background android:drawable="@color/ic_launcher_background"/>\\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\\n</adaptive-icon>\\n\`;
          fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml);
          fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml);

          // Unconditionally write PNG launcher icons across all standard density buckets (removing any .webp defaults)
          const densities = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
          if (fs.existsSync(icon512)) {
            for (const density of densities) {
              const mipmapDir = path.join(resDir, density);
              fs.mkdirSync(mipmapDir, { recursive: true });
              for (const existing of fs.readdirSync(mipmapDir)) {
                if (existing.startsWith('ic_launcher')) {
                  fs.unlinkSync(path.join(mipmapDir, existing));
                }
              }
              const srcLauncher = (density.includes('mdpi') || density.includes('hdpi')) && fs.existsSync(icon192)
                ? icon192
                : icon512;
              fs.copyFileSync(srcLauncher, path.join(mipmapDir, 'ic_launcher.png'));
              fs.copyFileSync(srcLauncher, path.join(mipmapDir, 'ic_launcher_round.png'));
              fs.copyFileSync(adaptiveFg, path.join(mipmapDir, 'ic_launcher_foreground.png'));
            }
          }
          EOF
          npx --yes cap sync android

      - name: Compile Android Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug --no-daemon --stacktrace

      - name: Upload AJMoneyPro.apk Artifact
        uses: actions/upload-artifact@v6
        with:
          name: AJMoneyPro-Android-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
`
    );

    // 5. Ensure BUILD_APK_README.md is included alongside README.md & .github/workflows/*
    zip.file(
      'BUILD_APK_README.md',
      `# AJ MoneyPro – Complete Source Code & Real APK Build Guide

This archive contains **100% of the working AJ MoneyPro source code** (\`src/\`, \`public/\`, \`index.html\`, \`package.json\`, \`vite.config.ts\`), GitHub Actions workflows (\`.github/workflows/ci.yml\`, \`deploy-pages.yml\`, \`build-apk.yml\`), and everything required to publish live on GitHub Pages or compile a **genuine, installable Android \`.apk\` file** (\`com.aj.moneypro\`).

> **Important when uploading to GitHub:** Push via \`git push\` (recommended) so the hidden \`.github/workflows/\` folder is included. If uploading files manually in a browser, make sure hidden files/folders (\`.github\`) are visible and uploaded too!

---

## Option 1: Publish Live Web App on GitHub Pages
1. Push this repository to **GitHub** (\`main\` or \`master\` branch).
2. In GitHub open **Settings -> Pages -> Source** and pick **GitHub Actions**.
3. The **Publish AJ MoneyPro to GitHub Pages** workflow automatically builds and deploys your live app.

---

## Option 2: Build a Real Android APK in GitHub Actions (No Android Studio Required)
1. Open the **Actions** tab in your GitHub repository.
2. Run the **"Build AJ MoneyPro Android APK"** workflow (configured in \`.github/workflows/build-apk.yml\`).
3. Once finished (~2–3 minutes), download the **\`AJMoneyPro-Android-APK\`** artifact containing the real installable \`.apk\` file and install it on your Android phone!

---

## Option 3: Build Locally with Capacitor & Android Studio
Requires **Node.js 20/22+**, **Java JDK 21**, and **Android Studio** installed on your computer:

\`\`\`bash
# 1. Install dependencies & build the production web bundle
npm install
npm run lint
npm run build

# 2. Add Capacitor Android wrapper & sync assets
npm install @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7
npx cap add android
npx cap sync android

# 3. Compile the installable APK directly via Gradle
cd android
chmod +x gradlew
./gradlew assembleDebug
\`\`\`

Your compiled APK will be generated at:
\`android/app/build/outputs/apk/debug/app-debug.apk\`

Or open \`android/\` in **Android Studio** and select **Build -> Generate Signed Bundle / APK** for a Play Store / signed release APK.

---

## Option 4: Native Kotlin + Jetpack Compose Reference Starter
See the \`android-native-kotlin/\` folder in this archive for the standalone Kotlin + Room + Material 3 starter project (\`com.aj.moneypro\`).
`
    );

    // 6. Include native Kotlin starter in a subfolder as well
    const kotlinDir = zip.folder('android-native-kotlin');
    if (kotlinDir) {
      populateKotlinStudioProject(kotlinDir);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerBlobDownload(zipBlob, 'AJMoneyPro-Full-Source-Code.zip');
  }

  /**
   * Generates and downloads the standalone Native Kotlin + Jetpack Compose Android Studio starter project
   */
  static async downloadAndroidStudioProject(): Promise<void> {
    const zip = new JSZip();
    populateKotlinStudioProject(zip);
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerBlobDownload(zipBlob, 'AJMoneyPro-Android-Studio-Project.zip');
  }
}
