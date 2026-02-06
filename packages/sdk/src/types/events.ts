/**
 * @module events
 * Event-related types for the Readest Plugin SDK.
 * Provides the Disposable pattern for managing event subscriptions
 * and other resources that need cleanup.
 */

/**
 * Represents a resource that can be disposed of to free up resources
 * or unsubscribe from events. Plugins receive Disposable objects
 * when registering event handlers, commands, or UI components.
 *
 * @example
 * ```typescript
 * const subscription = api.books.onBookOpen((book) => {
 *   console.log(`Opened: ${book.title}`);
 * });
 *
 * // Later, to unsubscribe:
 * subscription.dispose();
 * ```
 */
export interface Disposable {
  /** Release the resource or unsubscribe from the event */
  dispose(): void;
}

/**
 * A handler function for events emitted by the host application.
 *
 * @typeParam T - The type of data passed to the event handler
 */
export type EventHandler<T> = (data: T) => void;

/**
 * A handler function for events that carry no data.
 */
export type VoidEventHandler = () => void;
