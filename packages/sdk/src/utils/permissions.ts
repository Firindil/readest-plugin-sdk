/**
 * @module utils/permissions
 * Permission checking utilities for the Readest Plugin SDK.
 * Provides functions to validate and check plugin permissions
 * against manifests and permission requirements.
 */

import type { PluginManifest, PluginPermission } from '../types/manifest.js';

/**
 * Complete list of all valid plugin permissions recognized by the SDK.
 * This serves as the authoritative source for permission validation.
 */
export const ALL_PERMISSIONS: readonly PluginPermission[] = [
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
] as const;

/** Internal set for O(1) permission lookups */
const PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

/**
 * Check whether a given string is a valid plugin permission.
 *
 * @param permission - The string to validate as a permission
 * @returns True if the string is a recognized permission value
 *
 * @example
 * ```typescript
 * isValidPermission('book:read');    // true
 * isValidPermission('invalid:perm'); // false
 * ```
 */
export function isValidPermission(permission: string): permission is PluginPermission {
  return PERMISSION_SET.has(permission);
}

/**
 * Check whether a plugin manifest declares a specific permission.
 *
 * @param manifest - The plugin manifest to check
 * @param permission - The permission to look for
 * @returns True if the manifest includes the given permission
 *
 * @example
 * ```typescript
 * const manifest = { permissions: ['book:read', 'ui:panel'] };
 * hasPermission(manifest, 'book:read');       // true
 * hasPermission(manifest, 'chapter:transform'); // false
 * ```
 */
export function hasPermission(
  manifest: PluginManifest,
  permission: PluginPermission,
): boolean {
  return manifest.permissions.includes(permission);
}

/**
 * Check whether a plugin manifest declares all of the required permissions.
 * Returns a list of any permissions that are required but not declared.
 *
 * @param manifest - The plugin manifest to check
 * @param required - The list of permissions that are required
 * @returns An array of missing permissions (empty if all are present)
 *
 * @example
 * ```typescript
 * const manifest = { permissions: ['book:read'] };
 * checkPermissions(manifest, ['book:read', 'chapter:transform']);
 * // Returns ['chapter:transform']
 * ```
 */
export function checkPermissions(
  manifest: PluginManifest,
  required: readonly PluginPermission[],
): PluginPermission[] {
  return required.filter((perm) => !manifest.permissions.includes(perm));
}
