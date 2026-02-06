/**
 * @module api/SidecarAPIImpl
 * Host-side implementation of the {@link SidecarAPI} interface.
 * Manages the lifecycle of a sidecar (backend) process for a plugin,
 * including spawning, health checking, and graceful shutdown.
 */

import type { SidecarAPI } from '../types/api.js';
import type { ManifestSidecar } from '../types/manifest.js';
import type { Disposable } from '../types/events.js';
import { findAvailablePort } from '../utils/port.js';

/**
 * Abstraction over process spawning.
 * Allows different implementations for Node.js child_process, Tauri shell, or testing.
 */
export interface ProcessSpawner {
  /**
   * Spawn a child process.
   * @param command - The command to execute
   * @param args - Arguments to pass to the command
   * @returns A handle to the spawned process
   */
  spawn(command: string, args: string[]): SpawnedProcess;
}

/**
 * Handle to a spawned child process.
 * Provides PID, kill, event handlers, and stdio streams.
 */
export interface SpawnedProcess {
  /** The process ID, or undefined if the process failed to start */
  readonly pid: number | undefined;
  /**
   * Send a signal to the process.
   * @param signal - The signal to send (e.g., 'SIGTERM')
   * @returns True if the signal was sent successfully
   */
  kill(signal?: string): boolean;
  /**
   * Register an event handler on the process.
   * @param event - The event name
   * @param handler - The event handler
   */
  on(event: 'exit', handler: (code: number | null) => void): void;
  on(event: 'error', handler: (error: Error) => void): void;
  /** Standard output stream, or null if not available */
  stdout: { on(event: 'data', handler: (data: Buffer) => void): void } | null;
  /** Standard error stream, or null if not available */
  stderr: { on(event: 'data', handler: (data: Buffer) => void): void } | null;
}

/**
 * Configuration for the SidecarAPIImpl.
 */
export interface SidecarConfig {
  /** The sidecar definition from the plugin manifest */
  readonly sidecar: ManifestSidecar;
  /** The process spawner implementation */
  readonly spawner: ProcessSpawner;
  /** Start of port range to search (default: 9100) */
  readonly portRangeStart?: number;
  /** End of port range to search (default: 9200) */
  readonly portRangeEnd?: number;
  /** Custom fetch implementation for health checking (for testing) */
  readonly fetchImpl?: typeof globalThis.fetch;
}

/** Default start of port range */
const DEFAULT_PORT_START = 9100;
/** Default end of port range */
const DEFAULT_PORT_END = 9200;
/** Default health check timeout in milliseconds */
const DEFAULT_HEALTH_TIMEOUT = 10000;
/** Interval between health check polls in milliseconds */
const HEALTH_POLL_INTERVAL = 200;

/**
 * Host-side implementation of the {@link SidecarAPI} interface.
 * Manages the full lifecycle of a sidecar backend process:
 * port assignment, spawning, health checking, communication, and shutdown.
 *
 * @example
 * ```typescript
 * const config: SidecarConfig = {
 *   sidecar: manifest.sidecar,
 *   spawner: { spawn: (cmd, args) => child_process.spawn(cmd, args) },
 * };
 *
 * const sidecarAPI = new SidecarAPIImpl(config);
 * await sidecarAPI.start();
 * const response = await sidecarAPI.fetch('/api/health');
 * await sidecarAPI.stop();
 * ```
 */
export class SidecarAPIImpl implements SidecarAPI {
  /** The sidecar configuration from the manifest */
  private readonly _sidecar: ManifestSidecar;

  /** The process spawner */
  private readonly _spawner: ProcessSpawner;

  /** Port range start */
  private readonly _portRangeStart: number;

  /** Port range end */
  private readonly _portRangeEnd: number;

  /** Custom fetch implementation */
  private readonly _fetchImpl: typeof globalThis.fetch;

  /** The assigned port number (0 until start() is called) */
  private _port = 0;

  /** The current process handle */
  private _process: SpawnedProcess | null = null;

  /** Whether the sidecar is currently running */
  private _running = false;

  /** Event handlers for sidecar start */
  private readonly _startHandlers: Set<() => void> = new Set();

  /** Event handlers for sidecar stop */
  private readonly _stopHandlers: Set<(code: number | null) => void> = new Set();

  /** Event handlers for sidecar errors */
  private readonly _errorHandlers: Set<(error: Error) => void> = new Set();

  /** Event handlers for stdout output */
  private readonly _stdoutHandlers: Set<(data: string) => void> = new Set();

  /** Event handlers for stderr output */
  private readonly _stderrHandlers: Set<(data: string) => void> = new Set();

  /**
   * Create a new SidecarAPIImpl.
   *
   * @param config - The sidecar configuration
   */
  constructor(config: SidecarConfig) {
    this._sidecar = config.sidecar;
    this._spawner = config.spawner;
    this._portRangeStart = config.portRangeStart ?? DEFAULT_PORT_START;
    this._portRangeEnd = config.portRangeEnd ?? DEFAULT_PORT_END;
    this._fetchImpl = config.fetchImpl ?? globalThis.fetch;
  }

  /**
   * Start the sidecar process.
   * Finds an available port, spawns the process, and waits for the health check.
   *
   * @throws Error if the sidecar is already running
   * @throws Error if no available port is found
   * @throws Error if the health check times out
   */
  async start(): Promise<void> {
    if (this._running) {
      throw new Error('Sidecar is already running');
    }

    // Find an available port
    this._port = await findAvailablePort(this._portRangeStart, this._portRangeEnd);

    // Prepare args with port substitution
    const args = (this._sidecar.args ?? []).map((arg) =>
      arg.replace('${port}', String(this._port)),
    );

    // Spawn the process
    const process = this._spawner.spawn(this._sidecar.command, args);
    this._process = process;

    // Wire up stdout
    if (process.stdout) {
      process.stdout.on('data', (data: Buffer) => {
        const text = data.toString();
        for (const handler of this._stdoutHandlers) {
          try {
            handler(text);
          } catch (error) {
            console.error('Error in sidecar stdout handler:', error);
          }
        }
      });
    }

    // Wire up stderr
    if (process.stderr) {
      process.stderr.on('data', (data: Buffer) => {
        const text = data.toString();
        for (const handler of this._stderrHandlers) {
          try {
            handler(text);
          } catch (error) {
            console.error('Error in sidecar stderr handler:', error);
          }
        }
      });
    }

    // Wire up error event
    process.on('error', (error: Error) => {
      for (const handler of this._errorHandlers) {
        try {
          handler(error);
        } catch (err) {
          console.error('Error in sidecar error handler:', err);
        }
      }
    });

    // Wire up exit event
    process.on('exit', (code: number | null) => {
      this._running = false;
      this._process = null;
      for (const handler of this._stopHandlers) {
        try {
          handler(code);
        } catch (error) {
          console.error('Error in sidecar stop handler:', error);
        }
      }
    });

    // Wait for health check
    if (this._sidecar.healthCheck) {
      await this._waitForHealth();
    }

    this._running = true;

    // Notify start handlers
    for (const handler of this._startHandlers) {
      try {
        handler();
      } catch (error) {
        console.error('Error in sidecar start handler:', error);
      }
    }
  }

  /**
   * Stop the sidecar process gracefully.
   * Sends SIGTERM to the process.
   *
   * @throws Error if the sidecar is not running
   */
  async stop(): Promise<void> {
    if (!this._running || !this._process) {
      throw new Error('Sidecar is not running');
    }

    this._process.kill('SIGTERM');
    this._running = false;
    this._process = null;
  }

  /**
   * Restart the sidecar process.
   * Stops the current process (if running) and starts a new one.
   */
  async restart(): Promise<void> {
    if (this._running) {
      await this.stop();
    }
    await this.start();
  }

  /**
   * Check if the sidecar process is currently running.
   * @returns True if the process is running
   */
  async isRunning(): Promise<boolean> {
    return this._running;
  }

  /**
   * Get the port number assigned to the sidecar process.
   * @returns The assigned port number (0 if not yet started)
   */
  getPort(): number {
    return this._port;
  }

  /**
   * Get the base URL for the sidecar HTTP server.
   * @returns The base URL string
   */
  getBaseUrl(): string {
    return `http://localhost:${this._port}`;
  }

  /**
   * Make an HTTP request to the sidecar server.
   * Automatically prepends the base URL to the path.
   *
   * @param path - Request path (e.g., "/api/health")
   * @param options - Standard fetch options
   * @returns The fetch Response
   * @throws Error if the sidecar is not running
   */
  async fetch(path: string, options?: RequestInit): Promise<Response> {
    if (!this._running) {
      throw new Error('Sidecar is not running');
    }

    const url = `${this.getBaseUrl()}${path}`;
    return this._fetchImpl(url, options);
  }

  /**
   * Register a handler for when the sidecar process starts.
   * @param handler - Callback
   * @returns A disposable to unsubscribe
   */
  onStart(handler: () => void): Disposable {
    this._startHandlers.add(handler);
    return {
      dispose: () => {
        this._startHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for when the sidecar process stops.
   * @param handler - Callback receiving the exit code
   * @returns A disposable to unsubscribe
   */
  onStop(handler: (code: number | null) => void): Disposable {
    this._stopHandlers.add(handler);
    return {
      dispose: () => {
        this._stopHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for sidecar errors.
   * @param handler - Callback receiving the error
   * @returns A disposable to unsubscribe
   */
  onError(handler: (error: Error) => void): Disposable {
    this._errorHandlers.add(handler);
    return {
      dispose: () => {
        this._errorHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for sidecar stdout output.
   * @param handler - Callback receiving the output data
   * @returns A disposable to unsubscribe
   */
  onStdout(handler: (data: string) => void): Disposable {
    this._stdoutHandlers.add(handler);
    return {
      dispose: () => {
        this._stdoutHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for sidecar stderr output.
   * @param handler - Callback receiving the error output data
   * @returns A disposable to unsubscribe
   */
  onStderr(handler: (data: string) => void): Disposable {
    this._stderrHandlers.add(handler);
    return {
      dispose: () => {
        this._stderrHandlers.delete(handler);
      },
    };
  }

  /**
   * Poll the health check endpoint until it responds or the timeout is reached.
   *
   * @throws Error if the health check times out
   */
  private async _waitForHealth(): Promise<void> {
    const timeout = this._sidecar.healthTimeout ?? DEFAULT_HEALTH_TIMEOUT;
    const healthPath = this._sidecar.healthCheck;
    if (!healthPath) {
      return;
    }

    const url = `${this.getBaseUrl()}${healthPath}`;
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
      try {
        const response = await this._fetchImpl(url);
        if (response.ok) {
          return;
        }
      } catch {
        // Health check not ready yet, will retry
      }

      await new Promise((resolve) => setTimeout(resolve, HEALTH_POLL_INTERVAL));
    }

    throw new Error(
      `Sidecar health check at ${url} timed out after ${timeout}ms`,
    );
  }
}
