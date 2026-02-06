/**
 * @module panels/MainPanel
 * Main sidebar panel for the Booksmith plugin.
 * Displays book status, quick action buttons, and processing progress.
 */

import React, { useCallback, useEffect, useState } from 'react';
import type { PanelProps, Book, ChapterSummary } from '@readest/plugin-sdk';

/**
 * State representing the current book's status information.
 */
interface BookStatus {
  /** The currently loaded book, or null */
  book: Book | null;
  /** Chapter summaries for the current book */
  chapters: ChapterSummary[];
  /** Total word count across all chapters */
  totalWords: number;
}

/**
 * Main sidebar panel component for Booksmith.
 * Shows the current book status, quick action buttons for cleaning and annotation,
 * and the current processing state.
 *
 * @param props - Panel props including the plugin API and visibility state
 */
export const MainPanel: React.FC<PanelProps> = ({ api, visible }) => {
  const [bookStatus, setBookStatus] = useState<BookStatus>({
    book: null,
    chapters: [],
    totalWords: 0,
  });
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!visible) return;

    let disposed = false;

    const loadBookStatus = async () => {
      const book = await api.books.getCurrentBook();
      if (disposed) return;

      if (book) {
        const chapters = await api.books.getAllChapters();
        if (disposed) return;

        const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);
        setBookStatus({ book, chapters, totalWords });
      } else {
        setBookStatus({ book: null, chapters: [], totalWords: 0 });
      }
    };

    void loadBookStatus();

    const bookOpenDisposable = api.books.onBookOpen(() => {
      void loadBookStatus();
    });

    const bookCloseDisposable = api.books.onBookClose(() => {
      setBookStatus({ book: null, chapters: [], totalWords: 0 });
    });

    return () => {
      disposed = true;
      bookOpenDisposable.dispose();
      bookCloseDisposable.dispose();
    };
  }, [api, visible]);

  const handleCleanChapter = useCallback(async () => {
    setIsProcessing(true);
    try {
      await api.commands.executeCommand('booksmith.cleanChapter');
    } finally {
      setIsProcessing(false);
    }
  }, [api]);

  const handleEstimateCost = useCallback(async () => {
    await api.commands.executeCommand('booksmith.estimateCost');
  }, [api]);

  const handleFilterSettings = useCallback(async () => {
    await api.commands.executeCommand('booksmith.filterContent');
  }, [api]);

  if (!visible) {
    return null;
  }

  const { book, chapters, totalWords } = bookStatus;

  return (
    <div className="booksmith-main-panel">
      <div className="booksmith-panel-header">
        <h3>Booksmith</h3>
      </div>

      {book ? (
        <div className="booksmith-panel-content">
          <div className="booksmith-book-status">
            <h4>{book.title}</h4>
            <p className="booksmith-book-author">{book.author}</p>
            <div className="booksmith-book-stats">
              <span>{chapters.length} chapters</span>
              <span>{totalWords.toLocaleString()} words</span>
            </div>
          </div>

          <div className="booksmith-actions">
            <h4>Quick Actions</h4>
            <button
              className="booksmith-action-button"
              onClick={() => void handleCleanChapter()}
              disabled={isProcessing}
            >
              {isProcessing ? 'Processing...' : 'Clean Current Chapter'}
            </button>
            <button
              className="booksmith-action-button"
              onClick={() => void handleEstimateCost()}
              disabled={isProcessing}
            >
              Estimate Cost
            </button>
            <button
              className="booksmith-action-button"
              onClick={() => void handleFilterSettings()}
              disabled={isProcessing}
            >
              Filter Settings
            </button>
          </div>
        </div>
      ) : (
        <div className="booksmith-no-book">
          <p>No book is currently open.</p>
          <p>Open a book to use Booksmith features.</p>
        </div>
      )}
    </div>
  );
};
