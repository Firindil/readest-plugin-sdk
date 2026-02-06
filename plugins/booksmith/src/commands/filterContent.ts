/**
 * @module commands/filterContent
 * Command handler for opening the content filter settings panel.
 * Shows the Booksmith main panel where the user can configure filter profiles.
 */

import type { PluginAPI } from '@readest/plugin-sdk';

/**
 * Create the filter content command handler.
 * Opens the Booksmith main panel so the user can access filter settings.
 *
 * @param api - The plugin API instance
 * @returns An async function that executes the filter content command
 */
export function createFilterContentHandler(
  api: PluginAPI
): () => Promise<void> {
  return async () => {
    // Show the main Booksmith panel where filter settings are accessible
    api.ui.showPanel('booksmith.main');
    api.ui.showNotification(
      'Use the Booksmith panel to configure content filters.',
      'info'
    );
  };
}
