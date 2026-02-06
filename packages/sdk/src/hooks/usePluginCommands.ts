/**
 * @module hooks/usePluginCommands
 * React hook for accessing and executing plugin commands.
 * Provides a list of available commands and a function to execute them.
 */

import { useState, useEffect, useCallback } from 'react';
import type { CommandAPI } from '../types/api.js';
import type { CommandInfo } from '../types/ui.js';

/**
 * Return type of the {@link usePluginCommands} hook.
 */
export interface UsePluginCommandsResult {
  /** Array of all currently registered commands */
  readonly commands: readonly CommandInfo[];
  /**
   * Execute a command by its ID.
   * @param commandId - The command ID to execute
   * @param args - Arguments to pass to the command handler
   */
  readonly executeCommand: (commandId: string, ...args: unknown[]) => Promise<void>;
}

/**
 * React hook that provides access to the command registry and command execution.
 * Returns the current list of all registered commands and a function to execute them.
 *
 * The command list is refreshed periodically by polling `getCommands()`.
 * Since the CommandAPI does not expose change events, this hook uses a
 * polling interval to stay in sync with the registry.
 *
 * @param commandAPI - The {@link CommandAPI} instance to use
 * @param pollIntervalMs - Optional polling interval in milliseconds for refreshing
 *   the command list. Defaults to 1000ms. Set to 0 to disable polling (commands
 *   will only be fetched on mount).
 * @returns An object with the current commands and an executeCommand function
 *
 * @example
 * ```tsx
 * function CommandPalette({ commandAPI }: { commandAPI: CommandAPI }) {
 *   const { commands, executeCommand } = usePluginCommands(commandAPI);
 *
 *   return (
 *     <ul>
 *       {commands.map(cmd => (
 *         <li key={cmd.id}>
 *           <button onClick={() => executeCommand(cmd.id)}>
 *             {cmd.title}
 *           </button>
 *           {cmd.keybinding && <kbd>{cmd.keybinding}</kbd>}
 *         </li>
 *       ))}
 *     </ul>
 *   );
 * }
 * ```
 */
export function usePluginCommands(
  commandAPI: CommandAPI,
  pollIntervalMs: number = 1000,
): UsePluginCommandsResult {
  const [commands, setCommands] = useState<readonly CommandInfo[]>(() => commandAPI.getCommands());

  useEffect(() => {
    // Sync on mount
    setCommands(commandAPI.getCommands());

    if (pollIntervalMs <= 0) {
      return;
    }

    const intervalId = setInterval(() => {
      setCommands(commandAPI.getCommands());
    }, pollIntervalMs);

    return () => {
      clearInterval(intervalId);
    };
  }, [commandAPI, pollIntervalMs]);

  const executeCommand = useCallback(
    async (commandId: string, ...args: unknown[]): Promise<void> => {
      await commandAPI.executeCommand(commandId, ...args);
    },
    [commandAPI],
  );

  return {
    commands,
    executeCommand,
  };
}
