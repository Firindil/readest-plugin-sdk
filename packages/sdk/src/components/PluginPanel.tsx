/**
 * @module components/PluginPanel
 * Renders a plugin's registered sidebar panel.
 * Looks up the panel component from the UIAPIImpl registry and renders it
 * with the appropriate props, including an error boundary for safety.
 */

import React, { Component, createElement } from 'react';
import type { ComponentType, ErrorInfo, PropsWithChildren, ReactNode } from 'react';
import type { PluginAPI } from '../types/api.js';
import type { PanelProps } from '../types/ui.js';
import type { UIAPIImpl } from '../api/UIAPIImpl.js';

/**
 * Props for the {@link PluginPanelErrorBoundary} component.
 */
interface ErrorBoundaryBaseProps {
  /** The panel ID, used for error reporting */
  panelId: string;
}

/** Full props including children provided by React */
type ErrorBoundaryProps = PropsWithChildren<ErrorBoundaryBaseProps>;

/**
 * State for the {@link PluginPanelErrorBoundary} component.
 */
interface ErrorBoundaryState {
  /** Whether an error has been caught */
  hasError: boolean;
  /** The caught error, if any */
  error: Error | null;
}

/**
 * Error boundary that catches rendering errors in plugin panels.
 * Displays a fallback UI with the error message instead of crashing
 * the entire host application.
 */
class PluginPanelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(
      `Error rendering plugin panel "${this.props.panelId}":`,
      error,
      errorInfo,
    );
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return createElement(
        'div',
        {
          style: {
            padding: '16px',
            color: '#dc2626',
            backgroundColor: '#fef2f2',
            borderRadius: '4px',
            fontSize: '14px',
          },
        },
        createElement(
          'strong',
          null,
          `Plugin panel "${this.props.panelId}" encountered an error:`,
        ),
        createElement(
          'pre',
          {
            style: {
              marginTop: '8px',
              fontSize: '12px',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            },
          },
          this.state.error?.message ?? 'Unknown error',
        ),
      );
    }
    return this.props.children;
  }
}

/**
 * Props for the {@link PluginPanel} component.
 */
export interface PluginPanelProps {
  /** The ID of the panel to render */
  panelId: string;
  /** The PluginAPI instance to pass to the panel component */
  api: PluginAPI;
  /** The UIAPIImpl instance used to look up registered panels */
  uiApi: UIAPIImpl;
}

/**
 * Renders a plugin's registered sidebar panel.
 *
 * Looks up the panel by ID in the UIAPIImpl registry, then renders the
 * registered React component with {@link PanelProps}. Wraps the rendered
 * panel in an error boundary to prevent plugin errors from crashing the host.
 *
 * Returns `null` if no panel is registered for the given ID.
 *
 * @param props - The component props
 * @returns The rendered panel, or null if not found
 *
 * @example
 * ```tsx
 * <PluginPanel panelId="booksmith.main" api={pluginApi} uiApi={uiApiImpl} />
 * ```
 */
export function PluginPanel({ panelId, api, uiApi }: PluginPanelProps): React.JSX.Element | null {
  const registeredPanel = uiApi.getPanel(panelId);

  if (!registeredPanel) {
    return null;
  }

  const PanelComponent: ComponentType<PanelProps> = registeredPanel.component;

  return createElement(
    PluginPanelErrorBoundary,
    { panelId },
    createElement(PanelComponent, {
      api,
      visible: registeredPanel.visible,
    }),
  );
}
