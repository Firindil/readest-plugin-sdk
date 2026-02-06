/**
 * @module @readest/plugin-sdk
 * Readest Plugin SDK — public API exports.
 *
 * This is the main entry point for the SDK. Plugins and host applications
 * import types and classes from this module.
 *
 * @example
 * ```typescript
 * import { ReadestPlugin, PluginAPI } from '@readest/plugin-sdk';
 *
 * export default class MyPlugin extends ReadestPlugin {
 *   async onLoad(api: PluginAPI): Promise<void> {
 *     // Plugin initialization
 *   }
 *
 *   async onUnload(): Promise<void> {
 *     // Cleanup
 *   }
 * }
 * ```
 */

// Re-export everything from types
export {
  // Plugin base class
  ReadestPlugin,
} from './types/index.js';

// Re-export all type definitions
export type {
  // Data types
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  TextSelection,
  Annotation,
  NewAnnotation,
  AnnotationLayer,

  // Event types
  Disposable,
  EventHandler,
  VoidEventHandler,

  // Manifest types
  PluginManifest,
  PluginPermission,
  PluginPlatform,
  ManifestCommand,
  ManifestPanel,
  ManifestContextMenuItem,
  ManifestSidecar,
  ManifestSettings,
  SettingSchema,
  SettingType,
  PanelLocation,
  MenuContextType,

  // API types
  PluginAPI,
  BookAPI,
  AnnotationAPI,
  UIAPI,
  CommandAPI,
  SidecarAPI,
  SettingsAPI,
  StorageAPI,

  // UI types
  ToolbarButton,
  ContextMenuItem,
  MenuContext,
  StatusBarItem,
  PanelProps,
  SettingsProps,
  ModalProps,
  ProgressReporter,
  CommandInfo,
} from './types/index.js';

// Re-export utilities
export {
  DisposableCollection,
  ALL_PERMISSIONS,
  isValidPermission,
  hasPermission,
  checkPermissions,
  validateManifest,
  findAvailablePort,
} from './utils/index.js';

export type { ValidationResult } from './utils/index.js';

// Re-export loader classes and types
export {
  PluginRegistry,
  createSandboxedAPI,
  PermissionDeniedError,
  PluginLoader,
} from './loader/index.js';

export type {
  PluginEntry,
  PluginState,
  PluginRegistryEvents,
  HostAPIProvider,
  DiscoveredPlugin,
  PluginLoadOptions,
  ModuleLoader,
  ManifestReader,
  DirectoryScanner,
} from './loader/index.js';

// Re-export API implementations
export {
  CommandAPIImpl,
  SettingsAPIImpl,
  StorageAPIImpl,
  BookAPIImpl,
  AnnotationAPIImpl,
  UIAPIImpl,
  SidecarAPIImpl,
} from './api/index.js';

export type {
  SettingsPersistCallback,
  FileSystem,
  BookDataProvider,
  AnnotationDataProvider,
  UIHost,
  RegisteredPanel,
  ProcessSpawner,
  SpawnedProcess,
  SidecarConfig,
} from './api/index.js';

// Re-export React components
export {
  PluginPanel,
  PluginToolbar,
  PluginContextMenu,
  PluginSettings,
  PluginStatusBar,
  PluginManager,
  ProgressOverlay,
} from './components/index.js';

export type {
  PluginPanelProps,
  PluginToolbarProps,
  PluginContextMenuProps,
  PluginSettingsProps,
  PluginStatusBarProps,
  PluginManagerProps,
  ProgressOverlayProps,
} from './components/index.js';

// Re-export React hooks
export {
  usePlugins,
  usePluginPanels,
  usePluginCommands,
  usePluginAnnotations,
} from './hooks/index.js';

export type {
  UsePluginsResult,
  PanelInfo,
  UsePluginCommandsResult,
  UsePluginAnnotationsResult,
} from './hooks/index.js';
