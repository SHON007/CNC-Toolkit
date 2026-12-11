# CNC-Toolkit

**CNC-Toolkit** is a hybrid Android and Web workbench for CNC programmers, machinists, setup technicians, and manufacturing engineers. It combines G/M-code and cycle analysis, controller alarms and diagnostics, multi-axis configurations, 3D milling / lathe / CAD wireframe simulations, speeds & feeds calculation, stock travel limit checks, a multi-language settings panel, JSON settings and analysis import/export, quick access to Materializr CAD, AnythingLLM, and CNC Machining Calculator, plus automated Android APK builds via GitHub Actions.

---

## 1. Architecture & Core Components

- **Android Host App (app/src/main/java/bg/cnctoolkit/MainActivity.java):** Hosts the web workbench inside Android and handles multi-file / URI selection safely using ClipData.getItemAt(i).getUri() with null checks.
- **Unified Web Workbench (app/src/main/assets/index.html):** Provides safe HTML escaping (escapeHtml), motion and cycle interpretation, controller diagnostics and alarm lookups (including Heidenhain and SINUMERIK), digital twin views, analytics, speeds & feeds calculation with finite-number guards, stock travel guard checks, strict IPv4/host/protocol validation, focus-safe rendering, cached DOM lookups, native bridge mode indicators, and an external sources catalog (app/src/main/assets/sources_catalog.json).
- **Core & Test Suite (src/core/__tests__/):** Includes automated checks in cncToolkit.test.ts and unifiedIntelligenceEngine.test.ts covering core logic, catalogs, UI controls, simulation extensions, import/export, speeds & feeds, stock guard checks, lifecycle cleanup, storage type normalization, deduplicated offline cases, and external links.

---

## 2. Menus, Settings, Simulations & Tools

### 2.1. Settings Panel (#cnc-settings-panel)
- **Languages (#cnc-set-lang):** Supports 6 interface languages (BG, EN, DE, FR, ES, IT) and updates the document language state.
- **Font Size (#cnc-set-font):** Switch between Small (12px), Normal (14px), and Large (16px) text sizing.
- **Controller Profile (#cnc-set-ctrl):** Select Auto, Fanuc, Heidenhain TNC 640, or SINUMERIK.
- **Theme Switcher (#cnc-set-theme):** Switch between Dark (dark), Light (light), and High Contrast (high-contrast) themes.
- **Axes Configuration (#cnc-set-axes):** Choose 2-axis (2-axis), 3-axis (3-axis), 5-axis (5-axis), or Multi-axis 6+ (multi-axis) and keep simulation axis controls in sync.
- **Panel Visibility, Reset & Persistence:** Toggle panel body visibility, restore default settings, and persist preferences automatically in localStorage.

### 2.2. Simulation Modes, Cameras & Workpiece Parameters (#cnc-sim-io-toolbar)
- **Simulation Modes (#cnc-sim-mode-select):** Switch between VMC 3D Mill (vmc-3d), CNC Lathe X/Z (lathe-xz), and CAD Wireframe / 3D (cad-wireframe).
- **Camera & Viewpoints (#cnc-cam-view-select):** Switch between Isometric 3D (iso-3d), Top XY (top-xy), Front XZ (front-xz), Side YZ (side-yz), Tool / TCP Focus (tcp-focus / tool-tcp), Machine Outside (outside), and Door / Workpiece (door).
- **Workpiece & Visual Controls:** Configure stock dimensions Width (W, 10-5000 mm), Depth (D, 10-5000 mm), and Height (H, 1-2000 mm), select stock material (Steel, Aluminum, Brass, Titanium), toggle Wireframe mode (#cnc-wireframe-cb), and enable Compact Simulation height with bounded point rendering (MAX_SIM_POINTS) and requestAnimationFrame animation.

### 2.3. Speeds & Feeds Calculator and Stock Travel Guard (#cnc-rpm-feed-guard-panel)
- **Speeds & Feeds Calculator (#cnc-calc-vc, #cnc-calc-dia, #cnc-calc-teeth, #cnc-calc-fz, #cnc-calc-run-btn, #cnc-rf-reset-btn):** Computes spindle speed (RPM) from cutting speed (Vc) and diameter (D), and feed rate (mm/min) from tooth load (fz) and flute/tooth count (z), persisting inputs in localStorage without interrupting active input focus, with one-click default reset.
- **Stock Travel Limit Guard (#cnc-guard-maxx, #cnc-guard-maxy, #cnc-guard-maxz, #cnc-guard-check-btn):** Compares workpiece dimensions (W, D, H) against machine travel limits (Max X, Max Y, Max Z) across the active simulation mode with live input updates and flags any axis over-travel.

### 2.4. Sidemenu Device Controls, QR Camera, IP Link & Offline AI (#cnc-sidemenu-device-btn)
- **Bluetooth & Wi-Fi Toggles (#cnc-bt-toggle-btn, #cnc-wifi-toggle-btn):** Toggle Bluetooth and Wi-Fi states and bridge to Android hooks safely when available.
- **Bluetooth Device Pairing (#cnc-bt-device-select, #cnc-bt-scan-btn, #cnc-bt-connect-btn):** Scan, select, and connect to Bluetooth CNC/serial/pendant devices with explicit [Native Bridge] / [Web/Demo] status feedback.
- **QR Camera Scanner (#cnc-qr-start-btn, #cnc-qr-stop-btn, #cnc-qr-apply-btn):** Start/stop camera preview (facingMode environment), scan QR codes via BarcodeDetector when supported, release camera resources on visibilitychange and pagehide, and apply validated endpoints to IP connection settings.
- **IP CNC / Server Connection (#cnc-ip-proto, #cnc-ip-host, #cnc-ip-port, #cnc-ip-connect-btn, #cnc-ip-disconnect-btn):** Validate IPv4/hostname, port, and allowed protocols (http, https, ws, wss, tcp) for a CNC controller or server.
- **Offline AI Assistant (#cnc-offline-ai-query, #cnc-offline-ai-run-btn, #cnc-offline-ai-save-btn):** Diagnose CNC alarms/errors and get step-by-step solutions with zero network connectivity, with deduplicated and bounded custom case storage (up to 100 entries, length-capped) in localStorage.

---

## 3. Import, Export & External Resources

- **Telemetry / CSV / NC Import:** Load telemetry, CSV, and NC program data into the workbench.
- **Export Settings JSON (#cnc-export-settings-btn):** Downloads current settings and simulation/view parameters as cnc-toolkit-settings.json.
- **Import Settings JSON (#cnc-import-settings-btn / #cnc-import-settings-file):** Validates and applies settings from a JSON file and saves them to localStorage.
- **Export Analysis / Data (#cnc-export-analysis-btn):** Generates and downloads cnc-toolkit-analysis.json containing current settings, status summaries, and active buffers.
- **Materializr CAD (#cnc-open-materializr-btn):** Opens https://github.com/materializr-cad/materializr in a new tab/window with noopener,noreferrer.
- **AnythingLLM (#cnc-open-anything-llm-btn):** Standalone LLM button opening https://github.com/Mintplex-Labs/anything-llm.
- **CNC Machining Calculator (#cnc-open-machining-calc-btn, #cnc-sidemenu-calc-btn):** Opens https://github.com/lilu1626/cnc-machining-calculator from both the toolbar and sidemenu.

---

## 4. Local Testing, Mirror Sync & CI/CD

- **Run Tests:** Execute npx --yes tsx src/core/__tests__/cncToolkit.test.ts and npx --yes tsx src/core/__tests__/unifiedIntelligenceEngine.test.ts.
- **Mirror Folder Sync:** Keep E:\Downloads C\CNC-Toolkit-main synchronized with updated files.
- **GitHub Actions Build:** Pushing to main triggers gradle assembleDebug (JDK 17, Gradle 8.7) and publishes build tags / debug APK artifacts in GitHub Actions and Releases.
