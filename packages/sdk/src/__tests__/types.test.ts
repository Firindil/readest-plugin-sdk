import { describe, it, expect } from 'vitest';
import {
  ReadestPlugin,
} from '../types/index.js';

import type {
  Book,
  BookMetadata,
  Chapter,
  ChapterSummary,
  TextSelection,
  Annotation,
  NewAnnotation,
  AnnotationLayer,
  Disposable,
  EventHandler,
  VoidEventHandler,
  PluginManifest,
  PluginPermission,
  PluginPlatform,
  ManifestCommand,
  ManifestPanel,
  ManifestContextMenuItem,
  ManifestSidecar,
  ManifestSettings,
  SettingSchema,
  PluginAPI,
  BookAPI,
  AnnotationAPI,
  UIAPI,
  CommandAPI,
  SidecarAPI,
  SettingsAPI,
  StorageAPI,
  ToolbarButton,
  ContextMenuItem,
  MenuContext,
  StatusBarItem,
  PanelProps,
  SettingsProps,
  ModalProps,
  ProgressReporter,
  CommandInfo,
} from '../types/index.js';

describe('Data Types', () => {
  it('should create a valid Book object', () => {
    const book: Book = {
      id: 'test-book-1',
      title: 'Test Book',
      author: 'Test Author',
      filePath: '/path/to/book.epub',
      format: 'epub',
      metadata: {
        title: 'Test Book',
        author: 'Test Author',
        language: 'en',
      },
    };

    expect(book.id).toBe('test-book-1');
    expect(book.title).toBe('Test Book');
    expect(book.format).toBe('epub');
    expect(book.metadata.language).toBe('en');
  });

  it('should create a valid BookMetadata object with optional fields', () => {
    const metadata: BookMetadata = {
      title: 'Test Book',
      author: 'Test Author',
      language: 'en',
      publisher: 'Test Publisher',
      date: '2024-01-01',
      description: 'A test book',
      isbn: '978-0-000-00000-0',
      subjects: ['fiction', 'test'],
      cover: 'data:image/png;base64,abc123',
    };

    expect(metadata.publisher).toBe('Test Publisher');
    expect(metadata.subjects).toHaveLength(2);
  });

  it('should create a valid Chapter object', () => {
    const chapter: Chapter = {
      index: 0,
      title: 'Chapter 1',
      href: 'chapter1.xhtml',
      html: '<p>Hello</p>',
      text: 'Hello',
      wordCount: 1,
    };

    expect(chapter.index).toBe(0);
    expect(chapter.wordCount).toBe(1);
  });

  it('should create a valid ChapterSummary object', () => {
    const summary: ChapterSummary = {
      index: 0,
      title: 'Chapter 1',
      href: 'chapter1.xhtml',
      wordCount: 500,
    };

    expect(summary.index).toBe(0);
    expect(summary.wordCount).toBe(500);
  });

  it('should create a valid TextSelection object', () => {
    const selection: TextSelection = {
      text: 'selected text',
      chapterIndex: 0,
      startOffset: 10,
      endOffset: 23,
      paragraphIndex: 2,
      surroundingContext: 'some selected text here',
    };

    expect(selection.text).toBe('selected text');
    expect(selection.paragraphIndex).toBe(2);
  });

  it('should create a valid Annotation object', () => {
    const annotation: Annotation = {
      id: 'ann-1',
      pluginId: 'test-plugin',
      layerId: 'layer-1',
      chapterIndex: 0,
      startOffset: 10,
      endOffset: 20,
      type: 'highlight',
      content: 'Important passage',
      style: 'yellow-highlight',
      metadata: { source: 'user' },
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    };

    expect(annotation.id).toBe('ann-1');
    expect(annotation.type).toBe('highlight');
    expect(annotation.metadata).toEqual({ source: 'user' });
  });

  it('should create a valid NewAnnotation object', () => {
    const newAnnotation: NewAnnotation = {
      chapterIndex: 0,
      startOffset: 10,
      endOffset: 20,
      type: 'comment',
      content: 'A comment',
      metadata: { priority: 'high' },
    };

    expect(newAnnotation.type).toBe('comment');
    expect(newAnnotation.metadata).toEqual({ priority: 'high' });
  });

  it('should create a valid AnnotationLayer object', () => {
    const layer: AnnotationLayer = {
      pluginId: 'test-plugin',
      name: 'My Annotations',
      description: 'A layer of annotations',
      color: '#ff0000',
      visible: true,
    };

    expect(layer.name).toBe('My Annotations');
    expect(layer.visible).toBe(true);
    expect(layer.id).toBeUndefined();
  });

  it('should accept all valid annotation types', () => {
    const types: Annotation['type'][] = ['footnote', 'highlight', 'comment', 'sidebar'];
    expect(types).toHaveLength(4);
  });

  it('should accept all valid book formats', () => {
    const formats: Book['format'][] = ['epub', 'mobi', 'pdf'];
    expect(formats).toHaveLength(3);
  });
});

describe('Event Types', () => {
  it('should create a valid Disposable', () => {
    let disposed = false;
    const disposable: Disposable = {
      dispose: () => {
        disposed = true;
      },
    };

    expect(disposed).toBe(false);
    disposable.dispose();
    expect(disposed).toBe(true);
  });

  it('should use EventHandler type for typed events', () => {
    const handler: EventHandler<string> = (_data: string) => {
      // handler implementation
    };
    expect(typeof handler).toBe('function');
  });

  it('should use VoidEventHandler type for void events', () => {
    const handler: VoidEventHandler = () => {
      // handler implementation
    };
    expect(typeof handler).toBe('function');
  });
});

describe('Manifest Types', () => {
  it('should create a minimal valid PluginManifest', () => {
    const manifest: PluginManifest = {
      id: 'test-plugin',
      name: 'Test Plugin',
      version: '1.0.0',
      description: 'A test plugin',
      author: 'Test Author',
      license: 'MIT',
      sdk: '>=0.1.0',
      main: './dist/index.js',
      permissions: [],
    };

    expect(manifest.id).toBe('test-plugin');
    expect(manifest.version).toBe('1.0.0');
    expect(manifest.permissions).toEqual([]);
  });

  it('should create a full PluginManifest with all fields', () => {
    const manifest: PluginManifest = {
      id: 'booksmith',
      name: 'Booksmith',
      version: '1.0.0',
      description: 'LLM-powered EPUB editing',
      author: 'Booksmith Contributors',
      license: 'MIT',
      homepage: 'https://example.com',
      sdk: '>=0.1.0',
      platforms: ['windows', 'macos', 'linux'],
      main: './dist/index.js',
      styles: './dist/styles.css',
      permissions: ['book:read', 'chapter:transform', 'sidecar:spawn'],
      sidecar: {
        command: 'booksmith-server',
        args: ['--port', '${port}'],
        healthCheck: '/api/health',
        healthTimeout: 10000,
      },
      commands: [
        {
          id: 'booksmith.cleanChapter',
          title: 'Booksmith: Clean Chapter',
          keybinding: 'Ctrl+Shift+C',
        },
      ],
      panels: [
        {
          id: 'booksmith.main',
          title: 'Booksmith',
          icon: 'wand',
          location: 'sidebar',
        },
      ],
      contextMenuItems: [
        {
          id: 'booksmith.annotatePassage',
          title: 'Annotate with Booksmith',
          context: 'text-selection',
        },
      ],
      settings: {
        schema: {
          apiKey: {
            type: 'string',
            title: 'API Key',
            description: 'Your API key',
            secret: true,
          },
          parallelWorkers: {
            type: 'number',
            title: 'Parallel Workers',
            default: 4,
            minimum: 1,
            maximum: 16,
          },
        },
      },
    };

    expect(manifest.sidecar?.command).toBe('booksmith-server');
    expect(manifest.commands).toHaveLength(1);
    expect(manifest.panels).toHaveLength(1);
    expect(manifest.contextMenuItems).toHaveLength(1);
    expect(manifest.settings?.schema['apiKey']?.secret).toBe(true);
  });

  it('should validate permission values', () => {
    const permissions: PluginPermission[] = [
      'book:read',
      'book:metadata',
      'chapter:read',
      'chapter:transform',
      'annotations:read',
      'annotations:write',
      'ui:panel',
      'ui:contextMenu',
      'ui:toolbar',
      'ui:settings',
      'ui:statusBar',
      'ui:modal',
      'network:localhost',
      'network:internet',
      'sidecar:spawn',
      'storage:read',
      'storage:write',
    ];
    expect(permissions).toHaveLength(17);
  });

  it('should validate platform values', () => {
    const platforms: PluginPlatform[] = ['windows', 'macos', 'linux'];
    expect(platforms).toHaveLength(3);
  });

  it('should validate ManifestCommand', () => {
    const command: ManifestCommand = {
      id: 'test.command',
      title: 'Test Command',
      keybinding: 'Ctrl+T',
    };
    expect(command.id).toBe('test.command');
  });

  it('should validate ManifestPanel', () => {
    const panel: ManifestPanel = {
      id: 'test.panel',
      title: 'Test Panel',
      icon: 'settings',
      location: 'sidebar',
    };
    expect(panel.location).toBe('sidebar');
  });

  it('should validate ManifestContextMenuItem', () => {
    const item: ManifestContextMenuItem = {
      id: 'test.item',
      title: 'Test Item',
      context: 'text-selection',
    };
    expect(item.context).toBe('text-selection');
  });

  it('should validate ManifestSidecar', () => {
    const sidecar: ManifestSidecar = {
      command: 'my-server',
      args: ['--port', '${port}'],
      healthCheck: '/health',
      healthTimeout: 5000,
    };
    expect(sidecar.command).toBe('my-server');
  });

  it('should validate SettingSchema', () => {
    const schema: SettingSchema = {
      type: 'string',
      title: 'Test Setting',
      description: 'A test setting',
      default: 'hello',
      enum: ['hello', 'world'],
    };
    expect(schema.type).toBe('string');
    expect(schema.enum).toHaveLength(2);
  });
});

describe('UI Types', () => {
  it('should create a valid ToolbarButton', () => {
    const button: ToolbarButton = {
      id: 'test-btn',
      icon: 'star',
      tooltip: 'Test Button',
      onClick: () => { /* noop */ },
      position: 'left',
    };

    expect(button.id).toBe('test-btn');
    expect(button.position).toBe('left');
  });

  it('should create a valid ContextMenuItem', () => {
    const item: ContextMenuItem = {
      id: 'test-menu',
      title: 'Test Menu Item',
      context: 'text-selection',
      icon: 'edit',
      condition: (ctx) => ctx.selection !== undefined,
      handler: (_ctx) => { /* noop */ },
    };

    expect(item.id).toBe('test-menu');
    expect(item.context).toBe('text-selection');
  });

  it('should create a valid MenuContext', () => {
    const ctx: MenuContext = {
      selection: {
        text: 'hello',
        chapterIndex: 0,
        startOffset: 0,
        endOffset: 5,
      },
      book: {
        id: 'book-1',
        title: 'Test Book',
        author: 'Author',
        filePath: '/path/to/book.epub',
        format: 'epub',
        metadata: {
          title: 'Test Book',
          author: 'Author',
          language: 'en',
        },
      },
    };

    expect(ctx.selection?.text).toBe('hello');
    expect(ctx.book?.title).toBe('Test Book');
  });

  it('should create a valid StatusBarItem', () => {
    const item: StatusBarItem = {
      id: 'status-1',
      text: 'Ready',
      tooltip: 'Plugin is ready',
      icon: 'check',
      onClick: () => { /* noop */ },
      position: 'right',
    };

    expect(item.id).toBe('status-1');
    expect(item.position).toBe('right');
  });

  it('should create a valid CommandInfo', () => {
    const info: CommandInfo = {
      id: 'test.command',
      title: 'Test Command',
      pluginId: 'test-plugin',
      keybinding: 'Ctrl+T',
    };

    expect(info.id).toBe('test.command');
    expect(info.pluginId).toBe('test-plugin');
  });

  it('should create a valid ProgressReporter', () => {
    const messages: string[] = [];
    const reporter: ProgressReporter = {
      report: (progress, message) => {
        if (message) messages.push(`${progress}%: ${message}`);
      },
    };

    reporter.report(50, 'Halfway there');
    expect(messages).toEqual(['50%: Halfway there']);
  });
});

describe('ReadestPlugin Abstract Class', () => {
  it('should be extendable with concrete implementations', () => {
    class TestPlugin extends ReadestPlugin {
      public loaded = false;
      public unloaded = false;

      async onLoad(_api: PluginAPI): Promise<void> {
        this.loaded = true;
      }

      async onUnload(): Promise<void> {
        this.unloaded = true;
      }
    }

    const plugin = new TestPlugin();
    expect(plugin).toBeInstanceOf(ReadestPlugin);
    expect(plugin.loaded).toBe(false);
    expect(plugin.unloaded).toBe(false);
  });

  it('should call lifecycle methods', async () => {
    class TestPlugin extends ReadestPlugin {
      public loaded = false;
      public unloaded = false;

      async onLoad(_api: PluginAPI): Promise<void> {
        this.loaded = true;
      }

      async onUnload(): Promise<void> {
        this.unloaded = true;
      }
    }

    const plugin = new TestPlugin();

    // Create a minimal mock API
    const mockApi = {} as PluginAPI;

    await plugin.onLoad(mockApi);
    expect(plugin.loaded).toBe(true);

    await plugin.onUnload();
    expect(plugin.unloaded).toBe(true);
  });

  it('should support optional onInstall and onUninstall', async () => {
    class TestPlugin extends ReadestPlugin {
      public installed = false;
      public uninstalled = false;

      async onLoad(_api: PluginAPI): Promise<void> {
        // noop
      }

      async onUnload(): Promise<void> {
        // noop
      }

      async onInstall(): Promise<void> {
        this.installed = true;
      }

      async onUninstall(): Promise<void> {
        this.uninstalled = true;
      }
    }

    const plugin = new TestPlugin();

    if (plugin.onInstall) {
      await plugin.onInstall();
    }
    expect(plugin.installed).toBe(true);

    if (plugin.onUninstall) {
      await plugin.onUninstall();
    }
    expect(plugin.uninstalled).toBe(true);
  });

  it('should not require onInstall and onUninstall', () => {
    class MinimalPlugin extends ReadestPlugin {
      async onLoad(_api: PluginAPI): Promise<void> {
        // noop
      }

      async onUnload(): Promise<void> {
        // noop
      }
    }

    const plugin = new MinimalPlugin();
    expect(plugin.onInstall).toBeUndefined();
    expect(plugin.onUninstall).toBeUndefined();
  });
});

describe('Exports from main index', () => {
  it('should re-export ReadestPlugin from main index', async () => {
    const mainExports = await import('../index.js');
    expect(mainExports.ReadestPlugin).toBeDefined();
    expect(typeof mainExports.ReadestPlugin).toBe('function');
  });
});
