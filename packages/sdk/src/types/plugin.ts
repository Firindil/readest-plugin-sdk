/**
 * @module plugin
 * Base plugin class for the Readest Plugin SDK.
 * All plugins must extend the {@link ReadestPlugin} abstract class
 * and implement the required lifecycle methods.
 */

import type { PluginAPI } from './api.js';

/**
 * Abstract base class that all Readest plugins must extend.
 *
 * Plugins implement `onLoad()` to register their commands, UI components,
 * and event handlers, and `onUnload()` to clean up resources.
 *
 * The optional `onInstall()` and `onUninstall()` methods are called
 * when the plugin is first installed or removed, respectively.
 *
 * @example
 * ```typescript
 * import { ReadestPlugin, PluginAPI } from '@readest/plugin-sdk';
 *
 * export default class HelloWorldPlugin extends ReadestPlugin {
 *   async onLoad(api: PluginAPI): Promise<void> {
 *     api.ui.showNotification('Hello, World!');
 *   }
 *
 *   async onUnload(): Promise<void> {
 *     // Nothing to clean up
 *   }
 * }
 * ```
 */
export abstract class ReadestPlugin {
  /**
   * Called when the plugin is loaded by the host.
   * Use this to register commands, event handlers, and UI components.
   *
   * @param api - The plugin API providing access to host functionality
   */
  abstract onLoad(api: PluginAPI): Promise<void>;

  /**
   * Called when the plugin is unloaded by the host.
   * Use this to clean up any resources, timers, or subscriptions
   * not managed through Disposable objects.
   */
  abstract onUnload(): Promise<void>;

  /**
   * Optional: Called when the plugin is first installed.
   * Use this for one-time setup tasks like creating default settings.
   */
  onInstall?(): Promise<void>;

  /**
   * Optional: Called when the plugin is removed/uninstalled.
   * Use this for cleanup tasks like removing stored data.
   */
  onUninstall?(): Promise<void>;
}
