/**
 * @module loader/PluginRegistry
 * Plugin state management for the Readest Plugin SDK.
 * Tracks loaded plugins by ID, stores plugin instances, manifests,
 * API proxies, and lifecycle states. Emits events on state changes.
 */

import type { Disposable, EventHandler } from '../types/events.js';
import type { PluginManifest } from '../types/manifest.js';
import type { PluginAPI } from '../types/api.js';
import type { ReadestPlugin } from '../types/plugin.js';
import { DisposableCollection } from '../utils/disposable.js';

/**
 * Possible lifecycle states for a plugin.
 *
 * - `installed` — manifest discovered, not yet loaded
 * - `loaded` — module loaded, onLoad() called successfully
 * - `active` — plugin is running and responding to events
 * - `error` — plugin encountered an error during lifecycle
 */
export type PluginState = 'installed' | 'loaded' | 'active' | 'error';

/**
 * Represents a registered plugin with all its associated data.
 */
export interface PluginEntry {
  /** The unique plugin identifier */
  readonly id: string;
  /** The plugin's parsed manifest */
  readonly manifest: PluginManifest;
  /** The plugin class instance */
  readonly instance: ReadestPlugin;
  /** The current lifecycle state */
  state: PluginState;
  /** The sandboxed API proxy assigned to this plugin */
  api?: PluginAPI;
  /** Collection of disposables for automatic cleanup on unload */
  readonly disposables: DisposableCollection;
}

/**
 * Event types emitted by the PluginRegistry.
 */
export interface PluginRegistryEvents {
  /** Fired when a new plugin is registered */
  registered: PluginEntry;
  /** Fired when a plugin is unregistered */
  unregistered: PluginEntry;
  /** Fired when a plugin's state changes */
  stateChanged: { entry: PluginEntry; previousState: PluginState; newState: PluginState };
}

/**
 * Manages the registry of all known plugins.
 * Tracks plugin instances, manifests, API proxies, and lifecycle states.
 * Emits events when plugins are registered, unregistered, or change state.
 *
 * @example
 * ```typescript
 * const registry = new PluginRegistry();
 *
 * registry.onPluginRegistered((entry) => {
 *   console.log(`Plugin ${entry.id} registered`);
 * });
 *
 * registry.register('my-plugin', manifest, instance);
 * registry.setState('my-plugin', 'loaded');
 * ```
 */
export class PluginRegistry {
  /** Internal map of plugin ID to PluginEntry */
  private readonly _plugins: Map<string, PluginEntry> = new Map();

  /** Event handlers for plugin registration */
  private readonly _onRegistered: Set<EventHandler<PluginEntry>> = new Set();

  /** Event handlers for plugin unregistration */
  private readonly _onUnregistered: Set<EventHandler<PluginEntry>> = new Set();

  /** Event handlers for plugin state changes */
  private readonly _onStateChanged: Set<EventHandler<PluginRegistryEvents['stateChanged']>> = new Set();

  /**
   * Register a new plugin in the registry.
   * The plugin starts in the 'installed' state.
   *
   * @param id - The unique plugin identifier
   * @param manifest - The plugin's parsed manifest
   * @param instance - The instantiated plugin class
   * @throws Error if a plugin with the same ID is already registered
   */
  register(id: string, manifest: PluginManifest, instance: ReadestPlugin): void {
    if (this._plugins.has(id)) {
      throw new Error(`Plugin "${id}" is already registered`);
    }

    const entry: PluginEntry = {
      id,
      manifest,
      instance,
      state: 'installed',
      disposables: new DisposableCollection(),
    };

    this._plugins.set(id, entry);
    this._emit(this._onRegistered, entry);
  }

  /**
   * Remove a plugin from the registry.
   * Disposes all tracked disposables for the plugin.
   *
   * @param id - The plugin ID to unregister
   * @throws Error if the plugin is not registered
   */
  unregister(id: string): void {
    const entry = this._plugins.get(id);
    if (!entry) {
      throw new Error(`Plugin "${id}" is not registered`);
    }

    entry.disposables.dispose();
    this._plugins.delete(id);
    this._emit(this._onUnregistered, entry);
  }

  /**
   * Get a plugin entry by its ID.
   *
   * @param id - The plugin ID
   * @returns The plugin entry, or undefined if not found
   */
  get(id: string): PluginEntry | undefined {
    return this._plugins.get(id);
  }

  /**
   * Get all registered plugin entries.
   *
   * @returns An array of all plugin entries
   */
  getAll(): PluginEntry[] {
    return Array.from(this._plugins.values());
  }

  /**
   * Check whether a plugin is registered.
   *
   * @param id - The plugin ID to check
   * @returns True if the plugin is registered
   */
  has(id: string): boolean {
    return this._plugins.has(id);
  }

  /**
   * Update the lifecycle state of a registered plugin.
   *
   * @param id - The plugin ID
   * @param state - The new state to set
   * @throws Error if the plugin is not registered
   */
  setState(id: string, state: PluginState): void {
    const entry = this._plugins.get(id);
    if (!entry) {
      throw new Error(`Plugin "${id}" is not registered`);
    }

    const previousState = entry.state;
    entry.state = state;

    this._emit(this._onStateChanged, {
      entry,
      previousState,
      newState: state,
    });
  }

  /**
   * Get the current lifecycle state of a registered plugin.
   *
   * @param id - The plugin ID
   * @returns The current plugin state
   * @throws Error if the plugin is not registered
   */
  getState(id: string): PluginState {
    const entry = this._plugins.get(id);
    if (!entry) {
      throw new Error(`Plugin "${id}" is not registered`);
    }
    return entry.state;
  }

  /**
   * Set the sandboxed API proxy for a plugin entry.
   *
   * @param id - The plugin ID
   * @param api - The sandboxed PluginAPI to assign
   * @throws Error if the plugin is not registered
   */
  setAPI(id: string, api: PluginAPI): void {
    const entry = this._plugins.get(id);
    if (!entry) {
      throw new Error(`Plugin "${id}" is not registered`);
    }
    (entry as { api?: PluginAPI }).api = api;
  }

  /**
   * Register a handler called when a plugin is registered.
   *
   * @param handler - Callback receiving the registered plugin entry
   * @returns A disposable to unsubscribe
   */
  onPluginRegistered(handler: EventHandler<PluginEntry>): Disposable {
    this._onRegistered.add(handler);
    return {
      dispose: () => {
        this._onRegistered.delete(handler);
      },
    };
  }

  /**
   * Register a handler called when a plugin is unregistered.
   *
   * @param handler - Callback receiving the unregistered plugin entry
   * @returns A disposable to unsubscribe
   */
  onPluginUnregistered(handler: EventHandler<PluginEntry>): Disposable {
    this._onUnregistered.add(handler);
    return {
      dispose: () => {
        this._onUnregistered.delete(handler);
      },
    };
  }

  /**
   * Register a handler called when a plugin's state changes.
   *
   * @param handler - Callback receiving the state change details
   * @returns A disposable to unsubscribe
   */
  onPluginStateChanged(
    handler: EventHandler<PluginRegistryEvents['stateChanged']>,
  ): Disposable {
    this._onStateChanged.add(handler);
    return {
      dispose: () => {
        this._onStateChanged.delete(handler);
      },
    };
  }

  /**
   * Get the count of registered plugins.
   *
   * @returns The number of registered plugins
   */
  get size(): number {
    return this._plugins.size;
  }

  /**
   * Remove all plugins from the registry, disposing their resources.
   */
  clear(): void {
    for (const entry of this._plugins.values()) {
      entry.disposables.dispose();
    }
    this._plugins.clear();
  }

  /**
   * Emit an event to all registered handlers.
   *
   * @param handlers - The set of event handlers
   * @param data - The event data to pass to handlers
   */
  private _emit<T>(handlers: Set<EventHandler<T>>, data: T): void {
    for (const handler of handlers) {
      try {
        handler(data);
      } catch (error) {
        console.error('Error in plugin registry event handler:', error);
      }
    }
  }
}
