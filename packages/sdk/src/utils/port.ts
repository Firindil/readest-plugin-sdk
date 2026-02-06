/**
 * @module utils/port
 * Network port utilities for the Readest Plugin SDK.
 * Provides a function to discover available TCP ports for sidecar processes.
 */

import { createServer } from 'net';

/**
 * Find an available TCP port within the specified range.
 * Tests ports sequentially from `startPort` to `endPort` (inclusive)
 * and returns the first one that is not in use.
 *
 * Uses the Node.js `net` module to attempt binding to each port.
 * A port is considered available if a TCP server can successfully
 * listen on it.
 *
 * @param startPort - The first port number to try (inclusive)
 * @param endPort - The last port number to try (inclusive)
 * @returns A promise that resolves with the first available port number
 * @throws {Error} If no available port is found in the given range
 *
 * @example
 * ```typescript
 * const port = await findAvailablePort(9100, 9200);
 * console.log(`Sidecar will use port ${port}`);
 * ```
 */
export async function findAvailablePort(startPort: number, endPort: number): Promise<number> {
  if (startPort > endPort) {
    throw new Error(
      `Invalid port range: startPort (${startPort}) must be <= endPort (${endPort})`,
    );
  }

  if (startPort < 0 || endPort > 65535) {
    throw new Error(
      `Port numbers must be between 0 and 65535, got range ${startPort}-${endPort}`,
    );
  }

  for (let port = startPort; port <= endPort; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }

  throw new Error(
    `No available port found in range ${startPort}-${endPort}`,
  );
}

/**
 * Check whether a specific TCP port is available for binding.
 *
 * @param port - The port number to test
 * @returns A promise that resolves to true if the port is available
 */
function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();

    server.once('error', () => {
      resolve(false);
    });

    server.once('listening', () => {
      server.close(() => {
        resolve(true);
      });
    });

    server.listen(port, '127.0.0.1');
  });
}
