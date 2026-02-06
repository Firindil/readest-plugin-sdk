/**
 * Unit tests for the loader module: PluginRegistry, PluginSandbox, and PluginLoader.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PluginRegistry } from '../loader/PluginRegistry.js';
import type { PluginState } from '../loader/PluginRegistry.js';
import { createSandboxedAPI, PermissionDeniedError } from '../loader/PluginSandbox.js';
import type { HostAPIProvider } from '../loader/PluginSandbox.js';
import { PluginLoader } from '../loader/PluginLoader.js';
import type { ReadestPlugin } from '../types/plugin.js';
import type { PluginManifest } from '../types/manifest.js';
import type { PluginAPI } from '../types/api.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Create a minimal valid PluginManifest for testing.
 */
function createTestManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    id: 'test-plugin',
    name: 'Test Plugin',
    version: '1.0.0',
    description: 'A test plugin',
    author: 'Test Author',
    license: 'MIT',
    sdk: '>=0.1.0',
    main: './dist/index.js',
    permissions: [],
    ...overrides,
  };
}

/**
 * Create a mock ReadestPlugin instance.
 */
function createMockPlugin(): ReadestPlugin {
  return {
    onLoad: vi.fn().mockResolvedValue(undefined),
    onUnload: vi.fn().mockResolvedValue(undefined),
  } as unknown as ReadestPlugin;
}

/**
 * Create a mock HostAPIProvider with all methods stubbed.
 */
function createMockHostProvider(): HostAPIProvider {
  const noopDisposable = { dispose: vi.fn() };

  return {
    createBookAPI: vi.fn(() => ({
      getCurrentBook: vi.fn().mockResolvedValue(null),
      onBookOpen: vi.fn().mockReturnValue(noopDisposable),
      onBookClose: vi.fn().mockReturnValue(noopDisposable),
      getCurrentChapter: vi.fn().mockResolvedValue(null),
      getChapter: vi.fn().mockResolvedValue({ index: 0, title: 'Ch1', href: '', html: '', text: '', wordCount: 0 }),
      getChapterCount: vi.fn().mockResolvedValue(1),
      getAllChapters: vi.fn().mockResolvedValue([]),
      onChapterLoad: vi.fn().mockReturnValue(noopDisposable),
      getChapterHTML: vi.fn().mockResolvedValue(''),
      getChapterText: vi.fn().mockResolvedValue(''),
      getSelectedText: vi.fn().mockResolvedValue(null),
      onTextSelect: vi.fn().mockReturnValue(noopDisposable),
      transformChapterHTML: vi.fn().mockResolvedValue(undefined),
      transformParagraph: vi.fn().mockResolvedValue(undefined),
      getMetadata: vi.fn().mockResolvedValue({ title: '', author: '', language: 'en' }),
    })),
    createAnnotationAPI: vi.fn(() => ({
      getAnnotations: vi.fn().mockResolvedValue([]),
      onAnnotationCreate: vi.fn().mockReturnValue(noopDisposable),
      onAnnotationDelete: vi.fn().mockReturnValue(noopDisposable),
      createAnnotation: vi.fn().mockResolvedValue({ id: '1', pluginId: 'test', chapterIndex: 0, startOffset: 0, endOffset: 1, type: 'comment', content: '', createdAt: '', updatedAt: '' }),
      createAnnotations: vi.fn().mockResolvedValue([]),
      deleteAnnotation: vi.fn().mockResolvedValue(undefined),
      createLayer: vi.fn().mockResolvedValue('layer-1'),
      getLayer: vi.fn().mockResolvedValue(null),
      setLayerVisible: vi.fn().mockResolvedValue(undefined),
      deleteLayer: vi.fn().mockResolvedValue(undefined),
    })),
    createUIAPI: vi.fn(() => ({
      registerPanel: vi.fn().mockReturnValue(noopDisposable),
      showPanel: vi.fn(),
      hidePanel: vi.fn(),
      registerToolbarButton: vi.fn().mockReturnValue(noopDisposable),
      registerContextMenuItem: vi.fn().mockReturnValue(noopDisposable),
      registerSettingsPage: vi.fn().mockReturnValue(noopDisposable),
      registerStatusBarItem: vi.fn().mockReturnValue(noopDisposable),
      updateStatusBarItem: vi.fn(),
      showNotification: vi.fn(),
      showProgress: vi.fn().mockResolvedValue(undefined),
      showModal: vi.fn().mockResolvedValue(undefined),
      showConfirm: vi.fn().mockResolvedValue(true),
    })),
    createCommandAPI: vi.fn(() => ({
      registerCommand: vi.fn().mockReturnValue(noopDisposable),
      executeCommand: vi.fn().mockResolvedValue(undefined),
      getCommands: vi.fn().mockReturnValue([]),
    })),
    createSidecarAPI: vi.fn(() => ({
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      restart: vi.fn().mockResolvedValue(undefined),
      isRunning: vi.fn().mockResolvedValue(false),
      getPort: vi.fn().mockReturnValue(9100),
      getBaseUrl: vi.fn().mockReturnValue('http://localhost:9100'),
      fetch: vi.fn().mockResolvedValue(new Response()),
      onStart: vi.fn().mockReturnValue(noopDisposable),
      onStop: vi.fn().mockReturnValue(noopDisposable),
      onError: vi.fn().mockReturnValue(noopDisposable),
      onStdout: vi.fn().mockReturnValue(noopDisposable),
      onStderr: vi.fn().mockReturnValue(noopDisposable),
    })),
    createSettingsAPI: vi.fn(() => ({
      get: vi.fn().mockReturnValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      getAll: vi.fn().mockReturnValue({}),
      onChange: vi.fn().mockReturnValue(noopDisposable),
    })),
    createStorageAPI: vi.fn(() => ({
      read: vi.fn().mockResolvedValue(undefined),
      write: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      list: vi.fn().mockResolvedValue([]),
      getDataPath: vi.fn().mockReturnValue('/data/test-plugin/file.dat'),
      readFile: vi.fn().mockResolvedValue(new Uint8Array()),
      writeFile: vi.fn().mockResolvedValue(undefined),
    })),
  };
}

// ===========================================================================
// PluginRegistry Tests
// ===========================================================================

describe('PluginRegistry', () => {
  let registry: PluginRegistry;

  beforeEach(() => {
    registry = new PluginRegistry();
  });

  describe('register', () => {
    it('should register a plugin successfully', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();

      registry.register('test-plugin', manifest, instance);

      expect(registry.has('test-plugin')).toBe(true);
      expect(registry.size).toBe(1);
    });

    it('should initialize plugin state as installed', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();

      registry.register('test-plugin', manifest, instance);

      expect(registry.getState('test-plugin')).toBe('installed');
    });

    it('should throw on duplicate registration', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();

      registry.register('test-plugin', manifest, instance);

      expect(() => {
        registry.register('test-plugin', manifest, instance);
      }).toThrow('Plugin "test-plugin" is already registered');
    });

    it('should emit registered event', () => {
      const handler = vi.fn();
      registry.onPluginRegistered(handler);

      const manifest = createTestManifest();
      const instance = createMockPlugin();
      registry.register('test-plugin', manifest, instance);

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'test-plugin', state: 'installed' }),
      );
    });
  });

  describe('unregister', () => {
    it('should remove a registered plugin', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();
      registry.register('test-plugin', manifest, instance);

      registry.unregister('test-plugin');

      expect(registry.has('test-plugin')).toBe(false);
      expect(registry.size).toBe(0);
    });

    it('should throw for unknown plugin', () => {
      expect(() => {
        registry.unregister('non-existent');
      }).toThrow('Plugin "non-existent" is not registered');
    });

    it('should emit unregistered event', () => {
      const handler = vi.fn();
      registry.onPluginUnregistered(handler);

      const manifest = createTestManifest();
      const instance = createMockPlugin();
      registry.register('test-plugin', manifest, instance);
      registry.unregister('test-plugin');

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'test-plugin' }),
      );
    });

    it('should dispose plugin disposables on unregister', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();
      registry.register('test-plugin', manifest, instance);

      const entry = registry.get('test-plugin');
      const mockDisposable = { dispose: vi.fn() };
      entry!.disposables.add(mockDisposable);

      registry.unregister('test-plugin');

      expect(mockDisposable.dispose).toHaveBeenCalledTimes(1);
    });
  });

  describe('get / getAll / has', () => {
    it('should return undefined for unregistered plugin', () => {
      expect(registry.get('non-existent')).toBeUndefined();
    });

    it('should return the entry for registered plugin', () => {
      const manifest = createTestManifest();
      const instance = createMockPlugin();
      registry.register('test-plugin', manifest, instance);

      const entry = registry.get('test-plugin');
      expect(entry).toBeDefined();
      expect(entry!.id).toBe('test-plugin');
      expect(entry!.manifest).toBe(manifest);
      expect(entry!.instance).toBe(instance);
    });

    it('should return all entries', () => {
      registry.register('a', createTestManifest({ id: 'a' }), createMockPlugin());
      registry.register('b', createTestManifest({ id: 'b' }), createMockPlugin());

      const all = registry.getAll();
      expect(all.length).toBe(2);
    });

    it('should report has correctly', () => {
      expect(registry.has('test-plugin')).toBe(false);
      registry.register('test-plugin', createTestManifest(), createMockPlugin());
      expect(registry.has('test-plugin')).toBe(true);
    });
  });

  describe('setState / getState', () => {
    it('should change state', () => {
      registry.register('test-plugin', createTestManifest(), createMockPlugin());

      registry.setState('test-plugin', 'loaded');
      expect(registry.getState('test-plugin')).toBe('loaded');

      registry.setState('test-plugin', 'active');
      expect(registry.getState('test-plugin')).toBe('active');
    });

    it('should emit stateChanged event', () => {
      const handler = vi.fn();
      registry.onPluginStateChanged(handler);
      registry.register('test-plugin', createTestManifest(), createMockPlugin());

      registry.setState('test-plugin', 'loaded');

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          previousState: 'installed',
          newState: 'loaded',
        }),
      );
    });

    it('should throw for unknown plugin', () => {
      expect(() => registry.setState('nope', 'loaded')).toThrow(
        'Plugin "nope" is not registered',
      );
      expect(() => registry.getState('nope')).toThrow(
        'Plugin "nope" is not registered',
      );
    });
  });

  describe('state transitions', () => {
    it('should track full lifecycle: installed -> loaded -> active -> error', () => {
      registry.register('test-plugin', createTestManifest(), createMockPlugin());
      const states: PluginState[] = [];

      registry.onPluginStateChanged(({ newState }) => {
        states.push(newState);
      });

      registry.setState('test-plugin', 'loaded');
      registry.setState('test-plugin', 'active');
      registry.setState('test-plugin', 'error');

      expect(states).toEqual(['loaded', 'active', 'error']);
    });
  });

  describe('event unsubscription', () => {
    it('should stop receiving events after dispose', () => {
      const handler = vi.fn();
      const sub = registry.onPluginRegistered(handler);

      registry.register('a', createTestManifest({ id: 'a' }), createMockPlugin());
      expect(handler).toHaveBeenCalledTimes(1);

      sub.dispose();

      registry.register('b', createTestManifest({ id: 'b' }), createMockPlugin());
      expect(handler).toHaveBeenCalledTimes(1); // not called again
    });
  });

  describe('clear', () => {
    it('should remove all plugins', () => {
      registry.register('a', createTestManifest({ id: 'a' }), createMockPlugin());
      registry.register('b', createTestManifest({ id: 'b' }), createMockPlugin());

      registry.clear();

      expect(registry.size).toBe(0);
      expect(registry.has('a')).toBe(false);
      expect(registry.has('b')).toBe(false);
    });
  });

  describe('setAPI', () => {
    it('should set the API on the entry', () => {
      registry.register('test-plugin', createTestManifest(), createMockPlugin());
      const mockAPI = {} as PluginAPI;

      registry.setAPI('test-plugin', mockAPI);

      const entry = registry.get('test-plugin');
      expect(entry!.api).toBe(mockAPI);
    });

    it('should throw for unknown plugin', () => {
      expect(() => registry.setAPI('nope', {} as PluginAPI)).toThrow(
        'Plugin "nope" is not registered',
      );
    });
  });
});

// ===========================================================================
// PluginSandbox Tests
// ===========================================================================

describe('PluginSandbox', () => {
  describe('createSandboxedAPI', () => {
    it('should create a PluginAPI with correct pluginId and version', () => {
      const manifest = createTestManifest({ permissions: ['book:read'] });
      const hostProvider = createMockHostProvider();

      const api = createSandboxedAPI('test-plugin', '/path/to/plugin', manifest, hostProvider);

      expect(api.pluginId).toBe('test-plugin');
      expect(api.pluginDir).toBe('/path/to/plugin');
      expect(api.version).toBe('1.0.0');
    });

    it('should delegate to host API for allowed permissions', async () => {
      const manifest = createTestManifest({
        permissions: ['book:read', 'chapter:read', 'annotations:read', 'annotations:write'],
      });
      const hostProvider = createMockHostProvider();

      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      // Should not throw
      await api.books.getCurrentBook();
      await api.books.getCurrentChapter();
      await api.annotations.getAnnotations();
    });
  });

  describe('permission enforcement', () => {
    it('should throw PermissionDeniedError for book:read', () => {
      const manifest = createTestManifest({ permissions: [] }); // No permissions
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.books.getCurrentBook()).toThrow(PermissionDeniedError);
    });

    it('should throw PermissionDeniedError for chapter:transform', () => {
      const manifest = createTestManifest({ permissions: ['chapter:read'] }); // has read, not transform
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.books.transformChapterHTML(0, '<p>test</p>')).toThrow(
        PermissionDeniedError,
      );
    });

    it('should allow chapter:transform when permission is declared', async () => {
      const manifest = createTestManifest({ permissions: ['chapter:transform'] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      // Should not throw
      await api.books.transformChapterHTML(0, '<p>test</p>');
    });

    it('should throw PermissionDeniedError for annotations:write', () => {
      const manifest = createTestManifest({ permissions: ['annotations:read'] }); // read only
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() =>
        api.annotations.createAnnotation({
          chapterIndex: 0,
          startOffset: 0,
          endOffset: 10,
          type: 'comment',
          content: 'test',
        }),
      ).toThrow(PermissionDeniedError);
    });

    it('should throw PermissionDeniedError for ui:panel', () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.ui.registerPanel('panel-1', () => null)).toThrow(
        PermissionDeniedError,
      );
    });

    it('should throw PermissionDeniedError for ui:toolbar', () => {
      const manifest = createTestManifest({ permissions: ['ui:panel'] }); // has panel, not toolbar
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() =>
        api.ui.registerToolbarButton({
          id: 'btn',
          icon: 'icon',
          tooltip: 'test',
          onClick: () => {},
        }),
      ).toThrow(PermissionDeniedError);
    });

    it('should throw PermissionDeniedError for sidecar:spawn', () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.sidecar.start()).toThrow(PermissionDeniedError);
    });

    it('should throw PermissionDeniedError for storage:read', () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.storage.read('key')).toThrow(PermissionDeniedError);
    });

    it('should throw PermissionDeniedError for storage:write', () => {
      const manifest = createTestManifest({ permissions: ['storage:read'] }); // read only
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(() => api.storage.write('key', 'value')).toThrow(PermissionDeniedError);
    });

    it('should allow showNotification without specific permission', () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      // Should not throw — notifications don't require permission
      expect(() => api.ui.showNotification('Hello!')).not.toThrow();
    });

    it('should allow showConfirm without specific permission', async () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      // Should not throw
      await api.ui.showConfirm('Title', 'Message');
    });

    it('should allow commands without specific permission', () => {
      const manifest = createTestManifest({ permissions: [] });
      const hostProvider = createMockHostProvider();
      const api = createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      // Commands are always allowed for the plugin's own commands
      expect(() => api.commands.getCommands()).not.toThrow();
    });
  });

  describe('PermissionDeniedError', () => {
    it('should have correct properties', () => {
      const error = new PermissionDeniedError('my-plugin', 'book:read', 'books.getCurrentBook');

      expect(error.name).toBe('PermissionDeniedError');
      expect(error.pluginId).toBe('my-plugin');
      expect(error.requiredPermission).toBe('book:read');
      expect(error.method).toBe('books.getCurrentBook');
      expect(error.message).toContain('my-plugin');
      expect(error.message).toContain('book:read');
      expect(error.message).toContain('books.getCurrentBook');
    });
  });

  describe('scoped APIs', () => {
    it('should pass pluginId to createSettingsAPI', () => {
      const manifest = createTestManifest();
      const hostProvider = createMockHostProvider();

      createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(hostProvider.createSettingsAPI).toHaveBeenCalledWith('test-plugin');
    });

    it('should pass pluginId to createStorageAPI', () => {
      const manifest = createTestManifest();
      const hostProvider = createMockHostProvider();

      createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(hostProvider.createStorageAPI).toHaveBeenCalledWith('test-plugin');
    });

    it('should pass manifest to createSidecarAPI', () => {
      const manifest = createTestManifest();
      const hostProvider = createMockHostProvider();

      createSandboxedAPI('test-plugin', '/path', manifest, hostProvider);

      expect(hostProvider.createSidecarAPI).toHaveBeenCalledWith(manifest);
    });
  });
});

// ===========================================================================
// PluginLoader Tests
// ===========================================================================

describe('PluginLoader', () => {
  let hostProvider: HostAPIProvider;
  let mockModuleLoader: ReturnType<typeof vi.fn>;
  let mockManifestReader: ReturnType<typeof vi.fn>;
  let mockDirectoryScanner: ReturnType<typeof vi.fn>;
  let loader: PluginLoader;

  const validManifestData: Record<string, unknown> = {
    id: 'test-plugin',
    name: 'Test Plugin',
    version: '1.0.0',
    description: 'A test plugin',
    author: 'Test Author',
    license: 'MIT',
    sdk: '>=0.1.0',
    main: './dist/index.js',
    permissions: ['book:read'],
  };

  class MockPlugin extends (Object as unknown as new () => ReadestPlugin) {
    onLoad = vi.fn().mockResolvedValue(undefined);
    onUnload = vi.fn().mockResolvedValue(undefined);
  }

  beforeEach(() => {
    hostProvider = createMockHostProvider();

    mockModuleLoader = vi.fn().mockResolvedValue({
      default: MockPlugin,
    });

    mockManifestReader = vi.fn().mockResolvedValue({ ...validManifestData });

    mockDirectoryScanner = vi.fn().mockResolvedValue([]);

    loader = new PluginLoader(hostProvider, {
      moduleLoader: mockModuleLoader,
      manifestReader: mockManifestReader,
      directoryScanner: mockDirectoryScanner,
    });
  });

  describe('discoverPlugins', () => {
    it('should return discovered plugins with valid manifests', async () => {
      mockDirectoryScanner.mockResolvedValue(['/plugins/test/plugin.json']);
      mockManifestReader.mockResolvedValue({ ...validManifestData });

      const discovered = await loader.discoverPlugins('/plugins');

      expect(discovered.length).toBe(1);
      expect(discovered[0]!.manifest).toBeDefined();
      expect(discovered[0]!.manifest!.id).toBe('test-plugin');
      expect(discovered[0]!.errors.length).toBe(0);
    });

    it('should report errors for invalid manifests', async () => {
      mockDirectoryScanner.mockResolvedValue(['/plugins/bad/plugin.json']);
      mockManifestReader.mockResolvedValue({ id: '' }); // Missing many required fields

      const discovered = await loader.discoverPlugins('/plugins');

      expect(discovered.length).toBe(1);
      expect(discovered[0]!.manifest).toBeNull();
      expect(discovered[0]!.errors.length).toBeGreaterThan(0);
    });

    it('should handle manifest read errors gracefully', async () => {
      mockDirectoryScanner.mockResolvedValue(['/plugins/error/plugin.json']);
      mockManifestReader.mockRejectedValue(new Error('File not found'));

      const discovered = await loader.discoverPlugins('/plugins');

      expect(discovered.length).toBe(1);
      expect(discovered[0]!.manifest).toBeNull();
      expect(discovered[0]!.errors[0]).toContain('File not found');
    });

    it('should discover multiple plugins', async () => {
      mockDirectoryScanner.mockResolvedValue([
        '/plugins/a/plugin.json',
        '/plugins/b/plugin.json',
      ]);

      const manifestA = { ...validManifestData, id: 'plugin-a', name: 'Plugin A' };
      const manifestB = { ...validManifestData, id: 'plugin-b', name: 'Plugin B' };

      mockManifestReader
        .mockResolvedValueOnce(manifestA)
        .mockResolvedValueOnce(manifestB);

      const discovered = await loader.discoverPlugins('/plugins');

      expect(discovered.length).toBe(2);
      expect(discovered[0]!.manifest!.id).toBe('plugin-a');
      expect(discovered[1]!.manifest!.id).toBe('plugin-b');
    });
  });

  describe('loadPlugin', () => {
    it('should load a plugin and call onLoad', async () => {
      const entry = await loader.loadPlugin('/plugins/test/plugin.json');

      expect(entry).toBeDefined();
      expect(entry.id).toBe('test-plugin');
      expect(entry.state).toBe('active'); // activated by default
      expect(entry.instance.onLoad).toHaveBeenCalledTimes(1);
    });

    it('should pass sandboxed API to onLoad', async () => {
      const entry = await loader.loadPlugin('/plugins/test/plugin.json');

      const onLoadCall = (entry.instance.onLoad as ReturnType<typeof vi.fn>).mock.calls[0];
      const api = onLoadCall![0] as PluginAPI;

      expect(api.pluginId).toBe('test-plugin');
      expect(api.version).toBe('1.0.0');
      expect(api.books).toBeDefined();
      expect(api.annotations).toBeDefined();
      expect(api.ui).toBeDefined();
      expect(api.commands).toBeDefined();
      expect(api.settings).toBeDefined();
      expect(api.sidecar).toBeDefined();
      expect(api.storage).toBeDefined();
    });

    it('should set state to loaded then active', async () => {
      const states: PluginState[] = [];
      loader.onPluginStateChanged(({ newState }) => {
        states.push(newState);
      });

      await loader.loadPlugin('/plugins/test/plugin.json');

      // installed -> loaded -> active
      expect(states).toEqual(['loaded', 'active']);
    });

    it('should set state to loaded only when activate=false', async () => {
      const states: PluginState[] = [];
      loader.onPluginStateChanged(({ newState }) => {
        states.push(newState);
      });

      await loader.loadPlugin('/plugins/test/plugin.json', { activate: false });

      expect(states).toEqual(['loaded']);
    });

    it('should throw for invalid manifest', async () => {
      mockManifestReader.mockResolvedValue({ id: '' }); // Invalid

      await expect(
        loader.loadPlugin('/plugins/bad/plugin.json'),
      ).rejects.toThrow('Invalid manifest');
    });

    it('should throw for duplicate plugin ID', async () => {
      await loader.loadPlugin('/plugins/test/plugin.json');

      await expect(
        loader.loadPlugin('/plugins/test2/plugin.json'),
      ).rejects.toThrow('already loaded');
    });

    it('should throw when module loading fails', async () => {
      mockModuleLoader.mockRejectedValue(new Error('Module not found'));

      await expect(
        loader.loadPlugin('/plugins/test/plugin.json'),
      ).rejects.toThrow('Failed to load module');
    });

    it('should set state to error when onLoad fails', async () => {
      mockModuleLoader.mockResolvedValue({
        default: class extends (Object as unknown as new () => ReadestPlugin) {
          onLoad = vi.fn().mockRejectedValue(new Error('Init failed'));
          onUnload = vi.fn().mockResolvedValue(undefined);
        },
      });

      await expect(
        loader.loadPlugin('/plugins/test/plugin.json'),
      ).rejects.toThrow('onLoad() failed');

      const entry = loader.getPlugin('test-plugin');
      expect(entry).toBeDefined();
      expect(entry!.state).toBe('error');
    });
  });

  describe('unloadPlugin', () => {
    it('should call onUnload and remove plugin', async () => {
      const entry = await loader.loadPlugin('/plugins/test/plugin.json');

      await loader.unloadPlugin('test-plugin');

      expect(entry.instance.onUnload).toHaveBeenCalledTimes(1);
      expect(loader.hasPlugin('test-plugin')).toBe(false);
    });

    it('should throw for unknown plugin', async () => {
      await expect(loader.unloadPlugin('non-existent')).rejects.toThrow(
        'not loaded',
      );
    });

    it('should emit unloaded event', async () => {
      const handler = vi.fn();
      loader.onPluginUnloaded(handler);

      await loader.loadPlugin('/plugins/test/plugin.json');
      await loader.unloadPlugin('test-plugin');

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('should handle onUnload errors gracefully', async () => {
      mockModuleLoader.mockResolvedValue({
        default: class extends (Object as unknown as new () => ReadestPlugin) {
          onLoad = vi.fn().mockResolvedValue(undefined);
          onUnload = vi.fn().mockRejectedValue(new Error('Cleanup failed'));
        },
      });

      await loader.loadPlugin('/plugins/test/plugin.json');

      // Should not throw even if onUnload fails
      await expect(loader.unloadPlugin('test-plugin')).resolves.toBeUndefined();
    });
  });

  describe('enablePlugin / disablePlugin', () => {
    it('should set state to active on enable', async () => {
      await loader.loadPlugin('/plugins/test/plugin.json', { activate: false });

      loader.enablePlugin('test-plugin');

      expect(loader.getPlugin('test-plugin')!.state).toBe('active');
    });

    it('should set state to loaded on disable', async () => {
      await loader.loadPlugin('/plugins/test/plugin.json');

      loader.disablePlugin('test-plugin');

      expect(loader.getPlugin('test-plugin')!.state).toBe('loaded');
    });

    it('should throw for unknown plugin', () => {
      expect(() => loader.enablePlugin('nope')).toThrow('not loaded');
      expect(() => loader.disablePlugin('nope')).toThrow('not loaded');
    });
  });

  describe('getPlugin / getAllPlugins / hasPlugin', () => {
    it('should return undefined for missing plugin', () => {
      expect(loader.getPlugin('nope')).toBeUndefined();
    });

    it('should return all loaded plugins', async () => {
      // Load first plugin
      await loader.loadPlugin('/plugins/a/plugin.json');

      // Load second plugin with different ID
      const manifest2 = { ...validManifestData, id: 'plugin-b', name: 'Plugin B' };
      mockManifestReader.mockResolvedValueOnce(manifest2);
      await loader.loadPlugin('/plugins/b/plugin.json');

      const all = loader.getAllPlugins();
      expect(all.length).toBe(2);
    });

    it('should report hasPlugin correctly', async () => {
      expect(loader.hasPlugin('test-plugin')).toBe(false);
      await loader.loadPlugin('/plugins/test/plugin.json');
      expect(loader.hasPlugin('test-plugin')).toBe(true);
    });
  });

  describe('unloadAll', () => {
    it('should unload all plugins', async () => {
      await loader.loadPlugin('/plugins/a/plugin.json');

      const manifest2 = { ...validManifestData, id: 'plugin-b', name: 'Plugin B' };
      mockManifestReader.mockResolvedValueOnce(manifest2);
      await loader.loadPlugin('/plugins/b/plugin.json');

      await loader.unloadAll();

      expect(loader.getAllPlugins().length).toBe(0);
    });
  });

  describe('getRegistry', () => {
    it('should expose the internal registry', () => {
      const registry = loader.getRegistry();
      expect(registry).toBeInstanceOf(PluginRegistry);
    });
  });

  describe('manifest validation integration', () => {
    it('should reject manifest missing required fields', async () => {
      mockManifestReader.mockResolvedValue({
        id: 'bad-plugin',
        // missing name, version, etc.
      });

      await expect(
        loader.loadPlugin('/plugins/bad/plugin.json'),
      ).rejects.toThrow('Invalid manifest');
    });

    it('should reject manifest with invalid permissions', async () => {
      mockManifestReader.mockResolvedValue({
        ...validManifestData,
        permissions: ['invalid:permission'],
      });

      await expect(
        loader.loadPlugin('/plugins/bad/plugin.json'),
      ).rejects.toThrow('Invalid manifest');
    });

    it('should reject manifest with bad version format', async () => {
      mockManifestReader.mockResolvedValue({
        ...validManifestData,
        version: 'not-semver',
      });

      await expect(
        loader.loadPlugin('/plugins/bad/plugin.json'),
      ).rejects.toThrow('Invalid manifest');
    });
  });
});
