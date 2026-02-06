/**
 * @module components/ProgressOverlay
 * A progress indicator overlay component.
 * Displays a centered modal overlay with a progress bar,
 * percentage, title, and optional message.
 */

import React, { createElement } from 'react';

/**
 * Props for the {@link ProgressOverlay} component.
 */
export interface ProgressOverlayProps {
  /** Title displayed above the progress bar */
  title: string;
  /** Current progress percentage (0 to 100) */
  progress: number;
  /** Optional status message displayed below the progress bar */
  message?: string;
  /** Whether the overlay is visible */
  visible: boolean;
}

/**
 * Progress indicator overlay component.
 *
 * Renders a centered modal overlay with a progress bar showing the
 * current percentage, a title, and an optional descriptive message.
 * The overlay covers the entire viewport with a semi-transparent
 * backdrop when visible. Returns `null` when not visible.
 *
 * The progress value is clamped between 0 and 100.
 *
 * @param props - The component props
 * @returns The rendered overlay, or null if not visible
 *
 * @example
 * ```tsx
 * <ProgressOverlay
 *   title="Processing chapters..."
 *   progress={45}
 *   message="Cleaning chapter 9 of 20"
 *   visible={isProcessing}
 * />
 * ```
 */
export function ProgressOverlay({
  title,
  progress,
  message,
  visible,
}: ProgressOverlayProps): React.JSX.Element | null {
  if (!visible) {
    return null;
  }

  const clampedProgress = Math.max(0, Math.min(100, progress));

  return createElement(
    'div',
    {
      className: 'readest-progress-overlay',
      style: {
        position: 'fixed' as const,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        zIndex: 9999,
      },
    },
    createElement(
      'div',
      {
        className: 'readest-progress-overlay-content',
        style: {
          backgroundColor: '#fff',
          borderRadius: '8px',
          padding: '24px 32px',
          minWidth: '320px',
          maxWidth: '480px',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.15)',
        },
      },
      // Title
      createElement(
        'div',
        {
          style: {
            fontSize: '16px',
            fontWeight: 600,
            marginBottom: '16px',
            color: '#111827',
          },
        },
        title,
      ),
      // Progress bar container
      createElement(
        'div',
        {
          className: 'readest-progress-bar-container',
          style: {
            width: '100%',
            height: '8px',
            backgroundColor: '#e5e7eb',
            borderRadius: '4px',
            overflow: 'hidden',
            marginBottom: '8px',
          },
        },
        // Progress bar fill
        createElement('div', {
          className: 'readest-progress-bar-fill',
          style: {
            width: `${clampedProgress}%`,
            height: '100%',
            backgroundColor: '#2563eb',
            borderRadius: '4px',
            transition: 'width 0.3s ease',
          },
        }),
      ),
      // Percentage and message
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '13px',
            color: '#6b7280',
          },
        },
        createElement('span', null, message ?? ''),
        createElement('span', null, `${Math.round(clampedProgress)}%`),
      ),
    ),
  );
}
