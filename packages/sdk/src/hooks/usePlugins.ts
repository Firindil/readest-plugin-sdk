/**
 * @module hooks/usePlugins
 * React hook for accessing the plugin registry from React components.
 * Subscribes to registry changes and provides reactive access to plugin state.
 */

import { useState, useEffect, useCallback } from 'react';
import type { PluginRegistry, PluginEntry, PluginState } from '../loader/PluginRegistry.js';

/**
 * Return type of the {@link usePlugins} hook.
 */
export interface UsePluginsResult {
  /** Array of all currently registered plugin entries */
  readonly plugins: readonly PluginEntry[];
  /** Look up a specific plugin by its ID */
  readonly getPlugin: (id: string) => PluginEntry | undefined;
  /** Check whether a specific plugin is in the 'loaded' or 'active' state */
  readonly isLoaded: (id: string) => boolean;
  /** The total number of registered plugins */
  readonly pluginCount: number;
}

/**
 * React hook that provides reactive access to the plugin registry.
 * Subscribes to plugin registration, unregistration, and state change events,
 * automatically re-rendering when the registry changes.
 *
 * @param registry - The {@link PluginRegistry} instance to observe
 * @returns An object containing the current plugins, lookup helpers, and count
 *
 * @example
 * ```tsx
 * function PluginList({ registry }: { registry: PluginRegistry }) {
 *   const { plugins, isLoaded, pluginCount } = usePlugins(registry);
 *
 *   return (
 *     <div>
 *       <h2>Plugins ({pluginCount})</h2>
 *       <ul>
 *         {plugins.map(p => (
 *           <li key={p.id}>
 *             {p.manifest.name} — {isLoaded(p.id) ? 'loaded' : 'not loaded'}
 *           </li>
 *         ))}
 *       </ul>
 *     </div>
 *   );
 * }
 * ```
 */
export function usePlugins(registry: PluginRegistry): UsePluginsResult {
  const [plugins, setPlugins] = useState<readonly PluginEntry[]>(() => registry.getAll());

  useEffect(() => {
    // Sync state in case it changed between render and effect
    setPlugins(registry.getAll());

    const refresh = (): void => {
      setPlugins(registry.getAll());
    };

    const sub1 = registry.onPluginRegistered(refresh);
    const sub2 = registry.onPluginUnregistered(refresh);
    const sub3 = registry.onPluginStateChanged(refresh);

    return () => {
      sub1.dispose();
      sub2.dispose();
      sub3.dispose();
    };
  }, [registry]);

  const getPlugin = useCallback(
    (id: string): PluginEntry | undefined => {
      return registry.get(id);
    },
    [registry],
  );

  const isLoaded = useCallback(
    (id: string): boolean => {
      const entry = registry.get(id);
      if (!entry) {
        return false;
      }
      const loadedStates: readonly PluginState[] = ['loaded', 'active'];
      return loadedStates.includes(entry.state);
    },
    [registry],
  );

  const pluginCount = plugins.length;

  return {
    plugins,
    getPlugin,
    isLoaded,
    pluginCount,
  };
}
