/**
 * @module loader
 * Re-exports all loader classes and types from the Readest Plugin SDK.
 */

// Plugin Registry
export { PluginRegistry } from './PluginRegistry.js';
export type {
  PluginEntry,
  PluginState,
  PluginRegistryEvents,
} from './PluginRegistry.js';

// Plugin Sandbox
export { createSandboxedAPI, PermissionDeniedError } from './PluginSandbox.js';
export type { HostAPIProvider } from './PluginSandbox.js';

// Plugin Loader
export { PluginLoader } from './PluginLoader.js';
export type {
  DiscoveredPlugin,
  PluginLoadOptions,
  ModuleLoader,
  ManifestReader,
  DirectoryScanner,
} from './PluginLoader.js';
