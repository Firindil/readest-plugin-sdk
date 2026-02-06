import { ReadestPlugin, DisposableCollection } from '@readest/plugin-sdk';
import type { PluginAPI, Book, Chapter } from '@readest/plugin-sdk';
import { StatsPanel } from './panels/StatsPanel.js';

/**
 * A word-count statistics plugin for Readest.
 *
 * Demonstrates several SDK features:
 * - Sidebar panel registration (React component)
 * - Toolbar button registration
 * - Command registration
 * - Event subscriptions (book open, chapter load)
 * - Resource cleanup via DisposableCollection
 */
export default class WordCountPlugin extends ReadestPlugin {
  /** Tracks all disposable resources for cleanup on unload */
  private readonly disposables = new DisposableCollection();

  /** Stores word counts per chapter index for the current book */
  private chapterWordCounts = new Map<number, number>();

  /** Total word count for the current book */
  private totalWordCount = 0;

  /**
   * Called when the plugin is loaded.
   * Registers the stats panel, toolbar button, command, and event handlers.
   */
  async onLoad(api: PluginAPI): Promise<void> {
    // Register the sidebar panel
    this.disposables.add(
      api.ui.registerPanel('word-count.stats', StatsPanel)
    );

    // Register a toolbar button to toggle the stats panel
    this.disposables.add(
      api.ui.registerToolbarButton({
        id: 'word-count.toggle',
        icon: 'hash',
        tooltip: 'Toggle Word Count Stats',
        onClick: () => {
          api.ui.showPanel('word-count.stats');
        },
      })
    );

    // Register the show-stats command
    this.disposables.add(
      api.commands.registerCommand('word-count.showStats', () => {
        api.ui.showPanel('word-count.stats');
      })
    );

    // Subscribe to book open events to recalculate total word counts
    this.disposables.add(
      api.books.onBookOpen((_book: Book) => {
        this.chapterWordCounts.clear();
        this.totalWordCount = 0;
        void this.calculateBookWordCount(api);
      })
    );

    // Subscribe to chapter load events to track per-chapter counts
    this.disposables.add(
      api.books.onChapterLoad((chapter: Chapter) => {
        this.chapterWordCounts.set(chapter.index, chapter.wordCount);
      })
    );

    // If a book is already open, calculate its word count
    const currentBook = await api.books.getCurrentBook();
    if (currentBook) {
      void this.calculateBookWordCount(api);
    }
  }

  /**
   * Called when the plugin is unloaded.
   * Cleans up all registered commands, panels, event handlers, etc.
   */
  async onUnload(): Promise<void> {
    this.disposables.dispose();
    this.chapterWordCounts.clear();
    this.totalWordCount = 0;
  }

  /**
   * Calculate total word count for all chapters in the current book.
   */
  private async calculateBookWordCount(api: PluginAPI): Promise<void> {
    try {
      const chapters = await api.books.getAllChapters();
      this.totalWordCount = 0;
      for (const chapter of chapters) {
        this.chapterWordCounts.set(chapter.index, chapter.wordCount);
        this.totalWordCount += chapter.wordCount;
      }
    } catch {
      // Book may have been closed between check and calculation
      this.totalWordCount = 0;
    }
  }
}
