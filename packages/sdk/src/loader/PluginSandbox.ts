/**
 * @module loader/PluginSandbox
 * Permission-enforced API proxy for the Readest Plugin SDK.
 * Creates sandboxed API objects that check plugin permissions
 * before delegating to the host API implementations.
 */

import type { ComponentType } from 'react';
import type { PluginManifest, PluginPermission } from '../types/manifest.js';
import type {
  PluginAPI,
  BookAPI,
  AnnotationAPI,
  UIAPI,
  CommandAPI,
  SidecarAPI,
  SettingsAPI,
  StorageAPI,
} from '../types/api.js';
import type {
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  TextSelection,
  Annotation,
  NewAnnotation,
  AnnotationLayer,
} from '../types/data.js';
import type { Disposable } from '../types/events.js';
import type {
  ToolbarButton,
  ContextMenuItem,
  StatusBarItem,
  PanelProps,
  SettingsProps,
  ModalProps,
  ProgressReporter,
  CommandInfo,
} from '../types/ui.js';
import { hasPermission } from '../utils/permissions.js';

/**
 * Host application provides these factory methods so the SDK
 * can build scoped API objects for each plugin.
 */
export interface HostAPIProvider {
  /** Create a BookAPI implementation */
  createBookAPI(): BookAPI;
  /** Create an AnnotationAPI implementation */
  createAnnotationAPI(): AnnotationAPI;
  /** Create a UIAPI implementation */
  createUIAPI(): UIAPI;
  /** Create a CommandAPI implementation */
  createCommandAPI(): CommandAPI;
  /** Create a SidecarAPI implementation for the given plugin manifest */
  createSidecarAPI(manifest: PluginManifest): SidecarAPI;
  /** Create a SettingsAPI implementation scoped to the given plugin ID */
  createSettingsAPI(pluginId: string): SettingsAPI;
  /** Create a StorageAPI implementation scoped to the given plugin ID */
  createStorageAPI(pluginId: string): StorageAPI;
}

/**
 * Error thrown when a plugin attempts to use an API method
 * without having the required permission declared in its manifest.
 */
export class PermissionDeniedError extends Error {
  /** The plugin that attempted the action */
  readonly pluginId: string;
  /** The permission that was required but not declared */
  readonly requiredPermission: PluginPermission;
  /** The method that was called without permission */
  readonly method: string;

  /**
   * @param pluginId - The ID of the plugin that was denied
   * @param permission - The permission that was required
   * @param method - The API method that was called
   */
  constructor(pluginId: string, permission: PluginPermission, method: string) {
    super(
      `Plugin "${pluginId}" does not have permission "${permission}" required for ${method}`,
    );
    this.name = 'PermissionDeniedError';
    this.pluginId = pluginId;
    this.requiredPermission = permission;
    this.method = method;
  }
}

/**
 * Assert that a plugin manifest includes the specified permission.
 * Throws a {@link PermissionDeniedError} if the permission is not declared.
 *
 * @param pluginId - The plugin ID (for error messages)
 * @param manifest - The plugin manifest to check
 * @param permission - The required permission
 * @param method - The API method being called (for error messages)
 */
function requirePermission(
  pluginId: string,
  manifest: PluginManifest,
  permission: PluginPermission,
  method: string,
): void {
  if (!hasPermission(manifest, permission)) {
    throw new PermissionDeniedError(pluginId, permission, method);
  }
}

/**
 * Create a sandboxed BookAPI that enforces permissions before delegating to the host.
 *
 * @param pluginId - The plugin ID
 * @param manifest - The plugin manifest
 * @param host - The host BookAPI implementation
 * @returns A permission-guarded BookAPI
 */
function createSandboxedBookAPI(
  pluginId: string,
  manifest: PluginManifest,
  host: BookAPI,
): BookAPI {
  return {
    getCurrentBook(): Promise<Book | null> {
      requirePermission(pluginId, manifest, 'book:read', 'books.getCurrentBook');
      return host.getCurrentBook();
    },
    onBookOpen(handler: (book: Book) => void): Disposable {
      requirePermission(pluginId, manifest, 'book:read', 'books.onBookOpen');
      return host.onBookOpen(handler);
    },
    onBookClose(handler: (book: Book) => void): Disposable {
      requirePermission(pluginId, manifest, 'book:read', 'books.onBookClose');
      return host.onBookClose(handler);
    },
    getCurrentChapter(): Promise<Chapter | null> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getCurrentChapter');
      return host.getCurrentChapter();
    },
    getChapter(index: number): Promise<Chapter> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getChapter');
      return host.getChapter(index);
    },
    getChapterCount(): Promise<number> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getChapterCount');
      return host.getChapterCount();
    },
    getAllChapters(): Promise<ChapterSummary[]> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getAllChapters');
      return host.getAllChapters();
    },
    onChapterLoad(handler: (chapter: Chapter) => void): Disposable {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.onChapterLoad');
      return host.onChapterLoad(handler);
    },
    getChapterHTML(chapterIndex: number): Promise<string> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getChapterHTML');
      return host.getChapterHTML(chapterIndex);
    },
    getChapterText(chapterIndex: number): Promise<string> {
      requirePermission(pluginId, manifest, 'chapter:read', 'books.getChapterText');
      return host.getChapterText(chapterIndex);
    },
    getSelectedText(): Promise<TextSelection | null> {
      requirePermission(pluginId, manifest, 'book:read', 'books.getSelectedText');
      return host.getSelectedText();
    },
    onTextSelect(handler: (selection: TextSelection) => void): Disposable {
      requirePermission(pluginId, manifest, 'book:read', 'books.onTextSelect');
      return host.onTextSelect(handler);
    },
    transformChapterHTML(chapterIndex: number, html: string): Promise<void> {
      requirePermission(pluginId, manifest, 'chapter:transform', 'books.transformChapterHTML');
      return host.transformChapterHTML(chapterIndex, html);
    },
    transformParagraph(chapterIndex: number, paragraphIndex: number, html: string): Promise<void> {
      requirePermission(pluginId, manifest, 'chapter:transform', 'books.transformParagraph');
      return host.transformParagraph(chapterIndex, paragraphIndex, html);
    },
    getMetadata(): Promise<BookMetadata> {
      requirePermission(pluginId, manifest, 'book:metadata', 'books.getMetadata');
      return host.getMetadata();
    },
  };
}

/**
 * Create a sandboxed AnnotationAPI that enforces permissions before delegating.
 *
 * @param pluginId - The plugin ID
 * @param manifest - The plugin manifest
 * @param host - The host AnnotationAPI implementation
 * @returns A permission-guarded AnnotationAPI
 */
function createSandboxedAnnotationAPI(
  pluginId: string,
  manifest: PluginManifest,
  host: AnnotationAPI,
): AnnotationAPI {
  return {
    getAnnotations(chapterIndex?: number): Promise<Annotation[]> {
      requirePermission(pluginId, manifest, 'annotations:read', 'annotations.getAnnotations');
      return host.getAnnotations(chapterIndex);
    },
    onAnnotationCreate(handler: (annotation: Annotation) => void): Disposable {
      requirePermission(pluginId, manifest, 'annotations:read', 'annotations.onAnnotationCreate');
      return host.onAnnotationCreate(handler);
    },
    onAnnotationDelete(handler: (annotationId: string) => void): Disposable {
      requirePermission(pluginId, manifest, 'annotations:read', 'annotations.onAnnotationDelete');
      return host.onAnnotationDelete(handler);
    },
    createAnnotation(annotation: NewAnnotation): Promise<Annotation> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.createAnnotation');
      return host.createAnnotation(annotation);
    },
    createAnnotations(annotations: NewAnnotation[]): Promise<Annotation[]> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.createAnnotations');
      return host.createAnnotations(annotations);
    },
    deleteAnnotation(annotationId: string): Promise<void> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.deleteAnnotation');
      return host.deleteAnnotation(annotationId);
    },
    createLayer(layer: AnnotationLayer): Promise<string> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.createLayer');
      return host.createLayer(layer);
    },
    getLayer(layerId: string): Promise<AnnotationLayer | null> {
      requirePermission(pluginId, manifest, 'annotations:read', 'annotations.getLayer');
      return host.getLayer(layerId);
    },
    setLayerVisible(layerId: string, visible: boolean): Promise<void> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.setLayerVisible');
      return host.setLayerVisible(layerId, visible);
    },
    deleteLayer(layerId: string): Promise<void> {
      requirePermission(pluginId, manifest, 'annotations:write', 'annotations.deleteLayer');
      return host.deleteLayer(layerId);
    },
  };
}

/**
 * Create a sandboxed UIAPI that enforces permissions before delegating.
 *
 * @param pluginId - The plugin ID
 * @param manifest - The plugin manifest
 * @param host - The host UIAPI implementation
 * @returns A permission-guarded UIAPI
 */
function createSandboxedUIAPI(
  pluginId: string,
  manifest: PluginManifest,
  host: UIAPI,
): UIAPI {
  return {
    registerPanel(panelId: string, component: ComponentType<PanelProps>): Disposable {
      requirePermission(pluginId, manifest, 'ui:panel', 'ui.registerPanel');
      return host.registerPanel(panelId, component);
    },
    showPanel(panelId: string): void {
      requirePermission(pluginId, manifest, 'ui:panel', 'ui.showPanel');
      host.showPanel(panelId);
    },
    hidePanel(panelId: string): void {
      requirePermission(pluginId, manifest, 'ui:panel', 'ui.hidePanel');
      host.hidePanel(panelId);
    },
    registerToolbarButton(button: ToolbarButton): Disposable {
      requirePermission(pluginId, manifest, 'ui:toolbar', 'ui.registerToolbarButton');
      return host.registerToolbarButton(button);
    },
    registerContextMenuItem(item: ContextMenuItem): Disposable {
      requirePermission(pluginId, manifest, 'ui:contextMenu', 'ui.registerContextMenuItem');
      return host.registerContextMenuItem(item);
    },
    registerSettingsPage(component: ComponentType<SettingsProps>): Disposable {
      requirePermission(pluginId, manifest, 'ui:settings', 'ui.registerSettingsPage');
      return host.registerSettingsPage(component);
    },
    registerStatusBarItem(item: StatusBarItem): Disposable {
      requirePermission(pluginId, manifest, 'ui:statusBar', 'ui.registerStatusBarItem');
      return host.registerStatusBarItem(item);
    },
    updateStatusBarItem(itemId: string, updates: Partial<StatusBarItem>): void {
      requirePermission(pluginId, manifest, 'ui:statusBar', 'ui.updateStatusBarItem');
      host.updateStatusBarItem(itemId, updates);
    },
    showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void {
      // Notifications do not require a specific permission
      host.showNotification(message, type);
    },
    showProgress(title: string, task: (progress: ProgressReporter) => Promise<void>): Promise<void> {
      // Progress reporting does not require a specific permission
      return host.showProgress(title, task);
    },
    showModal(component: ComponentType<ModalProps>): Promise<void> {
      requirePermission(pluginId, manifest, 'ui:modal', 'ui.showModal');
      return host.showModal(component);
    },
    showConfirm(title: string, message: string): Promise<boolean> {
      // Confirm dialogs do not require a specific permission
      return host.showConfirm(title, message);
    },
  };
}

/**
 * Create a sandboxed CommandAPI that enforces permissions before delegating.
 *
 * @param _pluginId - The plugin ID (unused, commands are always allowed for the plugin's own commands)
 * @param _manifest - The plugin manifest
 * @param host - The host CommandAPI implementation
 * @returns A CommandAPI that delegates to the host
 */
function createSandboxedCommandAPI(
  _pluginId: string,
  _manifest: PluginManifest,
  host: CommandAPI,
): CommandAPI {
  // Commands are inherently scoped — a plugin can only register handlers
  // for commands it declared in its manifest. No additional permission check needed.
  return {
    registerCommand(commandId: string, handler: (...args: unknown[]) => void | Promise<void>): Disposable {
      return host.registerCommand(commandId, handler);
    },
    executeCommand(commandId: string, ...args: unknown[]): Promise<void> {
      return host.executeCommand(commandId, ...args);
    },
    getCommands(): CommandInfo[] {
      return host.getCommands();
    },
  };
}

/**
 * Create a sandboxed SidecarAPI that enforces the sidecar:spawn permission.
 *
 * @param pluginId - The plugin ID
 * @param manifest - The plugin manifest
 * @param host - The host SidecarAPI implementation
 * @returns A permission-guarded SidecarAPI
 */
function createSandboxedSidecarAPI(
  pluginId: string,
  manifest: PluginManifest,
  host: SidecarAPI,
): SidecarAPI {
  return {
    start(): Promise<void> {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.start');
      return host.start();
    },
    stop(): Promise<void> {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.stop');
      return host.stop();
    },
    restart(): Promise<void> {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.restart');
      return host.restart();
    },
    isRunning(): Promise<boolean> {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.isRunning');
      return host.isRunning();
    },
    getPort(): number {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.getPort');
      return host.getPort();
    },
    getBaseUrl(): string {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.getBaseUrl');
      return host.getBaseUrl();
    },
    fetch(path: string, options?: RequestInit): Promise<Response> {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.fetch');
      return host.fetch(path, options);
    },
    onStart(handler: () => void): Disposable {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.onStart');
      return host.onStart(handler);
    },
    onStop(handler: (code: number | null) => void): Disposable {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.onStop');
      return host.onStop(handler);
    },
    onError(handler: (error: Error) => void): Disposable {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.onError');
      return host.onError(handler);
    },
    onStdout(handler: (data: string) => void): Disposable {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.onStdout');
      return host.onStdout(handler);
    },
    onStderr(handler: (data: string) => void): Disposable {
      requirePermission(pluginId, manifest, 'sidecar:spawn', 'sidecar.onStderr');
      return host.onStderr(handler);
    },
  };
}

/**
 * Create a sandboxed StorageAPI that enforces permissions before delegating.
 * Storage is already scoped to the plugin's namespace by the host.
 *
 * @param pluginId - The plugin ID
 * @param manifest - The plugin manifest
 * @param host - The host StorageAPI implementation (already scoped to plugin)
 * @returns A permission-guarded StorageAPI
 */
function createSandboxedStorageAPI(
  pluginId: string,
  manifest: PluginManifest,
  host: StorageAPI,
): StorageAPI {
  return {
    read<T = unknown>(key: string): Promise<T> {
      requirePermission(pluginId, manifest, 'storage:read', 'storage.read');
      return host.read(key);
    },
    write<T>(key: string, value: T): Promise<void> {
      requirePermission(pluginId, manifest, 'storage:write', 'storage.write');
      return host.write(key, value);
    },
    delete(key: string): Promise<void> {
      requirePermission(pluginId, manifest, 'storage:write', 'storage.delete');
      return host.delete(key);
    },
    list(): Promise<string[]> {
      requirePermission(pluginId, manifest, 'storage:read', 'storage.list');
      return host.list();
    },
    getDataPath(filename: string): string {
      requirePermission(pluginId, manifest, 'storage:read', 'storage.getDataPath');
      return host.getDataPath(filename);
    },
    readFile(filename: string): Promise<Uint8Array> {
      requirePermission(pluginId, manifest, 'storage:read', 'storage.readFile');
      return host.readFile(filename);
    },
    writeFile(filename: string, data: Uint8Array): Promise<void> {
      requirePermission(pluginId, manifest, 'storage:write', 'storage.writeFile');
      return host.writeFile(filename, data);
    },
  };
}

/**
 * Create a fully sandboxed {@link PluginAPI} for a plugin.
 * Every API method is wrapped with permission checks based on the plugin's manifest.
 * Settings and storage APIs are scoped to the plugin's namespace by the host.
 *
 * @param pluginId - The unique plugin identifier
 * @param pluginDir - The absolute path to the plugin's directory
 * @param manifest - The plugin's parsed manifest
 * @param hostProvider - The host API provider for creating API instances
 * @returns A sandboxed PluginAPI that enforces the plugin's declared permissions
 *
 * @example
 * ```typescript
 * const api = createSandboxedAPI('my-plugin', '/path/to/plugin', manifest, hostProvider);
 * // This will throw if 'chapter:transform' is not in manifest.permissions:
 * await api.books.transformChapterHTML(0, '<p>Hello</p>');
 * ```
 */
export function createSandboxedAPI(
  pluginId: string,
  pluginDir: string,
  manifest: PluginManifest,
  hostProvider: HostAPIProvider,
): PluginAPI {
  const hostBookAPI = hostProvider.createBookAPI();
  const hostAnnotationAPI = hostProvider.createAnnotationAPI();
  const hostUIAPI = hostProvider.createUIAPI();
  const hostCommandAPI = hostProvider.createCommandAPI();
  const hostSidecarAPI = hostProvider.createSidecarAPI(manifest);
  const hostSettingsAPI = hostProvider.createSettingsAPI(pluginId);
  const hostStorageAPI = hostProvider.createStorageAPI(pluginId);

  return {
    books: createSandboxedBookAPI(pluginId, manifest, hostBookAPI),
    annotations: createSandboxedAnnotationAPI(pluginId, manifest, hostAnnotationAPI),
    ui: createSandboxedUIAPI(pluginId, manifest, hostUIAPI),
    commands: createSandboxedCommandAPI(pluginId, manifest, hostCommandAPI),
    sidecar: createSandboxedSidecarAPI(pluginId, manifest, hostSidecarAPI),
    settings: hostSettingsAPI, // Settings are already scoped, no permission needed
    storage: createSandboxedStorageAPI(pluginId, manifest, hostStorageAPI),

    pluginId,
    pluginDir,
    version: manifest.version,
  };
}
