# Accountability / FocusOS

A single pnpm monorepo containing the Accountability Android app, the FocusOS Windows desktop app, and shared TypeScript packages.

## Repository layout

```text
apps/
  mobile/       Expo + React Native Android app (Kotlin app-blocking module)
  desktop/      Tauri 2 + React + TypeScript + Rust + SQLite desktop app
packages/       Shared types, domain rules, scheduling, repository contracts and API client
```

## Requirements

- Node.js 22 LTS (Node 18+ is declared by the root package; Node 22 is used in CI).
- pnpm 11.10.0.
- Android development: Android Studio/SDK and a configured emulator or device.
- Windows desktop native build: Windows 10/11, Rust stable MSVC, Visual Studio C++ Build Tools, Windows SDK and WebView2.

## Install once, from the repository root

```powershell
pnpm install
```

Both apps are workspace members. Do not clone or install the old `desktop-productivity` repository separately.

## Android app

From the repository root:

```powershell
pnpm --filter accountability check-types:focusos
pnpm --filter accountability start
```

For a native Android run (requires Android SDK/device):

```powershell
pnpm --filter accountability android
```

The Android app-blocking module is native Android code. Expo config/prebuild must load successfully before building the native app.

## Windows desktop app

Typecheck and build the React frontend (can run on Windows, macOS or Linux):

```powershell
pnpm --filter focusos-desktop check-types
pnpm --filter focusos-desktop build
```

Run the native Windows desktop app:

```powershell
pnpm --filter focusos-desktop tauri:dev:windows
```

Build the Windows NSIS installer:

```powershell
pnpm --filter focusos-desktop tauri:build:windows
```

The installer is generated under `apps/desktop/src-tauri/target/release/bundle/nsis/`.

The desktop Tauri/Rust backend and its SQLite database remain separate from the mobile app's SQLite database at this stage. Putting both apps in one repository does not automatically synchronize user data; shared sync requires a separately designed backend contract and migration.

## Workspace checks

```powershell
pnpm --filter @repo/types check-types
pnpm --filter @repo/validation check-types
pnpm --filter @repo/domain check-types
pnpm --filter @repo/scheduling check-types
pnpm --filter @repo/repository-contracts check-types
pnpm --filter @repo/api-client check-types
pnpm --filter @repo/backend exec tsc --noEmit
pnpm --filter accountability check-types:focusos
pnpm --filter focusos-desktop check-types
pnpm --filter focusos-desktop build
```

GitHub Actions runs shared-package checks, mobile FocusOS typechecking, and desktop frontend typecheck/build on pushes to the active feature branch and pull requests to `main`.

## Branching

Work is currently on `feat/focusos-sqlite-mobile-ui`. Keep changes on this branch until local verification is complete; do not merge into `main` prematurely.
