/**
 * @module components/PluginManager
 * Plugin management UI component.
 * Lists all registered plugins with their state and provides
 * enable, disable, and uninstall actions.
 */

import React, { createElement } from 'react';
import type { PluginRegistry, PluginState, PluginEntry } from '../loader/PluginRegistry.js';

/**
 * Props for the {@link PluginManager} component.
 */
export interface PluginManagerProps {
  /** The plugin registry containing all registered plugins */
  registry: PluginRegistry;
  /** Callback invoked when the user requests to enable a plugin */
  onEnable: (pluginId: string) => void;
  /** Callback invoked when the user requests to disable a plugin */
  onDisable: (pluginId: string) => void;
  /** Callback invoked when the user requests to uninstall a plugin */
  onUninstall: (pluginId: string) => void;
}

/**
 * Map of plugin states to their display badge colors.
 */
const STATE_COLORS: Record<PluginState, string> = {
  installed: '#6b7280',
  loaded: '#2563eb',
  active: '#16a34a',
  error: '#dc2626',
};

/**
 * Map of plugin states to their display label text.
 */
const STATE_LABELS: Record<PluginState, string> = {
  installed: 'Installed',
  loaded: 'Loaded',
  active: 'Active',
  error: 'Error',
};

/**
 * Renders a management row for a single plugin entry.
 *
 * @param entry - The plugin entry to render
 * @param onEnable - Callback for enabling the plugin
 * @param onDisable - Callback for disabling the plugin
 * @param onUninstall - Callback for uninstalling the plugin
 * @returns The rendered plugin row element
 */
function renderPluginRow(
  entry: PluginEntry,
  onEnable: (pluginId: string) => void,
  onDisable: (pluginId: string) => void,
  onUninstall: (pluginId: string) => void,
): React.JSX.Element {
  const { id, manifest, state } = entry;
  const isActive = state === 'active' || state === 'loaded';
  const stateColor = STATE_COLORS[state];
  const stateLabel = STATE_LABELS[state];

  return createElement(
    'div',
    {
      key: id,
      className: 'readest-plugin-manager-row',
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderBottom: '1px solid #e5e7eb',
      },
    },
    // Plugin info section
    createElement(
      'div',
      {
        style: { display: 'flex', flexDirection: 'column' as const, gap: '4px', flex: 1 },
      },
      createElement(
        'div',
        {
          style: { display: 'flex', alignItems: 'center', gap: '8px' },
        },
        createElement(
          'span',
          { style: { fontWeight: 600, fontSize: '14px' } },
          manifest.name,
        ),
        createElement(
          'span',
          { style: { fontSize: '12px', color: '#9ca3af' } },
          `v${manifest.version}`,
        ),
        createElement(
          'span',
          {
            style: {
              fontSize: '11px',
              color: '#fff',
              backgroundColor: stateColor,
              padding: '1px 6px',
              borderRadius: '9999px',
            },
          },
          stateLabel,
        ),
      ),
      createElement(
        'span',
        { style: { fontSize: '12px', color: '#6b7280' } },
        manifest.description ?? '',
      ),
    ),
    // Action buttons section
    createElement(
      'div',
      {
        style: { display: 'flex', gap: '8px', marginLeft: '16px' },
      },
      isActive
        ? createElement(
            'button',
            {
              className: 'readest-plugin-manager-btn readest-plugin-manager-btn-disable',
              onClick: () => { onDisable(id); },
              style: {
                padding: '4px 12px',
                fontSize: '12px',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                background: '#fff',
                cursor: 'pointer',
              },
            },
            'Disable',
          )
        : createElement(
            'button',
            {
              className: 'readest-plugin-manager-btn readest-plugin-manager-btn-enable',
              onClick: () => { onEnable(id); },
              style: {
                padding: '4px 12px',
                fontSize: '12px',
                border: '1px solid #2563eb',
                borderRadius: '4px',
                background: '#2563eb',
                color: '#fff',
                cursor: 'pointer',
              },
            },
            'Enable',
          ),
      createElement(
        'button',
        {
          className: 'readest-plugin-manager-btn readest-plugin-manager-btn-uninstall',
          onClick: () => { onUninstall(id); },
          style: {
            padding: '4px 12px',
            fontSize: '12px',
            border: '1px solid #dc2626',
            borderRadius: '4px',
            background: 'transparent',
            color: '#dc2626',
            cursor: 'pointer',
          },
        },
        'Uninstall',
      ),
    ),
  );
}

/**
 * Plugin management UI component.
 *
 * Lists all registered plugins from the provided registry, showing each
 * plugin's name, version, description, and current state. Provides
 * enable, disable, and uninstall action buttons for each plugin.
 *
 * The enable/disable button is contextual: plugins that are currently
 * active or loaded show a "Disable" button, while installed or errored
 * plugins show an "Enable" button.
 *
 * @param props - The component props
 * @returns The rendered plugin manager UI
 *
 * @example
 * ```tsx
 * <PluginManager
 *   registry={pluginRegistry}
 *   onEnable={(id) => loader.loadPlugin(id)}
 *   onDisable={(id) => loader.unloadPlugin(id)}
 *   onUninstall={(id) => loader.uninstallPlugin(id)}
 * />
 * ```
 */
export function PluginManager({
  registry,
  onEnable,
  onDisable,
  onUninstall,
}: PluginManagerProps): React.JSX.Element {
  const entries = registry.getAll();

  if (entries.length === 0) {
    return createElement(
      'div',
      {
        className: 'readest-plugin-manager-empty',
        style: {
          padding: '32px',
          textAlign: 'center' as const,
          color: '#6b7280',
          fontSize: '14px',
        },
      },
      'No plugins installed.',
    );
  }

  return createElement(
    'div',
    {
      className: 'readest-plugin-manager',
      style: {
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        overflow: 'hidden',
      },
    },
    ...entries.map((entry) =>
      renderPluginRow(entry, onEnable, onDisable, onUninstall),
    ),
  );
}
