/**
 * @module components/PluginContextMenu
 * Renders context menu items registered by plugins.
 * Filters items based on the current context type and evaluates
 * optional condition functions to determine visibility.
 */

import React, { createElement } from 'react';
import type { MenuContext, ContextMenuItem } from '../types/ui.js';
import type { UIAPIImpl } from '../api/UIAPIImpl.js';

/**
 * Props for the {@link PluginContextMenu} component.
 */
export interface PluginContextMenuProps {
  /** The UIAPIImpl instance used to look up registered context menu items */
  uiApi: UIAPIImpl;
  /** The context type to filter items by */
  contextType: ContextMenuItem['context'];
  /** The current menu context data passed to condition functions and handlers */
  context: MenuContext;
  /** Callback invoked when a context menu item is clicked, after calling the item's handler */
  onItemClick?: (item: ContextMenuItem) => void;
}

/**
 * Renders plugin context menu items matching the current context.
 *
 * Retrieves all registered context menu items from the UIAPIImpl, filters them
 * by the specified context type, evaluates each item's optional `condition`
 * function with the provided context data, and renders only the items that
 * pass all checks.
 *
 * When an item is clicked, its `handler` is called with the context data,
 * followed by the optional `onItemClick` callback.
 *
 * @param props - The component props
 * @returns The rendered context menu items container
 *
 * @example
 * ```tsx
 * <PluginContextMenu
 *   uiApi={uiApiImpl}
 *   contextType="text-selection"
 *   context={{ selection: currentSelection }}
 *   onItemClick={(item) => closeMenu()}
 * />
 * ```
 */
export function PluginContextMenu({
  uiApi,
  contextType,
  context,
  onItemClick,
}: PluginContextMenuProps): React.JSX.Element {
  const allItems = uiApi.getContextMenuItems();

  const filteredItems = allItems.filter((item) => {
    if (item.context !== contextType) {
      return false;
    }
    if (item.condition && !item.condition(context)) {
      return false;
    }
    return true;
  });

  return createElement(
    'div',
    {
      className: 'readest-plugin-context-menu',
      style: { display: 'flex', flexDirection: 'column' as const },
    },
    ...filteredItems.map((item) =>
      createElement(
        'button',
        {
          key: item.id,
          className: 'readest-plugin-context-menu-item',
          onClick: () => {
            item.handler(context);
            onItemClick?.(item);
          },
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            textAlign: 'left' as const,
            width: '100%',
            fontSize: '14px',
          },
        },
        item.icon
          ? createElement(
              'span',
              { className: `readest-icon readest-icon-${item.icon}` },
              item.icon,
            )
          : null,
        createElement('span', null, item.title),
      ),
    ),
  );
}
