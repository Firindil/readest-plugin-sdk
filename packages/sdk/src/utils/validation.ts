/**
 * @module utils/validation
 * Manifest validation utilities for the Readest Plugin SDK.
 * Provides schema-style validation of plugin manifest objects
 * to catch configuration errors before plugin loading.
 */

import { isValidPermission } from './permissions.js';

/**
 * Result of a manifest validation check.
 */
export interface ValidationResult {
  /** Whether the manifest is valid (no errors) */
  valid: boolean;
  /** List of validation error messages (empty if valid) */
  errors: string[];
}

/**
 * Regular expression for validating semantic version strings.
 * Accepts versions like "1.0.0", "0.1.0-alpha", "2.3.4-beta.1".
 */
const SEMVER_REGEX = /^\d+\.\d+\.\d+(-[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*)?$/;

/**
 * Regular expression for validating plugin IDs.
 * Must be lowercase, may contain letters, digits, and hyphens.
 */
const PLUGIN_ID_REGEX = /^[a-z][a-z0-9-]*$/;

/**
 * Validate a plugin manifest object against the expected schema.
 * Checks required fields, value formats, and structural constraints.
 *
 * @param manifest - The manifest object to validate (typed loosely to allow
 *   validation of untrusted input)
 * @returns A {@link ValidationResult} with validity status and any error messages
 *
 * @example
 * ```typescript
 * const result = validateManifest({
 *   id: 'my-plugin',
 *   name: 'My Plugin',
 *   version: '1.0.0',
 *   description: 'A plugin',
 *   author: 'Author',
 *   license: 'MIT',
 *   sdk: '>=0.1.0',
 *   main: './dist/index.js',
 *   permissions: ['book:read'],
 * });
 * // result.valid === true
 * // result.errors === []
 * ```
 */
export function validateManifest(manifest: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];

  // Check required string fields
  validateRequiredString(manifest, 'id', errors);
  validateRequiredString(manifest, 'name', errors);
  validateRequiredString(manifest, 'version', errors);
  validateRequiredString(manifest, 'description', errors);
  validateRequiredString(manifest, 'author', errors);
  validateRequiredString(manifest, 'license', errors);
  validateRequiredString(manifest, 'sdk', errors);
  validateRequiredString(manifest, 'main', errors);

  // Validate plugin ID format
  if (typeof manifest['id'] === 'string' && !PLUGIN_ID_REGEX.test(manifest['id'])) {
    errors.push(
      'Field "id" must be lowercase and contain only letters, digits, and hyphens, starting with a letter',
    );
  }

  // Validate version format (semver)
  if (typeof manifest['version'] === 'string' && !SEMVER_REGEX.test(manifest['version'])) {
    errors.push(
      `Field "version" must be a valid semantic version (e.g., "1.0.0"), got "${manifest['version']}"`,
    );
  }

  // Validate permissions array
  if (!Array.isArray(manifest['permissions'])) {
    errors.push('Field "permissions" is required and must be an array');
  } else {
    for (const perm of manifest['permissions'] as unknown[]) {
      if (typeof perm !== 'string') {
        errors.push(`Permission value must be a string, got ${typeof perm}`);
      } else if (!isValidPermission(perm)) {
        errors.push(`Unknown permission: "${perm}"`);
      }
    }
  }

  // Validate optional platforms array
  if (manifest['platforms'] !== undefined) {
    if (!Array.isArray(manifest['platforms'])) {
      errors.push('Field "platforms" must be an array if provided');
    } else {
      const validPlatforms = new Set(['windows', 'macos', 'linux']);
      for (const platform of manifest['platforms'] as unknown[]) {
        if (typeof platform !== 'string' || !validPlatforms.has(platform)) {
          errors.push(`Invalid platform: "${String(platform)}". Must be one of: windows, macos, linux`);
        }
      }
    }
  }

  // Validate optional commands array
  if (manifest['commands'] !== undefined) {
    if (!Array.isArray(manifest['commands'])) {
      errors.push('Field "commands" must be an array if provided');
    } else {
      validateCommands(manifest['commands'] as unknown[], errors);
    }
  }

  // Validate optional panels array
  if (manifest['panels'] !== undefined) {
    if (!Array.isArray(manifest['panels'])) {
      errors.push('Field "panels" must be an array if provided');
    } else {
      validatePanels(manifest['panels'] as unknown[], errors);
    }
  }

  // Validate optional contextMenuItems array
  if (manifest['contextMenuItems'] !== undefined) {
    if (!Array.isArray(manifest['contextMenuItems'])) {
      errors.push('Field "contextMenuItems" must be an array if provided');
    } else {
      validateContextMenuItems(manifest['contextMenuItems'] as unknown[], errors);
    }
  }

  // Validate optional sidecar object
  if (manifest['sidecar'] !== undefined) {
    validateSidecar(manifest['sidecar'] as Record<string, unknown>, errors);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate that a required field exists and is a non-empty string.
 *
 * @param obj - The object to check
 * @param field - The field name to validate
 * @param errors - Array to push error messages into
 */
function validateRequiredString(
  obj: Record<string, unknown>,
  field: string,
  errors: string[],
): void {
  const value = obj[field];
  if (value === undefined || value === null) {
    errors.push(`Required field "${field}" is missing`);
  } else if (typeof value !== 'string') {
    errors.push(`Field "${field}" must be a string, got ${typeof value}`);
  } else if (value.trim().length === 0) {
    errors.push(`Field "${field}" must not be empty`);
  }
}

/**
 * Validate an array of command definitions.
 *
 * @param commands - The array of command objects to validate
 * @param errors - Array to push error messages into
 */
function validateCommands(commands: unknown[], errors: string[]): void {
  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i] as Record<string, unknown> | undefined;
    if (cmd === undefined || cmd === null || typeof cmd !== 'object') {
      errors.push(`commands[${i}] must be an object`);
      continue;
    }
    if (typeof cmd['id'] !== 'string' || cmd['id'].trim().length === 0) {
      errors.push(`commands[${i}].id is required and must be a non-empty string`);
    }
    if (typeof cmd['title'] !== 'string' || cmd['title'].trim().length === 0) {
      errors.push(`commands[${i}].title is required and must be a non-empty string`);
    }
    if (cmd['keybinding'] !== undefined && typeof cmd['keybinding'] !== 'string') {
      errors.push(`commands[${i}].keybinding must be a string if provided`);
    }
  }
}

/**
 * Validate an array of panel definitions.
 *
 * @param panels - The array of panel objects to validate
 * @param errors - Array to push error messages into
 */
function validatePanels(panels: unknown[], errors: string[]): void {
  const validLocations = new Set(['sidebar', 'bottom', 'overlay']);

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i] as Record<string, unknown> | undefined;
    if (panel === undefined || panel === null || typeof panel !== 'object') {
      errors.push(`panels[${i}] must be an object`);
      continue;
    }
    if (typeof panel['id'] !== 'string' || panel['id'].trim().length === 0) {
      errors.push(`panels[${i}].id is required and must be a non-empty string`);
    }
    if (typeof panel['title'] !== 'string' || panel['title'].trim().length === 0) {
      errors.push(`panels[${i}].title is required and must be a non-empty string`);
    }
    if (typeof panel['icon'] !== 'string' || panel['icon'].trim().length === 0) {
      errors.push(`panels[${i}].icon is required and must be a non-empty string`);
    }
    if (typeof panel['location'] !== 'string' || !validLocations.has(panel['location'])) {
      errors.push(
        `panels[${i}].location must be one of: sidebar, bottom, overlay`,
      );
    }
  }
}

/**
 * Validate an array of context menu item definitions.
 *
 * @param items - The array of context menu item objects to validate
 * @param errors - Array to push error messages into
 */
function validateContextMenuItems(items: unknown[], errors: string[]): void {
  const validContexts = new Set(['text-selection', 'chapter-list', 'annotation', 'book-library']);

  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Record<string, unknown> | undefined;
    if (item === undefined || item === null || typeof item !== 'object') {
      errors.push(`contextMenuItems[${i}] must be an object`);
      continue;
    }
    if (typeof item['id'] !== 'string' || item['id'].trim().length === 0) {
      errors.push(`contextMenuItems[${i}].id is required and must be a non-empty string`);
    }
    if (typeof item['title'] !== 'string' || item['title'].trim().length === 0) {
      errors.push(`contextMenuItems[${i}].title is required and must be a non-empty string`);
    }
    if (typeof item['context'] !== 'string' || !validContexts.has(item['context'])) {
      errors.push(
        `contextMenuItems[${i}].context must be one of: text-selection, chapter-list, annotation, book-library`,
      );
    }
  }
}

/**
 * Validate a sidecar configuration object.
 *
 * @param sidecar - The sidecar object to validate
 * @param errors - Array to push error messages into
 */
function validateSidecar(sidecar: Record<string, unknown>, errors: string[]): void {
  if (typeof sidecar !== 'object' || sidecar === null) {
    errors.push('Field "sidecar" must be an object if provided');
    return;
  }
  if (typeof sidecar['command'] !== 'string' || sidecar['command'].trim().length === 0) {
    errors.push('sidecar.command is required and must be a non-empty string');
  }
  if (sidecar['args'] !== undefined) {
    if (!Array.isArray(sidecar['args'])) {
      errors.push('sidecar.args must be an array if provided');
    } else {
      for (let i = 0; i < sidecar['args'].length; i++) {
        if (typeof (sidecar['args'] as unknown[])[i] !== 'string') {
          errors.push(`sidecar.args[${i}] must be a string`);
        }
      }
    }
  }
  if (sidecar['healthCheck'] !== undefined && typeof sidecar['healthCheck'] !== 'string') {
    errors.push('sidecar.healthCheck must be a string if provided');
  }
  if (sidecar['healthTimeout'] !== undefined && typeof sidecar['healthTimeout'] !== 'number') {
    errors.push('sidecar.healthTimeout must be a number if provided');
  }
}
