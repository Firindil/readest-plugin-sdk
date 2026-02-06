/**
 * @module ui
 * UI component prop types for the Readest Plugin SDK.
 * These interfaces define the props and shapes for UI elements
 * that plugins can register with the host application.
 */

import type { Annotation, Book, ChapterSummary, TextSelection } from './data.js';
import type { PluginAPI } from './api.js';

/**
 * Defines a toolbar button that a plugin can register in the host's toolbar.
 */
export interface ToolbarButton {
  /** Unique identifier for the toolbar button */
  id: string;
  /** Icon name or path */
  icon: string;
  /** Tooltip text shown on hover */
  tooltip: string;
  /** Click handler for the button */
  onClick: () => void;
  /** Position of the button in the toolbar */
  position?: 'left' | 'right';
}

/**
 * Context data passed to context menu item conditions and handlers.
 * The available fields depend on the context in which the menu was triggered.
 */
export interface MenuContext {
  /** The current text selection, if triggered from a text selection */
  selection?: TextSelection;
  /** The chapter summary, if triggered from a chapter list */
  chapter?: ChapterSummary;
  /** The annotation, if triggered from an annotation */
  annotation?: Annotation;
  /** The book, if triggered from the book library */
  book?: Book;
}

/**
 * Defines a context menu item that a plugin can register.
 */
export interface ContextMenuItem {
  /** Unique identifier for the context menu item */
  id: string;
  /** Label text shown in the context menu */
  title: string;
  /** Context in which this menu item appears */
  context: 'text-selection' | 'chapter-list' | 'annotation' | 'book-library';
  /** Icon name or path */
  icon?: string;
  /** Condition function to determine if the menu item should be shown */
  condition?: (ctx: MenuContext) => boolean;
  /** Handler function called when the menu item is clicked */
  handler: (ctx: MenuContext) => void;
}

/**
 * Defines a status bar item that a plugin can register.
 */
export interface StatusBarItem {
  /** Unique identifier for the status bar item */
  id: string;
  /** Display text */
  text: string;
  /** Tooltip text shown on hover */
  tooltip?: string;
  /** Icon name or path */
  icon?: string;
  /** Click handler for the status bar item */
  onClick?: () => void;
  /** Position of the item in the status bar */
  position?: 'left' | 'right';
}

/**
 * Props passed to a plugin's sidebar or panel component.
 */
export interface PanelProps {
  /** The plugin API instance */
  api: PluginAPI;
  /** Whether the panel is currently visible */
  visible: boolean;
}

/**
 * Props passed to a plugin's settings page component.
 */
export interface SettingsProps {
  /** The plugin API instance */
  api: PluginAPI;
  /** Current settings values */
  settings: Record<string, unknown>;
  /** Callback to update a setting value */
  onChange: (key: string, value: unknown) => void;
}

/**
 * Props passed to a plugin's modal component.
 */
export interface ModalProps {
  /** The plugin API instance */
  api: PluginAPI;
  /** Function to close the modal */
  close: () => void;
}

/**
 * Reporter interface for tracking progress of long-running tasks.
 */
export interface ProgressReporter {
  /**
   * Report progress of a task.
   * @param progress - Progress percentage from 0 to 100
   * @param message - Optional status message describing current operation
   */
  report(progress: number, message?: string): void;
}

/**
 * Information about a registered command.
 */
export interface CommandInfo {
  /** Unique command identifier */
  id: string;
  /** Human-readable title */
  title: string;
  /** ID of the plugin that registered this command */
  pluginId: string;
  /** Keyboard shortcut, if assigned */
  keybinding?: string;
}
