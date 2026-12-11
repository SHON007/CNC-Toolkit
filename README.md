# CNC-Toolkit

**CNC-Toolkit** is a hybrid Android and Web workbench for CNC programmers, machinists, setup technicians, and manufacturing engineers. It combines G/M-code and cycle analysis, controller alarms and diagnostics, multi-axis configurations, 3D milling / lathe / CAD wireframe simulations, a multi-language settings panel, JSON settings and analysis import/export, quick access to Materializr CAD, and automated Android APK builds via GitHub Actions.

---

## 1. Architecture & Core Components

- **Android Host App (app/src/main/java/bg/cnctoolkit/MainActivity.java):** Hosts the web workbench inside Android and handles multi-file / URI selection safely using ClipData.getItemAt(i).getUri() with null checks.
- **Unified Web Workbench (app/src/main/assets/index.html):** Provides safe HTML escaping (escapeHtml), motion and cycle interpretation, controller diagnostics and alarm lookups (including Heidenhain and SINUMERIK), digital twin views, analytics, and an external sources catalog (app/src/main/assets/sources_catalog.json).
- **Core & Test Suite (src/core/__tests__/):** Includes automated checks in cncToolkit.test.ts and unifiedIntelligenceEngine.test.ts covering core logic, catalogs, UI controls, simulation extensions, import/export, and external links.

---

## 2. Menus, Settings, Simulations & Controls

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

### 2.3. G/M-Code, Planes, Subprograms & Alarms
- Handles modal/coordinate motion (G90/G91), arc approximation (G02/G03), plane/retract handling (G98/G99), and subprograms/program control (M98/M99).
- Integrates alarm databases, diagnostics, digital twin state, and reference links from sources_catalog.json.

---

## 3. Import, Export & External Resources

- **Telemetry / CSV / NC Import:** Load telemetry, CSV, and NC program data into the workbench.
- **Export Settings JSON (#cnc-export-settings-btn):** Downloads current settings and simulation/view parameters as cnc-toolkit-settings.json.
- **Import Settings JSON (#cnc-import-settings-btn / #cnc-import-settings-file):** Validates and applies settings from a JSON file and saves them to localStorage.
- **Export Analysis / Data (#cnc-export-analysis-btn):** Generates and downloads cnc-toolkit-analysis.json containing current settings, status summaries, and active buffers.
- **Materializr CAD (#cnc-open-materializr-btn):** Opens https://github.com/materializr-cad/materializr in a new tab/window with noopener,noreferrer.

---

## 4. Local Testing, Mirror Sync & CI/CD

- **Run Tests:** Execute npx --yes tsx src/core/__tests__/cncToolkit.test.ts and npx --yes tsx src/core/__tests__/unifiedIntelligenceEngine.test.ts.
- **Mirror Folder Sync:** Keep E:\Downloads C\CNC-Toolkit-main synchronized with updated files.
- **GitHub Actions Build:** Pushing to main triggers gradle assembleDebug (JDK 17, Gradle 8.7) and publishes build tags / debug APK artifacts in GitHub Actions and Releases.
