/**
 * @module api/StorageAPIImpl
 * Host-side implementation of the {@link StorageAPI} interface.
 * Provides persistent storage for plugin data using injectable filesystem abstractions.
 */

import type { StorageAPI } from '../types/api.js';

/**
 * Abstraction over filesystem operations.
 * Allows the StorageAPIImpl to be used in different environments
 * (Node.js, Tauri, or testing) by injecting the appropriate implementation.
 */
export interface FileSystem {
  /**
   * Read a file and return its contents as a Uint8Array.
   * @param path - Absolute file path
   * @returns The file contents
   * @throws Error if the file does not exist or cannot be read
   */
  readFile(path: string): Promise<Uint8Array>;

  /**
   * Write data to a file, creating it if it does not exist.
   * @param path - Absolute file path
   * @param data - The data to write
   */
  writeFile(path: string, data: Uint8Array): Promise<void>;

  /**
   * Delete a file.
   * @param path - Absolute file path
   * @throws Error if the file does not exist
   */
  deleteFile(path: string): Promise<void>;

  /**
   * List filenames in a directory.
   * @param path - Absolute directory path
   * @returns Array of filenames (not full paths)
   */
  listFiles(path: string): Promise<string[]>;

  /**
   * Check whether a file exists.
   * @param path - Absolute file path
   * @returns True if the file exists
   */
  exists(path: string): Promise<boolean>;

  /**
   * Ensure a directory exists, creating it recursively if needed.
   * @param path - Absolute directory path
   */
  mkdir(path: string): Promise<void>;
}

/**
 * Join path segments using forward slash separator.
 * This is a simple utility to avoid importing path module.
 *
 * @param segments - Path segments to join
 * @returns The joined path
 */
function joinPath(...segments: string[]): string {
  return segments.join('/');
}

/**
 * Host-side implementation of the {@link StorageAPI} interface.
 * Provides JSON key-value storage and raw file storage,
 * all scoped to a plugin's data directory.
 *
 * @example
 * ```typescript
 * const fs: FileSystem = { ... }; // Platform-specific implementation
 * const storage = new StorageAPIImpl('my-plugin', '/data/plugins/my-plugin', fs);
 *
 * await storage.write('preferences', { theme: 'dark' });
 * const prefs = await storage.read('preferences');
 * ```
 */
export class StorageAPIImpl implements StorageAPI {
  /** The plugin ID this storage is scoped to */
  private readonly _pluginId: string;

  /** The directory for JSON key-value storage */
  private readonly _kvDir: string;

  /** The directory for raw file storage */
  private readonly _filesDir: string;

  /** The injected filesystem implementation */
  private readonly _fs: FileSystem;

  /** Whether directories have been initialized */
  private _initialized = false;

  /**
   * Create a new StorageAPIImpl scoped to a plugin.
   *
   * @param pluginId - The unique plugin identifier
   * @param dataDir - The base directory for plugin data storage
   * @param fs - The filesystem implementation to use
   */
  constructor(pluginId: string, dataDir: string, fs: FileSystem) {
    this._pluginId = pluginId;
    this._kvDir = joinPath(dataDir, 'kv');
    this._filesDir = joinPath(dataDir, 'files');
    this._fs = fs;
  }

  /**
   * Get the plugin ID this storage instance is scoped to.
   */
  get pluginId(): string {
    return this._pluginId;
  }

  /**
   * Ensure storage directories exist before first use.
   */
  private async _ensureInitialized(): Promise<void> {
    if (this._initialized) {
      return;
    }
    await this._fs.mkdir(this._kvDir);
    await this._fs.mkdir(this._filesDir);
    this._initialized = true;
  }

  /**
   * Get the file path for a key-value storage entry.
   *
   * @param key - The storage key
   * @returns The absolute file path for the JSON file
   */
  private _kvPath(key: string): string {
    return joinPath(this._kvDir, `${key}.json`);
  }

  /**
   * Read a value from the JSON key-value store.
   *
   * @typeParam T - The expected type of the stored value
   * @param key - The storage key
   * @returns The stored value
   * @throws Error if the key does not exist
   */
  async read<T = unknown>(key: string): Promise<T> {
    await this._ensureInitialized();
    const path = this._kvPath(key);
    const data = await this._fs.readFile(path);
    const text = new TextDecoder().decode(data);
    return JSON.parse(text) as T;
  }

  /**
   * Write a value to the JSON key-value store.
   * The value must be JSON-serializable.
   *
   * @typeParam T - The type of the value to store
   * @param key - The storage key
   * @param value - The value to store
   */
  async write<T>(key: string, value: T): Promise<void> {
    await this._ensureInitialized();
    const path = this._kvPath(key);
    const text = JSON.stringify(value, null, 2);
    const data = new TextEncoder().encode(text);
    await this._fs.writeFile(path, data);
  }

  /**
   * Delete a value from the JSON key-value store.
   *
   * @param key - The storage key to delete
   */
  async delete(key: string): Promise<void> {
    await this._ensureInitialized();
    const path = this._kvPath(key);
    await this._fs.deleteFile(path);
  }

  /**
   * List all keys in the JSON key-value store.
   *
   * @returns Array of storage keys (without the .json extension)
   */
  async list(): Promise<string[]> {
    await this._ensureInitialized();
    const files = await this._fs.listFiles(this._kvDir);
    return files
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''));
  }

  /**
   * Get the absolute file path for a file in the plugin's data directory.
   *
   * @param filename - The filename
   * @returns The absolute path in the files subdirectory
   */
  getDataPath(filename: string): string {
    return joinPath(this._filesDir, filename);
  }

  /**
   * Read a raw file from the plugin's data directory.
   *
   * @param filename - The filename to read
   * @returns The file contents as a Uint8Array
   */
  async readFile(filename: string): Promise<Uint8Array> {
    await this._ensureInitialized();
    const path = this.getDataPath(filename);
    return this._fs.readFile(path);
  }

  /**
   * Write a raw file to the plugin's data directory.
   *
   * @param filename - The filename to write
   * @param data - The file contents as a Uint8Array
   */
  async writeFile(filename: string, data: Uint8Array): Promise<void> {
    await this._ensureInitialized();
    const path = this.getDataPath(filename);
    await this._fs.writeFile(path, data);
  }
}
