/**
 * @module utils/disposable
 * Provides a collection class for managing multiple {@link Disposable} resources.
 * Used internally by the SDK to track and clean up event subscriptions,
 * command registrations, and UI components when a plugin is unloaded.
 */

import type { Disposable } from '../types/events.js';

/**
 * A collection that manages multiple {@link Disposable} resources.
 * When the collection is disposed, all contained disposables are
 * disposed in reverse order (LIFO). The collection itself implements
 * {@link Disposable}, so it can be nested inside other collections.
 *
 * @example
 * ```typescript
 * const disposables = new DisposableCollection();
 *
 * disposables.add(api.books.onBookOpen((book) => { ... }));
 * disposables.add(api.commands.registerCommand('my.cmd', handler));
 *
 * // Later, clean up everything at once:
 * disposables.dispose();
 * ```
 */
export class DisposableCollection implements Disposable {
  /** Internal set of tracked disposables */
  private readonly _disposables: Set<Disposable> = new Set();

  /** Whether this collection has already been disposed */
  private _isDisposed = false;

  /**
   * Whether this collection has been disposed.
   * Once disposed, no new disposables can be added.
   */
  get isDisposed(): boolean {
    return this._isDisposed;
  }

  /**
   * The number of disposables currently in the collection.
   */
  get size(): number {
    return this._disposables.size;
  }

  /**
   * Add a disposable to the collection.
   * If the collection has already been disposed, the added disposable
   * is immediately disposed and not stored.
   *
   * @param disposable - The disposable resource to track
   * @returns The same disposable, for convenience
   */
  add<T extends Disposable>(disposable: T): T {
    if (this._isDisposed) {
      disposable.dispose();
      return disposable;
    }
    this._disposables.add(disposable);
    return disposable;
  }

  /**
   * Check whether a disposable is currently in the collection.
   *
   * @param disposable - The disposable to check for
   * @returns True if the disposable is in the collection
   */
  has(disposable: Disposable): boolean {
    return this._disposables.has(disposable);
  }

  /**
   * Remove a disposable from the collection without disposing it.
   * This is useful when a resource has already been cleaned up
   * independently and should no longer be tracked.
   *
   * @param disposable - The disposable to remove
   * @returns True if the disposable was found and removed
   */
  remove(disposable: Disposable): boolean {
    return this._disposables.delete(disposable);
  }

  /**
   * Dispose all contained disposables in reverse insertion order (LIFO)
   * and clear the collection. Calling dispose() multiple times is safe;
   * subsequent calls are no-ops.
   *
   * Any errors thrown by individual disposables are caught and logged
   * to prevent one failing disposable from blocking cleanup of others.
   */
  dispose(): void {
    if (this._isDisposed) {
      return;
    }
    this._isDisposed = true;

    // Dispose in reverse order (LIFO)
    const items = Array.from(this._disposables).reverse();
    this._disposables.clear();

    for (const disposable of items) {
      try {
        disposable.dispose();
      } catch (error) {
        // Log but don't throw — ensure all disposables get a chance to clean up
        console.error('Error disposing resource:', error);
      }
    }
  }
}
