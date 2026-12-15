# Error Log

This file tracks development and build errors encountered in FocusOS (the desktop-productivity repository), including the diagnosis, attempted approach, fix, and verification. Append new incidents here instead of keeping troubleshooting notes only in chat.

## Resolved

### 1. Windows linker conflict: Git `link.exe` was taking precedence over the MSVC linker

- **Symptom:** The Windows native build picked up the `link.exe` shipped with Git rather than the Microsoft Visual C++ linker.
- **Cause:** The executable search order in the build environment did not reliably prioritize the Visual Studio toolchain.
- **Approach / fix:** Configure the build with the Visual Studio MSVC toolchain and its matching environment paths. The Windows launcher documented below now prepares the MSVC environment before invoking Tauri.
- **Status:** Resolved during Windows toolchain setup.

### 2. Windows resource compiler rejected the existing icon

- **Symptom:** The Windows resource compiler failed while processing `src-tauri/icons/icon.ico`.
- **Cause:** The existing ICO used an image encoding that the Windows resource compiler did not accept.
- **Fix:** Regenerate the Tauri icon assets from the PNG source:
  ```cmd
  npm run tauri icon src-tauri/icons/icon.png
  ```
- **Status:** Resolved after regenerating the icon assets.

### 3. Rust native dependencies could not find `cl.exe` when starting Tauri from CMD

- **Symptom:** `vswhom-sys` and `libsqlite3-sys` reported that `cl.exe` could not be found during `npm run tauri dev`.
- **Cause:** The MSVC environment variables had been configured manually in a different PowerShell process. Those process-local variables were not available to the CMD process launching the npm script.
- **Approach:** Avoid relying on manually configured environment variables from a previous terminal. Initialize the required Visual Studio environment in the same process that launches the Rust/Tauri build.
- **Fix:** Added `scripts/tauri-windows.ps1`. It detects Visual Studio with `vswhere.exe`, locates an MSVC toolchain and Windows SDK, sets the required process-level environment variables, and then invokes Tauri. Added these package scripts:
  - `npm run tauri:dev:windows`
  - `npm run tauri:build:windows`
  - `npm run tauri:check:windows`
  - `npm run tauri:test:windows`
- **Why this approach:** It is repeatable from a fresh terminal and does not require permanently modifying the machine-wide Windows PATH or environment variables.
- **Status:** Resolved. The user confirmed that the app launched successfully in desktop mode using the Windows launcher.

### 4. PowerShell launcher stopped while printing the compiler version

- **Symptom:** `scripts/tauri-windows.ps1` stopped at the compiler banner output with a `NativeCommandError`, even though Visual Studio, MSVC, and the Windows SDK had been detected.
- **Cause:** With `$ErrorActionPreference = "Stop"`, invoking `cl.exe /Bv` and merging stderr into stdout (`2>&1`) caused PowerShell to treat the compiler's diagnostic output as a terminating error.
- **Fix:** Removed the `cl.exe /Bv` invocation from the banner and print the already-validated compiler executable path instead:
  ```powershell
  Write-Host "Compiler:      $(Join-Path $VcBin 'cl.exe')"
  ```
  The launcher still checks that the compiler executable exists before reaching this output.
- **Verification:** The user pulled the fix and confirmed that the app now runs in desktop mode.
- **Status:** Resolved.

## Windows development commands

Use the Windows launcher for Tauri commands so each invocation receives a correctly initialized MSVC and Windows SDK environment:

```cmd
npm run tauri:dev:windows
npm run tauri:build:windows
npm run tauri:check:windows
npm run tauri:test:windows
```

The environment is initialized for the launched process each time. It is intentionally not persisted as a machine-wide environment change.

## Template for future incidents

For every new error, add a new entry under **Resolved** or **Open** using this format. Keep the actual error text concise but specific; do not record secrets, access tokens, or personal data.

### [Short error title]

- **Date:** YYYY-MM-DD
- **Symptom / error:** Exact error message or a concise description.
- **Context:** Command, file, platform, and step where it occurred.
- **Diagnosis / root cause:** What caused it; mark as unconfirmed if not proven.
- **Approach tried:** What was tested and what happened.
- **Fix:** Exact code/configuration/command change.
- **Verification:** What was run and the observed result. Do not mark resolved until verified.
- **Commit:** Relevant commit or PR link, when available.
- **Status:** Open / Resolved / Workaround.

## Logging rule

For future development errors in this repository, record the error, diagnosis, attempted approach, final solution, and verification in this file. If the root cause is still uncertain or the fix is not verified, state that explicitly rather than guessing.


### 5. Safely importing local Phase 1 commits when the GitHub `main` history had moved

- **Date:** 2026-12-10
- **Context:** The local Windows repository contained three commits that needed to reach `AbhilashDash10082k4/desktop-productivity` on GitHub:
  - `b03bb87` — `feat: add multi-horizon planning and indexed calendar analytics`
  - `e310bf4` — `feat: add project task flows and calendar planner screens`
  - `31ad449` — `docs: document calendar planning and source file responsibilities`
- **Symptom:** A direct push of the local commits did not complete. The GitHub `main` branch had advanced independently from the base recorded in the local repository's bundle. A normal fast-forward push therefore could not be assumed safe. Replacing the remote branch with a force push would risk deleting newer remote work, so that was not used.
- **Diagnosis / root cause:**
  1. The local bundle recorded `a6d6520ed540da49e2100baee2d1c76425958344` as its `origin/main`, while the current GitHub `main` was `4af0cc639a83b6aef24a4eb3fbb86c5e19315a76`. The old base commit was not available from the GitHub repository API. This meant the original commit chain could not simply be fast-forwarded onto current `main`.
  2. The available GitHub integration could create Git objects and update refs, but it did not provide a direct shell session running `git push` from the user's Windows working copy. A safe import bridge was needed to transfer the actual commit history to a GitHub Actions runner.
  3. The first transfer attempt manually assembled 22 Base64 text fragments. At least one fragment was malformed or incomplete; GitHub Actions failed with `base64: invalid input`. No application commits from that attempt reached `main`.
  4. The corrected transfer used the exact local bundle, encoded into 11 ordered Base64 fragments. The workflow checked the total encoded length, decoded the bundle, checked its SHA-256 (`c4b386cefe192d2893033fce0c258bc4fcf199e4d88c359254ad423f2b271396`), and ran `git bundle verify`. Those integrity checks passed.
  5. The next workflow run imported and cherry-picked both feature commits successfully, but failed in the documentation step with exit code 141. With `set -o pipefail`, the `awk '{print; exit}'` command exited early after finding a match; the upstream `git log` process then received SIGPIPE. This was a shell-pipeline bug, not a Git conflict or a problem in the feature commits.
- **Approach / fix:**
  1. Kept the work on the temporary staging branch `assistant/push-local-phase1-2026-12-10`; did not force-update or reset `main`.
  2. Replaced the manually assembled fragments with the exact bundle bytes and verified the reconstructed bundle by length, SHA-256, and `git bundle verify`.
  3. In GitHub Actions, fetched the latest `origin/main`, then cherry-picked the two feature commits onto it. This generated new commit SHAs because their parent history changed.
  4. Preserved two newer remote-specific Rust fixes while resolving the import:
     - `src-tauri/src/commands/mod.rs`: retained `last_resumed_at.as_deref()` and `parse_timestamp(resumed_at)`.
     - `src-tauri/src/lib.rs`: retained the semicolon after the guarded SQLite `execute(...)` statement.
  5. Imported the three documentation files from the local docs commit and applied the relevant documentation updates selectively. The remote README and current build configuration were not wholesale replaced.
  6. Fixed the SIGPIPE issue by changing the `awk` lookup to print only the first match without exiting early, allowing `git log` to finish cleanly under `pipefail`.
  7. Pushed the resulting fast-forward commit stack to `main`. No force push was used.
- **Resulting GitHub commits on `main`:**
  - Source `b03bb87227b951c25547d40bbe35306255f4a916` was imported as `973fc5df3159cf024c8a3b0b328375f590868745` — `feat: add multi-horizon planning and indexed calendar analytics`.
  - Source `e310bf4d06c4b16bab0a8dc358cd918860283038` was imported as `b9334608248c08e02c4d65affd090775e492c0c9` — `feat: add project task flows and calendar planner screens`.
  - The documentation changes from `31ad44993a86b25d81ddb3bd5e4988119d894976` were selectively included in `d4c42f8e7fd63680dcf0e086fc3c4d1c43378ce8` — `docs: document planning horizons and calendar analytics`. This was intentionally not a byte-for-byte cherry-pick of the original docs commit.
- **Verification:** GitHub Actions run [48577536164](https://github.com/AbhilashDash10082k4/desktop-productivity/actions/runs/48577536164) completed successfully. The remote `main` ref was checked and pointed to `d4c42f8e7fd63680dcf0e086fc3c4d1c43378ce8`. The new calendar and planner screens, scheduler, and planning documentation files were confirmed present on `main`.
- **Verification limitation:** The successful workflow verified the bundle, imported the commits, and pushed them. It did **not** run the application's full frontend build, Rust test suite, or an interactive desktop runtime smoke test. Those checks must be run separately before treating the features as fully tested.
- **Status:** Resolved — the three requested changes are on GitHub `main`; the original local commit SHAs were replaced for the two feature commits because they were replayed on the newer remote base.
- **Prevention / lesson:** Before importing local commits, compare the local base with the live remote `main`. Prefer transferring the actual Git bundle or patch as a file, verify its checksum before applying it, replay commits on a fresh copy of the latest remote branch, preserve remote-only fixes, avoid force pushes, and avoid early-exit commands in pipelines guarded by `pipefail`. Verify the final remote ref and file presence, then run build/tests as a separate validation step.

---

## Additional incidents in the Accountability monorepo

### 6. Windows resource compiler error RC2176 while building Tauri

- **Date:** 2026-12-15
- **Context:** From the monorepo root, running `pnpm run tauri:desktop:check` invokes `apps/desktop/scripts/tauri-windows.ps1 check`.
- **Symptom:**
  ```
  error RC2176 : old DIB in ...\\apps\\desktop\\src-tauri\\icons\\icon.ico; pass it through SDKPAINT
  thread 'main' panicked ... tauri-winres ... RC.EXE failed to compile specified resource file
  ```
- **Diagnosis:** The Windows SDK resource compiler rejects the existing ICO's legacy DIB encoding. This is an icon-file format issue; `cargo clean` does not repair the file.
- **Important comparison:** The standalone `desktop-productivity` repository contained the same original ICO, so copying that ICO into the monorepo would not solve the problem.
- **Incorrect attempted fix:** Removing `icons/icon.ico` from `bundle.icon` was insufficient because the Windows resource-generation path still attempted to compile the ICO. The original icon configuration was restored in commit `81007811c8dc86563f818d7fc6f0693404cf73b0`.
- **Regeneration approach:** Tauri v2 provides an icon generator. From the **Accountability monorepo root**, with dependencies installed, run:
  ```cmd
  pnpm --filter focusos-desktop exec tauri icon apps/desktop/src-tauri/icons/icon.png
  ```
  This uses the existing PNG as the source and writes generated icon assets into the Tauri icon output directory. Do not use the old `.ico` as input. The PNG should be square; a 1024 × 1024 source is preferred for a complete icon set.
- **Alternative already committed:** Commit `3ceb3541f4c10b05509c9ff51ad5f9faa56a8510` replaced `apps/desktop/src-tauri/icons/icon.ico` with a PNG-backed ICO container built from the existing `icon.png`. This is a targeted replacement, not proof that the Windows build passes.
- **Verification commands (monorepo root):**
  ```cmd
  pnpm run tauri:desktop:check
  pnpm run tauri:desktop:dev
  pnpm run tauri:desktop:build
  ```
- **Status:** Fix committed; Windows verification must be confirmed by running the commands on the target machine. Do not mark resolved until `tauri:desktop:check` succeeds.
- **Prevention:** Preserve the Tauri icon configuration. Regenerate icon assets from a valid square PNG using the Tauri CLI rather than removing the ICO entry or repeatedly cleaning Cargo artifacts.

### 7. Mobile Expo start command and Metro cache behavior

- **Date:** 2026-12-15
- **Context:** From the Accountability monorepo root, starting the mobile app with `pnpm run dev:mobile -- --clear`.
- **Observed output:** Expo starts Metro and reports:
  ```
  Starting project at ...\\apps\\mobile
  Starting Metro Bundler
  warning: Bundler cache is empty, rebuilding (this may take a minute)
  Waiting on http://localhost:8081
  Logs for your project will appear below.
  Running...
  ```
- **Diagnosis:** This output means the Metro development server has started and is waiting for a client. It is not, by itself, a frozen command or a failed build. The `--clear` option intentionally discards Metro's transform cache, causing a slower cold rebuild.
- **Recommended commands (monorepo root):**
  ```powershell
  # Normal start; keep this terminal open
  pnpm run dev:mobile

  # Start and target a connected Android emulator/device
  pnpm run dev:mobile -- --android

  # Clear Metro cache only when troubleshooting cache-related issues
  pnpm run dev:mobile -- --clear
  ```
- **Web vs Android:** Metro output containing `Web Bundled` indicates that the web target is being bundled. It does not measure Android bundling or a production Android build. Use `--android` when the intention is to launch on Android.
- **Performance note:** The first run after clearing cache is expected to be slower. Later runs should reuse Metro's cache. Do not disable transforms or alter Metro/Babel configuration solely because a cold start takes longer.
- **Status:** Expo/Metro startup was observed to reach the running state. Android device launch and actual Android bundle timing still require device-side verification.

### 8. Metro cannot resolve extension-suffixed TypeScript exports from the shared domain package

- **Date:** 2026-12-14
- **Context:** Mobile Metro bundling from `apps/mobile`.
- **Symptom:**
  ```
  Unable to resolve "./progress.js" from "packages/domain/index.ts"
  ```
  The package source file was `packages/domain/progress.ts`, not `progress.js`.
- **Fix:** Shared TypeScript source exports in `packages/domain/index.ts` were changed to extensionless imports:
  ```ts
  export * from "./progress";
  export * from "./task-state";
  export * from "./app-blocking-policy";
  ```
- **Commit:** `ce35295d7adbd048e42c5ddab93622f764b22de6`.
- **Status:** Fix committed; retain extensionless source imports for Metro compatibility.

### 9. Root mobile development script did not resolve the Expo executable

- **Date:** 2026-12-14
- **Context:** Running the root mobile development script in the pnpm workspace.
- **Symptom:** The previous script used `pnpm --filter accountability exec expo start` and the shell reported that `expo` was not recognized.
- **Fix:** The root script now delegates to the mobile package's own start script:
  ```json
  "dev:mobile": "pnpm --filter accountability start"
  ```
  The mobile package's `start` script is `expo start`.
- **Commit:** `afc9433b350732efad79b649cc8a570cdcbfa6aa`.
- **Use:**
  ```powershell
  pnpm run dev:mobile
  ```
- **Status:** Script fix committed; Expo startup subsequently reached Metro's running state.

### 10. NativeWind CSS interop dependency missing during Metro bundling

- **Date:** 2026-12-14
- **Context:** Mobile Metro bundling with NativeWind v4.
- **Symptom:** Metro could not resolve the `react-native-css-interop` dependency used by NativeWind.
- **Fix:** Added `react-native-css-interop: 0.2.2` to `apps/mobile/package.json`, then install workspace dependencies:
  ```powershell
  pnpm install
  ```
- **Commit:** `478af20fc62c99c6f385451e23699e821d5994eb`.
- **Status:** Dependency fix committed; subsequent logs progressed beyond the original CSS interop resolution error.

## Monorepo command reference

Run these commands from the **Accountability repository root**, not from the standalone `desktop-productivity` folder:

```powershell
# Install workspace dependencies
pnpm install

# Start mobile Expo/Metro
pnpm run dev:mobile

# Start mobile on Android
pnpm run dev:mobile -- --android

# Start desktop frontend only
pnpm run dev:desktop

# Check desktop TypeScript
pnpm run check-types:desktop

# Build desktop frontend
pnpm run build:desktop

# Check Tauri/Rust native build on Windows
pnpm run tauri:desktop:check

# Run Tauri desktop app on Windows
pnpm run tauri:desktop:dev

# Build Windows desktop app
pnpm run tauri:desktop:build
```

**Path reminder:** The standalone repository uses `src-tauri/...` and npm scripts. The monorepo uses `apps/desktop/src-tauri/...`, `apps/desktop` package scripts, and pnpm workspace commands. Always check the current working directory before copying commands.

### 11. Expo cannot launch Android because ADB reports no connected device

- **Date:** 2026-12-15
- **Context:** Running from the Accountability monorepo root:
  ```powershell
  pnpm run dev:mobile -- --android
  ```
- **Symptom:**
  ```
  CommandError: No Android connected device found, and no emulators could be started automatically.
  Connect a device or create an emulator.
  ```
- **Diagnosis:** Expo itself started, but Android Debug Bridge (ADB) did not report an available Android device or booted emulator. This is a device/ADB connection issue, not a Metro bundling error.
- **Incorrect commands attempted:**
  ```powershell
  adb tcpip 192.168.29.85:5555
  adb tcpip
  ```
  `adb tcpip` accepts a **port number only**, not an IP address and port. For example, `adb tcpip 5555`. It also requires an already-connected device (normally over USB) to switch that device's ADB daemon to TCP/IP mode.
- **Recommended first diagnostic (PowerShell):**
  ```powershell
  adb kill-server
  adb start-server
  adb devices -l
  ```
  Interpret the output:
  - A device listed as `device`: ADB connection is ready.
  - `unauthorized`: unlock the phone and accept the USB debugging authorization prompt.
  - Empty device list: connect a USB device with USB debugging enabled, pair over Wireless debugging, or start an Android emulator.
- **Option A — Android 11+ Wireless debugging (recommended; no USB cable required):**
  1. Connect the phone and PC to the same trusted Wi-Fi network.
  2. On the phone, enable Developer options, then enable **Wireless debugging**.
  3. Open **Wireless debugging → Pair device with pairing code**. Keep that screen open; it shows a pairing IP/port and a pairing code.
  4. In PowerShell, use the exact pairing endpoint shown on the phone:
     ```powershell
     adb pair <phone-ip>:<pairing-port>
     ```
     Enter the pairing code when prompted.
  5. On the Wireless debugging main screen, find the separate **IP address & port** (the connect port; it is not necessarily the pairing port), then run:
     ```powershell
     adb connect <phone-ip>:<connect-port>
     adb devices -l
     ```
  6. Once the device appears with state `device`, start Expo:
     ```powershell
     pnpm run dev:mobile -- --android
     ```
- **Option B — Legacy ADB over TCP/IP (typically Android 10 and earlier, or when using USB to bootstrap):**
  1. Connect the phone to the PC with a data-capable USB cable. Enable USB debugging and accept the authorization prompt.
  2. Confirm it appears:
     ```powershell
     adb devices -l
     ```
  3. Switch the connected device to TCP/IP mode on port 5555:
     ```powershell
     adb tcpip 5555
     ```
  4. Find the phone's current Wi-Fi IPv4 address in its Wi-Fi network details, then connect:
     ```powershell
     adb connect <phone-ip>:5555
     adb devices -l
     ```
  5. After ADB lists the device as `device`, run `pnpm run dev:mobile -- --android`.
- **Windows socket error 10013:**
  - Observed error: `cannot connect ... An attempt was made to access a socket in a way forbidden by its access permissions. (10013)`.
  - This is a Windows socket permission/access failure. The supplied log alone does **not** prove whether the cause is Windows Defender Firewall/security software, VPN/network policy, an incorrect/stale phone IP/port, or Wi-Fi client isolation.
  - For Wireless debugging, use the exact current connect port displayed by Android; do not assume port 5555.
  - Test reachability using the actual endpoint:
    ```powershell
    Test-NetConnection <phone-ip> -Port <connect-port>
    ```
  - If blocked, check that phone and PC are on the same non-guest Wi-Fi, disable VPN temporarily if appropriate, and allow the Android SDK `adb.exe` through Windows Defender Firewall on the **Private** network profile. Do not disable the firewall globally or expose ADB to public networks.
  - If the endpoint/IP changed, repeat pairing or reconnect using the current values shown on the phone.
- **Option C — Android emulator:**
  1. Install/open Android Studio → Device Manager.
  2. Create a virtual device, download a system image if prompted, and boot the emulator.
  3. Confirm it appears in `adb devices -l`.
  4. Run `pnpm run dev:mobile -- --android`.
- **Verification:** ADB must list at least one Android target with state `device` before Expo can launch on Android. The provided log does not yet show a successful physical-device or emulator connection.
- **Status:** Open — command misuse is explained; actual ADB connectivity still needs verification on the user's PC.
- **References:** Android wireless debugging: https://developer.android.com/tools/adb#connect-to-a-device-over-wi-fi ; Expo Android device setup: https://docs.expo.dev/get-started/set-up-your-environment/?platform=android

### 12. Android development client red screen: TurboModuleRegistry cannot find PlatformConstants

- **Date:** 2026-12-15
- **Context:** Physical Android phone (ADB showed the device as `192.168.29.85:40505 device`, model `V2312`) while starting Expo from the monorepo root with:
  ```powershell
  pnpm run dev:mobile -- --android
  ```
- **Observed Metro output:** Expo opened the development-client deep link, Metro completed an Android bundle (first bundle took about 82 seconds), and the app opened on the phone. The app then displayed a red runtime screen:
  ```
  [runtime not ready]: Invariant Violation:
  TurboModuleRegistry.getEnforcing(...):
  'PlatformConstants' could not be found.
  Verify that a module by this name is registered in the native binary.
  ```
- **Diagnosis:** JavaScript bundling completed, but the installed native Android app did not expose the React Native `PlatformConstants` TurboModule expected by the JavaScript runtime. A stale or incompatible development-client/native binary is the leading hypothesis. This is not an ADB connectivity error and clearing Metro's cache alone will not add a missing native module.
- **Repository detail:** The `apps/mobile` package uses Expo SDK 54, React Native 0.81.5 and `expo-dev-client`. The repository tree does not contain a committed `apps/mobile/android/` directory. Expo therefore needs to generate the native Android project as part of the native run/build workflow.
- **Recommended rebuild procedure (run from the Accountability monorepo root):**
  1. Stop the running Metro process with `Ctrl+C`.
  2. Confirm the device is connected:
     ```powershell
     adb devices -l
     ```
     It must show the phone with state `device`.
  3. Generate/build/install the native development client:
     ```powershell
     pnpm --filter accountability android
     ```
     The package's `android` script runs `expo run:android`. Since the native Android project is not committed, Expo should generate it before invoking the Android build.
  4. After the build and installation succeed, start Metro:
     ```powershell
     pnpm run dev:mobile
     ```
     Open the installed Accountability development app on the phone.
- **Important precautions:** Do not use `expo prebuild --clean` as a first response. It deletes and regenerates native project files and can discard local native changes. The Android app-blocking implementation is delivered through the existing config plugin/native module; preserve it and verify it after native regeneration/build.
- **If the same error remains after rebuilding:** Do not repeatedly clear Metro cache or uninstall/reinstall at random. Capture the complete native build output, then run:
  ```powershell
  pnpm --filter accountability exec expo install --check
  pnpm --filter accountability exec expo-doctor
  ```
  Check for Expo SDK / React Native dependency mismatches and confirm the development client was actually rebuilt and installed on the same device. Also capture the first JavaScript red-screen error and relevant Android logcat lines.
- **Verification:** Not yet verified. The command above is the proposed corrective action; do not mark resolved until the app loads past the red screen on the physical device.
- **Status:** Open — likely stale/incompatible native development client; rebuild required to confirm.

### 13. Android native build fails in CMake/Ninja because Windows package paths are too long

- **Date:** 2026-12-15
- **Command:** `pnpm --filter accountability android`
- **Environment:** Windows; repository was located at `C:\Users\LENOVO\Desktop\demo-vault\raw\Projects\Accountability`.
- **Affected native modules:** `react-native-nitro-modules` and `react-native-worklets`, during `configureCMakeDebug[arm64-v8a]`.
- **Key log evidence:**
  ```
  The object file directory ... has 264 characters.
  The maximum full path to an object file is 250
  ...
  ninja: error: mkdir(CMakeFiles/cmTC_c200b.dir): No such file or directory
  ...
  CMake will not be able to correctly generate this project.
  ...
  CreateProcess error=2, The system cannot find the file specified
  ```
- **Diagnosis:** The pnpm virtual-store/package path is too long for the CMake/Ninja object-file path limit. The 264-character directory warning and Ninja directory-creation failure are the primary evidence. The later Gradle `CXX1428/CXX1429` errors are consequences of native CMake configuration failing, not evidence that the Android phone is disconnected.
- **Recommended fix:** Move the complete repository to a short path such as `C:\A\Accountability`. Moving the whole folder preserves the Git repository and generated native project.
  1. Stop Metro/Gradle and close terminals that are using the repository.
  2. From PowerShell:
     ```powershell
     New-Item -ItemType Directory -Force C:\A
     Move-Item "C:\Users\LENOVO\Desktop\demo-vault\raw\Projects\Accountability" "C:\A\Accountability"
     Set-Location C:\A\Accountability
     ```
  3. Reinstall workspace dependencies so pnpm recreates links/virtual-store paths in the new location:
     ```powershell
     Remove-Item -Recurse -Force .\node_modules
     pnpm install
     ```
     Do not delete `apps\mobile\android`; it contains the generated native project and may include local native configuration.
  4. Retry the native development-client build:
     ```powershell
     pnpm --filter accountability android
     ```
  5. If the build and installation succeed, start Metro separately:
     ```powershell
     pnpm run dev:mobile
     ```
- **Precautions:** Check `git status --short` before moving if there may be uncommitted changes. Moving the directory preserves them, but do not overwrite or discard them. Do not run `expo prebuild --clean`; it is not needed to solve this path-length issue and could regenerate native files.
- **Verification:** Not yet verified. The build must complete successfully before the earlier `PlatformConstants` runtime error can be retested.
- **Status:** Open — short-path relocation and rebuild required.

