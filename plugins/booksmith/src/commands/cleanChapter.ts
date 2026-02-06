/**
 * @module commands/cleanChapter
 * Command handler for cleaning the current chapter using the Booksmith sidecar.
 * Runs LLM-powered analysis and cleaning on the chapter HTML, then applies the changes.
 */

import type { PluginAPI } from '@readest/plugin-sdk';
import type { BooksmithClient } from '../sidecar/client.js';

/**
 * Create the clean chapter command handler.
 * Fetches the current chapter's HTML, sends it to the sidecar for cleaning,
 * and applies the cleaned HTML back to the chapter.
 *
 * @param api - The plugin API instance
 * @param client - The Booksmith sidecar client
 * @returns An async function that executes the clean chapter command
 */
export function createCleanChapterHandler(
  api: PluginAPI,
  client: BooksmithClient
): () => Promise<void> {
  return async () => {
    const chapter = await api.books.getCurrentChapter();
    if (!chapter) {
      api.ui.showNotification('No chapter is currently open.', 'warning');
      return;
    }

    const model = api.settings.get<string>('defaultModel', 'claude-sonnet-4-5-20250929');
    const filterProfile = api.settings.get<string>('filterProfile', 'none');

    await api.ui.showProgress('Cleaning Chapter', async (progress) => {
      progress.report(10, `Analyzing chapter: ${chapter.title}`);

      try {
        const result = await client.cleanChapter({
          chapter_html: chapter.html,
          config: {
            model,
            filterProfile: filterProfile !== 'none' ? filterProfile : undefined,
          },
        });

        progress.report(80, 'Applying changes...');

        if (result.changes.length === 0) {
          api.ui.showNotification('No changes needed for this chapter.', 'info');
          progress.report(100, 'Done');
          return;
        }

        // Apply the full cleaned HTML by reconstructing from changes
        // For simplicity, if the sidecar returns per-paragraph changes,
        // we apply them in reverse order to preserve indices
        for (const change of [...result.changes].reverse()) {
          await api.books.transformParagraph(
            chapter.index,
            change.index,
            change.cleaned
          );
        }

        progress.report(100, 'Complete');
        api.ui.showNotification(
          `Cleaned ${result.modified_paragraphs} of ${result.total_paragraphs} paragraphs.`,
          'success'
        );
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        api.ui.showNotification(`Cleaning failed: ${message}`, 'error');
      }
    });
  };
}
