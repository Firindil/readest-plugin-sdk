/**
 * @module loader/PluginLoader
 * Plugin discovery, validation, and lifecycle management for the Readest Plugin SDK.
 * Handles scanning for plugins, validating manifests, loading/unloading plugin modules,
 * and managing the full plugin lifecycle.
 */

import type { PluginManifest } from '../types/manifest.js';
import type { ReadestPlugin } from '../types/plugin.js';
import type { Disposable, EventHandler } from '../types/events.js';
import { validateManifest } from '../utils/validation.js';
import { PluginRegistry } from './PluginRegistry.js';
import type { PluginEntry, PluginState } from './PluginRegistry.js';
import { createSandboxedAPI } from './PluginSandbox.js';
import type { HostAPIProvider } from './PluginSandbox.js';

/**
 * Result of a plugin discovery scan.
 */
export interface DiscoveredPlugin {
  /** The path to the plugin.json manifest file */
  readonly manifestPath: string;
  /** The parsed manifest data, or null if invalid */
  readonly manifest: PluginManifest | null;
  /** Validation errors, empty if manifest is valid */
  readonly errors: string[];
}

/**
 * Options for plugin loading behavior.
 */
export interface PluginLoadOptions {
  /** If true, activate the plugin immediately after loading (default: true) */
  activate?: boolean;
}

/**
 * A module loader function that dynamically imports a plugin module.
 * This is abstracted so tests can inject a mock loader without requiring
 * actual file system access or ES module imports.
 *
 * @param modulePath - The path to the plugin's main module
 * @returns The default export of the module, expected to be a ReadestPlugin constructor
 */
export type ModuleLoader = (modulePath: string) => Promise<{ default: new () => ReadestPlugin }>;

/**
 * A manifest reader function that reads and parses a plugin.json file.
 * Abstracted for testability.
 *
 * @param manifestPath - The path to the plugin.json file
 * @returns The parsed manifest object
 */
export type ManifestReader = (manifestPath: string) => Promise<Record<string, unknown>>;

/**
 * A directory scanner function that finds plugin.json files in a directory.
 * Abstracted for testability.
 *
 * @param pluginDir - The directory to scan for plugin.json files
 * @returns An array of absolute paths to discovered plugin.json files
 */
export type DirectoryScanner = (pluginDir: string) => Promise<string[]>;

/**
 * Manages the complete plugin lifecycle: discovery, validation, loading,
 * activation, deactivation, and unloading.
 *
 * Uses {@link PluginRegistry} internally for state management and
 * {@link createSandboxedAPI} for building permission-scoped APIs.
 *
 * @example
 * ```typescript
 * const loader = new PluginLoader(hostAPIProvider, {
 *   moduleLoader: (path) => import(path),
 *   manifestReader: async (path) => JSON.parse(await fs.readFile(path, 'utf-8')),
 *   directoryScanner: async (dir) => {
 *     // return paths to plugin.json files in dir
 *   },
 * });
 *
 * const discovered = await loader.discoverPlugins('/path/to/plugins');
 * for (const plugin of discovered) {
 *   if (plugin.manifest) {
 *     await loader.loadPlugin(plugin.manifestPath);
 *   }
 * }
 * ```
 */
export class PluginLoader {
  /** The internal plugin registry */
  private readonly _registry: PluginRegistry;

  /** The host API provider for creating scoped APIs */
  private readonly _hostProvider: HostAPIProvider;

  /** Function to dynamically import plugin modules */
  private readonly _moduleLoader: ModuleLoader;

  /** Function to read and parse manifest files */
  private readonly _manifestReader: ManifestReader;

  /** Function to scan directories for plugin.json files */
  private readonly _directoryScanner: DirectoryScanner;

  /** Map of plugin IDs to their manifest file paths */
  private readonly _manifestPaths: Map<string, string> = new Map();

  /**
   * Create a new PluginLoader.
   *
   * @param hostProvider - The host API provider for creating scoped plugin APIs
   * @param options - I/O abstractions for testability
   * @param options.moduleLoader - Function to dynamically import modules
   * @param options.manifestReader - Function to read and parse manifest files
   * @param options.directoryScanner - Function to scan directories for plugin.json files
   */
  constructor(
    hostProvider: HostAPIProvider,
    options: {
      moduleLoader: ModuleLoader;
      manifestReader: ManifestReader;
      directoryScanner: DirectoryScanner;
    },
  ) {
    this._hostProvider = hostProvider;
    this._registry = new PluginRegistry();
    this._moduleLoader = options.moduleLoader;
    this._manifestReader = options.manifestReader;
    this._directoryScanner = options.directoryScanner;
  }

  /**
   * Scan a directory for plugin.json files and validate their manifests.
   * Does not load the plugins; use {@link loadPlugin} for that.
   *
   * @param pluginDir - The directory to scan for plugins
   * @returns An array of discovered plugin information
   */
  async discoverPlugins(pluginDir: string): Promise<DiscoveredPlugin[]> {
    const manifestPaths = await this._directoryScanner(pluginDir);
    const results: DiscoveredPlugin[] = [];

    for (const manifestPath of manifestPaths) {
      try {
        const raw = await this._manifestReader(manifestPath);
        const validation = validateManifest(raw);

        if (validation.valid) {
          const manifest = raw as unknown as PluginManifest;
          results.push({
            manifestPath,
            manifest,
            errors: [],
          });
        } else {
          results.push({
            manifestPath,
            manifest: null,
            errors: validation.errors,
          });
        }
      } catch (error) {
        results.push({
          manifestPath,
          manifest: null,
          errors: [
            `Failed to read manifest: ${error instanceof Error ? error.message : String(error)}`,
          ],
        });
      }
    }

    return results;
  }

  /**
   * Load a plugin from its manifest file path.
   * Validates the manifest, loads the module, instantiates the plugin,
   * creates a sandboxed API, and calls `onLoad()`.
   *
   * @param manifestPath - Absolute path to the plugin.json file
   * @param options - Loading options
   * @returns The loaded plugin entry
   * @throws Error if the manifest is invalid, the module cannot be loaded,
   *   or the plugin's onLoad() fails
   */
  async loadPlugin(
    manifestPath: string,
    options: PluginLoadOptions = {},
  ): Promise<PluginEntry> {
    const { activate = true } = options;

    // Read and validate manifest
    const raw = await this._manifestReader(manifestPath);
    const validation = validateManifest(raw);
    if (!validation.valid) {
      throw new Error(
        `Invalid manifest at "${manifestPath}": ${validation.errors.join('; ')}`,
      );
    }

    const manifest = raw as unknown as PluginManifest;

    // Check if already registered
    if (this._registry.has(manifest.id)) {
      throw new Error(`Plugin "${manifest.id}" is already loaded`);
    }

    // Determine plugin directory from manifest path
    const pluginDir = manifestPath.replace(/[/\\][^/\\]+$/, '');

    // Resolve main module path
    const mainPath = resolveModulePath(pluginDir, manifest.main);

    // Load the module
    let PluginClass: new () => ReadestPlugin;
    try {
      const mod = await this._moduleLoader(mainPath);
      PluginClass = mod.default;
    } catch (error) {
      throw new Error(
        `Failed to load module for plugin "${manifest.id}": ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Instantiate
    let instance: ReadestPlugin;
    try {
      instance = new PluginClass();
    } catch (error) {
      throw new Error(
        `Failed to instantiate plugin "${manifest.id}": ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Register in registry
    this._registry.register(manifest.id, manifest, instance);
    this._manifestPaths.set(manifest.id, manifestPath);

    // Create sandboxed API
    const api = createSandboxedAPI(manifest.id, pluginDir, manifest, this._hostProvider);
    this._registry.setAPI(manifest.id, api);

    // Call onLoad
    try {
      await instance.onLoad(api);
      this._registry.setState(manifest.id, 'loaded');
    } catch (error) {
      this._registry.setState(manifest.id, 'error');
      throw new Error(
        `Plugin "${manifest.id}" onLoad() failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Activate if requested
    if (activate) {
      this._registry.setState(manifest.id, 'active');
    }

    const entry = this._registry.get(manifest.id);
    if (!entry) {
      throw new Error(`Plugin "${manifest.id}" unexpectedly missing from registry after load`);
    }

    return entry;
  }

  /**
   * Unload a plugin by its ID.
   * Calls the plugin's `onUnload()` method, disposes all tracked disposables,
   * and removes the plugin from the registry.
   *
   * @param pluginId - The ID of the plugin to unload
   * @throws Error if the plugin is not registered
   */
  async unloadPlugin(pluginId: string): Promise<void> {
    const entry = this._registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin "${pluginId}" is not loaded`);
    }

    // Call onUnload
    try {
      await entry.instance.onUnload();
    } catch (error) {
      console.error(
        `Error in onUnload() for plugin "${pluginId}":`,
        error,
      );
    }

    // Unregister (also disposes all disposables)
    this._registry.unregister(pluginId);
    this._manifestPaths.delete(pluginId);
  }

  /**
   * Enable (activate) a loaded plugin.
   * Sets the plugin state to 'active'.
   *
   * @param pluginId - The ID of the plugin to enable
   * @throws Error if the plugin is not registered
   */
  enablePlugin(pluginId: string): void {
    const entry = this._registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin "${pluginId}" is not loaded`);
    }
    this._registry.setState(pluginId, 'active');
  }

  /**
   * Disable (deactivate) a loaded plugin without unloading it.
   * Sets the plugin state to 'loaded'.
   *
   * @param pluginId - The ID of the plugin to disable
   * @throws Error if the plugin is not registered
   */
  disablePlugin(pluginId: string): void {
    const entry = this._registry.get(pluginId);
    if (!entry) {
      throw new Error(`Plugin "${pluginId}" is not loaded`);
    }
    this._registry.setState(pluginId, 'loaded');
  }

  /**
   * Get a plugin entry by its ID.
   *
   * @param id - The plugin ID
   * @returns The plugin entry, or undefined if not found
   */
  getPlugin(id: string): PluginEntry | undefined {
    return this._registry.get(id);
  }

  /**
   * Get all registered plugin entries.
   *
   * @returns An array of all plugin entries
   */
  getAllPlugins(): PluginEntry[] {
    return this._registry.getAll();
  }

  /**
   * Check whether a plugin is registered.
   *
   * @param id - The plugin ID
   * @returns True if the plugin is registered
   */
  hasPlugin(id: string): boolean {
    return this._registry.has(id);
  }

  /**
   * Get the internal plugin registry.
   * Primarily for advanced use cases like the host app's plugin management UI.
   *
   * @returns The PluginRegistry instance
   */
  getRegistry(): PluginRegistry {
    return this._registry;
  }

  /**
   * Register a handler for when a plugin is registered.
   *
   * @param handler - Callback receiving the registered plugin entry
   * @returns A disposable to unsubscribe
   */
  onPluginLoaded(handler: EventHandler<PluginEntry>): Disposable {
    return this._registry.onPluginRegistered(handler);
  }

  /**
   * Register a handler for when a plugin is unloaded.
   *
   * @param handler - Callback receiving the unloaded plugin entry
   * @returns A disposable to unsubscribe
   */
  onPluginUnloaded(handler: EventHandler<PluginEntry>): Disposable {
    return this._registry.onPluginUnregistered(handler);
  }

  /**
   * Register a handler for when a plugin's state changes.
   *
   * @param handler - Callback receiving the state change info
   * @returns A disposable to unsubscribe
   */
  onPluginStateChanged(
    handler: EventHandler<{ entry: PluginEntry; previousState: PluginState; newState: PluginState }>,
  ): Disposable {
    return this._registry.onPluginStateChanged(handler);
  }

  /**
   * Unload all plugins and clear the registry.
   * Calls onUnload() on each plugin before removing it.
   */
  async unloadAll(): Promise<void> {
    const plugins = this._registry.getAll();
    for (const entry of plugins) {
      try {
        await entry.instance.onUnload();
      } catch (error) {
        console.error(
          `Error in onUnload() for plugin "${entry.id}":`,
          error,
        );
      }
    }
    this._registry.clear();
    this._manifestPaths.clear();
  }
}

/**
 * Resolve a module path relative to the plugin directory.
 * Handles both absolute and relative paths.
 *
 * @param pluginDir - The plugin's root directory
 * @param mainEntry - The main entry path from the manifest (e.g., "./dist/index.js")
 * @returns The resolved absolute module path
 */
function resolveModulePath(pluginDir: string, mainEntry: string): string {
  // If already absolute, return as-is
  if (mainEntry.startsWith('/') || /^[a-zA-Z]:/.test(mainEntry)) {
    return mainEntry;
  }

  // Remove leading ./ if present
  const cleaned = mainEntry.replace(/^\.\//, '');

  // Join with plugin directory
  const separator = pluginDir.includes('\\') ? '\\' : '/';
  return `${pluginDir}${separator}${cleaned}`;
}
