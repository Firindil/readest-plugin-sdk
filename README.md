# Readest Plugin SDK

A standalone plugin SDK for the [Readest](https://github.com/readest/readest) ebook reader (Tauri v2 + Next.js). It enables third-party extensions to add features like LLM-powered editing, annotations, content filtering, sidebar panels, toolbar buttons, and more.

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
│  ┌──────┴──────────────────────────────────┐ │          │
│  │          Host API (exposed to plugins)   │ │          │
│  │  BookAPI | AnnotationAPI | UIAPI | Cmd  │ │          │
│  └──────────────────────────────────────────┘ │          │
│                                               │          │
│  ┌────────────────────────────────────────────┘          │
│  │  Extension Points:                                    │
│  │  Sidebar Panels · Context Menus · Toolbar Buttons     │
│  │  Settings Pages · Annotation Layers · Commands        │
│  │  Content Transforms · Status Bar Items                │
│  └───────────────────────────────────────────────────────┘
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

Plugins are ES modules that extend the `ReadestPlugin` base class. They declare capabilities in a `plugin.json` manifest and access host functionality through a sandboxed `PluginAPI` object. The SDK enforces declared permissions and automatically cleans up resources on unload.

## Quick Start

### Install the SDK

```bash
pnpm add @readest/plugin-sdk
```

### Create a Minimal Plugin

**plugin.json**
```json
{
  "id": "my-plugin",
  "name": "My Plugin",
  "version": "0.1.0",
  "description": "A simple Readest plugin",
  "author": "Your Name",
  "license": "MIT",
  "sdk": ">=0.1.0",
  "main": "./dist/index.js",
  "permissions": [],
  "commands": [
    {
      "id": "my-plugin.greet",
      "title": "My Plugin: Say Hello"
    }
  ]
}
```

**src/index.ts**
```typescript
import { ReadestPlugin } from '@readest/plugin-sdk';
import type { PluginAPI } from '@readest/plugin-sdk';

export default class MyPlugin extends ReadestPlugin {
  async onLoad(api: PluginAPI): Promise<void> {
    api.commands.registerCommand('my-plugin.greet', () => {
      api.ui.showNotification('Hello from My Plugin!', 'info');
    });
  }

  async onUnload(): Promise<void> {
    // Clean up resources
  }
}
```

## Plugin Manifest

Every plugin includes a `plugin.json` at its root. Key fields:

| Field | Required | Description |
|-------|----------|-------------|
| `id` | Yes | Unique plugin identifier |
| `name` | Yes | Display name |
| `version` | Yes | Semver version string |
| `sdk` | Yes | Required SDK version range |
| `main` | Yes | Entry point (compiled JS) |
| `permissions` | Yes | Array of required permissions |
| `commands` | No | Registered commands |
| `panels` | No | Sidebar panels |
| `contextMenuItems` | No | Right-click menu items |
| `sidecar` | No | Backend process configuration |
| `settings` | No | Plugin settings schema |

### Permissions

Plugins must declare which APIs they use. Available permissions:

- `book:read`, `book:metadata` -- read book content and metadata
- `chapter:read`, `chapter:transform` -- read and modify chapter HTML
- `annotations:read`, `annotations:write` -- read and create annotations
- `ui:panel`, `ui:contextMenu`, `ui:toolbar`, `ui:settings`, `ui:statusBar` -- register UI elements
- `network:localhost` -- make HTTP requests to localhost
- `sidecar:spawn` -- spawn a backend sidecar process

## Plugin Lifecycle

```
install -> load -> activate -> [running] -> deactivate -> unload -> uninstall
                                  │
                           onBookOpen()
                           onChapterLoad()
                           onTextSelect()
                           ...event handlers...
```

1. **install** -- plugin files are placed in the plugins directory
2. **load** -- `onLoad(api)` is called; register commands, panels, event handlers
3. **activate** -- plugin is running and responding to events
4. **deactivate** -- plugin is being shut down
5. **unload** -- `onUnload()` is called; clean up all resources
6. **uninstall** -- plugin files are removed

## API Reference

Plugins receive a `PluginAPI` object in `onLoad()` with these sub-APIs:

### BookAPI (`api.books`)

Access the current book, chapters, and text content.

```typescript
const book = await api.books.getCurrentBook();
const chapter = await api.books.getChapter(0);
const html = await api.books.getChapterHTML(0);
const selection = await api.books.getSelectedText();

// Listen for events
const disposable = api.books.onBookOpen((book) => {
  console.log(`Opened: ${book.title}`);
});

// Transform content (requires chapter:transform permission)
await api.books.transformChapterHTML(0, newHtml);
```

### AnnotationAPI (`api.annotations`)

Create, read, and manage annotations and annotation layers.

```typescript
const annotations = await api.annotations.getAnnotations(chapterIndex);

const annotation = await api.annotations.createAnnotation({
  chapterIndex: 0,
  startOffset: 100,
  endOffset: 200,
  type: 'comment',
  content: 'Interesting passage!',
});

// Create a custom annotation layer
const layerId = await api.annotations.createLayer({
  pluginId: api.pluginId,
  name: 'My Annotations',
  color: '#ff6600',
  visible: true,
});
```

### UIAPI (`api.ui`)

Register panels, toolbar buttons, context menus, and show notifications.

```typescript
// Register a sidebar panel (React component)
api.ui.registerPanel('my-plugin.panel', MyPanelComponent);
api.ui.showPanel('my-plugin.panel');

// Register a toolbar button
api.ui.registerToolbarButton({
  id: 'my-plugin.toggle',
  icon: 'settings',
  tooltip: 'Open My Plugin',
  onClick: () => api.ui.showPanel('my-plugin.panel'),
});

// Show notifications and progress
api.ui.showNotification('Task complete!', 'success');
await api.ui.showProgress('Processing...', async (progress) => {
  progress.report(50, 'Halfway done');
});
```

### CommandAPI (`api.commands`)

Register and execute commands that appear in the command palette.

```typescript
api.commands.registerCommand('my-plugin.doSomething', async () => {
  // Command logic
});

await api.commands.executeCommand('my-plugin.doSomething');
const commands = api.commands.getCommands();
```

### SidecarAPI (`api.sidecar`)

Manage a backend sidecar process (Python, Go, etc.).

```typescript
await api.sidecar.start();
const running = await api.sidecar.isRunning();
const baseUrl = api.sidecar.getBaseUrl();

// Make requests to the sidecar
const response = await api.sidecar.fetch('/api/process', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ data: 'input' }),
});

await api.sidecar.stop();
```

### SettingsAPI (`api.settings`)

Read and write plugin-scoped settings.

```typescript
const apiKey = api.settings.get<string>('apiKey');
const model = api.settings.get('defaultModel', 'claude-sonnet-4-5-20250929');

await api.settings.set('parallelWorkers', 8);

api.settings.onChange('apiKey', (newValue, oldValue) => {
  console.log(`API key changed`);
});
```

### StorageAPI (`api.storage`)

Persistent key-value and file storage scoped to the plugin.

```typescript
await api.storage.write('cache', { lastRun: Date.now() });
const data = await api.storage.read('cache');

// File storage
await api.storage.writeFile('output.json', new TextEncoder().encode(json));
const bytes = await api.storage.readFile('output.json');
```

## React Components

The SDK provides React components for host applications to render plugin UI:

| Component | Description |
|-----------|-------------|
| `PluginPanel` | Renders a plugin's sidebar panel |
| `PluginToolbar` | Renders plugin toolbar buttons |
| `PluginContextMenu` | Injects plugin context menu items |
| `PluginSettings` | Renders plugin settings pages |
| `PluginStatusBar` | Renders plugin status bar items |
| `PluginManager` | Install/enable/disable plugins UI |
| `ProgressOverlay` | Progress indicator overlay |

```typescript
import { PluginPanel, PluginToolbar } from '@readest/plugin-sdk';

function ReaderApp() {
  return (
    <div>
      <PluginToolbar registry={registry} />
      <PluginPanel registry={registry} pluginId="booksmith" panelId="booksmith.main" />
    </div>
  );
}
```

## React Hooks

Hooks for integrating plugin state into the host application's React tree:

| Hook | Description |
|------|-------------|
| `usePlugins` | Access plugin registry state (loaded plugins, status) |
| `usePluginPanels` | Get registered panels and their visibility |
| `usePluginCommands` | Access and execute registered commands |
| `usePluginAnnotations` | Reactive access to plugin-created annotations |

```typescript
import { usePlugins, usePluginPanels } from '@readest/plugin-sdk';

function Sidebar() {
  const { plugins, loading } = usePlugins(registry);
  const panels = usePluginPanels(registry);
  // ...
}
```

## Examples

### Hello World (`examples/hello-world/`)

The absolute minimum plugin -- registers a single command that shows a notification. Start here to understand the plugin lifecycle.

### Word Count (`examples/word-count/`)

A more complete example demonstrating sidebar panels, toolbar buttons, commands, event subscriptions, and resource cleanup via `DisposableCollection`.

## Booksmith Reference Plugin

The `plugins/booksmith/` directory contains a full-featured reference plugin that demonstrates every extension point in the SDK:

- **Sidebar panels** for book processing controls and annotation management
- **Context menu items** for annotating or cleaning selected text
- **Toolbar button** for quick annotation layer toggle
- **Settings page** for API key, model selection, and filter profiles
- **Commands** registered in the command palette with keyboard shortcuts
- **Sidecar server** (Python + FastAPI) for LLM-powered EPUB processing

The sidecar server wraps the [epub-llm-cleaner](../epub-llm-cleaner/) library, providing endpoints for chapter analysis, cleaning, annotation generation, and cost estimation.

## Development

### Prerequisites

- Node.js >= 18
- pnpm >= 8

### Setup

```bash
git clone <repo-url>
cd readest-plugin-sdk
pnpm install
```

### Build

```bash
pnpm build        # Build all packages (SDK, examples, plugins)
```

### Test

```bash
pnpm test         # Run all test suites
```

### Lint

```bash
pnpm lint         # Type-check all packages
```

### Package-level commands

```bash
cd packages/sdk
pnpm build        # Build only the SDK
pnpm test         # Run SDK tests
pnpm test:watch   # Run tests in watch mode
```

## Project Structure

```
readest-plugin-sdk/
├── packages/
│   └── sdk/                        # Core SDK (@readest/plugin-sdk)
│       └── src/
│           ├── index.ts            # Public exports
│           ├── types/              # TypeScript interfaces
│           ├── loader/             # Plugin discovery, registry, sandbox
│           ├── api/                # Host API implementations
│           ├── components/         # React components for host integration
│           ├── hooks/              # React hooks for host integration
│           ├── utils/              # Permissions, validation, port finder
│           └── __tests__/          # Unit and integration tests
├── examples/
│   ├── hello-world/                # Minimal plugin example
│   └── word-count/                 # Stats panel plugin example
├── plugins/
│   └── booksmith/                  # Full-featured reference plugin
│       ├── src/                    # TypeScript source
│       └── server/                 # Python FastAPI sidecar server
├── package.json                    # Root monorepo config
├── pnpm-workspace.yaml             # Workspace configuration
├── tsconfig.base.json              # Shared TypeScript config
└── SPEC.md                         # Full technical specification
```

## License

MIT
