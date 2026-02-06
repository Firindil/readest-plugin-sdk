/**
 * @module utils/costFormatter
 * Utility functions for formatting cost estimates for display.
 */

/**
 * Format a cost value in USD for display.
 * Shows cents for values under $1, and two decimal places otherwise.
 *
 * @param cost - The cost value in USD
 * @returns A formatted cost string (e.g., "$1.50", "$0.05", "< $0.01")
 */
export function formatCost(cost: number): string {
  if (cost < 0.01) {
    return '< $0.01';
  }
  return `$${cost.toFixed(2)}`;
}

/**
 * Format a cost breakdown into a human-readable summary string.
 *
 * @param breakdown - Record of cost category names to their values
 * @returns A formatted breakdown string (e.g., "Analysis: $0.50, Processing: $1.00")
 */
export function formatCostBreakdown(breakdown: Record<string, number>): string {
  return Object.entries(breakdown)
    .map(([key, value]) => `${capitalize(key)}: ${formatCost(value)}`)
    .join(', ');
}

/**
 * Capitalize the first letter of a string.
 *
 * @param str - The string to capitalize
 * @returns The string with its first letter capitalized
 */
function capitalize(str: string): string {
  if (str.length === 0) return str;
  const first = str[0];
  return first !== undefined ? first.toUpperCase() + str.slice(1) : str;
}
