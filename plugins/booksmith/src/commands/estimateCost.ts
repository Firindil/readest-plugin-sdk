/**
 * @module commands/estimateCost
 * Command handler for estimating the processing cost of the current book.
 * Calculates and displays the estimated API cost based on book statistics.
 */

import type { PluginAPI } from '@readest/plugin-sdk';
import type { BooksmithClient } from '../sidecar/client.js';
import { formatCost } from '../utils/costFormatter.js';

/**
 * Create the estimate cost command handler.
 * Gathers book statistics (chapter count, word count) and sends them
 * to the sidecar for cost estimation, then displays the result.
 *
 * @param api - The plugin API instance
 * @param client - The Booksmith sidecar client
 * @returns An async function that executes the estimate cost command
 */
export function createEstimateCostHandler(
  api: PluginAPI,
  client: BooksmithClient
): () => Promise<void> {
  return async () => {
    const book = await api.books.getCurrentBook();
    if (!book) {
      api.ui.showNotification('No book is currently open.', 'warning');
      return;
    }

    try {
      const chapters = await api.books.getAllChapters();
      const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

      const result = await client.estimateCost({
        book_stats: {
          chapters: chapters.length,
          words: totalWords,
        },
        workflow: 'full',
      });

      const costText = formatCost(result.estimated_cost);
      const breakdownText = [
        `Analysis: ${formatCost(result.breakdown.analysis)}`,
        `Processing: ${formatCost(result.breakdown.processing)}`,
        `Output: ${formatCost(result.breakdown.output)}`,
      ].join(', ');

      api.ui.showNotification(
        `Estimated cost for "${book.title}": ${costText} (${breakdownText})`,
        'info'
      );
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      api.ui.showNotification(`Cost estimation failed: ${message}`, 'error');
    }
  };
}
