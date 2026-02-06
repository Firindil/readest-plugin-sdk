import { describe, it, expect, vi } from 'vitest';
import { DisposableCollection } from '../utils/disposable.js';
import {
  ALL_PERMISSIONS,
  isValidPermission,
  hasPermission,
  checkPermissions,
} from '../utils/permissions.js';
import { validateManifest } from '../utils/validation.js';
import type { ValidationResult } from '../utils/validation.js';
import type { PluginManifest, PluginPermission } from '../types/manifest.js';
import type { Disposable } from '../types/events.js';

// ---------------------------------------------------------------------------
// Helper: create a minimal valid manifest for testing
// ---------------------------------------------------------------------------
function createValidManifest(overrides?: Partial<PluginManifest>): PluginManifest {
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

// ===========================================================================
// DisposableCollection
// ===========================================================================

describe('DisposableCollection', () => {
  it('should start empty and not disposed', () => {
    const collection = new DisposableCollection();
    expect(collection.size).toBe(0);
    expect(collection.isDisposed).toBe(false);
  });

  it('should add disposables and track size', () => {
    const collection = new DisposableCollection();
    const d1: Disposable = { dispose: vi.fn() };
    const d2: Disposable = { dispose: vi.fn() };

    collection.add(d1);
    collection.add(d2);

    expect(collection.size).toBe(2);
    expect(collection.has(d1)).toBe(true);
    expect(collection.has(d2)).toBe(true);
  });

  it('should return the added disposable for chaining', () => {
    const collection = new DisposableCollection();
    const d: Disposable = { dispose: vi.fn() };
    const returned = collection.add(d);
    expect(returned).toBe(d);
  });

  it('should dispose all contained disposables on dispose()', () => {
    const collection = new DisposableCollection();
    const d1 = { dispose: vi.fn() };
    const d2 = { dispose: vi.fn() };
    const d3 = { dispose: vi.fn() };

    collection.add(d1);
    collection.add(d2);
    collection.add(d3);

    collection.dispose();

    expect(d1.dispose).toHaveBeenCalledOnce();
    expect(d2.dispose).toHaveBeenCalledOnce();
    expect(d3.dispose).toHaveBeenCalledOnce();
    expect(collection.isDisposed).toBe(true);
    expect(collection.size).toBe(0);
  });

  it('should dispose in reverse order (LIFO)', () => {
    const collection = new DisposableCollection();
    const order: number[] = [];

    collection.add({ dispose: () => order.push(1) });
    collection.add({ dispose: () => order.push(2) });
    collection.add({ dispose: () => order.push(3) });

    collection.dispose();

    expect(order).toEqual([3, 2, 1]);
  });

  it('should be safe to call dispose() multiple times (double-dispose)', () => {
    const collection = new DisposableCollection();
    const d = { dispose: vi.fn() };
    collection.add(d);

    collection.dispose();
    collection.dispose();
    collection.dispose();

    // Should only be called once, not three times
    expect(d.dispose).toHaveBeenCalledOnce();
  });

  it('should immediately dispose items added after collection is disposed', () => {
    const collection = new DisposableCollection();
    collection.dispose();

    const d = { dispose: vi.fn() };
    const returned = collection.add(d);

    expect(d.dispose).toHaveBeenCalledOnce();
    expect(returned).toBe(d);
    // Should not be stored
    expect(collection.has(d)).toBe(false);
  });

  it('should remove a disposable without disposing it', () => {
    const collection = new DisposableCollection();
    const d = { dispose: vi.fn() };

    collection.add(d);
    expect(collection.has(d)).toBe(true);

    const removed = collection.remove(d);
    expect(removed).toBe(true);
    expect(collection.has(d)).toBe(false);
    expect(collection.size).toBe(0);

    // Disposing the collection should NOT call d.dispose since it was removed
    collection.dispose();
    expect(d.dispose).not.toHaveBeenCalled();
  });

  it('should return false when removing a non-existent disposable', () => {
    const collection = new DisposableCollection();
    const d: Disposable = { dispose: vi.fn() };
    expect(collection.remove(d)).toBe(false);
  });

  it('should catch errors from individual disposables and continue', () => {
    const collection = new DisposableCollection();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const d1 = { dispose: vi.fn() };
    const dFailing = {
      dispose: () => {
        throw new Error('Dispose failed');
      },
    };
    const d3 = { dispose: vi.fn() };

    collection.add(d1);
    collection.add(dFailing);
    collection.add(d3);

    // Should not throw
    expect(() => collection.dispose()).not.toThrow();

    // All disposables should have been attempted
    expect(d1.dispose).toHaveBeenCalledOnce();
    expect(d3.dispose).toHaveBeenCalledOnce();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});

// ===========================================================================
// Permission Checking
// ===========================================================================

describe('Permission Checking', () => {
  describe('ALL_PERMISSIONS', () => {
    it('should contain all 17 known permissions', () => {
      expect(ALL_PERMISSIONS).toHaveLength(17);
    });

    it('should include book permissions', () => {
      expect(ALL_PERMISSIONS).toContain('book:read');
      expect(ALL_PERMISSIONS).toContain('book:metadata');
    });

    it('should include chapter permissions', () => {
      expect(ALL_PERMISSIONS).toContain('chapter:read');
      expect(ALL_PERMISSIONS).toContain('chapter:transform');
    });

    it('should include annotation permissions', () => {
      expect(ALL_PERMISSIONS).toContain('annotations:read');
      expect(ALL_PERMISSIONS).toContain('annotations:write');
    });

    it('should include UI permissions', () => {
      expect(ALL_PERMISSIONS).toContain('ui:panel');
      expect(ALL_PERMISSIONS).toContain('ui:contextMenu');
      expect(ALL_PERMISSIONS).toContain('ui:toolbar');
      expect(ALL_PERMISSIONS).toContain('ui:settings');
      expect(ALL_PERMISSIONS).toContain('ui:statusBar');
      expect(ALL_PERMISSIONS).toContain('ui:modal');
    });

    it('should include network permissions', () => {
      expect(ALL_PERMISSIONS).toContain('network:localhost');
      expect(ALL_PERMISSIONS).toContain('network:internet');
    });

    it('should include sidecar and storage permissions', () => {
      expect(ALL_PERMISSIONS).toContain('sidecar:spawn');
      expect(ALL_PERMISSIONS).toContain('storage:read');
      expect(ALL_PERMISSIONS).toContain('storage:write');
    });
  });

  describe('isValidPermission', () => {
    it('should return true for valid permissions', () => {
      expect(isValidPermission('book:read')).toBe(true);
      expect(isValidPermission('chapter:transform')).toBe(true);
      expect(isValidPermission('sidecar:spawn')).toBe(true);
    });

    it('should return false for invalid permissions', () => {
      expect(isValidPermission('invalid:perm')).toBe(false);
      expect(isValidPermission('')).toBe(false);
      expect(isValidPermission('book')).toBe(false);
      expect(isValidPermission('BOOK:READ')).toBe(false);
    });
  });

  describe('hasPermission', () => {
    it('should return true when permission is present in manifest', () => {
      const manifest = createValidManifest({
        permissions: ['book:read', 'chapter:read'],
      });
      expect(hasPermission(manifest, 'book:read')).toBe(true);
      expect(hasPermission(manifest, 'chapter:read')).toBe(true);
    });

    it('should return false when permission is not present', () => {
      const manifest = createValidManifest({
        permissions: ['book:read'],
      });
      expect(hasPermission(manifest, 'chapter:transform')).toBe(false);
      expect(hasPermission(manifest, 'sidecar:spawn')).toBe(false);
    });

    it('should return false for empty permissions', () => {
      const manifest = createValidManifest({ permissions: [] });
      expect(hasPermission(manifest, 'book:read')).toBe(false);
    });
  });

  describe('checkPermissions', () => {
    it('should return empty array when all permissions are present', () => {
      const manifest = createValidManifest({
        permissions: ['book:read', 'chapter:read', 'ui:panel'],
      });
      const missing = checkPermissions(manifest, ['book:read', 'chapter:read']);
      expect(missing).toEqual([]);
    });

    it('should return missing permissions', () => {
      const manifest = createValidManifest({
        permissions: ['book:read'],
      });
      const required: PluginPermission[] = ['book:read', 'chapter:transform', 'sidecar:spawn'];
      const missing = checkPermissions(manifest, required);
      expect(missing).toEqual(['chapter:transform', 'sidecar:spawn']);
    });

    it('should return all required when manifest has no permissions', () => {
      const manifest = createValidManifest({ permissions: [] });
      const required: PluginPermission[] = ['book:read', 'ui:panel'];
      const missing = checkPermissions(manifest, required);
      expect(missing).toEqual(['book:read', 'ui:panel']);
    });

    it('should return empty array when no permissions are required', () => {
      const manifest = createValidManifest({ permissions: [] });
      const missing = checkPermissions(manifest, []);
      expect(missing).toEqual([]);
    });
  });
});

// ===========================================================================
// Manifest Validation
// ===========================================================================

describe('Manifest Validation', () => {
  it('should pass for a minimal valid manifest', () => {
    const manifest = createValidManifest();
    const result = validateManifest(manifest as unknown as Record<string, unknown>);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('should pass for a full manifest with all optional fields', () => {
    const manifest = createValidManifest({
      homepage: 'https://example.com',
      platforms: ['windows', 'macos', 'linux'],
      styles: './dist/styles.css',
      permissions: ['book:read', 'ui:panel', 'sidecar:spawn'],
      sidecar: {
        command: 'my-server',
        args: ['--port', '${port}'],
        healthCheck: '/api/health',
        healthTimeout: 10000,
      },
      commands: [
        { id: 'test.cmd', title: 'Test Command', keybinding: 'Ctrl+T' },
      ],
      panels: [
        { id: 'test.panel', title: 'Test Panel', icon: 'star', location: 'sidebar' },
      ],
      contextMenuItems: [
        { id: 'test.menu', title: 'Test Menu', context: 'text-selection' },
      ],
      settings: {
        schema: {
          apiKey: { type: 'string', title: 'API Key', secret: true },
        },
      },
    });
    const result = validateManifest(manifest as unknown as Record<string, unknown>);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  describe('required fields', () => {
    const requiredFields = ['id', 'name', 'version', 'description', 'author', 'license', 'sdk', 'main'];

    for (const field of requiredFields) {
      it(`should fail when "${field}" is missing`, () => {
        const manifest = createValidManifest() as unknown as Record<string, unknown>;
        delete manifest[field];
        const result = validateManifest(manifest);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes(`"${field}"`))).toBe(true);
      });

      it(`should fail when "${field}" is empty string`, () => {
        const manifest = createValidManifest() as unknown as Record<string, unknown>;
        manifest[field] = '   ';
        const result = validateManifest(manifest);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes(`"${field}"`))).toBe(true);
      });

      it(`should fail when "${field}" is not a string`, () => {
        const manifest = createValidManifest() as unknown as Record<string, unknown>;
        manifest[field] = 123;
        const result = validateManifest(manifest);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes(`"${field}"`))).toBe(true);
      });
    }
  });

  describe('id format', () => {
    it('should fail for uppercase IDs', () => {
      const manifest = createValidManifest({ id: 'MyPlugin' }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('"id"'))).toBe(true);
    });

    it('should fail for IDs with spaces', () => {
      const manifest = createValidManifest({ id: 'my plugin' }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
    });

    it('should fail for IDs starting with a digit', () => {
      const manifest = createValidManifest({ id: '1plugin' }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
    });

    it('should accept valid IDs with hyphens', () => {
      const manifest = createValidManifest({ id: 'my-cool-plugin' }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });
  });

  describe('version format', () => {
    it('should accept valid semver versions', () => {
      const validVersions = ['1.0.0', '0.1.0', '10.20.30', '1.0.0-alpha', '1.0.0-beta.1'];
      for (const version of validVersions) {
        const manifest = createValidManifest({ version }) as unknown as Record<string, unknown>;
        const result = validateManifest(manifest);
        expect(result.valid).toBe(true);
      }
    });

    it('should reject invalid version formats', () => {
      const invalidVersions = ['1.0', '1', 'v1.0.0', '1.0.0.0', '1.0.x'];
      for (const version of invalidVersions) {
        const manifest = createValidManifest({ version }) as unknown as Record<string, unknown>;
        const result = validateManifest(manifest);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes('version'))).toBe(true);
      }
    });
  });

  describe('permissions', () => {
    it('should fail when permissions is not an array', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['permissions'] = 'book:read';
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('permissions'))).toBe(true);
    });

    it('should fail for unknown permissions', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['permissions'] = ['book:read', 'invalid:perm'];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('invalid:perm'))).toBe(true);
    });

    it('should accept empty permissions array', () => {
      const manifest = createValidManifest({ permissions: [] }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });
  });

  describe('platforms', () => {
    it('should accept valid platforms', () => {
      const manifest = createValidManifest({
        platforms: ['windows', 'macos'],
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should fail for invalid platform values', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['platforms'] = ['windows', 'android'];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('android'))).toBe(true);
    });
  });

  describe('commands validation', () => {
    it('should pass for valid commands', () => {
      const manifest = createValidManifest({
        commands: [
          { id: 'plugin.cmd1', title: 'Command 1' },
          { id: 'plugin.cmd2', title: 'Command 2', keybinding: 'Ctrl+K' },
        ],
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should fail for commands missing id', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['commands'] = [{ title: 'No ID Command' }];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('commands[0].id'))).toBe(true);
    });

    it('should fail for commands missing title', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['commands'] = [{ id: 'cmd.test' }];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('commands[0].title'))).toBe(true);
    });
  });

  describe('panels validation', () => {
    it('should pass for valid panels', () => {
      const manifest = createValidManifest({
        panels: [
          { id: 'plugin.panel', title: 'Panel', icon: 'star', location: 'sidebar' },
        ],
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should fail for panels with invalid location', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['panels'] = [
        { id: 'p', title: 'P', icon: 'x', location: 'invalid' },
      ];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('panels[0].location'))).toBe(true);
    });

    it('should fail for panels missing required fields', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['panels'] = [{ id: 'p' }];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
    });
  });

  describe('contextMenuItems validation', () => {
    it('should pass for valid context menu items', () => {
      const manifest = createValidManifest({
        contextMenuItems: [
          { id: 'menu.item', title: 'Menu Item', context: 'text-selection' },
        ],
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should fail for items with invalid context', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['contextMenuItems'] = [
        { id: 'item', title: 'Item', context: 'invalid-context' },
      ];
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('contextMenuItems[0].context'))).toBe(true);
    });

    it('should accept all valid context types', () => {
      const contexts = ['text-selection', 'chapter-list', 'annotation', 'book-library'];
      for (const context of contexts) {
        const manifest = createValidManifest() as unknown as Record<string, unknown>;
        manifest['contextMenuItems'] = [
          { id: `item.${context}`, title: 'Item', context },
        ];
        const result = validateManifest(manifest);
        expect(result.valid).toBe(true);
      }
    });
  });

  describe('sidecar validation', () => {
    it('should pass for valid sidecar configuration', () => {
      const manifest = createValidManifest({
        sidecar: {
          command: 'my-server',
          args: ['--port', '9100'],
          healthCheck: '/health',
          healthTimeout: 5000,
        },
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should pass for minimal sidecar (command only)', () => {
      const manifest = createValidManifest({
        sidecar: { command: 'my-server' },
      }) as unknown as Record<string, unknown>;
      const result = validateManifest(manifest);
      expect(result.valid).toBe(true);
    });

    it('should fail when sidecar.command is missing', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['sidecar'] = { args: ['--port', '9100'] };
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('sidecar.command'))).toBe(true);
    });

    it('should fail when sidecar.healthTimeout is not a number', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      manifest['sidecar'] = { command: 'server', healthTimeout: 'slow' };
      const result = validateManifest(manifest);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('sidecar.healthTimeout'))).toBe(true);
    });
  });

  describe('multiple errors', () => {
    it('should report multiple errors at once', () => {
      const result = validateManifest({} as Record<string, unknown>);
      expect(result.valid).toBe(false);
      // Should have errors for all required fields + permissions
      expect(result.errors.length).toBeGreaterThanOrEqual(8);
    });
  });

  describe('return type', () => {
    it('should return a ValidationResult object', () => {
      const manifest = createValidManifest() as unknown as Record<string, unknown>;
      const result: ValidationResult = validateManifest(manifest);
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(typeof result.valid).toBe('boolean');
      expect(Array.isArray(result.errors)).toBe(true);
    });
  });
});

// ===========================================================================
// Port Finder
// ===========================================================================

describe('Port Finder', () => {
  // We need to import dynamically to allow mocking
  it('should find an available port in a valid range', async () => {
    const { findAvailablePort } = await import('../utils/port.js');
    // Use a high port range that's likely available
    const port = await findAvailablePort(49152, 49200);
    expect(port).toBeGreaterThanOrEqual(49152);
    expect(port).toBeLessThanOrEqual(49200);
  });

  it('should throw for invalid port range (start > end)', async () => {
    const { findAvailablePort } = await import('../utils/port.js');
    await expect(findAvailablePort(9200, 9100)).rejects.toThrow(
      'Invalid port range',
    );
  });

  it('should throw for out-of-bounds port numbers', async () => {
    const { findAvailablePort } = await import('../utils/port.js');
    await expect(findAvailablePort(-1, 100)).rejects.toThrow(
      'Port numbers must be between 0 and 65535',
    );
    await expect(findAvailablePort(100, 70000)).rejects.toThrow(
      'Port numbers must be between 0 and 65535',
    );
  });

  it('should return the first available port in the range', async () => {
    const { findAvailablePort } = await import('../utils/port.js');
    // With a single-port range, it should return exactly that port if available
    const port = await findAvailablePort(49300, 49300);
    expect(port).toBe(49300);
  });
});

// ===========================================================================
// Exports from main index
// ===========================================================================

describe('Utility exports from main index', () => {
  it('should export DisposableCollection from main index', async () => {
    const mainExports = await import('../index.js');
    expect(mainExports.DisposableCollection).toBeDefined();
    expect(typeof mainExports.DisposableCollection).toBe('function');
  });

  it('should export permission utilities from main index', async () => {
    const mainExports = await import('../index.js');
    expect(mainExports.ALL_PERMISSIONS).toBeDefined();
    expect(Array.isArray(mainExports.ALL_PERMISSIONS)).toBe(true);
    expect(typeof mainExports.isValidPermission).toBe('function');
    expect(typeof mainExports.hasPermission).toBe('function');
    expect(typeof mainExports.checkPermissions).toBe('function');
  });

  it('should export validateManifest from main index', async () => {
    const mainExports = await import('../index.js');
    expect(typeof mainExports.validateManifest).toBe('function');
  });

  it('should export findAvailablePort from main index', async () => {
    const mainExports = await import('../index.js');
    expect(typeof mainExports.findAvailablePort).toBe('function');
  });
});
