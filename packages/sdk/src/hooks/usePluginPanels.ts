/**
 * @module hooks/usePluginPanels
 * React hook for accessing registered plugin panels.
 * Provides reactive access to panels registered through the UI API.
 */

import { useState, useEffect } from 'react';
import type { PluginRegistry } from '../loader/PluginRegistry.js';
import type { RegisteredPanel } from '../api/UIAPIImpl.js';

/**
 * Information about a registered panel, including its owning plugin.
 */
export interface PanelInfo {
  /** The panel ID */
  readonly panelId: string;
  /** The ID of the plugin that registered this panel */
  readonly pluginId: string;
  /** The registered panel data (component, visibility) */
  readonly panel: RegisteredPanel;
}

/**
 * React hook that provides reactive access to all registered plugin panels.
 * Subscribes to the plugin registry and re-renders when plugins are registered,
 * unregistered, or change state (which may affect panel availability).
 *
 * Panels are collected by iterating over all registered plugins and extracting
 * panels from their UI API implementations.
 *
 * @param registry - The {@link PluginRegistry} instance to observe
 * @param getPanels - A function that retrieves all currently registered panels.
 *   This abstraction allows the hook to work with any panel source without
 *   being tightly coupled to UIAPIImpl internals.
 * @returns An array of {@link PanelInfo} objects describing all registered panels
 *
 * @example
 * ```tsx
 * function PanelContainer({ registry, uiAPI }: Props) {
 *   const panels = usePluginPanels(registry, () => uiAPI.getPanels());
 *
 *   return (
 *     <div>
 *       {panels.map(({ panelId, panel }) => (
 *         <div key={panelId} style={{ display: panel.visible ? 'block' : 'none' }}>
 *           <panel.component api={api} visible={panel.visible} />
 *         </div>
 *       ))}
 *     </div>
 *   );
 * }
 * ```
 */
export function usePluginPanels(
  registry: PluginRegistry,
  getPanels: () => RegisteredPanel[],
): readonly PanelInfo[] {
  const [panels, setPanels] = useState<readonly PanelInfo[]>(() => buildPanelInfos(registry, getPanels));

  useEffect(() => {
    // Sync state in case it changed between render and effect
    setPanels(buildPanelInfos(registry, getPanels));

    const refresh = (): void => {
      setPanels(buildPanelInfos(registry, getPanels));
    };

    const sub1 = registry.onPluginRegistered(refresh);
    const sub2 = registry.onPluginUnregistered(refresh);
    const sub3 = registry.onPluginStateChanged(refresh);

    return () => {
      sub1.dispose();
      sub2.dispose();
      sub3.dispose();
    };
  }, [registry, getPanels]);

  return panels;
}

/**
 * Build panel info objects by reading the current panels from the provided getter.
 * Associates each panel with its owning plugin by scanning the registry.
 *
 * @param registry - The plugin registry to scan for plugin-panel associations
 * @param getPanels - Function that returns the current list of registered panels
 * @returns Array of panel info objects
 */
function buildPanelInfos(
  registry: PluginRegistry,
  getPanels: () => RegisteredPanel[],
): PanelInfo[] {
  const registeredPanels = getPanels();
  const entries = registry.getAll();

  // Build a map of panelId prefix (plugin ID) to plugin ID.
  // Panel IDs follow the convention "pluginId.panelName".
  const pluginIds = new Map<string, string>();
  for (const entry of entries) {
    pluginIds.set(entry.id, entry.id);
  }

  return registeredPanels.map((panel) => {
    // Attempt to determine the owning plugin from the panel ID prefix
    const dotIndex = panel.panelId.indexOf('.');
    const prefix = dotIndex >= 0 ? panel.panelId.substring(0, dotIndex) : panel.panelId;
    const pluginId = pluginIds.get(prefix) ?? prefix;

    return {
      panelId: panel.panelId,
      pluginId,
      panel,
    };
  });
}
