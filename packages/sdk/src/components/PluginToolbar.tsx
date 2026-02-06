/**
 * @module components/PluginToolbar
 * Renders toolbar buttons registered by plugins.
 * Queries the UIAPIImpl for all registered toolbar buttons and
 * renders them, optionally filtered by position.
 */

import React, { createElement } from 'react';
import type { UIAPIImpl } from '../api/UIAPIImpl.js';

/**
 * Props for the {@link PluginToolbar} component.
 */
export interface PluginToolbarProps {
  /** The UIAPIImpl instance used to look up registered toolbar buttons */
  uiApi: UIAPIImpl;
  /** Optional position filter. Only buttons matching this position are rendered. */
  position?: 'left' | 'right';
}

/**
 * Renders plugin toolbar buttons.
 *
 * Retrieves all registered toolbar buttons from the UIAPIImpl and renders
 * each one as a button element. If a `position` prop is specified, only
 * buttons matching that position are included. Buttons with no explicit
 * position are shown when no filter is applied or when filtering for 'left'.
 *
 * Each button displays its icon and tooltip, and calls its onClick handler
 * when activated.
 *
 * @param props - The component props
 * @returns The rendered toolbar buttons container
 *
 * @example
 * ```tsx
 * <PluginToolbar uiApi={uiApiImpl} position="left" />
 * ```
 */
export function PluginToolbar({ uiApi, position }: PluginToolbarProps): React.JSX.Element {
  const allButtons = uiApi.getToolbarButtons();

  const filteredButtons = position
    ? allButtons.filter((button) => (button.position ?? 'left') === position)
    : allButtons;

  return createElement(
    'div',
    {
      className: 'readest-plugin-toolbar',
      style: { display: 'flex', alignItems: 'center', gap: '4px' },
    },
    ...filteredButtons.map((button) =>
      createElement(
        'button',
        {
          key: button.id,
          className: 'readest-plugin-toolbar-button',
          title: button.tooltip,
          onClick: button.onClick,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px 8px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            borderRadius: '4px',
          },
        },
        createElement('span', { className: `readest-icon readest-icon-${button.icon}` }, button.icon),
      ),
    ),
  );
}
