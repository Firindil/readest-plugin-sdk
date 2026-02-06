/**
 * @module sidecar/client
 * Typed HTTP client for the Booksmith sidecar server API.
 * Wraps the SidecarAPI.fetch() method with strongly-typed request/response handling.
 */

import type { SidecarAPI } from '@readest/plugin-sdk';
import type {
  CleanChapterRequest,
  CleanChapterResponse,
  AnnotatePassagesRequest,
  AnnotatePassagesResponse,
  EstimateCostRequest,
  EstimateCostResponse,
  FilterProfilesResponse,
  AnalyzeChapterRequest,
  AnalyzeChapterResponse,
  HealthResponse,
} from './types.js';

/**
 * Typed HTTP client for communicating with the Booksmith sidecar server.
 * All methods use the SidecarAPI.fetch() to route requests through the SDK's
 * managed sidecar connection.
 */
export class BooksmithClient {
  private readonly sidecar: SidecarAPI;

  /**
   * Create a new BooksmithClient.
   * @param sidecar - The SidecarAPI instance from the plugin API
   */
  constructor(sidecar: SidecarAPI) {
    this.sidecar = sidecar;
  }

  /**
   * Send a typed POST request to the sidecar server.
   * @param path - The API endpoint path
   * @param body - The request body to serialize as JSON
   * @returns The parsed response body
   */
  private async post<TReq, TRes>(path: string, body: TReq): Promise<TRes> {
    const response = await this.sidecar.fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Booksmith sidecar error (${response.status}): ${errorText}`
      );
    }

    return response.json() as Promise<TRes>;
  }

  /**
   * Send a typed GET request to the sidecar server.
   * @param path - The API endpoint path
   * @returns The parsed response body
   */
  private async get<TRes>(path: string): Promise<TRes> {
    const response = await this.sidecar.fetch(path, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Booksmith sidecar error (${response.status}): ${errorText}`
      );
    }

    return response.json() as Promise<TRes>;
  }

  /**
   * Clean a chapter by running LLM-powered analysis and transformation.
   * @param request - The clean chapter request with HTML content and config
   * @returns The cleaning result with paragraph changes
   */
  async cleanChapter(request: CleanChapterRequest): Promise<CleanChapterResponse> {
    return this.post<CleanChapterRequest, CleanChapterResponse>(
      '/api/clean-chapter',
      request
    );
  }

  /**
   * Analyze a chapter to determine filtering decisions per paragraph.
   * @param request - The analyze chapter request with HTML content and config
   * @returns The analysis result with per-paragraph decisions
   */
  async analyzeChapter(request: AnalyzeChapterRequest): Promise<AnalyzeChapterResponse> {
    return this.post<AnalyzeChapterRequest, AnalyzeChapterResponse>(
      '/api/analyze-chapter',
      request
    );
  }

  /**
   * Generate annotations for passages in a chapter.
   * @param request - The annotate passages request with HTML, styles, and count
   * @returns The generated annotations
   */
  async annotatePassages(request: AnnotatePassagesRequest): Promise<AnnotatePassagesResponse> {
    return this.post<AnnotatePassagesRequest, AnnotatePassagesResponse>(
      '/api/annotate-passages',
      request
    );
  }

  /**
   * Estimate the API cost for processing a book.
   * @param request - The estimate cost request with book stats and workflow type
   * @returns The cost estimate with breakdown
   */
  async estimateCost(request: EstimateCostRequest): Promise<EstimateCostResponse> {
    return this.post<EstimateCostRequest, EstimateCostResponse>(
      '/api/estimate-cost',
      request
    );
  }

  /**
   * Get available content filter profiles.
   * @returns The list of available filter profile names
   */
  async getFilterProfiles(): Promise<FilterProfilesResponse> {
    return this.get<FilterProfilesResponse>('/api/filter-profiles');
  }

  /**
   * Check the health status of the sidecar server.
   * @returns The health response with status and version
   */
  async healthCheck(): Promise<HealthResponse> {
    return this.get<HealthResponse>('/api/health');
  }
}
