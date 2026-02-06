/**
 * @module booksmith
 * Booksmith reference plugin for the Readest Plugin SDK.
 * Demonstrates every extension point: commands, panels, toolbar buttons,
 * context menu items, settings page, status bar item, and sidecar integration.
 */

import { ReadestPlugin } from '@readest/plugin-sdk';
import type { PluginAPI, Disposable } from '@readest/plugin-sdk';
import { BooksmithClient } from './sidecar/client.js';
import { createCleanChapterHandler } from './commands/cleanChapter.js';
import { createAnnotateSelectionHandler } from './commands/annotateSelection.js';
import { createFilterContentHandler } from './commands/filterContent.js';
import { createEstimateCostHandler } from './commands/estimateCost.js';
import { MainPanel } from './panels/MainPanel.js';
import { AnnotationPanel } from './panels/AnnotationPanel.js';
import { BooksmithSettings } from './settings/BooksmithSettings.js';

/**
 * Booksmith plugin — LLM-powered EPUB editing, filtering, and annotation.
 *
 * This is the reference plugin for the Readest Plugin SDK, demonstrating
 * all available extension points:
 *
 * - **Commands**: Clean chapter, annotate selection, filter content, estimate cost
 * - **Panels**: Main control sidebar, annotation list sidebar
 * - **Toolbar**: Toggle annotation visibility
 * - **Context Menu**: Annotate and clean selected text
 * - **Settings**: API key, model selection, parallel workers, filter profile
 * - **Status Bar**: Shows Booksmith readiness status
 * - **Sidecar**: Python FastAPI server for LLM processing
 */
export default class BooksmithPlugin extends ReadestPlugin {
  /** The plugin API instance, stored for use in onUnload */
  private api: PluginAPI | null = null;

  /** The sidecar client for communicating with the Python backend */
  private client: BooksmithClient | null = null;

  /** All disposables that must be cleaned up on unload */
  private disposables: Disposable[] = [];

  /** Whether the annotation layer is currently visible */
  private annotationLayerVisible = true;

  /**
   * Called when the plugin is loaded by the host.
   * Registers all commands, panels, toolbar buttons, context menu items,
   * settings page, and status bar item.
   *
   * @param api - The plugin API providing access to host functionality
   */
  async onLoad(api: PluginAPI): Promise<void> {
    this.api = api;

    // Start the sidecar server
    await api.sidecar.start();

    // Create the typed sidecar client
    this.client = new BooksmithClient(api.sidecar);

    // Register commands
    this.disposables.push(
      api.commands.registerCommand(
        'booksmith.cleanChapter',
        createCleanChapterHandler(api, this.client)
      )
    );

    this.disposables.push(
      api.commands.registerCommand(
        'booksmith.annotateSelection',
        createAnnotateSelectionHandler(api, this.client)
      )
    );

    this.disposables.push(
      api.commands.registerCommand(
        'booksmith.filterContent',
        createFilterContentHandler(api)
      )
    );

    this.disposables.push(
      api.commands.registerCommand(
        'booksmith.estimateCost',
        createEstimateCostHandler(api, this.client)
      )
    );

    // Register panels
    this.disposables.push(
      api.ui.registerPanel('booksmith.main', MainPanel)
    );

    this.disposables.push(
      api.ui.registerPanel('booksmith.annotations', AnnotationPanel)
    );

    // Register toolbar button (toggle annotation visibility)
    this.disposables.push(
      api.ui.registerToolbarButton({
        id: 'booksmith.toggleAnnotations',
        icon: 'message-square',
        tooltip: 'Toggle Booksmith Annotations',
        onClick: () => {
          this.annotationLayerVisible = !this.annotationLayerVisible;
          void api.annotations.setLayerVisible(
            'booksmith.annotations',
            this.annotationLayerVisible
          );
          api.ui.updateStatusBarItem('booksmith.status', {
            text: this.annotationLayerVisible
              ? 'Booksmith: Annotations ON'
              : 'Booksmith: Annotations OFF',
          });
        },
        position: 'right',
      })
    );

    // Register context menu items
    this.disposables.push(
      api.ui.registerContextMenuItem({
        id: 'booksmith.annotatePassage',
        title: 'Annotate with Booksmith',
        context: 'text-selection',
        icon: 'message-square',
        handler: () => {
          void api.commands.executeCommand('booksmith.annotateSelection');
        },
      })
    );

    this.disposables.push(
      api.ui.registerContextMenuItem({
        id: 'booksmith.cleanSelection',
        title: 'Clean with Booksmith',
        context: 'text-selection',
        icon: 'wand',
        handler: () => {
          void api.commands.executeCommand('booksmith.cleanChapter');
        },
      })
    );

    // Register settings page
    this.disposables.push(
      api.ui.registerSettingsPage(BooksmithSettings)
    );

    // Register status bar item
    this.disposables.push(
      api.ui.registerStatusBarItem({
        id: 'booksmith.status',
        text: 'Booksmith: Ready',
        tooltip: 'Booksmith plugin status',
        icon: 'wand',
        position: 'right',
        onClick: () => {
          api.ui.showPanel('booksmith.main');
        },
      })
    );

    // Listen for sidecar errors to update status
    this.disposables.push(
      api.sidecar.onError((error) => {
        api.ui.updateStatusBarItem('booksmith.status', {
          text: `Booksmith: Error`,
          tooltip: error.message,
        });
      })
    );

    this.disposables.push(
      api.sidecar.onStop(() => {
        api.ui.updateStatusBarItem('booksmith.status', {
          text: 'Booksmith: Stopped',
        });
      })
    );
  }

  /**
   * Called when the plugin is unloaded by the host.
   * Stops the sidecar server and disposes all registered resources.
   */
  async onUnload(): Promise<void> {
    // Dispose all registered resources in reverse order
    for (const disposable of this.disposables.reverse()) {
      disposable.dispose();
    }
    this.disposables = [];

    // Stop the sidecar server
    if (this.api) {
      try {
        const running = await this.api.sidecar.isRunning();
        if (running) {
          await this.api.sidecar.stop();
        }
      } catch {
        // Ignore errors during shutdown
      }
    }

    this.client = null;
    this.api = null;
  }
}
