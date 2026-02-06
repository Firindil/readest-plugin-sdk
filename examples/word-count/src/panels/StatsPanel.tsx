import React, { useEffect, useState } from 'react';
import type { PanelProps, Book, ChapterSummary } from '@readest/plugin-sdk';

/**
 * Stats to display in the panel.
 */
interface WordCountStats {
  /** Title of the currently open book */
  bookTitle: string;
  /** Total number of chapters in the book */
  totalChapters: number;
  /** Total word count across all chapters */
  totalWords: number;
  /** Word count of the currently loaded chapter */
  currentChapterWords: number;
  /** Title of the current chapter */
  currentChapterTitle: string;
}

/**
 * A sidebar panel component that displays word count statistics
 * for the currently open book and chapter.
 *
 * Receives the PluginAPI via PanelProps and uses it to query
 * book/chapter data. Subscribes to book and chapter events
 * to keep the display up to date.
 */
export function StatsPanel({ api, visible }: PanelProps): React.JSX.Element | null {
  const [stats, setStats] = useState<WordCountStats>({
    bookTitle: 'No book open',
    totalChapters: 0,
    totalWords: 0,
    currentChapterWords: 0,
    currentChapterTitle: 'None',
  });

  useEffect(() => {
    if (!visible) return;

    let disposed = false;

    /** Refresh all statistics from the current book state. */
    async function refreshStats(): Promise<void> {
      try {
        const book: Book | null = await api.books.getCurrentBook();
        if (disposed || !book) {
          if (!disposed) {
            setStats({
              bookTitle: 'No book open',
              totalChapters: 0,
              totalWords: 0,
              currentChapterWords: 0,
              currentChapterTitle: 'None',
            });
          }
          return;
        }

        const chapters: ChapterSummary[] = await api.books.getAllChapters();
        const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

        const currentChapter = await api.books.getCurrentChapter();

        if (!disposed) {
          setStats({
            bookTitle: book.title,
            totalChapters: chapters.length,
            totalWords,
            currentChapterWords: currentChapter?.wordCount ?? 0,
            currentChapterTitle: currentChapter?.title ?? 'None',
          });
        }
      } catch {
        // Silently handle errors (book may have closed during fetch)
      }
    }

    void refreshStats();

    // Subscribe to events to auto-refresh
    const bookSub = api.books.onBookOpen(() => {
      void refreshStats();
    });

    const chapterSub = api.books.onChapterLoad(() => {
      void refreshStats();
    });

    const closeSub = api.books.onBookClose(() => {
      if (!disposed) {
        setStats({
          bookTitle: 'No book open',
          totalChapters: 0,
          totalWords: 0,
          currentChapterWords: 0,
          currentChapterTitle: 'None',
        });
      }
    });

    return () => {
      disposed = true;
      bookSub.dispose();
      chapterSub.dispose();
      closeSub.dispose();
    };
  }, [api, visible]);

  if (!visible) {
    return null;
  }

  return React.createElement('div', { style: { padding: '16px' } },
    React.createElement('h3', { style: { margin: '0 0 12px 0' } }, 'Word Count Stats'),
    React.createElement('dl', { style: { margin: 0, lineHeight: 1.6 } },
      React.createElement('dt', { style: { fontWeight: 'bold' } }, 'Book'),
      React.createElement('dd', { style: { margin: '0 0 8px 0' } }, stats.bookTitle),

      React.createElement('dt', { style: { fontWeight: 'bold' } }, 'Total Chapters'),
      React.createElement('dd', { style: { margin: '0 0 8px 0' } }, String(stats.totalChapters)),

      React.createElement('dt', { style: { fontWeight: 'bold' } }, 'Total Words'),
      React.createElement('dd', { style: { margin: '0 0 8px 0' } }, stats.totalWords.toLocaleString()),

      React.createElement('dt', { style: { fontWeight: 'bold' } }, 'Current Chapter'),
      React.createElement('dd', { style: { margin: '0 0 8px 0' } }, stats.currentChapterTitle),

      React.createElement('dt', { style: { fontWeight: 'bold' } }, 'Chapter Words'),
      React.createElement('dd', { style: { margin: '0 0 0 0' } }, stats.currentChapterWords.toLocaleString()),
    )
  );
}
