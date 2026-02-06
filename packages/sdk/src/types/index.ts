/**
 * @module types
 * Re-exports all type definitions from the Readest Plugin SDK.
 */

// Data types
export type {
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  TextSelection,
  Annotation,
  NewAnnotation,
  AnnotationLayer,
} from './data.js';

// Event types
export type {
  Disposable,
  EventHandler,
  VoidEventHandler,
} from './events.js';

// Manifest types
export type {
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
} from './manifest.js';

// API types
export type {
  PluginAPI,
  BookAPI,
  AnnotationAPI,
  UIAPI,
  CommandAPI,
  SidecarAPI,
  SettingsAPI,
  StorageAPI,
} from './api.js';

// UI types
export type {
  ToolbarButton,
  ContextMenuItem,
  MenuContext,
  StatusBarItem,
  PanelProps,
  SettingsProps,
  ModalProps,
  ProgressReporter,
  CommandInfo,
} from './ui.js';

// Plugin base class (value export, not just type)
export { ReadestPlugin } from './plugin.js';
