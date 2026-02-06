# Readest Plugin SDK — Technical Specification

## Overview

A standalone plugin SDK for the [Readest](https://github.com/readest/readest) ebook reader (Tauri v2 + Next.js). Designed as a drop-in package that Readest (or any Tauri/Next.js reader) can adopt to support third-party extensions. Ships with a reference plugin ("Booksmith") that integrates LLM-powered EPUB editing and annotation.

**Design inspirations:** Obsidian's plugin API (lifecycle + manifest), VS Code's extension model (commands + panels + context menus), Tauri v2's sidecar system (external binary management).

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Readest Host App (Tauri v2 + Next.js)                  │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐ │
│  │ Plugin Loader │  │ Plugin       │  │ Extension     │ │
│  │ & Registry   │──│ Sandbox      │──│ Points        │ │
│  └──────────────┘  └──────────────┘  └───────────────┘ │
│         │                                    │          │
│  ┌──────┴──────────────────────────────────┐│          │
│  │          Host API (exposed to plugins)   ││          │
│  │  BookAPI | AnnotationAPI | UI API | Cmd  ││          │
│  └──────────────────────────────────────────┘│          │
│                                              │          │
│  ┌───────────────────────────────────────────┘          │
│  │  Extension Points:                                   │
│  │  • Sidebar Panels    • Context Menu Items            │
│  │  • Toolbar Buttons   • Settings Pages                │
│  │  • Annotation Layers • Content Transforms            │
│  │  • Commands          • Status Bar Items              │
│  └──────────────────────────────────────────────────────┘
│                        │
│          ┌─────────────┼─────────────┐
│          ▼             ▼             ▼
│  ┌─────────────┐ ┌──────────┐ ┌──────────┐
│  │  Booksmith  │ │  Hello   │ │  Word    │  ... plugins
│  │  Plugin     │ │  World   │ │  Count   │
│  └──────┬──────┘ └──────────┘ └──────────┘
│         │
│         │ HTTP/IPC
│         ▼
│  ┌─────────────┐
│  │  Python     │  (Tauri sidecar — managed lifecycle)
│  │  Sidecar    │
│  └─────────────┘
└─────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

1. **Plugins are ES modules** loaded dynamically at runtime. Each plugin exports a class extending `ReadestPlugin`.
2. **Declarative registration** — plugins declare capabilities in `plugin.json` manifest, register handlers in `onLoad()`, clean up in `onUnload()`.
3. **Sandboxed execution** — plugins run in isolated scope, accessing host functionality only through the provided API object.
4. **Backend communication** via three strategies: Tauri sidecar (managed child process), HTTP to external service, or pure frontend (no backend).
5. **UI via React components** — plugins provide React components for panels, settings, etc. The host renders them in designated slots.

---

## Plugin Manifest (`plugin.json`)

Every plugin must include a `plugin.json` at its root:

```json
{
  "id": "booksmith",
  "name": "Booksmith",
  "version": "1.0.0",
  "description": "LLM-powered EPUB editing, filtering, and annotation",
  "author": "Booksmith Contributors",
  "license": "MIT",
  "homepage": "https://github.com/Firindil/booksmith",

  "sdk": ">=0.1.0",
  "platforms": ["windows", "macos", "linux"],

  "main": "./dist/index.js",
  "styles": "./dist/styles.css",

  "permissions": [
    "book:read",
    "book:metadata",
    "chapter:read",
    "chapter:transform",
    "annotations:read",
    "annotations:write",
    "ui:panel",
    "ui:contextMenu",
    "ui:toolbar",
    "ui:settings",
    "network:localhost",
    "sidecar:spawn"
  ],

  "sidecar": {
    "command": "booksmith-server",
    "args": ["--port", "${port}"],
    "healthCheck": "/api/health",
    "healthTimeout": 10000
  },

  "commands": [
    {
      "id": "booksmith.cleanChapter",
      "title": "Booksmith: Clean Current Chapter",
      "keybinding": "Ctrl+Shift+C"
    },
    {
      "id": "booksmith.annotateSelection",
      "title": "Booksmith: Annotate Selection"
    },
    {
      "id": "booksmith.filterContent",
      "title": "Booksmith: Filter Content Settings"
    },
    {
      "id": "booksmith.estimateCost",
      "title": "Booksmith: Estimate Processing Cost"
    }
  ],

  "panels": [
    {
      "id": "booksmith.main",
      "title": "Booksmith",
      "icon": "wand",
      "location": "sidebar"
    },
    {
      "id": "booksmith.annotations",
      "title": "Annotations",
      "icon": "message-square",
      "location": "sidebar"
    }
  ],

  "contextMenuItems": [
    {
      "id": "booksmith.annotatePassage",
      "title": "Annotate with Booksmith",
      "context": "text-selection"
    },
    {
      "id": "booksmith.cleanSelection",
      "title": "Clean with Booksmith",
      "context": "text-selection"
    }
  ],

  "settings": {
    "schema": {
      "apiKey": {
        "type": "string",
        "title": "Anthropic API Key",
        "description": "Your API key for Claude",
        "secret": true
      },
      "defaultModel": {
        "type": "string",
        "title": "Default Model",
        "enum": ["claude-haiku-4-5-20251001", "claude-sonnet-4-5-20250929", "claude-opus-4-6"],
        "default": "claude-sonnet-4-5-20250929"
      },
      "parallelWorkers": {
        "type": "number",
        "title": "Parallel Workers",
        "description": "Number of chapters to process concurrently",
        "default": 4,
        "minimum": 1,
        "maximum": 16
      },
      "filterProfile": {
        "type": "string",
        "title": "Content Filter Profile",
        "enum": ["strict", "moderate", "minimal", "none"],
        "default": "none"
      }
    }
  }
}
```

---

## Plugin Lifecycle

```
install → load → activate → [running] → deactivate → unload → uninstall
                                 │
                          onBookOpen()
                          onChapterLoad()
                          onTextSelect()
                          ...event handlers...
```

### Lifecycle Methods

```typescript
abstract class ReadestPlugin {
  // Called when plugin is loaded — register commands, handlers, UI
  abstract onLoad(api: PluginAPI): Promise<void>;

  // Called when plugin is unloaded — clean up resources
  abstract onUnload(): Promise<void>;

  // Optional: called when plugin is first installed
  onInstall?(): Promise<void>;

  // Optional: called when plugin is removed
  onUninstall?(): Promise<void>;
}
```

---

## Host API (exposed to plugins)

The `PluginAPI` object is the plugin's gateway to the host application. Plugins receive it in `onLoad()`.

### PluginAPI

```typescript
interface PluginAPI {
  // Sub-APIs
  books: BookAPI;
  annotations: AnnotationAPI;
  ui: UIAPI;
  commands: CommandAPI;
  settings: SettingsAPI;
  sidecar: SidecarAPI;
  storage: StorageAPI;

  // Plugin metadata
  readonly pluginId: string;
  readonly pluginDir: string;
  readonly version: string;
}
```

### BookAPI

```typescript
interface BookAPI {
  // Current book
  getCurrentBook(): Promise<Book | null>;
  onBookOpen(handler: (book: Book) => void): Disposable;
  onBookClose(handler: (book: Book) => void): Disposable;

  // Chapters
  getCurrentChapter(): Promise<Chapter | null>;
  getChapter(index: number): Promise<Chapter>;
  getChapterCount(): Promise<number>;
  getAllChapters(): Promise<ChapterSummary[]>;
  onChapterLoad(handler: (chapter: Chapter) => void): Disposable;

  // Content access
  getChapterHTML(chapterIndex: number): Promise<string>;
  getChapterText(chapterIndex: number): Promise<string>;
  getSelectedText(): Promise<TextSelection | null>;
  onTextSelect(handler: (selection: TextSelection) => void): Disposable;

  // Content transformation (requires chapter:transform permission)
  transformChapterHTML(chapterIndex: number, html: string): Promise<void>;
  transformParagraph(chapterIndex: number, paragraphIndex: number, html: string): Promise<void>;

  // Book metadata
  getMetadata(): Promise<BookMetadata>;
}
```

### AnnotationAPI

```typescript
interface AnnotationAPI {
  // Read annotations
  getAnnotations(chapterIndex?: number): Promise<Annotation[]>;
  onAnnotationCreate(handler: (annotation: Annotation) => void): Disposable;
  onAnnotationDelete(handler: (annotationId: string) => void): Disposable;

  // Create annotations (requires annotations:write permission)
  createAnnotation(annotation: NewAnnotation): Promise<Annotation>;
  createAnnotations(annotations: NewAnnotation[]): Promise<Annotation[]>;
  deleteAnnotation(annotationId: string): Promise<void>;

  // Annotation layers (plugin-specific annotation groups)
  createLayer(layer: AnnotationLayer): Promise<string>;
  getLayer(layerId: string): Promise<AnnotationLayer | null>;
  setLayerVisible(layerId: string, visible: boolean): Promise<void>;
  deleteLayer(layerId: string): Promise<void>;
}
```

### UIAPI

```typescript
interface UIAPI {
  // Panels
  registerPanel(panelId: string, component: React.ComponentType<PanelProps>): Disposable;
  showPanel(panelId: string): void;
  hidePanel(panelId: string): void;

  // Toolbar
  registerToolbarButton(button: ToolbarButton): Disposable;

  // Context menu
  registerContextMenuItem(item: ContextMenuItem): Disposable;

  // Settings page
  registerSettingsPage(component: React.ComponentType<SettingsProps>): Disposable;

  // Status bar
  registerStatusBarItem(item: StatusBarItem): Disposable;
  updateStatusBarItem(itemId: string, updates: Partial<StatusBarItem>): void;

  // Notifications
  showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;
  showProgress(title: string, task: (progress: ProgressReporter) => Promise<void>): Promise<void>;

  // Modals
  showModal(component: React.ComponentType<ModalProps>): Promise<void>;
  showConfirm(title: string, message: string): Promise<boolean>;
}
```

### CommandAPI

```typescript
interface CommandAPI {
  // Register command handlers (for commands declared in plugin.json)
  registerCommand(commandId: string, handler: (...args: any[]) => void | Promise<void>): Disposable;

  // Execute commands (own or other plugins')
  executeCommand(commandId: string, ...args: any[]): Promise<void>;

  // List available commands
  getCommands(): CommandInfo[];
}
```

### SidecarAPI

```typescript
interface SidecarAPI {
  // Lifecycle
  start(): Promise<void>;
  stop(): Promise<void>;
  restart(): Promise<void>;
  isRunning(): Promise<boolean>;

  // Communication
  getPort(): number;
  getBaseUrl(): string;
  fetch(path: string, options?: RequestInit): Promise<Response>;

  // Events
  onStart(handler: () => void): Disposable;
  onStop(handler: (code: number | null) => void): Disposable;
  onError(handler: (error: Error) => void): Disposable;
  onStdout(handler: (data: string) => void): Disposable;
  onStderr(handler: (data: string) => void): Disposable;
}
```

### SettingsAPI

```typescript
interface SettingsAPI {
  // Read/write plugin settings (scoped to this plugin)
  get<T>(key: string): T | undefined;
  get<T>(key: string, defaultValue: T): T;
  set(key: string, value: any): Promise<void>;
  getAll(): Record<string, any>;

  // Listen for changes
  onChange(key: string, handler: (newValue: any, oldValue: any) => void): Disposable;
}
```

### StorageAPI

```typescript
interface StorageAPI {
  // Per-plugin persistent storage (JSON-serializable)
  read(key: string): Promise<any>;
  write(key: string, value: any): Promise<void>;
  delete(key: string): Promise<void>;
  list(): Promise<string[]>;

  // File storage in plugin's data directory
  getDataPath(filename: string): string;
  readFile(filename: string): Promise<Uint8Array>;
  writeFile(filename: string, data: Uint8Array): Promise<void>;
}
```

---

## Data Types

```typescript
interface Book {
  id: string;
  title: string;
  author: string;
  filePath: string;
  format: 'epub' | 'mobi' | 'pdf';
  metadata: BookMetadata;
}

interface BookMetadata {
  title: string;
  author: string;
  language: string;
  publisher?: string;
  date?: string;
  description?: string;
  isbn?: string;
  subjects?: string[];
  cover?: string; // base64 or URL
}

interface Chapter {
  index: number;
  title: string;
  href: string;
  html: string;
  text: string;
  wordCount: number;
}

interface ChapterSummary {
  index: number;
  title: string;
  href: string;
  wordCount: number;
}

interface TextSelection {
  text: string;
  chapterIndex: number;
  startOffset: number;
  endOffset: number;
  paragraphIndex?: number;
  surroundingContext?: string;
}

interface Annotation {
  id: string;
  pluginId: string;
  layerId?: string;
  chapterIndex: number;
  startOffset: number;
  endOffset: number;
  type: 'footnote' | 'highlight' | 'comment' | 'sidebar';
  content: string;
  style?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

interface NewAnnotation {
  chapterIndex: number;
  startOffset: number;
  endOffset: number;
  type: 'footnote' | 'highlight' | 'comment' | 'sidebar';
  content: string;
  style?: string;
  layerId?: string;
  metadata?: Record<string, any>;
}

interface AnnotationLayer {
  id?: string;
  pluginId: string;
  name: string;
  description?: string;
  color?: string;
  visible: boolean;
}

interface Disposable {
  dispose(): void;
}

interface ToolbarButton {
  id: string;
  icon: string;
  tooltip: string;
  onClick: () => void;
  position?: 'left' | 'right';
}

interface ContextMenuItem {
  id: string;
  title: string;
  context: 'text-selection' | 'chapter-list' | 'annotation' | 'book-library';
  icon?: string;
  condition?: (ctx: MenuContext) => boolean;
  handler: (ctx: MenuContext) => void;
}

interface MenuContext {
  selection?: TextSelection;
  chapter?: ChapterSummary;
  annotation?: Annotation;
  book?: Book;
}

interface StatusBarItem {
  id: string;
  text: string;
  tooltip?: string;
  icon?: string;
  onClick?: () => void;
  position?: 'left' | 'right';
}

interface PanelProps {
  api: PluginAPI;
  visible: boolean;
}

interface SettingsProps {
  api: PluginAPI;
  settings: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

interface ModalProps {
  api: PluginAPI;
  close: () => void;
}

interface ProgressReporter {
  report(progress: number, message?: string): void; // progress: 0-100
}

interface CommandInfo {
  id: string;
  title: string;
  pluginId: string;
  keybinding?: string;
}
```

---

## Plugin Loader

The `PluginLoader` discovers, validates, and manages plugin lifecycles.

### Discovery

Plugins live in a `plugins/` directory inside the app's data folder:
```
~/.readest/plugins/
  booksmith/
    plugin.json
    dist/
      index.js
      styles.css
  word-count/
    plugin.json
    dist/
      index.js
```

Or installed as npm packages:
```
node_modules/@readest-plugins/booksmith/
  plugin.json
  dist/index.js
```

### Loading Order

1. Scan plugin directories for `plugin.json` files
2. Validate manifest (schema check, version compatibility)
3. Check permissions against user-approved permissions
4. Load plugin module (`import(main)`)
5. Instantiate plugin class
6. Call `onLoad(api)` with sandboxed API
7. Register declared UI components, commands, etc.

### Sandboxing

Plugins receive a `PluginAPI` proxy that:
- Scopes storage/settings to the plugin's namespace
- Enforces declared permissions (e.g., `chapter:transform` required for `transformChapterHTML`)
- Wraps all calls with error boundaries
- Tracks disposables for automatic cleanup on unload

---

## Sidecar Management

For plugins that need a backend process (like Booksmith's Python server):

### Lifecycle

1. Plugin declares `sidecar` in manifest
2. On first use (lazy) or on plugin load (eager), SDK spawns the process via Tauri's shell API
3. SDK assigns a random available port, substitutes `${port}` in args
4. SDK polls the `healthCheck` endpoint until it responds (up to `healthTimeout` ms)
5. SDK exposes `SidecarAPI` to plugin for HTTP communication
6. On plugin unload, SDK sends SIGTERM and waits for graceful shutdown
7. On app exit, all sidecars are terminated

### Port Assignment

```typescript
// SDK handles port allocation automatically
const port = await findAvailablePort(9100, 9200);
sidecar.start({ port });
```

### Communication Pattern

```typescript
// Plugin code — talk to sidecar via SidecarAPI
const response = await api.sidecar.fetch('/api/clean-chapter', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    chapter_html: chapterHtml,
    config: { model: settings.defaultModel }
  })
});
const result = await response.json();
```

---

## Reference Plugin: Booksmith

The Booksmith plugin serves as the reference implementation, demonstrating every extension point.

### Features

1. **Sidebar Panel** — main control panel with:
   - Book status (loaded, chapters count, estimated cost)
   - Quick actions (clean all, clean chapter, filter settings)
   - Processing progress (real-time per-chapter progress)
   - Model routing configuration

2. **Annotation Layer** — LLM-generated commentary:
   - Toggle annotation visibility
   - Multiple commentary styles (scholarly, historical, funny)
   - On-demand annotation generation for selected passages

3. **Context Menu** — right-click on selected text:
   - "Annotate with Booksmith" — generate commentary for selection
   - "Clean with Booksmith" — process selected passage

4. **Toolbar Button** — quick toggle for annotation layer visibility

5. **Settings Page** — API key, model selection, parallel workers, filter profile

6. **Commands** — keyboard-accessible actions registered in command palette

7. **Sidecar** — Python FastAPI server wrapping the Booksmith library:
   - `POST /api/clean-chapter` — run analysis + cleaning on a chapter
   - `POST /api/annotate` — generate annotations for passages
   - `POST /api/estimate-cost` — estimate API costs
   - `POST /api/filter-settings` — get/set content filter configuration
   - `GET /api/health` — health check

### Sidecar Server Endpoints

```
POST /api/health
  → { "status": "ok", "version": "1.0.0" }

POST /api/analyze-chapter
  → { "chapter_html": "...", "config": {...} }
  ← { "decision": "FILTER", "paragraphs": [...] }

POST /api/clean-chapter
  → { "chapter_html": "...", "config": {...}, "prompts": {...} }
  ← { "changes": [{"index": 0, "original": "...", "cleaned": "..."}], ... }

POST /api/annotate-passages
  → { "chapter_html": "...", "styles": ["scholarly"], "count": 3 }
  ← { "annotations": [{"offset": 100, "end": 200, "content": "...", "style": "scholarly"}] }

POST /api/estimate-cost
  → { "book_stats": {"chapters": 30, "words": 80000}, "workflow": "filter" }
  ← { "estimated_cost": 1.50, "breakdown": {...} }

GET /api/filter-profiles
  ← { "profiles": ["strict", "moderate", "minimal"] }
```

---

## Project Structure

```
readest-plugin-sdk/
│
├── packages/
│   └── sdk/                          # Core SDK package (@readest/plugin-sdk)
│       ├── src/
│       │   ├── index.ts              # Public exports
│       │   │
│       │   ├── types/                # TypeScript interfaces
│       │   │   ├── index.ts          # Re-exports all types
│       │   │   ├── manifest.ts       # PluginManifest type + validation
│       │   │   ├── plugin.ts         # ReadestPlugin base class
│       │   │   ├── api.ts            # PluginAPI and sub-API interfaces
│       │   │   ├── data.ts           # Book, Chapter, Annotation, etc.
│       │   │   ├── ui.ts             # UI component prop types
│       │   │   └── events.ts         # Event types and Disposable
│       │   │
│       │   ├── loader/               # Plugin discovery & lifecycle
│       │   │   ├── PluginLoader.ts   # Scans, validates, loads plugins
│       │   │   ├── PluginRegistry.ts # Tracks active plugins, handles lookup
│       │   │   └── PluginSandbox.ts  # Permission-scoped API proxy
│       │   │
│       │   ├── api/                  # Host API implementations
│       │   │   ├── BookAPIImpl.ts    # Book/chapter access
│       │   │   ├── AnnotationAPIImpl.ts
│       │   │   ├── UIAPIImpl.ts      # Panel/toolbar/menu registration
│       │   │   ├── CommandAPIImpl.ts # Command registry integration
│       │   │   ├── SidecarAPIImpl.ts # Sidecar process management
│       │   │   ├── SettingsAPIImpl.ts
│       │   │   └── StorageAPIImpl.ts
│       │   │
│       │   ├── components/           # React components for host integration
│       │   │   ├── PluginManager.tsx  # Install/enable/disable UI
│       │   │   ├── PluginPanel.tsx    # Renders a plugin's sidebar panel
│       │   │   ├── PluginToolbar.tsx  # Renders plugin toolbar buttons
│       │   │   ├── PluginContextMenu.tsx  # Injects plugin menu items
│       │   │   ├── PluginSettings.tsx # Renders plugin settings pages
│       │   │   ├── PluginStatusBar.tsx
│       │   │   └── ProgressOverlay.tsx
│       │   │
│       │   ├── hooks/                # React hooks for host app
│       │   │   ├── usePlugins.ts     # Access plugin registry from React
│       │   │   ├── usePluginPanels.ts
│       │   │   ├── usePluginCommands.ts
│       │   │   └── usePluginAnnotations.ts
│       │   │
│       │   └── utils/
│       │       ├── permissions.ts    # Permission checking logic
│       │       ├── validation.ts     # Manifest schema validation
│       │       ├── port.ts           # Available port finder
│       │       └── disposable.ts     # Disposable collection helper
│       │
│       ├── package.json
│       ├── tsconfig.json
│       └── vitest.config.ts
│
├── plugins/
│   └── booksmith/                    # Reference plugin
│       ├── src/
│       │   ├── index.ts              # BooksmithPlugin extends ReadestPlugin
│       │   ├── panels/
│       │   │   ├── MainPanel.tsx     # Main control sidebar
│       │   │   └── AnnotationPanel.tsx
│       │   ├── commands/
│       │   │   ├── cleanChapter.ts
│       │   │   ├── annotateSelection.ts
│       │   │   ├── filterContent.ts
│       │   │   └── estimateCost.ts
│       │   ├── settings/
│       │   │   └── BooksmithSettings.tsx
│       │   ├── sidecar/
│       │   │   ├── client.ts         # Typed HTTP client for sidecar API
│       │   │   └── types.ts          # Sidecar request/response types
│       │   └── utils/
│       │       └── costFormatter.ts
│       ├── server/                   # Python sidecar server
│       │   ├── __init__.py
│       │   ├── app.py               # FastAPI app wrapping Booksmith
│       │   ├── routes/
│       │   │   ├── __init__.py
│       │   │   ├── health.py
│       │   │   ├── clean.py
│       │   │   ├── annotate.py
│       │   │   └── estimate.py
│       │   └── requirements.txt
│       ├── plugin.json
│       ├── package.json
│       └── tsconfig.json
│
├── examples/
│   ├── hello-world/                  # Minimal plugin (10 lines)
│   │   ├── src/
│   │   │   └── index.ts
│   │   ├── plugin.json
│   │   └── package.json
│   │
│   └── word-count/                   # Simple stats plugin
│       ├── src/
│       │   ├── index.ts
│       │   └── panels/
│       │       └── StatsPanel.tsx
│       ├── plugin.json
│       └── package.json
│
├── package.json                      # Root monorepo package
├── pnpm-workspace.yaml
├── tsconfig.base.json                # Shared TS config
├── SPEC.md                           # This file
├── CLAUDE.md                         # Build instructions
└── README.md                         # Public documentation
```

---

## Implementation Order

Build in this order. Each step should result in code that compiles and passes tests.

### Phase 1: Types & Base Class (Foundation)
1. `packages/sdk/src/types/data.ts` — all data interfaces
2. `packages/sdk/src/types/events.ts` — Disposable, event types
3. `packages/sdk/src/types/manifest.ts` — PluginManifest type
4. `packages/sdk/src/types/api.ts` — all API interfaces
5. `packages/sdk/src/types/ui.ts` — UI prop types
6. `packages/sdk/src/types/plugin.ts` — ReadestPlugin abstract class
7. `packages/sdk/src/types/index.ts` — re-exports
8. `packages/sdk/src/index.ts` — public API exports

### Phase 2: Utilities
1. `packages/sdk/src/utils/disposable.ts` — DisposableCollection
2. `packages/sdk/src/utils/permissions.ts` — permission checker
3. `packages/sdk/src/utils/validation.ts` — manifest validator (JSON schema style)
4. `packages/sdk/src/utils/port.ts` — available port finder

### Phase 3: Core Runtime
1. `packages/sdk/src/loader/PluginRegistry.ts` — plugin state management
2. `packages/sdk/src/loader/PluginSandbox.ts` — permission-enforced API proxy
3. `packages/sdk/src/loader/PluginLoader.ts` — discovery, validation, lifecycle

### Phase 4: API Implementations
1. `packages/sdk/src/api/CommandAPIImpl.ts` — simplest, foundation for others
2. `packages/sdk/src/api/SettingsAPIImpl.ts` — plugin settings
3. `packages/sdk/src/api/StorageAPIImpl.ts` — persistent storage
4. `packages/sdk/src/api/BookAPIImpl.ts` — book/chapter access
5. `packages/sdk/src/api/AnnotationAPIImpl.ts` — annotation CRUD
6. `packages/sdk/src/api/UIAPIImpl.ts` — panel/toolbar/menu registration
7. `packages/sdk/src/api/SidecarAPIImpl.ts` — process management

### Phase 5: React Components (Host Integration)
1. `packages/sdk/src/components/PluginPanel.tsx`
2. `packages/sdk/src/components/PluginToolbar.tsx`
3. `packages/sdk/src/components/PluginContextMenu.tsx`
4. `packages/sdk/src/components/PluginSettings.tsx`
5. `packages/sdk/src/components/PluginStatusBar.tsx`
6. `packages/sdk/src/components/PluginManager.tsx`
7. `packages/sdk/src/components/ProgressOverlay.tsx`

### Phase 6: React Hooks
1. `packages/sdk/src/hooks/usePlugins.ts`
2. `packages/sdk/src/hooks/usePluginPanels.ts`
3. `packages/sdk/src/hooks/usePluginCommands.ts`
4. `packages/sdk/src/hooks/usePluginAnnotations.ts`

### Phase 7: Example Plugins
1. `examples/hello-world/` — absolute minimum plugin
2. `examples/word-count/` — plugin with sidebar panel

### Phase 8: Booksmith Reference Plugin
1. `plugins/booksmith/server/` — Python FastAPI sidecar
2. `plugins/booksmith/src/sidecar/` — typed client
3. `plugins/booksmith/src/commands/` — command handlers
4. `plugins/booksmith/src/panels/` — React panels
5. `plugins/booksmith/src/settings/` — settings page
6. `plugins/booksmith/src/index.ts` — plugin entry point

### Phase 9: Project Scaffolding & Config
1. Root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`
2. Each package/plugin `package.json` and `tsconfig.json`
3. `README.md`

---

## Testing Strategy

### Unit Tests (vitest)
- Manifest validation (valid/invalid manifests)
- Permission checking (grant/deny scenarios)
- DisposableCollection lifecycle
- PluginRegistry state transitions
- PluginSandbox permission enforcement
- Port finder (mock net module)

### Integration Tests
- PluginLoader: discover → validate → load → unload cycle
- API implementations: mock host data, verify plugin receives correct data
- Sidecar lifecycle: start → health check → stop (mock process)

### Example Plugin Tests
- Hello world: loads and unloads without error
- Word count: correctly counts words in mock chapter

---

## Notes for Implementation

1. **No runtime dependencies on Readest** — the SDK must compile standalone. Host integration points are abstract interfaces that Readest implements. Use dependency injection, not imports.

2. **React is a peer dependency** — plugins and SDK components use React, but don't bundle it. The host provides React.

3. **Tauri APIs are optional** — sidecar management uses Tauri's shell API when available, falls back to Node.js `child_process` for testing or non-Tauri hosts.

4. **The Booksmith sidecar server** imports from the existing `epub-llm-cleaner` project at `../epub-llm-cleaner/`. It wraps the existing Python functions in FastAPI endpoints. It does NOT duplicate Booksmith logic.

5. **TypeScript strict mode** throughout. No `any` types in public APIs.

6. **Every public function and interface has JSDoc comments.**
