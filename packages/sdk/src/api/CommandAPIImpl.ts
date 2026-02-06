/**
 * @module api/CommandAPIImpl
 * Host-side implementation of the {@link CommandAPI} interface.
 * Manages a global command registry that supports multiple plugins.
 */

import type { CommandAPI } from '../types/api.js';
import type { Disposable } from '../types/events.js';
import type { CommandInfo } from '../types/ui.js';

/**
 * Internal representation of a registered command, including its handler.
 */
interface CommandEntry {
  /** The command metadata */
  readonly info: CommandInfo;
  /** The handler function to execute when the command is triggered */
  readonly handler: (...args: unknown[]) => void | Promise<void>;
}

/**
 * Host-side implementation of the {@link CommandAPI} interface.
 * Maintains a global registry of commands from all plugins.
 * Supports registering, executing, and listing commands.
 *
 * @example
 * ```typescript
 * const commandAPI = new CommandAPIImpl();
 *
 * const disposable = commandAPI.registerCommand('my.cmd', () => {
 *   console.log('Command executed!');
 * });
 *
 * await commandAPI.executeCommand('my.cmd');
 * disposable.dispose();
 * ```
 */
export class CommandAPIImpl implements CommandAPI {
  /** Internal map of command ID to command entry */
  private readonly _commands: Map<string, CommandEntry> = new Map();

  /**
   * Register a handler for a command.
   * If a command with the same ID is already registered, it will be replaced.
   *
   * @param commandId - The unique command identifier
   * @param handler - The function to execute when the command is triggered
   * @returns A disposable that unregisters the command when disposed
   */
  registerCommand(
    commandId: string,
    handler: (...args: unknown[]) => void | Promise<void>,
  ): Disposable {
    const entry: CommandEntry = {
      info: {
        id: commandId,
        title: commandId,
        pluginId: '',
      },
      handler,
    };

    this._commands.set(commandId, entry);

    return {
      dispose: () => {
        // Only remove if it's still the same entry (not replaced by another registration)
        if (this._commands.get(commandId) === entry) {
          this._commands.delete(commandId);
        }
      },
    };
  }

  /**
   * Register a command with full metadata (title, pluginId, keybinding).
   * This is used by the host to register commands declared in plugin manifests.
   *
   * @param info - The full command metadata
   * @param handler - The function to execute when the command is triggered
   * @returns A disposable that unregisters the command when disposed
   */
  registerCommandWithInfo(
    info: CommandInfo,
    handler: (...args: unknown[]) => void | Promise<void>,
  ): Disposable {
    const entry: CommandEntry = {
      info,
      handler,
    };

    this._commands.set(info.id, entry);

    return {
      dispose: () => {
        if (this._commands.get(info.id) === entry) {
          this._commands.delete(info.id);
        }
      },
    };
  }

  /**
   * Execute a command by its ID.
   * Throws an error if the command is not registered.
   *
   * @param commandId - The command ID to execute
   * @param args - Arguments to pass to the command handler
   * @throws Error if the command is not registered
   */
  async executeCommand(commandId: string, ...args: unknown[]): Promise<void> {
    const entry = this._commands.get(commandId);
    if (!entry) {
      throw new Error(`Command "${commandId}" is not registered`);
    }
    await entry.handler(...args);
  }

  /**
   * Get information about all registered commands.
   *
   * @returns An array of command information objects
   */
  getCommands(): CommandInfo[] {
    return Array.from(this._commands.values()).map((entry) => entry.info);
  }
}
