/**
 * @module api
 * Re-exports all host-side API implementations and their provider interfaces.
 */

// Command API
export { CommandAPIImpl } from './CommandAPIImpl.js';

// Settings API
export { SettingsAPIImpl } from './SettingsAPIImpl.js';
export type { SettingsPersistCallback } from './SettingsAPIImpl.js';

// Storage API
export { StorageAPIImpl } from './StorageAPIImpl.js';
export type { FileSystem } from './StorageAPIImpl.js';

// Book API
export { BookAPIImpl } from './BookAPIImpl.js';
export type { BookDataProvider } from './BookAPIImpl.js';

// Annotation API
export { AnnotationAPIImpl } from './AnnotationAPIImpl.js';
export type { AnnotationDataProvider } from './AnnotationAPIImpl.js';

// UI API
export { UIAPIImpl } from './UIAPIImpl.js';
export type { UIHost, RegisteredPanel } from './UIAPIImpl.js';

// Sidecar API
export { SidecarAPIImpl } from './SidecarAPIImpl.js';
export type {
  ProcessSpawner,
  SpawnedProcess,
  SidecarConfig,
} from './SidecarAPIImpl.js';
