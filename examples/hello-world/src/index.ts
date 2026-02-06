import { ReadestPlugin } from '@readest/plugin-sdk';
import type { PluginAPI } from '@readest/plugin-sdk';

/**
 * A minimal "Hello World" plugin demonstrating the Readest plugin lifecycle.
 *
 * This plugin registers a single command that shows a greeting notification.
 * It serves as the simplest possible starting point for new plugin authors.
 */
export default class HelloWorldPlugin extends ReadestPlugin {
  /**
   * Called when the plugin is loaded.
   * Registers the "hello-world.greet" command to show a notification.
   */
  async onLoad(api: PluginAPI): Promise<void> {
    api.commands.registerCommand('hello-world.greet', () => {
      api.ui.showNotification('Hello from Readest!', 'info');
    });
  }

  /**
   * Called when the plugin is unloaded.
   * Nothing to clean up for this minimal plugin.
   */
  async onUnload(): Promise<void> {
    // No resources to clean up
  }
}
