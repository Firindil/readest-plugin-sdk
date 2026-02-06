/**
 * @module manifest
 * Plugin manifest type definitions for the Readest Plugin SDK.
 * Every plugin must include a `plugin.json` file at its root
 * that conforms to the {@link PluginManifest} interface.
 */

/**
 * Permissions that a plugin can request.
 * The host will check these against user-approved permissions
 * before allowing the plugin to use the corresponding APIs.
 */
export type PluginPermission =
  | 'book:read'
  | 'book:metadata'
  | 'chapter:read'
  | 'chapter:transform'
  | 'annotations:read'
  | 'annotations:write'
  | 'ui:panel'
  | 'ui:contextMenu'
  | 'ui:toolbar'
  | 'ui:settings'
  | 'ui:statusBar'
  | 'ui:modal'
  | 'network:localhost'
  | 'network:internet'
  | 'sidecar:spawn'
  | 'storage:read'
  | 'storage:write';

/**
 * Supported target platforms for a plugin.
 */
export type PluginPlatform = 'windows' | 'macos' | 'linux';

/**
 * Defines a command that a plugin provides.
 * Commands appear in the command palette and can have keybindings.
 */
export interface ManifestCommand {
  /** Unique command identifier (conventionally prefixed with plugin id) */
  id: string;
  /** Human-readable title shown in the command palette */
  title: string;
  /** Optional keyboard shortcut (e.g., "Ctrl+Shift+C") */
  keybinding?: string;
}

/**
 * Location where a panel can be rendered in the host UI.
 */
export type PanelLocation = 'sidebar' | 'bottom' | 'overlay';

/**
 * Defines a UI panel that a plugin provides.
 */
export interface ManifestPanel {
  /** Unique panel identifier (conventionally prefixed with plugin id) */
  id: string;
  /** Human-readable title shown in panel header */
  title: string;
  /** Icon name or path for the panel tab */
  icon: string;
  /** Where in the host UI this panel should appear */
  location: PanelLocation;
}

/**
 * Context in which a context menu item is shown.
 */
export type MenuContextType = 'text-selection' | 'chapter-list' | 'annotation' | 'book-library';

/**
 * Defines a context menu item that a plugin contributes.
 */
export interface ManifestContextMenuItem {
  /** Unique identifier for the menu item */
  id: string;
  /** Human-readable label shown in the context menu */
  title: string;
  /** Context in which this menu item appears */
  context: MenuContextType;
}

/**
 * Sidecar process configuration for plugins that need a backend process.
 */
export interface ManifestSidecar {
  /** Command name or path to the sidecar executable */
  command: string;
  /** Arguments to pass to the sidecar process. Supports `${port}` substitution. */
  args?: string[];
  /** HTTP endpoint path to check for sidecar readiness (e.g., "/api/health") */
  healthCheck?: string;
  /** Maximum time in milliseconds to wait for the health check to pass */
  healthTimeout?: number;
}

/**
 * JSON Schema type for a single setting field.
 */
export type SettingType = 'string' | 'number' | 'boolean' | 'array' | 'object';

/**
 * Defines the schema for a single plugin setting field.
 */
export interface SettingSchema {
  /** The JSON Schema type of this setting */
  type: SettingType;
  /** Human-readable title for the setting */
  title: string;
  /** Detailed description of what this setting controls */
  description?: string;
  /** Default value for this setting */
  default?: string | number | boolean;
  /** If true, the value should be masked in the UI (e.g., API keys) */
  secret?: boolean;
  /** Allowed values for enum-type string settings */
  enum?: string[];
  /** Minimum value for number settings */
  minimum?: number;
  /** Maximum value for number settings */
  maximum?: number;
}

/**
 * Settings configuration block in the plugin manifest.
 */
export interface ManifestSettings {
  /** Map of setting keys to their schema definitions */
  schema: Record<string, SettingSchema>;
}

/**
 * The plugin manifest describes a plugin's identity, capabilities,
 * and requirements. Every plugin must include a `plugin.json` file
 * conforming to this interface.
 *
 * @example
 * ```json
 * {
 *   "id": "hello-world",
 *   "name": "Hello World",
 *   "version": "1.0.0",
 *   "description": "A minimal example plugin",
 *   "author": "Example Author",
 *   "license": "MIT",
 *   "sdk": ">=0.1.0",
 *   "main": "./dist/index.js",
 *   "permissions": ["ui:panel"]
 * }
 * ```
 */
export interface PluginManifest {
  /** Unique plugin identifier (lowercase, no spaces) */
  id: string;
  /** Human-readable plugin name */
  name: string;
  /** Semantic version string */
  version: string;
  /** Short description of the plugin's purpose */
  description: string;
  /** Plugin author name */
  author: string;
  /** SPDX license identifier */
  license: string;
  /** URL to the plugin's homepage or repository */
  homepage?: string;

  /** Semver range of the SDK version this plugin requires */
  sdk: string;
  /** Target platforms (omit for all platforms) */
  platforms?: PluginPlatform[];

  /** Path to the plugin's main entry module (relative to plugin root) */
  main: string;
  /** Path to the plugin's CSS styles (relative to plugin root) */
  styles?: string;

  /** Permissions the plugin requires */
  permissions: PluginPermission[];

  /** Sidecar process configuration (for plugins needing a backend) */
  sidecar?: ManifestSidecar;

  /** Commands the plugin provides */
  commands?: ManifestCommand[];

  /** UI panels the plugin provides */
  panels?: ManifestPanel[];

  /** Context menu items the plugin contributes */
  contextMenuItems?: ManifestContextMenuItem[];

  /** Plugin settings definition */
  settings?: ManifestSettings;
}
