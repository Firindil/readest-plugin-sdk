/**
 * @module api
 * API interfaces for the Readest Plugin SDK.
 * These interfaces define the contract between plugins and the host application.
 * Plugins receive a {@link PluginAPI} object in their `onLoad()` method, which
 * provides access to all host functionality through sub-APIs.
 */

import type { ComponentType } from 'react';
import type {
  Annotation,
  AnnotationLayer,
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  NewAnnotation,
  TextSelection,
} from './data.js';
import type { Disposable } from './events.js';
import type {
  CommandInfo,
  ContextMenuItem,
  ModalProps,
  PanelProps,
  ProgressReporter,
  SettingsProps,
  StatusBarItem,
  ToolbarButton,
} from './ui.js';

/**
 * Provides access to book and chapter data in the reader.
 * Methods requiring content modification need the `chapter:transform` permission.
 */
export interface BookAPI {
  /**
   * Get the currently open book, or null if no book is open.
   * @returns The current book or null
   */
  getCurrentBook(): Promise<Book | null>;

  /**
   * Register a handler for when a book is opened.
   * @param handler - Callback receiving the opened book
   * @returns A disposable to unsubscribe
   */
  onBookOpen(handler: (book: Book) => void): Disposable;

  /**
   * Register a handler for when a book is closed.
   * @param handler - Callback receiving the closed book
   * @returns A disposable to unsubscribe
   */
  onBookClose(handler: (book: Book) => void): Disposable;

  /**
   * Get the currently visible chapter, or null if none is loaded.
   * @returns The current chapter or null
   */
  getCurrentChapter(): Promise<Chapter | null>;

  /**
   * Get a chapter by its index.
   * @param index - Zero-based chapter index
   * @returns The requested chapter
   */
  getChapter(index: number): Promise<Chapter>;

  /**
   * Get the total number of chapters in the current book.
   * @returns The chapter count
   */
  getChapterCount(): Promise<number>;

  /**
   * Get summary information for all chapters.
   * @returns Array of chapter summaries
   */
  getAllChapters(): Promise<ChapterSummary[]>;

  /**
   * Register a handler for when a chapter is loaded/navigated to.
   * @param handler - Callback receiving the loaded chapter
   * @returns A disposable to unsubscribe
   */
  onChapterLoad(handler: (chapter: Chapter) => void): Disposable;

  /**
   * Get the raw HTML content of a chapter.
   * @param chapterIndex - Zero-based chapter index
   * @returns The HTML content string
   */
  getChapterHTML(chapterIndex: number): Promise<string>;

  /**
   * Get the plain text content of a chapter (HTML stripped).
   * @param chapterIndex - Zero-based chapter index
   * @returns The plain text content
   */
  getChapterText(chapterIndex: number): Promise<string>;

  /**
   * Get the current text selection, or null if nothing is selected.
   * @returns The current text selection or null
   */
  getSelectedText(): Promise<TextSelection | null>;

  /**
   * Register a handler for when text is selected by the user.
   * @param handler - Callback receiving the text selection
   * @returns A disposable to unsubscribe
   */
  onTextSelect(handler: (selection: TextSelection) => void): Disposable;

  /**
   * Replace the entire HTML content of a chapter.
   * Requires the `chapter:transform` permission.
   * @param chapterIndex - Zero-based chapter index
   * @param html - The new HTML content
   */
  transformChapterHTML(chapterIndex: number, html: string): Promise<void>;

  /**
   * Replace the HTML content of a single paragraph in a chapter.
   * Requires the `chapter:transform` permission.
   * @param chapterIndex - Zero-based chapter index
   * @param paragraphIndex - Zero-based paragraph index
   * @param html - The new HTML content for the paragraph
   */
  transformParagraph(chapterIndex: number, paragraphIndex: number, html: string): Promise<void>;

  /**
   * Get the metadata of the current book.
   * @returns The book metadata
   */
  getMetadata(): Promise<BookMetadata>;
}

/**
 * Provides access to annotation creation, reading, and management.
 * Write operations require the `annotations:write` permission.
 */
export interface AnnotationAPI {
  /**
   * Get annotations, optionally filtered by chapter.
   * @param chapterIndex - Optional chapter index to filter by
   * @returns Array of annotations
   */
  getAnnotations(chapterIndex?: number): Promise<Annotation[]>;

  /**
   * Register a handler for when an annotation is created.
   * @param handler - Callback receiving the new annotation
   * @returns A disposable to unsubscribe
   */
  onAnnotationCreate(handler: (annotation: Annotation) => void): Disposable;

  /**
   * Register a handler for when an annotation is deleted.
   * @param handler - Callback receiving the deleted annotation's ID
   * @returns A disposable to unsubscribe
   */
  onAnnotationDelete(handler: (annotationId: string) => void): Disposable;

  /**
   * Create a new annotation. Requires `annotations:write` permission.
   * @param annotation - The annotation data (id, pluginId, timestamps assigned by host)
   * @returns The created annotation with assigned id and timestamps
   */
  createAnnotation(annotation: NewAnnotation): Promise<Annotation>;

  /**
   * Create multiple annotations in a batch. Requires `annotations:write` permission.
   * @param annotations - Array of annotation data
   * @returns Array of created annotations
   */
  createAnnotations(annotations: NewAnnotation[]): Promise<Annotation[]>;

  /**
   * Delete an annotation by ID. Requires `annotations:write` permission.
   * @param annotationId - The ID of the annotation to delete
   */
  deleteAnnotation(annotationId: string): Promise<void>;

  /**
   * Create a new annotation layer for organizing plugin annotations.
   * @param layer - The layer definition
   * @returns The ID of the created layer
   */
  createLayer(layer: AnnotationLayer): Promise<string>;

  /**
   * Get an annotation layer by its ID.
   * @param layerId - The layer ID
   * @returns The layer or null if not found
   */
  getLayer(layerId: string): Promise<AnnotationLayer | null>;

  /**
   * Toggle the visibility of an annotation layer.
   * @param layerId - The layer ID
   * @param visible - Whether the layer should be visible
   */
  setLayerVisible(layerId: string, visible: boolean): Promise<void>;

  /**
   * Delete an annotation layer and optionally its annotations.
   * @param layerId - The layer ID to delete
   */
  deleteLayer(layerId: string): Promise<void>;
}

/**
 * Provides methods for registering UI components in the host application.
 * Most operations require the corresponding `ui:*` permission.
 */
export interface UIAPI {
  /**
   * Register a React component as a sidebar/panel.
   * Requires `ui:panel` permission.
   * @param panelId - Panel ID matching one declared in plugin.json
   * @param component - React component to render
   * @returns A disposable to unregister the panel
   */
  registerPanel(panelId: string, component: ComponentType<PanelProps>): Disposable;

  /**
   * Show a registered panel.
   * @param panelId - The panel ID to show
   */
  showPanel(panelId: string): void;

  /**
   * Hide a registered panel.
   * @param panelId - The panel ID to hide
   */
  hidePanel(panelId: string): void;

  /**
   * Register a button in the host's toolbar.
   * Requires `ui:toolbar` permission.
   * @param button - Toolbar button configuration
   * @returns A disposable to unregister the button
   */
  registerToolbarButton(button: ToolbarButton): Disposable;

  /**
   * Register a context menu item.
   * Requires `ui:contextMenu` permission.
   * @param item - Context menu item configuration
   * @returns A disposable to unregister the menu item
   */
  registerContextMenuItem(item: ContextMenuItem): Disposable;

  /**
   * Register a settings page component for this plugin.
   * Requires `ui:settings` permission.
   * @param component - React component to render as the settings page
   * @returns A disposable to unregister the settings page
   */
  registerSettingsPage(component: ComponentType<SettingsProps>): Disposable;

  /**
   * Register an item in the host's status bar.
   * Requires `ui:statusBar` permission.
   * @param item - Status bar item configuration
   * @returns A disposable to unregister the item
   */
  registerStatusBarItem(item: StatusBarItem): Disposable;

  /**
   * Update properties of an existing status bar item.
   * @param itemId - The status bar item ID
   * @param updates - Partial update to apply
   */
  updateStatusBarItem(itemId: string, updates: Partial<StatusBarItem>): void;

  /**
   * Show a notification to the user.
   * @param message - The notification message
   * @param type - Notification severity level (default: 'info')
   */
  showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;

  /**
   * Show a progress dialog for a long-running task.
   * @param title - Title of the progress dialog
   * @param task - Async function receiving a progress reporter
   */
  showProgress(title: string, task: (progress: ProgressReporter) => Promise<void>): Promise<void>;

  /**
   * Show a modal dialog with a custom React component.
   * @param component - React component to render in the modal
   */
  showModal(component: ComponentType<ModalProps>): Promise<void>;

  /**
   * Show a confirmation dialog.
   * @param title - Dialog title
   * @param message - Dialog message
   * @returns True if the user confirmed, false otherwise
   */
  showConfirm(title: string, message: string): Promise<boolean>;
}

/**
 * Provides command registration and execution.
 * Commands are actions that can be triggered via the command palette or keybindings.
 */
export interface CommandAPI {
  /**
   * Register a handler for a command declared in plugin.json.
   * @param commandId - The command ID to handle
   * @param handler - The function to execute when the command is triggered
   * @returns A disposable to unregister the command handler
   */
  registerCommand(commandId: string, handler: (...args: unknown[]) => void | Promise<void>): Disposable;

  /**
   * Execute a command by ID. Can execute commands from any plugin.
   * @param commandId - The command ID to execute
   * @param args - Arguments to pass to the command handler
   */
  executeCommand(commandId: string, ...args: unknown[]): Promise<void>;

  /**
   * Get a list of all registered commands.
   * @returns Array of command information objects
   */
  getCommands(): CommandInfo[];
}

/**
 * Manages the lifecycle of a sidecar (backend) process for the plugin.
 * Requires the `sidecar:spawn` permission.
 */
export interface SidecarAPI {
  /**
   * Start the sidecar process. The SDK handles port assignment and health checking.
   */
  start(): Promise<void>;

  /**
   * Stop the sidecar process gracefully.
   */
  stop(): Promise<void>;

  /**
   * Restart the sidecar process (stop then start).
   */
  restart(): Promise<void>;

  /**
   * Check if the sidecar process is currently running.
   * @returns True if the process is running
   */
  isRunning(): Promise<boolean>;

  /**
   * Get the port number assigned to the sidecar process.
   * @returns The assigned port number
   */
  getPort(): number;

  /**
   * Get the base URL for the sidecar HTTP server (e.g., "http://localhost:9100").
   * @returns The base URL string
   */
  getBaseUrl(): string;

  /**
   * Make an HTTP request to the sidecar server.
   * Automatically prepends the base URL to the path.
   * @param path - Request path (e.g., "/api/health")
   * @param options - Standard fetch options
   * @returns The fetch Response
   */
  fetch(path: string, options?: RequestInit): Promise<Response>;

  /**
   * Register a handler for when the sidecar process starts.
   * @param handler - Callback
   * @returns A disposable to unsubscribe
   */
  onStart(handler: () => void): Disposable;

  /**
   * Register a handler for when the sidecar process stops.
   * @param handler - Callback receiving the exit code (null if killed)
   * @returns A disposable to unsubscribe
   */
  onStop(handler: (code: number | null) => void): Disposable;

  /**
   * Register a handler for sidecar errors.
   * @param handler - Callback receiving the error
   * @returns A disposable to unsubscribe
   */
  onError(handler: (error: Error) => void): Disposable;

  /**
   * Register a handler for sidecar stdout output.
   * @param handler - Callback receiving the output data
   * @returns A disposable to unsubscribe
   */
  onStdout(handler: (data: string) => void): Disposable;

  /**
   * Register a handler for sidecar stderr output.
   * @param handler - Callback receiving the error output data
   * @returns A disposable to unsubscribe
   */
  onStderr(handler: (data: string) => void): Disposable;
}

/**
 * Provides read/write access to plugin settings.
 * Settings are scoped to the plugin's namespace.
 */
export interface SettingsAPI {
  /**
   * Get a setting value by key.
   * @typeParam T - The expected type of the setting value
   * @param key - The setting key
   * @returns The setting value, or undefined if not set
   */
  get<T>(key: string): T | undefined;

  /**
   * Get a setting value by key, with a default fallback.
   * @typeParam T - The expected type of the setting value
   * @param key - The setting key
   * @param defaultValue - Value to return if the key is not set
   * @returns The setting value, or the default if not set
   */
  get<T>(key: string, defaultValue: T): T;

  /**
   * Set a setting value.
   * @typeParam T - The type of the setting value
   * @param key - The setting key
   * @param value - The value to set
   */
  set<T>(key: string, value: T): Promise<void>;

  /**
   * Get all settings as a record.
   * @returns A record of all setting key-value pairs
   */
  getAll(): Record<string, unknown>;

  /**
   * Register a handler for when a setting changes.
   * @typeParam T - The expected type of the setting value
   * @param key - The setting key to watch
   * @param handler - Callback receiving the new and old values
   * @returns A disposable to unsubscribe
   */
  onChange<T>(key: string, handler: (newValue: T, oldValue: T) => void): Disposable;
}

/**
 * Provides persistent storage for plugin data.
 * Storage is scoped to the plugin's namespace and persists across sessions.
 */
export interface StorageAPI {
  /**
   * Read a value from storage.
   * @typeParam T - The expected type of the stored value
   * @param key - The storage key
   * @returns The stored value
   */
  read<T = unknown>(key: string): Promise<T>;

  /**
   * Write a value to storage. The value must be JSON-serializable.
   * @typeParam T - The type of the value to store
   * @param key - The storage key
   * @param value - The value to store
   */
  write<T>(key: string, value: T): Promise<void>;

  /**
   * Delete a value from storage.
   * @param key - The storage key to delete
   */
  delete(key: string): Promise<void>;

  /**
   * List all keys in the plugin's storage.
   * @returns Array of storage keys
   */
  list(): Promise<string[]>;

  /**
   * Get the absolute file path for a file in the plugin's data directory.
   * @param filename - The filename
   * @returns The absolute path
   */
  getDataPath(filename: string): string;

  /**
   * Read a file from the plugin's data directory.
   * @param filename - The filename to read
   * @returns The file contents as a Uint8Array
   */
  readFile(filename: string): Promise<Uint8Array>;

  /**
   * Write a file to the plugin's data directory.
   * @param filename - The filename to write
   * @param data - The file contents as a Uint8Array
   */
  writeFile(filename: string, data: Uint8Array): Promise<void>;
}

/**
 * The main API object provided to plugins in their `onLoad()` method.
 * Serves as the plugin's gateway to all host application functionality.
 *
 * @example
 * ```typescript
 * class MyPlugin extends ReadestPlugin {
 *   async onLoad(api: PluginAPI): Promise<void> {
 *     const book = await api.books.getCurrentBook();
 *     if (book) {
 *       console.log(`Current book: ${book.title}`);
 *     }
 *   }
 *
 *   async onUnload(): Promise<void> {
 *     // Cleanup
 *   }
 * }
 * ```
 */
export interface PluginAPI {
  /** Access to book and chapter data */
  books: BookAPI;
  /** Access to annotation management */
  annotations: AnnotationAPI;
  /** Access to UI registration and notifications */
  ui: UIAPI;
  /** Access to command registration and execution */
  commands: CommandAPI;
  /** Access to plugin settings */
  settings: SettingsAPI;
  /** Access to sidecar process management */
  sidecar: SidecarAPI;
  /** Access to persistent storage */
  storage: StorageAPI;

  /** The unique ID of this plugin */
  readonly pluginId: string;
  /** The absolute path to this plugin's directory */
  readonly pluginDir: string;
  /** The version string of this plugin */
  readonly version: string;
}
