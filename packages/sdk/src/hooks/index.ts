/**
 * @module hooks
 * React hooks for integrating the Readest Plugin SDK with React components.
 * These hooks provide reactive access to plugin state, panels, commands,
 * and annotations within the host application's React tree.
 */

export { usePlugins } from './usePlugins.js';
export type { UsePluginsResult } from './usePlugins.js';

export { usePluginPanels } from './usePluginPanels.js';
export type { PanelInfo } from './usePluginPanels.js';

export { usePluginCommands } from './usePluginCommands.js';
export type { UsePluginCommandsResult } from './usePluginCommands.js';

export { usePluginAnnotations } from './usePluginAnnotations.js';
export type { UsePluginAnnotationsResult } from './usePluginAnnotations.js';
