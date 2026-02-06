/**
 * @module api/UIAPIImpl
 * Host-side implementation of the {@link UIAPI} interface.
 * Manages UI component registrations and delegates display operations to a UIHost.
 */

import type { ComponentType } from 'react';
import type { UIAPI } from '../types/api.js';
import type { Disposable } from '../types/events.js';
import type {
  ToolbarButton,
  ContextMenuItem,
  StatusBarItem,
  PanelProps,
  SettingsProps,
  ModalProps,
  ProgressReporter,
} from '../types/ui.js';

/**
 * Abstraction over the host application's UI capabilities.
 * The host implements this interface to handle notifications, modals,
 * progress dialogs, and confirmations.
 */
export interface UIHost {
  /** Show a notification to the user */
  showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void;
  /** Show a progress dialog for a long-running task */
  showProgress(title: string, task: (progress: ProgressReporter) => Promise<void>): Promise<void>;
  /** Show a modal dialog with a custom component */
  showModal(component: ComponentType<ModalProps>): Promise<void>;
  /** Show a confirmation dialog */
  showConfirm(title: string, message: string): Promise<boolean>;
}

/**
 * Internal representation of a registered panel.
 */
export interface RegisteredPanel {
  /** The panel ID */
  readonly panelId: string;
  /** The React component for this panel */
  readonly component: ComponentType<PanelProps>;
  /** Whether the panel is currently visible */
  visible: boolean;
}

/**
 * Host-side implementation of the {@link UIAPI} interface.
 * Manages registration of panels, toolbar buttons, context menu items,
 * settings pages, and status bar items. Delegates display operations
 * (notifications, modals, progress, confirmations) to the injected UIHost.
 *
 * @example
 * ```typescript
 * const uiHost: UIHost = {
 *   showNotification: (msg, type) => alert(msg),
 *   showProgress: async (title, task) => { ... },
 *   showModal: async (component) => { ... },
 *   showConfirm: async (title, msg) => confirm(msg),
 * };
 *
 * const uiAPI = new UIAPIImpl(uiHost);
 * uiAPI.registerPanel('my.panel', MyPanelComponent);
 * uiAPI.showNotification('Plugin loaded!', 'success');
 * ```
 */
export class UIAPIImpl implements UIAPI {
  /** The injected UI host for display operations */
  private readonly _host: UIHost;

  /** Registered panels: panelId -> RegisteredPanel */
  private readonly _panels: Map<string, RegisteredPanel> = new Map();

  /** Registered toolbar buttons: buttonId -> ToolbarButton */
  private readonly _toolbarButtons: Map<string, ToolbarButton> = new Map();

  /** Registered context menu items: itemId -> ContextMenuItem */
  private readonly _contextMenuItems: Map<string, ContextMenuItem> = new Map();

  /** Registered settings pages (one per plugin typically) */
  private readonly _settingsPages: Set<ComponentType<SettingsProps>> = new Set();

  /** Registered status bar items: itemId -> StatusBarItem */
  private readonly _statusBarItems: Map<string, StatusBarItem> = new Map();

  /**
   * Create a new UIAPIImpl with the given UI host.
   *
   * @param host - The UI host implementation for display operations
   */
  constructor(host: UIHost) {
    this._host = host;
  }

  // --- Panel Registration ---

  /**
   * Register a React component as a sidebar/panel.
   * @param panelId - Panel ID matching one declared in plugin.json
   * @param component - React component to render
   * @returns A disposable to unregister the panel
   */
  registerPanel(panelId: string, component: ComponentType<PanelProps>): Disposable {
    const panel: RegisteredPanel = { panelId, component, visible: false };
    this._panels.set(panelId, panel);

    return {
      dispose: () => {
        this._panels.delete(panelId);
      },
    };
  }

  /**
   * Show a registered panel.
   * @param panelId - The panel ID to show
   */
  showPanel(panelId: string): void {
    const panel = this._panels.get(panelId);
    if (panel) {
      panel.visible = true;
    }
  }

  /**
   * Hide a registered panel.
   * @param panelId - The panel ID to hide
   */
  hidePanel(panelId: string): void {
    const panel = this._panels.get(panelId);
    if (panel) {
      panel.visible = false;
    }
  }

  // --- Toolbar Registration ---

  /**
   * Register a button in the host's toolbar.
   * @param button - Toolbar button configuration
   * @returns A disposable to unregister the button
   */
  registerToolbarButton(button: ToolbarButton): Disposable {
    this._toolbarButtons.set(button.id, button);

    return {
      dispose: () => {
        this._toolbarButtons.delete(button.id);
      },
    };
  }

  // --- Context Menu Registration ---

  /**
   * Register a context menu item.
   * @param item - Context menu item configuration
   * @returns A disposable to unregister the menu item
   */
  registerContextMenuItem(item: ContextMenuItem): Disposable {
    this._contextMenuItems.set(item.id, item);

    return {
      dispose: () => {
        this._contextMenuItems.delete(item.id);
      },
    };
  }

  // --- Settings Page Registration ---

  /**
   * Register a settings page component for this plugin.
   * @param component - React component to render as the settings page
   * @returns A disposable to unregister the settings page
   */
  registerSettingsPage(component: ComponentType<SettingsProps>): Disposable {
    this._settingsPages.add(component);

    return {
      dispose: () => {
        this._settingsPages.delete(component);
      },
    };
  }

  // --- Status Bar Registration ---

  /**
   * Register an item in the host's status bar.
   * @param item - Status bar item configuration
   * @returns A disposable to unregister the item
   */
  registerStatusBarItem(item: StatusBarItem): Disposable {
    this._statusBarItems.set(item.id, item);

    return {
      dispose: () => {
        this._statusBarItems.delete(item.id);
      },
    };
  }

  /**
   * Update properties of an existing status bar item.
   * @param itemId - The status bar item ID
   * @param updates - Partial update to apply
   */
  updateStatusBarItem(itemId: string, updates: Partial<StatusBarItem>): void {
    const existing = this._statusBarItems.get(itemId);
    if (existing) {
      this._statusBarItems.set(itemId, { ...existing, ...updates });
    }
  }

  // --- Display Operations (delegated to host) ---

  /**
   * Show a notification to the user.
   * @param message - The notification message
   * @param type - Notification severity level
   */
  showNotification(message: string, type?: 'info' | 'success' | 'warning' | 'error'): void {
    this._host.showNotification(message, type);
  }

  /**
   * Show a progress dialog for a long-running task.
   * @param title - Title of the progress dialog
   * @param task - Async function receiving a progress reporter
   */
  showProgress(title: string, task: (progress: ProgressReporter) => Promise<void>): Promise<void> {
    return this._host.showProgress(title, task);
  }

  /**
   * Show a modal dialog with a custom React component.
   * @param component - React component to render in the modal
   */
  showModal(component: ComponentType<ModalProps>): Promise<void> {
    return this._host.showModal(component);
  }

  /**
   * Show a confirmation dialog.
   * @param title - Dialog title
   * @param message - Dialog message
   * @returns True if the user confirmed
   */
  showConfirm(title: string, message: string): Promise<boolean> {
    return this._host.showConfirm(title, message);
  }

  // --- Getters for host to query registered items ---

  /**
   * Get all registered panels.
   * @returns Array of registered panels
   */
  getPanels(): RegisteredPanel[] {
    return Array.from(this._panels.values());
  }

  /**
   * Get a specific registered panel.
   * @param panelId - The panel ID
   * @returns The registered panel or undefined
   */
  getPanel(panelId: string): RegisteredPanel | undefined {
    return this._panels.get(panelId);
  }

  /**
   * Get all registered toolbar buttons.
   * @returns Array of toolbar buttons
   */
  getToolbarButtons(): ToolbarButton[] {
    return Array.from(this._toolbarButtons.values());
  }

  /**
   * Get all registered context menu items.
   * @returns Array of context menu items
   */
  getContextMenuItems(): ContextMenuItem[] {
    return Array.from(this._contextMenuItems.values());
  }

  /**
   * Get all registered settings page components.
   * @returns Array of settings page components
   */
  getSettingsPages(): ComponentType<SettingsProps>[] {
    return Array.from(this._settingsPages);
  }

  /**
   * Get all registered status bar items.
   * @returns Array of status bar items
   */
  getStatusBarItems(): StatusBarItem[] {
    return Array.from(this._statusBarItems.values());
  }

  /**
   * Get a specific status bar item.
   * @param itemId - The status bar item ID
   * @returns The status bar item or undefined
   */
  getStatusBarItem(itemId: string): StatusBarItem | undefined {
    return this._statusBarItems.get(itemId);
  }
}
