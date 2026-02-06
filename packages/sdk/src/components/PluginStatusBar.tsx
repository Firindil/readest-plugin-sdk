/**
 * @module components/PluginStatusBar
 * Renders status bar items registered by plugins.
 * Queries the UIAPIImpl for all registered status bar items
 * and renders them, optionally filtered by position.
 */

import React, { createElement } from 'react';
import type { UIAPIImpl } from '../api/UIAPIImpl.js';

/**
 * Props for the {@link PluginStatusBar} component.
 */
export interface PluginStatusBarProps {
  /** The UIAPIImpl instance used to look up registered status bar items */
  uiApi: UIAPIImpl;
  /** Optional position filter. Only items matching this position are rendered. */
  position?: 'left' | 'right';
}

/**
 * Renders plugin status bar items.
 *
 * Retrieves all registered status bar items from the UIAPIImpl and renders
 * each one as a clickable (or static) element. If a `position` prop is
 * specified, only items matching that position are included. Items with
 * no explicit position are shown when no filter is applied or when
 * filtering for 'left'.
 *
 * Each item displays its icon (if present), text, and tooltip. Items with
 * an onClick handler are rendered as interactive elements.
 *
 * @param props - The component props
 * @returns The rendered status bar items container
 *
 * @example
 * ```tsx
 * <PluginStatusBar uiApi={uiApiImpl} position="right" />
 * ```
 */
export function PluginStatusBar({ uiApi, position }: PluginStatusBarProps): React.JSX.Element {
  const allItems = uiApi.getStatusBarItems();

  const filteredItems = position
    ? allItems.filter((item) => (item.position ?? 'left') === position)
    : allItems;

  return createElement(
    'div',
    {
      className: 'readest-plugin-status-bar',
      style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' },
    },
    ...filteredItems.map((item) =>
      createElement(
        'span',
        {
          key: item.id,
          className: 'readest-plugin-status-bar-item',
          title: item.tooltip,
          onClick: item.onClick,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 6px',
            cursor: item.onClick ? 'pointer' : 'default',
            borderRadius: '2px',
          },
        },
        item.icon
          ? createElement(
              'span',
              { className: `readest-icon readest-icon-${item.icon}` },
              item.icon,
            )
          : null,
        createElement('span', null, item.text),
      ),
    ),
  );
}
