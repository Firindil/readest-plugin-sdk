import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommandAPIImpl } from '../api/CommandAPIImpl.js';
import { SettingsAPIImpl } from '../api/SettingsAPIImpl.js';
import { StorageAPIImpl } from '../api/StorageAPIImpl.js';
import type { FileSystem } from '../api/StorageAPIImpl.js';
import { BookAPIImpl } from '../api/BookAPIImpl.js';
import type { BookDataProvider } from '../api/BookAPIImpl.js';
import { AnnotationAPIImpl } from '../api/AnnotationAPIImpl.js';
import type { AnnotationDataProvider } from '../api/AnnotationAPIImpl.js';
import { UIAPIImpl } from '../api/UIAPIImpl.js';
import type { UIHost } from '../api/UIAPIImpl.js';
import { SidecarAPIImpl } from '../api/SidecarAPIImpl.js';
import type { ProcessSpawner, SpawnedProcess, SidecarConfig } from '../api/SidecarAPIImpl.js';
import type { Book, Chapter, TextSelection, Annotation, NewAnnotation, AnnotationLayer } from '../types/data.js';
import type { ManifestSidecar } from '../types/manifest.js';

// =============================================================================
// CommandAPIImpl Tests
// =============================================================================
describe('CommandAPIImpl', () => {
  let api: CommandAPIImpl;

  beforeEach(() => {
    api = new CommandAPIImpl();
  });

  it('should register and execute a command', async () => {
    const handler = vi.fn();
    api.registerCommand('test.command', handler);

    await api.executeCommand('test.command');
    expect(handler).toHaveBeenCalledOnce();
  });

  it('should pass arguments to the command handler', async () => {
    const handler = vi.fn();
    api.registerCommand('test.command', handler);

    await api.executeCommand('test.command', 'arg1', 42);
    expect(handler).toHaveBeenCalledWith('arg1', 42);
  });

  it('should throw when executing a non-existent command', async () => {
    await expect(api.executeCommand('nonexistent')).rejects.toThrow(
      'Command "nonexistent" is not registered',
    );
  });

  it('should return all registered commands via getCommands()', () => {
    api.registerCommand('cmd.a', vi.fn());
    api.registerCommand('cmd.b', vi.fn());

    const commands = api.getCommands();
    expect(commands).toHaveLength(2);
    expect(commands.map((c) => c.id)).toContain('cmd.a');
    expect(commands.map((c) => c.id)).toContain('cmd.b');
  });

  it('should unregister a command when disposable is disposed', async () => {
    const handler = vi.fn();
    const disposable = api.registerCommand('test.command', handler);

    disposable.dispose();

    await expect(api.executeCommand('test.command')).rejects.toThrow(
      'Command "test.command" is not registered',
    );
    expect(api.getCommands()).toHaveLength(0);
  });

  it('should not unregister a command if it was replaced by another registration', async () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();

    const disposable1 = api.registerCommand('test.command', handler1);
    api.registerCommand('test.command', handler2);

    // Disposing the first should not remove the second
    disposable1.dispose();

    await api.executeCommand('test.command');
    expect(handler2).toHaveBeenCalledOnce();
  });

  it('should support registerCommandWithInfo', () => {
    const handler = vi.fn();
    api.registerCommandWithInfo(
      { id: 'plugin.cmd', title: 'My Command', pluginId: 'my-plugin', keybinding: 'Ctrl+X' },
      handler,
    );

    const commands = api.getCommands();
    expect(commands).toHaveLength(1);
    expect(commands[0]!.title).toBe('My Command');
    expect(commands[0]!.pluginId).toBe('my-plugin');
    expect(commands[0]!.keybinding).toBe('Ctrl+X');
  });

  it('should handle async command handlers', async () => {
    let resolved = false;
    api.registerCommand('async.cmd', async () => {
      await new Promise((r) => setTimeout(r, 10));
      resolved = true;
    });

    await api.executeCommand('async.cmd');
    expect(resolved).toBe(true);
  });
});

// =============================================================================
// SettingsAPIImpl Tests
// =============================================================================
describe('SettingsAPIImpl', () => {
  let api: SettingsAPIImpl;

  beforeEach(() => {
    api = new SettingsAPIImpl('test-plugin');
  });

  it('should return undefined for unset keys', () => {
    expect(api.get('nonexistent')).toBeUndefined();
  });

  it('should return default value for unset keys', () => {
    expect(api.get('nonexistent', 'default')).toBe('default');
  });

  it('should set and get values', async () => {
    await api.set('theme', 'dark');
    expect(api.get('theme')).toBe('dark');
  });

  it('should return getAll() as a plain record', async () => {
    await api.set('key1', 'value1');
    await api.set('key2', 42);

    const all = api.getAll();
    expect(all).toEqual({ key1: 'value1', key2: 42 });
  });

  it('should fire onChange handlers when set() is called', async () => {
    const handler = vi.fn();
    api.onChange('theme', handler);

    await api.set('theme', 'dark');
    expect(handler).toHaveBeenCalledWith('dark', undefined);

    await api.set('theme', 'light');
    expect(handler).toHaveBeenCalledWith('light', 'dark');
  });

  it('should stop firing onChange after disposal', async () => {
    const handler = vi.fn();
    const disposable = api.onChange('theme', handler);

    await api.set('theme', 'dark');
    expect(handler).toHaveBeenCalledOnce();

    disposable.dispose();

    await api.set('theme', 'light');
    expect(handler).toHaveBeenCalledOnce(); // not called again
  });

  it('should call persistence callback on set', async () => {
    const persist = vi.fn().mockResolvedValue(undefined);
    const settingsWithPersist = new SettingsAPIImpl('test-plugin', persist);

    await settingsWithPersist.set('key', 'value');
    expect(persist).toHaveBeenCalledWith('test-plugin', { key: 'value' });
  });

  it('should initialize with provided settings', () => {
    const settingsWithInit = new SettingsAPIImpl('test-plugin', undefined, {
      existingKey: 'existingValue',
    });

    expect(settingsWithInit.get('existingKey')).toBe('existingValue');
  });

  it('should overwrite existing value', async () => {
    await api.set('key', 'first');
    await api.set('key', 'second');
    expect(api.get('key')).toBe('second');
  });

  it('should not fire onChange for different keys', async () => {
    const handler = vi.fn();
    api.onChange('theme', handler);

    await api.set('language', 'en');
    expect(handler).not.toHaveBeenCalled();
  });
});

// =============================================================================
// StorageAPIImpl Tests
// =============================================================================
describe('StorageAPIImpl', () => {
  let api: StorageAPIImpl;
  let mockFs: FileSystem;
  let fileStore: Map<string, Uint8Array>;

  beforeEach(() => {
    fileStore = new Map();

    mockFs = {
      readFile: vi.fn(async (path: string) => {
        const data = fileStore.get(path);
        if (!data) {
          throw new Error(`File not found: ${path}`);
        }
        return data;
      }),
      writeFile: vi.fn(async (path: string, data: Uint8Array) => {
        fileStore.set(path, data);
      }),
      deleteFile: vi.fn(async (path: string) => {
        if (!fileStore.has(path)) {
          throw new Error(`File not found: ${path}`);
        }
        fileStore.delete(path);
      }),
      listFiles: vi.fn(async (dir: string) => {
        const prefix = dir + '/';
        const files: string[] = [];
        for (const key of fileStore.keys()) {
          if (key.startsWith(prefix)) {
            const name = key.slice(prefix.length);
            // Only return direct children (no nested slashes)
            if (!name.includes('/')) {
              files.push(name);
            }
          }
        }
        return files;
      }),
      exists: vi.fn(async (path: string) => fileStore.has(path)),
      mkdir: vi.fn(async () => {}),
    };

    api = new StorageAPIImpl('test-plugin', '/data/test-plugin', mockFs);
  });

  it('should write and read JSON values', async () => {
    await api.write('settings', { theme: 'dark', fontSize: 14 });
    const result = await api.read('settings');
    expect(result).toEqual({ theme: 'dark', fontSize: 14 });
  });

  it('should delete a key', async () => {
    await api.write('temp', 'data');
    await api.delete('temp');
    await expect(api.read('temp')).rejects.toThrow();
  });

  it('should list keys', async () => {
    await api.write('key1', 'value1');
    await api.write('key2', 'value2');

    const keys = await api.list();
    expect(keys).toContain('key1');
    expect(keys).toContain('key2');
  });

  it('should return correct data path', () => {
    const path = api.getDataPath('image.png');
    expect(path).toBe('/data/test-plugin/files/image.png');
  });

  it('should write and read binary files', async () => {
    const binaryData = new Uint8Array([1, 2, 3, 4, 5]);
    await api.writeFile('test.bin', binaryData);

    const result = await api.readFile('test.bin');
    expect(result).toEqual(binaryData);
  });

  it('should ensure directories are created on first use', async () => {
    await api.write('key', 'value');
    expect(mockFs.mkdir).toHaveBeenCalledWith('/data/test-plugin/kv');
    expect(mockFs.mkdir).toHaveBeenCalledWith('/data/test-plugin/files');
  });

  it('should only initialize directories once', async () => {
    await api.write('key1', 'value1');
    await api.write('key2', 'value2');
    // mkdir should only be called twice (kv + files), not four times
    expect(mockFs.mkdir).toHaveBeenCalledTimes(2);
  });

  it('should throw when reading a non-existent key', async () => {
    await expect(api.read('nonexistent')).rejects.toThrow();
  });
});

// =============================================================================
// BookAPIImpl Tests
// =============================================================================
describe('BookAPIImpl', () => {
  let api: BookAPIImpl;
  let mockProvider: BookDataProvider;

  const mockBook: Book = {
    id: 'book-1',
    title: 'Test Book',
    author: 'Test Author',
    filePath: '/books/test.epub',
    format: 'epub',
    metadata: {
      title: 'Test Book',
      author: 'Test Author',
      language: 'en',
    },
  };

  const mockChapter: Chapter = {
    index: 0,
    title: 'Chapter 1',
    href: 'ch01.xhtml',
    html: '<p>Hello World</p>',
    text: 'Hello World',
    wordCount: 2,
  };

  beforeEach(() => {
    mockProvider = {
      getCurrentBook: vi.fn().mockResolvedValue(mockBook),
      getCurrentChapter: vi.fn().mockResolvedValue(mockChapter),
      getChapter: vi.fn().mockResolvedValue(mockChapter),
      getChapterCount: vi.fn().mockResolvedValue(10),
      getAllChapters: vi.fn().mockResolvedValue([{ index: 0, title: 'Ch 1', href: 'ch01.xhtml', wordCount: 100 }]),
      getChapterHTML: vi.fn().mockResolvedValue('<p>Hello</p>'),
      getChapterText: vi.fn().mockResolvedValue('Hello'),
      getSelectedText: vi.fn().mockResolvedValue(null),
      getMetadata: vi.fn().mockResolvedValue(mockBook.metadata),
      transformChapterHTML: vi.fn().mockResolvedValue(undefined),
      transformParagraph: vi.fn().mockResolvedValue(undefined),
    };

    api = new BookAPIImpl(mockProvider);
  });

  it('should delegate getCurrentBook to provider', async () => {
    const result = await api.getCurrentBook();
    expect(result).toBe(mockBook);
    expect(mockProvider.getCurrentBook).toHaveBeenCalledOnce();
  });

  it('should delegate getCurrentChapter to provider', async () => {
    const result = await api.getCurrentChapter();
    expect(result).toBe(mockChapter);
  });

  it('should delegate getChapter to provider', async () => {
    await api.getChapter(3);
    expect(mockProvider.getChapter).toHaveBeenCalledWith(3);
  });

  it('should delegate getChapterCount to provider', async () => {
    const count = await api.getChapterCount();
    expect(count).toBe(10);
  });

  it('should delegate getAllChapters to provider', async () => {
    const chapters = await api.getAllChapters();
    expect(chapters).toHaveLength(1);
  });

  it('should delegate getChapterHTML to provider', async () => {
    const html = await api.getChapterHTML(0);
    expect(html).toBe('<p>Hello</p>');
    expect(mockProvider.getChapterHTML).toHaveBeenCalledWith(0);
  });

  it('should delegate getChapterText to provider', async () => {
    const text = await api.getChapterText(0);
    expect(text).toBe('Hello');
  });

  it('should delegate getSelectedText to provider', async () => {
    const result = await api.getSelectedText();
    expect(result).toBeNull();
  });

  it('should delegate getMetadata to provider', async () => {
    const metadata = await api.getMetadata();
    expect(metadata.title).toBe('Test Book');
  });

  it('should delegate transformChapterHTML to provider', async () => {
    await api.transformChapterHTML(0, '<p>Updated</p>');
    expect(mockProvider.transformChapterHTML).toHaveBeenCalledWith(0, '<p>Updated</p>');
  });

  it('should delegate transformParagraph to provider', async () => {
    await api.transformParagraph(1, 2, '<p>New</p>');
    expect(mockProvider.transformParagraph).toHaveBeenCalledWith(1, 2, '<p>New</p>');
  });

  it('should emit onBookOpen events', () => {
    const handler = vi.fn();
    api.onBookOpen(handler);

    api.emitBookOpen(mockBook);
    expect(handler).toHaveBeenCalledWith(mockBook);
  });

  it('should emit onBookClose events', () => {
    const handler = vi.fn();
    api.onBookClose(handler);

    api.emitBookClose(mockBook);
    expect(handler).toHaveBeenCalledWith(mockBook);
  });

  it('should emit onChapterLoad events', () => {
    const handler = vi.fn();
    api.onChapterLoad(handler);

    api.emitChapterLoad(mockChapter);
    expect(handler).toHaveBeenCalledWith(mockChapter);
  });

  it('should emit onTextSelect events', () => {
    const handler = vi.fn();
    const selection: TextSelection = {
      text: 'Hello',
      chapterIndex: 0,
      startOffset: 0,
      endOffset: 5,
    };

    api.onTextSelect(handler);
    api.emitTextSelect(selection);
    expect(handler).toHaveBeenCalledWith(selection);
  });

  it('should stop emitting after disposable is disposed', () => {
    const handler = vi.fn();
    const disposable = api.onBookOpen(handler);

    api.emitBookOpen(mockBook);
    expect(handler).toHaveBeenCalledOnce();

    disposable.dispose();
    api.emitBookOpen(mockBook);
    expect(handler).toHaveBeenCalledOnce(); // not called again
  });

  it('should handle errors in event handlers gracefully', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const badHandler = () => {
      throw new Error('handler error');
    };
    const goodHandler = vi.fn();

    api.onBookOpen(badHandler);
    api.onBookOpen(goodHandler);

    api.emitBookOpen(mockBook);

    // Good handler should still be called despite bad handler throwing
    expect(goodHandler).toHaveBeenCalledOnce();
    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});

// =============================================================================
// AnnotationAPIImpl Tests
// =============================================================================
describe('AnnotationAPIImpl', () => {
  let api: AnnotationAPIImpl;
  let mockProvider: AnnotationDataProvider;

  const mockAnnotation: Annotation = {
    id: 'anno-1',
    pluginId: 'test-plugin',
    chapterIndex: 0,
    startOffset: 10,
    endOffset: 20,
    type: 'highlight',
    content: 'Test annotation',
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  };

  const mockNewAnnotation: NewAnnotation = {
    chapterIndex: 0,
    startOffset: 10,
    endOffset: 20,
    type: 'highlight',
    content: 'Test annotation',
  };

  beforeEach(() => {
    mockProvider = {
      getAnnotations: vi.fn().mockResolvedValue([mockAnnotation]),
      createAnnotation: vi.fn().mockResolvedValue(mockAnnotation),
      createAnnotations: vi.fn().mockResolvedValue([mockAnnotation]),
      deleteAnnotation: vi.fn().mockResolvedValue(undefined),
      createLayer: vi.fn().mockResolvedValue('layer-1'),
      getLayer: vi.fn().mockResolvedValue(null),
      setLayerVisible: vi.fn().mockResolvedValue(undefined),
      deleteLayer: vi.fn().mockResolvedValue(undefined),
    };

    api = new AnnotationAPIImpl(mockProvider);
  });

  it('should delegate getAnnotations to provider', async () => {
    const result = await api.getAnnotations();
    expect(result).toEqual([mockAnnotation]);
    expect(mockProvider.getAnnotations).toHaveBeenCalledWith(undefined);
  });

  it('should delegate getAnnotations with chapterIndex', async () => {
    await api.getAnnotations(2);
    expect(mockProvider.getAnnotations).toHaveBeenCalledWith(2);
  });

  it('should delegate createAnnotation and emit event', async () => {
    const createHandler = vi.fn();
    api.onAnnotationCreate(createHandler);

    const result = await api.createAnnotation(mockNewAnnotation);
    expect(result).toBe(mockAnnotation);
    expect(mockProvider.createAnnotation).toHaveBeenCalledWith(mockNewAnnotation);
    expect(createHandler).toHaveBeenCalledWith(mockAnnotation);
  });

  it('should delegate createAnnotations and emit events for each', async () => {
    const createHandler = vi.fn();
    api.onAnnotationCreate(createHandler);

    const result = await api.createAnnotations([mockNewAnnotation]);
    expect(result).toEqual([mockAnnotation]);
    expect(createHandler).toHaveBeenCalledOnce();
  });

  it('should delegate deleteAnnotation and emit event', async () => {
    const deleteHandler = vi.fn();
    api.onAnnotationDelete(deleteHandler);

    await api.deleteAnnotation('anno-1');
    expect(mockProvider.deleteAnnotation).toHaveBeenCalledWith('anno-1');
    expect(deleteHandler).toHaveBeenCalledWith('anno-1');
  });

  it('should delegate createLayer to provider', async () => {
    const layer: AnnotationLayer = {
      pluginId: 'test-plugin',
      name: 'Test Layer',
      visible: true,
    };

    const result = await api.createLayer(layer);
    expect(result).toBe('layer-1');
    expect(mockProvider.createLayer).toHaveBeenCalledWith(layer);
  });

  it('should delegate getLayer to provider', async () => {
    const result = await api.getLayer('layer-1');
    expect(result).toBeNull();
    expect(mockProvider.getLayer).toHaveBeenCalledWith('layer-1');
  });

  it('should delegate setLayerVisible to provider', async () => {
    await api.setLayerVisible('layer-1', false);
    expect(mockProvider.setLayerVisible).toHaveBeenCalledWith('layer-1', false);
  });

  it('should delegate deleteLayer to provider', async () => {
    await api.deleteLayer('layer-1');
    expect(mockProvider.deleteLayer).toHaveBeenCalledWith('layer-1');
  });

  it('should stop emitting after disposable is disposed', async () => {
    const handler = vi.fn();
    const disposable = api.onAnnotationCreate(handler);

    await api.createAnnotation(mockNewAnnotation);
    expect(handler).toHaveBeenCalledOnce();

    disposable.dispose();

    await api.createAnnotation(mockNewAnnotation);
    expect(handler).toHaveBeenCalledOnce(); // not called again
  });

  it('should emit events via emitAnnotationCreate', () => {
    const handler = vi.fn();
    api.onAnnotationCreate(handler);

    api.emitAnnotationCreate(mockAnnotation);
    expect(handler).toHaveBeenCalledWith(mockAnnotation);
  });

  it('should emit events via emitAnnotationDelete', () => {
    const handler = vi.fn();
    api.onAnnotationDelete(handler);

    api.emitAnnotationDelete('anno-1');
    expect(handler).toHaveBeenCalledWith('anno-1');
  });
});

// =============================================================================
// UIAPIImpl Tests
// =============================================================================
describe('UIAPIImpl', () => {
  let api: UIAPIImpl;
  let mockHost: UIHost;

  beforeEach(() => {
    mockHost = {
      showNotification: vi.fn(),
      showProgress: vi.fn().mockResolvedValue(undefined),
      showModal: vi.fn().mockResolvedValue(undefined),
      showConfirm: vi.fn().mockResolvedValue(true),
    };

    api = new UIAPIImpl(mockHost);
  });

  it('should register and retrieve panels', () => {
    const DummyPanel = () => null;
    api.registerPanel('test.panel', DummyPanel);

    const panels = api.getPanels();
    expect(panels).toHaveLength(1);
    expect(panels[0]!.panelId).toBe('test.panel');
    expect(panels[0]!.component).toBe(DummyPanel);
    expect(panels[0]!.visible).toBe(false);
  });

  it('should show and hide panels', () => {
    const DummyPanel = () => null;
    api.registerPanel('test.panel', DummyPanel);

    api.showPanel('test.panel');
    expect(api.getPanel('test.panel')?.visible).toBe(true);

    api.hidePanel('test.panel');
    expect(api.getPanel('test.panel')?.visible).toBe(false);
  });

  it('should remove panel when disposed', () => {
    const DummyPanel = () => null;
    const disposable = api.registerPanel('test.panel', DummyPanel);

    disposable.dispose();
    expect(api.getPanels()).toHaveLength(0);
  });

  it('should register and retrieve toolbar buttons', () => {
    const button = { id: 'btn-1', icon: 'save', tooltip: 'Save', onClick: vi.fn() };
    api.registerToolbarButton(button);

    const buttons = api.getToolbarButtons();
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.id).toBe('btn-1');
  });

  it('should remove toolbar button when disposed', () => {
    const button = { id: 'btn-1', icon: 'save', tooltip: 'Save', onClick: vi.fn() };
    const disposable = api.registerToolbarButton(button);

    disposable.dispose();
    expect(api.getToolbarButtons()).toHaveLength(0);
  });

  it('should register and retrieve context menu items', () => {
    const item = {
      id: 'menu-1',
      title: 'Test Menu',
      context: 'text-selection' as const,
      handler: vi.fn(),
    };
    api.registerContextMenuItem(item);

    const items = api.getContextMenuItems();
    expect(items).toHaveLength(1);
    expect(items[0]!.id).toBe('menu-1');
  });

  it('should remove context menu item when disposed', () => {
    const item = {
      id: 'menu-1',
      title: 'Test Menu',
      context: 'text-selection' as const,
      handler: vi.fn(),
    };
    const disposable = api.registerContextMenuItem(item);

    disposable.dispose();
    expect(api.getContextMenuItems()).toHaveLength(0);
  });

  it('should register and retrieve settings pages', () => {
    const DummySettings = () => null;
    api.registerSettingsPage(DummySettings);

    const pages = api.getSettingsPages();
    expect(pages).toHaveLength(1);
    expect(pages[0]).toBe(DummySettings);
  });

  it('should remove settings page when disposed', () => {
    const DummySettings = () => null;
    const disposable = api.registerSettingsPage(DummySettings);

    disposable.dispose();
    expect(api.getSettingsPages()).toHaveLength(0);
  });

  it('should register and retrieve status bar items', () => {
    const item = { id: 'status-1', text: 'Ready' };
    api.registerStatusBarItem(item);

    const items = api.getStatusBarItems();
    expect(items).toHaveLength(1);
    expect(items[0]!.text).toBe('Ready');
  });

  it('should update status bar items', () => {
    const item = { id: 'status-1', text: 'Ready' };
    api.registerStatusBarItem(item);

    api.updateStatusBarItem('status-1', { text: 'Processing...' });
    expect(api.getStatusBarItem('status-1')?.text).toBe('Processing...');
  });

  it('should remove status bar item when disposed', () => {
    const item = { id: 'status-1', text: 'Ready' };
    const disposable = api.registerStatusBarItem(item);

    disposable.dispose();
    expect(api.getStatusBarItems()).toHaveLength(0);
  });

  it('should delegate showNotification to host', () => {
    api.showNotification('Hello', 'success');
    expect(mockHost.showNotification).toHaveBeenCalledWith('Hello', 'success');
  });

  it('should delegate showProgress to host', async () => {
    const task = vi.fn();
    await api.showProgress('Loading', task);
    expect(mockHost.showProgress).toHaveBeenCalledWith('Loading', task);
  });

  it('should delegate showModal to host', async () => {
    const DummyModal = () => null;
    await api.showModal(DummyModal);
    expect(mockHost.showModal).toHaveBeenCalledWith(DummyModal);
  });

  it('should delegate showConfirm to host', async () => {
    const result = await api.showConfirm('Confirm?', 'Are you sure?');
    expect(result).toBe(true);
    expect(mockHost.showConfirm).toHaveBeenCalledWith('Confirm?', 'Are you sure?');
  });

  it('should not fail when updating non-existent status bar item', () => {
    // Should be a no-op, not throw
    expect(() => {
      api.updateStatusBarItem('nonexistent', { text: 'Updated' });
    }).not.toThrow();
  });

  it('should not fail when showing/hiding non-existent panel', () => {
    // Should be a no-op, not throw
    expect(() => {
      api.showPanel('nonexistent');
      api.hidePanel('nonexistent');
    }).not.toThrow();
  });
});

// =============================================================================
// SidecarAPIImpl Tests
// =============================================================================
describe('SidecarAPIImpl', () => {
  let mockSpawner: ProcessSpawner;
  let mockProcess: SpawnedProcess;
  let exitHandler: ((code: number | null) => void) | null;
  let errorHandler: ((error: Error) => void) | null;

  const sidecarManifest: ManifestSidecar = {
    command: 'python',
    args: ['server.py', '--port', '${port}'],
    healthCheck: '/api/health',
    healthTimeout: 500,
  };

  function createMockProcess(): SpawnedProcess {
    exitHandler = null;
    errorHandler = null;

    return {
      pid: 12345,
      kill: vi.fn().mockReturnValue(true),
      on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
        if (event === 'exit') {
          exitHandler = handler as (code: number | null) => void;
        } else if (event === 'error') {
          errorHandler = handler as (error: Error) => void;
        }
      }),
      stdout: {
        on: vi.fn(),
      },
      stderr: {
        on: vi.fn(),
      },
    };
  }

  beforeEach(() => {
    mockProcess = createMockProcess();
    mockSpawner = {
      spawn: vi.fn().mockReturnValue(mockProcess),
    };
  });

  it('should start the sidecar process', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true });

    const config: SidecarConfig = {
      sidecar: sidecarManifest,
      spawner: mockSpawner,
      portRangeStart: 0, // Using port 0 so the OS picks one
      portRangeEnd: 0,
      fetchImpl: mockFetch,
    };

    const api = new SidecarAPIImpl(config);

    // We need to mock findAvailablePort to not actually bind ports
    // Instead, test with the no-healthCheck variant
    const noHealthConfig: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
      fetchImpl: mockFetch,
    };

    const apiNoHealth = new SidecarAPIImpl(noHealthConfig);

    // Mock findAvailablePort by actually using the implementation
    // For testing, we'll focus on the no-health-check case
    // The actual port finding is tested in port.test.ts
    await apiNoHealth.start();

    expect(mockSpawner.spawn).toHaveBeenCalled();
    expect(await apiNoHealth.isRunning()).toBe(true);
  });

  it('should throw if started twice', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    await api.start();

    await expect(api.start()).rejects.toThrow('Sidecar is already running');
  });

  it('should stop the sidecar process', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    await api.start();
    await api.stop();

    expect(mockProcess.kill).toHaveBeenCalledWith('SIGTERM');
    expect(await api.isRunning()).toBe(false);
  });

  it('should throw if stopped when not running', async () => {
    const config: SidecarConfig = {
      sidecar: sidecarManifest,
      spawner: mockSpawner,
    };

    const api = new SidecarAPIImpl(config);
    await expect(api.stop()).rejects.toThrow('Sidecar is not running');
  });

  it('should return base URL with assigned port', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    await api.start();

    const baseUrl = api.getBaseUrl();
    expect(baseUrl).toMatch(/^http:\/\/localhost:\d+$/);
    expect(api.getPort()).toBeGreaterThan(0);
  });

  it('should throw when fetch is called while not running', async () => {
    const config: SidecarConfig = {
      sidecar: sidecarManifest,
      spawner: mockSpawner,
    };

    const api = new SidecarAPIImpl(config);
    await expect(api.fetch('/api/test')).rejects.toThrow('Sidecar is not running');
  });

  it('should substitute ${port} in args', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    await api.start();

    const spawnCall = (mockSpawner.spawn as ReturnType<typeof vi.fn>).mock.calls[0] as [string, string[]];
    const args = spawnCall[1];
    // ${port} should be replaced with the actual port number
    expect(args.some((arg: string) => /^\d+$/.test(arg))).toBe(true);
    expect(args.some((arg: string) => arg.includes('${port}'))).toBe(false);
  });

  it('should register and fire onStart handlers', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    const startHandler = vi.fn();
    api.onStart(startHandler);

    await api.start();
    expect(startHandler).toHaveBeenCalledOnce();
  });

  it('should register and fire onStop handlers on exit', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    const stopHandler = vi.fn();
    api.onStop(stopHandler);

    await api.start();

    // Simulate process exit
    if (exitHandler) {
      exitHandler(0);
    }

    expect(stopHandler).toHaveBeenCalledWith(0);
  });

  it('should register and fire onError handlers', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    const errorHandlerFn = vi.fn();
    api.onError(errorHandlerFn);

    await api.start();

    // Simulate error
    if (errorHandler) {
      errorHandler(new Error('process error'));
    }

    expect(errorHandlerFn).toHaveBeenCalledWith(expect.any(Error));
  });

  it('should unsubscribe event handlers on dispose', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    const startHandler = vi.fn();
    const disposable = api.onStart(startHandler);

    disposable.dispose();

    await api.start();
    expect(startHandler).not.toHaveBeenCalled();
  });

  it('should restart (stop then start)', async () => {
    const config: SidecarConfig = {
      sidecar: { ...sidecarManifest, healthCheck: undefined },
      spawner: mockSpawner,
      portRangeStart: 9100,
      portRangeEnd: 9200,
    };

    const api = new SidecarAPIImpl(config);
    await api.start();
    await api.restart();

    // Should have called spawn twice
    expect(mockSpawner.spawn).toHaveBeenCalledTimes(2);
    expect(await api.isRunning()).toBe(true);
  });
});
