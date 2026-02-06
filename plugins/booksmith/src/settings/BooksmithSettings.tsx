/**
 * @module settings/BooksmithSettings
 * Settings page component for the Booksmith plugin.
 * Provides configuration for API key, model selection, parallel workers,
 * and content filter profile.
 */

import React, { useCallback } from 'react';
import type { SettingsProps } from '@readest/plugin-sdk';

/** Available LLM models for the model selector */
const AVAILABLE_MODELS = [
  { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
  { value: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5' },
  { value: 'claude-opus-4-6', label: 'Claude Opus 4.6' },
] as const;

/** Available filter profiles */
const FILTER_PROFILES = [
  { value: 'strict', label: 'Strict' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'none', label: 'None (disabled)' },
] as const;

/**
 * Settings page component for Booksmith.
 * Renders configuration controls for the API key, model, parallel workers,
 * and content filter profile.
 *
 * @param props - Settings props including current settings values and onChange callback
 */
export const BooksmithSettings: React.FC<SettingsProps> = ({ settings, onChange }) => {
  const apiKey = (settings['apiKey'] as string | undefined) ?? '';
  const defaultModel = (settings['defaultModel'] as string | undefined) ?? 'claude-sonnet-4-5-20250929';
  const parallelWorkers = (settings['parallelWorkers'] as number | undefined) ?? 4;
  const filterProfile = (settings['filterProfile'] as string | undefined) ?? 'none';

  const handleApiKeyChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange('apiKey', e.target.value);
    },
    [onChange]
  );

  const handleModelChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onChange('defaultModel', e.target.value);
    },
    [onChange]
  );

  const handleWorkersChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10);
      if (!isNaN(value) && value >= 1 && value <= 16) {
        onChange('parallelWorkers', value);
      }
    },
    [onChange]
  );

  const handleFilterChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onChange('filterProfile', e.target.value);
    },
    [onChange]
  );

  return (
    <div className="booksmith-settings">
      <h3>Booksmith Settings</h3>

      <div className="booksmith-setting-group">
        <label htmlFor="booksmith-api-key">
          Anthropic API Key
          <span className="booksmith-setting-description">
            Your API key for Claude. This value is stored securely.
          </span>
        </label>
        <input
          id="booksmith-api-key"
          type="password"
          value={apiKey}
          onChange={handleApiKeyChange}
          placeholder="sk-ant-..."
          className="booksmith-setting-input"
          autoComplete="off"
        />
      </div>

      <div className="booksmith-setting-group">
        <label htmlFor="booksmith-model">
          Default Model
          <span className="booksmith-setting-description">
            The LLM model used for analysis and cleaning.
          </span>
        </label>
        <select
          id="booksmith-model"
          value={defaultModel}
          onChange={handleModelChange}
          className="booksmith-setting-select"
        >
          {AVAILABLE_MODELS.map((model) => (
            <option key={model.value} value={model.value}>
              {model.label}
            </option>
          ))}
        </select>
      </div>

      <div className="booksmith-setting-group">
        <label htmlFor="booksmith-workers">
          Parallel Workers
          <span className="booksmith-setting-description">
            Number of chapters to process concurrently (1-16).
          </span>
        </label>
        <input
          id="booksmith-workers"
          type="number"
          value={parallelWorkers}
          onChange={handleWorkersChange}
          min={1}
          max={16}
          className="booksmith-setting-input"
        />
      </div>

      <div className="booksmith-setting-group">
        <label htmlFor="booksmith-filter">
          Content Filter Profile
          <span className="booksmith-setting-description">
            Controls how aggressively content is filtered during cleaning.
          </span>
        </label>
        <select
          id="booksmith-filter"
          value={filterProfile}
          onChange={handleFilterChange}
          className="booksmith-setting-select"
        >
          {FILTER_PROFILES.map((profile) => (
            <option key={profile.value} value={profile.value}>
              {profile.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
