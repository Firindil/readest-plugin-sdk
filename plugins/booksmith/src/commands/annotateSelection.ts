/**
 * @module commands/annotateSelection
 * Command handler for annotating the current text selection using the Booksmith sidecar.
 * Generates LLM-powered annotations for the selected passage.
 */

import type { PluginAPI, NewAnnotation } from '@readest/plugin-sdk';
import type { BooksmithClient } from '../sidecar/client.js';

/** The ID of the Booksmith annotation layer */
const BOOKSMITH_LAYER_ID = 'booksmith.annotations';

/**
 * Create the annotate selection command handler.
 * Fetches the current text selection, sends the surrounding chapter HTML
 * to the sidecar for annotation generation, and creates the annotations
 * in the host application.
 *
 * @param api - The plugin API instance
 * @param client - The Booksmith sidecar client
 * @returns An async function that executes the annotate selection command
 */
export function createAnnotateSelectionHandler(
  api: PluginAPI,
  client: BooksmithClient
): () => Promise<void> {
  return async () => {
    const selection = await api.books.getSelectedText();
    if (!selection) {
      api.ui.showNotification('No text is currently selected.', 'warning');
      return;
    }

    const chapterHtml = await api.books.getChapterHTML(selection.chapterIndex);

    await api.ui.showProgress('Generating Annotations', async (progress) => {
      progress.report(20, 'Sending to Booksmith...');

      try {
        const result = await client.annotatePassages({
          chapter_html: chapterHtml,
          styles: ['scholarly'],
          count: 3,
        });

        progress.report(70, 'Creating annotations...');

        if (result.annotations.length === 0) {
          api.ui.showNotification('No annotations were generated.', 'info');
          progress.report(100, 'Done');
          return;
        }

        // Ensure the annotation layer exists
        const existingLayer = await api.annotations.getLayer(BOOKSMITH_LAYER_ID);
        if (!existingLayer) {
          await api.annotations.createLayer({
            pluginId: api.pluginId,
            name: 'Booksmith Annotations',
            description: 'LLM-generated commentary and annotations',
            color: '#6366f1',
            visible: true,
          });
        }

        const newAnnotations: NewAnnotation[] = result.annotations.map((ann) => ({
          chapterIndex: selection.chapterIndex,
          startOffset: ann.offset,
          endOffset: ann.end,
          type: 'comment' as const,
          content: ann.content,
          style: ann.style,
          layerId: BOOKSMITH_LAYER_ID,
          metadata: { generatedBy: 'booksmith', style: ann.style },
        }));

        await api.annotations.createAnnotations(newAnnotations);

        progress.report(100, 'Complete');
        api.ui.showNotification(
          `Created ${result.annotations.length} annotations.`,
          'success'
        );
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        api.ui.showNotification(`Annotation failed: ${message}`, 'error');
      }
    });
  };
}
