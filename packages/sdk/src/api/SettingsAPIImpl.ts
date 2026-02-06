/**
 * @module api/SettingsAPIImpl
 * Host-side implementation of the {@link SettingsAPI} interface.
 * Provides a scoped key-value store with optional persistence and change notifications.
 */

import type { SettingsAPI } from '../types/api.js';
import type { Disposable } from '../types/events.js';

/**
 * Callback type for persisting settings changes.
 * The host application provides this to save settings to disk or a database.
 *
 * @param pluginId - The plugin whose settings changed
 * @param settings - The complete settings record after the change
 */
export type SettingsPersistCallback = (
  pluginId: string,
  settings: Record<string, unknown>,
) => Promise<void>;

/**
 * Host-side implementation of the {@link SettingsAPI} interface.
 * Manages plugin-scoped settings with in-memory storage,
 * optional persistence callback, and change notification support.
 *
 * @example
 * ```typescript
 * const settingsAPI = new SettingsAPIImpl('my-plugin', async (id, data) => {
 *   await fs.writeFile(`settings/${id}.json`, JSON.stringify(data));
 * });
 *
 * await settingsAPI.set('theme', 'dark');
 * const theme = settingsAPI.get('theme'); // 'dark'
 * ```
 */
export class SettingsAPIImpl implements SettingsAPI {
  /** The plugin ID this settings instance is scoped to */
  private readonly _pluginId: string;

  /** In-memory settings store */
  private readonly _store: Map<string, unknown> = new Map();

  /** Optional callback for persisting settings to external storage */
  private readonly _persist: SettingsPersistCallback | undefined;

  /** Map of setting key to set of change handlers */
  private readonly _changeHandlers: Map<string, Set<(newValue: unknown, oldValue: unknown) => void>> =
    new Map();

  /**
   * Create a new SettingsAPIImpl scoped to a plugin.
   *
   * @param pluginId - The unique plugin identifier
   * @param persist - Optional callback invoked after each set() to save settings
   * @param initialSettings - Optional initial settings to populate the store with
   */
  constructor(
    pluginId: string,
    persist?: SettingsPersistCallback,
    initialSettings?: Record<string, unknown>,
  ) {
    this._pluginId = pluginId;
    this._persist = persist;

    if (initialSettings) {
      for (const [key, value] of Object.entries(initialSettings)) {
        this._store.set(key, value);
      }
    }
  }

  /**
   * Get a setting value by key.
   *
   * @typeParam T - The expected type of the setting value
   * @param key - The setting key
   * @param defaultValue - Optional default value if the key is not set
   * @returns The setting value, the default value, or undefined
   */
  get<T>(key: string, defaultValue?: T): T | undefined {
    if (this._store.has(key)) {
      return this._store.get(key) as T;
    }
    return defaultValue;
  }

  /**
   * Set a setting value and notify listeners.
   * If a persistence callback was provided, it is called after updating the store.
   *
   * @typeParam T - The type of the setting value
   * @param key - The setting key
   * @param value - The value to set
   */
  async set<T>(key: string, value: T): Promise<void> {
    const oldValue = this._store.get(key);
    this._store.set(key, value);

    // Notify change handlers
    const handlers = this._changeHandlers.get(key);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(value, oldValue);
        } catch (error) {
          console.error(`Error in settings change handler for key "${key}":`, error);
        }
      }
    }

    // Persist if callback is provided
    if (this._persist) {
      await this._persist(this._pluginId, this._toRecord());
    }
  }

  /**
   * Get all settings as a plain record.
   *
   * @returns A record of all setting key-value pairs
   */
  getAll(): Record<string, unknown> {
    return this._toRecord();
  }

  /**
   * Register a handler for when a specific setting changes.
   *
   * @typeParam T - The expected type of the setting value
   * @param key - The setting key to watch
   * @param handler - Callback receiving the new and old values
   * @returns A disposable to unsubscribe
   */
  onChange<T>(key: string, handler: (newValue: T, oldValue: T) => void): Disposable {
    let handlers = this._changeHandlers.get(key);
    if (!handlers) {
      handlers = new Set();
      this._changeHandlers.set(key, handlers);
    }

    // Cast is necessary because we store heterogeneous handlers in the same set
    const wrappedHandler = handler as (newValue: unknown, oldValue: unknown) => void;
    handlers.add(wrappedHandler);

    return {
      dispose: () => {
        const currentHandlers = this._changeHandlers.get(key);
        if (currentHandlers) {
          currentHandlers.delete(wrappedHandler);
          if (currentHandlers.size === 0) {
            this._changeHandlers.delete(key);
          }
        }
      },
    };
  }

  /**
   * Convert the internal store to a plain record.
   *
   * @returns A record of all settings
   */
  private _toRecord(): Record<string, unknown> {
    const record: Record<string, unknown> = {};
    for (const [key, value] of this._store) {
      record[key] = value;
    }
    return record;
  }
}
