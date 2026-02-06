/**
 * @module api/BookAPIImpl
 * Host-side implementation of the {@link BookAPI} interface.
 * Delegates data access to a BookDataProvider and manages event subscriptions.
 */

import type { BookAPI } from '../types/api.js';
import type {
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  TextSelection,
} from '../types/data.js';
import type { Disposable } from '../types/events.js';

/**
 * Abstraction over the actual book data source.
 * The host application implements this interface to provide
 * book and chapter data to plugins through the BookAPI.
 */
export interface BookDataProvider {
  /** Get the currently open book, or null if none is open */
  getCurrentBook(): Promise<Book | null>;
  /** Get the currently visible chapter, or null if none is loaded */
  getCurrentChapter(): Promise<Chapter | null>;
  /** Get a chapter by its index */
  getChapter(index: number): Promise<Chapter>;
  /** Get the total number of chapters */
  getChapterCount(): Promise<number>;
  /** Get summary information for all chapters */
  getAllChapters(): Promise<ChapterSummary[]>;
  /** Get the raw HTML content of a chapter */
  getChapterHTML(chapterIndex: number): Promise<string>;
  /** Get the plain text content of a chapter */
  getChapterText(chapterIndex: number): Promise<string>;
  /** Get the current text selection */
  getSelectedText(): Promise<TextSelection | null>;
  /** Get the book metadata */
  getMetadata(): Promise<BookMetadata>;
  /** Replace the entire HTML content of a chapter */
  transformChapterHTML(chapterIndex: number, html: string): Promise<void>;
  /** Replace a single paragraph's HTML content */
  transformParagraph(chapterIndex: number, paragraphIndex: number, html: string): Promise<void>;
}

/**
 * Host-side implementation of the {@link BookAPI} interface.
 * Delegates all data access to the injected {@link BookDataProvider} and
 * provides an internal event emitter pattern for book/chapter/selection events.
 *
 * The host application should call the `emit*` methods when events occur
 * (e.g., when a book is opened or a chapter is navigated to).
 *
 * @example
 * ```typescript
 * const provider: BookDataProvider = { ... };
 * const bookAPI = new BookAPIImpl(provider);
 *
 * // Plugin subscribes to events
 * const disposable = bookAPI.onBookOpen((book) => {
 *   console.log(`Opened: ${book.title}`);
 * });
 *
 * // Host fires the event
 * bookAPI.emitBookOpen(someBook);
 * ```
 */
export class BookAPIImpl implements BookAPI {
  /** The injected data provider */
  private readonly _provider: BookDataProvider;

  /** Handlers for book open events */
  private readonly _bookOpenHandlers: Set<(book: Book) => void> = new Set();

  /** Handlers for book close events */
  private readonly _bookCloseHandlers: Set<(book: Book) => void> = new Set();

  /** Handlers for chapter load events */
  private readonly _chapterLoadHandlers: Set<(chapter: Chapter) => void> = new Set();

  /** Handlers for text select events */
  private readonly _textSelectHandlers: Set<(selection: TextSelection) => void> = new Set();

  /**
   * Create a new BookAPIImpl with the given data provider.
   *
   * @param provider - The book data provider that supplies actual data
   */
  constructor(provider: BookDataProvider) {
    this._provider = provider;
  }

  /**
   * Get the currently open book.
   * @returns The current book or null
   */
  getCurrentBook(): Promise<Book | null> {
    return this._provider.getCurrentBook();
  }

  /**
   * Register a handler for when a book is opened.
   * @param handler - Callback receiving the opened book
   * @returns A disposable to unsubscribe
   */
  onBookOpen(handler: (book: Book) => void): Disposable {
    this._bookOpenHandlers.add(handler);
    return {
      dispose: () => {
        this._bookOpenHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for when a book is closed.
   * @param handler - Callback receiving the closed book
   * @returns A disposable to unsubscribe
   */
  onBookClose(handler: (book: Book) => void): Disposable {
    this._bookCloseHandlers.add(handler);
    return {
      dispose: () => {
        this._bookCloseHandlers.delete(handler);
      },
    };
  }

  /**
   * Get the currently visible chapter.
   * @returns The current chapter or null
   */
  getCurrentChapter(): Promise<Chapter | null> {
    return this._provider.getCurrentChapter();
  }

  /**
   * Get a chapter by its index.
   * @param index - Zero-based chapter index
   * @returns The requested chapter
   */
  getChapter(index: number): Promise<Chapter> {
    return this._provider.getChapter(index);
  }

  /**
   * Get the total number of chapters.
   * @returns The chapter count
   */
  getChapterCount(): Promise<number> {
    return this._provider.getChapterCount();
  }

  /**
   * Get summary information for all chapters.
   * @returns Array of chapter summaries
   */
  getAllChapters(): Promise<ChapterSummary[]> {
    return this._provider.getAllChapters();
  }

  /**
   * Register a handler for when a chapter is loaded.
   * @param handler - Callback receiving the loaded chapter
   * @returns A disposable to unsubscribe
   */
  onChapterLoad(handler: (chapter: Chapter) => void): Disposable {
    this._chapterLoadHandlers.add(handler);
    return {
      dispose: () => {
        this._chapterLoadHandlers.delete(handler);
      },
    };
  }

  /**
   * Get the raw HTML content of a chapter.
   * @param chapterIndex - Zero-based chapter index
   * @returns The HTML content
   */
  getChapterHTML(chapterIndex: number): Promise<string> {
    return this._provider.getChapterHTML(chapterIndex);
  }

  /**
   * Get the plain text content of a chapter.
   * @param chapterIndex - Zero-based chapter index
   * @returns The plain text content
   */
  getChapterText(chapterIndex: number): Promise<string> {
    return this._provider.getChapterText(chapterIndex);
  }

  /**
   * Get the current text selection.
   * @returns The current selection or null
   */
  getSelectedText(): Promise<TextSelection | null> {
    return this._provider.getSelectedText();
  }

  /**
   * Register a handler for when text is selected.
   * @param handler - Callback receiving the text selection
   * @returns A disposable to unsubscribe
   */
  onTextSelect(handler: (selection: TextSelection) => void): Disposable {
    this._textSelectHandlers.add(handler);
    return {
      dispose: () => {
        this._textSelectHandlers.delete(handler);
      },
    };
  }

  /**
   * Replace the entire HTML content of a chapter.
   * @param chapterIndex - Zero-based chapter index
   * @param html - The new HTML content
   */
  transformChapterHTML(chapterIndex: number, html: string): Promise<void> {
    return this._provider.transformChapterHTML(chapterIndex, html);
  }

  /**
   * Replace the HTML content of a single paragraph.
   * @param chapterIndex - Zero-based chapter index
   * @param paragraphIndex - Zero-based paragraph index
   * @param html - The new HTML content
   */
  transformParagraph(chapterIndex: number, paragraphIndex: number, html: string): Promise<void> {
    return this._provider.transformParagraph(chapterIndex, paragraphIndex, html);
  }

  /**
   * Get the book metadata.
   * @returns The book metadata
   */
  getMetadata(): Promise<BookMetadata> {
    return this._provider.getMetadata();
  }

  // --- Host-facing emit methods ---

  /**
   * Emit a book open event to all registered handlers.
   * Called by the host when a book is opened.
   *
   * @param book - The book that was opened
   */
  emitBookOpen(book: Book): void {
    for (const handler of this._bookOpenHandlers) {
      try {
        handler(book);
      } catch (error) {
        console.error('Error in book open handler:', error);
      }
    }
  }

  /**
   * Emit a book close event to all registered handlers.
   * Called by the host when a book is closed.
   *
   * @param book - The book that was closed
   */
  emitBookClose(book: Book): void {
    for (const handler of this._bookCloseHandlers) {
      try {
        handler(book);
      } catch (error) {
        console.error('Error in book close handler:', error);
      }
    }
  }

  /**
   * Emit a chapter load event to all registered handlers.
   * Called by the host when a chapter is navigated to.
   *
   * @param chapter - The chapter that was loaded
   */
  emitChapterLoad(chapter: Chapter): void {
    for (const handler of this._chapterLoadHandlers) {
      try {
        handler(chapter);
      } catch (error) {
        console.error('Error in chapter load handler:', error);
      }
    }
  }

  /**
   * Emit a text select event to all registered handlers.
   * Called by the host when text is selected.
   *
   * @param selection - The text selection
   */
  emitTextSelect(selection: TextSelection): void {
    for (const handler of this._textSelectHandlers) {
      try {
        handler(selection);
      } catch (error) {
        console.error('Error in text select handler:', error);
      }
    }
  }
}
