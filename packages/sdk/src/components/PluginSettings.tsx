/**
 * @module components/PluginSettings
 * Renders a plugin's registered settings page.
 * Looks up the settings component from the UIAPIImpl registry and
 * passes the current settings data along with a change handler.
 */

import React, { createElement } from 'react';
import type { ComponentType } from 'react';
import type { PluginAPI } from '../types/api.js';
import type { SettingsProps } from '../types/ui.js';
import type { UIAPIImpl } from '../api/UIAPIImpl.js';

/**
 * Props for the {@link PluginSettings} component.
 */
export interface PluginSettingsProps {
  /** The ID of the plugin whose settings page to render */
  pluginId: string;
  /** The PluginAPI instance to pass to the settings component */
  api: PluginAPI;
  /** The UIAPIImpl instance used to look up registered settings pages */
  uiApi: UIAPIImpl;
  /** Current settings values to display */
  settings: Record<string, unknown>;
  /** Callback invoked when a setting value is changed */
  onChange: (key: string, value: unknown) => void;
}

/**
 * Renders a plugin's registered settings page.
 *
 * Retrieves the first registered settings page component from the UIAPIImpl.
 * If a settings page is registered, it renders the component with the current
 * settings data and an onChange handler. Returns a placeholder message if no
 * settings page is registered.
 *
 * @param props - The component props
 * @returns The rendered settings page, or a fallback message
 *
 * @example
 * ```tsx
 * <PluginSettings
 *   pluginId="booksmith"
 *   api={pluginApi}
 *   uiApi={uiApiImpl}
 *   settings={currentSettings}
 *   onChange={(key, value) => handleSettingsChange(key, value)}
 * />
 * ```
 */
export function PluginSettings({
  pluginId: _pluginId,
  api,
  uiApi,
  settings,
  onChange,
}: PluginSettingsProps): React.JSX.Element {
  const settingsPages = uiApi.getSettingsPages();
  const SettingsComponent: ComponentType<SettingsProps> | undefined = settingsPages[0];

  if (!SettingsComponent) {
    return createElement(
      'div',
      {
        className: 'readest-plugin-settings-empty',
        style: {
          padding: '16px',
          color: '#6b7280',
          fontSize: '14px',
          textAlign: 'center' as const,
        },
      },
      'No settings page registered for this plugin.',
    );
  }

  return createElement(
    'div',
    { className: 'readest-plugin-settings' },
    createElement(SettingsComponent, {
      api,
      settings,
      onChange,
    }),
  );
}
