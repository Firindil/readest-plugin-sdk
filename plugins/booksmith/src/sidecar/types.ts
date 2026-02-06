/**
 * @module sidecar/types
 * Request and response types for the Booksmith sidecar server API.
 * These types mirror the Pydantic models on the Python side.
 */

// ---- Clean Chapter ----

/**
 * Configuration for the chapter cleaning process.
 */
export interface CleanConfig {
  /** The LLM model to use for cleaning */
  model: string;
  /** Content filter profile to apply */
  filterProfile?: string;
  /** Custom cleaning prompts */
  prompts?: Record<string, string>;
}

/**
 * Request body for POST /api/clean-chapter.
 */
export interface CleanChapterRequest {
  /** Raw HTML content of the chapter to clean */
  chapter_html: string;
  /** Cleaning configuration */
  config: CleanConfig;
}

/**
 * A single paragraph change produced by cleaning.
 */
export interface ParagraphChange {
  /** Zero-based index of the paragraph */
  index: number;
  /** Original paragraph HTML */
  original: string;
  /** Cleaned paragraph HTML */
  cleaned: string;
}

/**
 * Response body from POST /api/clean-chapter.
 */
export interface CleanChapterResponse {
  /** List of paragraph changes */
  changes: ParagraphChange[];
  /** Total number of paragraphs analyzed */
  total_paragraphs: number;
  /** Number of paragraphs that were modified */
  modified_paragraphs: number;
}

// ---- Analyze Chapter ----

/**
 * Request body for POST /api/analyze-chapter.
 */
export interface AnalyzeChapterRequest {
  /** Raw HTML content of the chapter to analyze */
  chapter_html: string;
  /** Analysis configuration */
  config: CleanConfig;
}

/**
 * Information about a single paragraph analysis result.
 */
export interface ParagraphAnalysis {
  /** Zero-based index of the paragraph */
  index: number;
  /** Analysis decision for the paragraph */
  decision: 'KEEP' | 'FILTER' | 'MODIFY';
  /** Reason for the decision */
  reason: string;
}

/**
 * Response body from POST /api/analyze-chapter.
 */
export interface AnalyzeChapterResponse {
  /** Overall decision for the chapter */
  decision: 'KEEP' | 'FILTER' | 'MODIFY';
  /** Per-paragraph analysis results */
  paragraphs: ParagraphAnalysis[];
}

// ---- Annotate Passages ----

/**
 * Request body for POST /api/annotate-passages.
 */
export interface AnnotatePassagesRequest {
  /** Raw HTML content of the chapter containing passages */
  chapter_html: string;
  /** Annotation styles to generate (e.g., "scholarly", "historical", "funny") */
  styles: string[];
  /** Number of annotations to generate */
  count: number;
}

/**
 * A single annotation produced by the sidecar.
 */
export interface SidecarAnnotation {
  /** Character offset where the annotation starts */
  offset: number;
  /** Character offset where the annotation ends */
  end: number;
  /** Annotation content text */
  content: string;
  /** The style category of the annotation */
  style: string;
}

/**
 * Response body from POST /api/annotate-passages.
 */
export interface AnnotatePassagesResponse {
  /** Generated annotations */
  annotations: SidecarAnnotation[];
}

// ---- Estimate Cost ----

/**
 * Statistics about the book used for cost estimation.
 */
export interface BookStats {
  /** Number of chapters in the book */
  chapters: number;
  /** Total word count */
  words: number;
}

/**
 * Request body for POST /api/estimate-cost.
 */
export interface EstimateCostRequest {
  /** Book statistics for the cost estimate */
  book_stats: BookStats;
  /** The processing workflow to estimate */
  workflow: 'filter' | 'clean' | 'annotate' | 'full';
}

/**
 * Cost breakdown by processing step.
 */
export interface CostBreakdown {
  /** Cost for the analysis step */
  analysis: number;
  /** Cost for the processing step */
  processing: number;
  /** Cost for the output step */
  output: number;
}

/**
 * Response body from POST /api/estimate-cost.
 */
export interface EstimateCostResponse {
  /** Total estimated cost in USD */
  estimated_cost: number;
  /** Cost breakdown by step */
  breakdown: CostBreakdown;
}

// ---- Filter Profiles ----

/**
 * Response body from GET /api/filter-profiles.
 */
export interface FilterProfilesResponse {
  /** Available filter profile names */
  profiles: string[];
}

// ---- Health Check ----

/**
 * Response body from GET /api/health.
 */
export interface HealthResponse {
  /** Server status */
  status: string;
  /** Server version */
  version: string;
}
