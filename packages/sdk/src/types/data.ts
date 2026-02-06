/**
 * @module data
 * Core data types for the Readest Plugin SDK.
 * These interfaces represent the fundamental data structures used
 * throughout the plugin system for books, chapters, annotations, and text selections.
 */

/**
 * Represents a book loaded in the Readest reader.
 */
export interface Book {
  /** Unique identifier for the book */
  id: string;
  /** Display title of the book */
  title: string;
  /** Author name(s) */
  author: string;
  /** Absolute file path to the book file */
  filePath: string;
  /** File format of the book */
  format: 'epub' | 'mobi' | 'pdf';
  /** Extended metadata for the book */
  metadata: BookMetadata;
}

/**
 * Extended metadata for a book, typically extracted from the file's internal metadata.
 */
export interface BookMetadata {
  /** Display title of the book */
  title: string;
  /** Author name(s) */
  author: string;
  /** Language code (e.g., "en", "fr") */
  language: string;
  /** Publisher name */
  publisher?: string;
  /** Publication date */
  date?: string;
  /** Book description or synopsis */
  description?: string;
  /** ISBN identifier */
  isbn?: string;
  /** Subject categories or tags */
  subjects?: string[];
  /** Cover image as base64 data URI or URL */
  cover?: string;
}

/**
 * Represents a single chapter of a book with its full content.
 */
export interface Chapter {
  /** Zero-based index of the chapter within the book */
  index: number;
  /** Display title of the chapter */
  title: string;
  /** Internal reference path (e.g., EPUB href) */
  href: string;
  /** Full HTML content of the chapter */
  html: string;
  /** Plain text content of the chapter (HTML stripped) */
  text: string;
  /** Number of words in the chapter */
  wordCount: number;
}

/**
 * A lightweight summary of a chapter, without full content.
 * Used in chapter listings and table of contents.
 */
export interface ChapterSummary {
  /** Zero-based index of the chapter within the book */
  index: number;
  /** Display title of the chapter */
  title: string;
  /** Internal reference path (e.g., EPUB href) */
  href: string;
  /** Number of words in the chapter */
  wordCount: number;
}

/**
 * Represents a text selection made by the user in the reader.
 */
export interface TextSelection {
  /** The selected text content */
  text: string;
  /** Index of the chapter containing the selection */
  chapterIndex: number;
  /** Character offset where the selection starts */
  startOffset: number;
  /** Character offset where the selection ends */
  endOffset: number;
  /** Index of the paragraph containing the selection, if available */
  paragraphIndex?: number;
  /** Surrounding text for context, if available */
  surroundingContext?: string;
}

/**
 * Represents an existing annotation attached to book content.
 */
export interface Annotation {
  /** Unique identifier for the annotation */
  id: string;
  /** ID of the plugin that created this annotation */
  pluginId: string;
  /** ID of the annotation layer this belongs to, if any */
  layerId?: string;
  /** Index of the chapter containing the annotated text */
  chapterIndex: number;
  /** Character offset where the annotation starts */
  startOffset: number;
  /** Character offset where the annotation ends */
  endOffset: number;
  /** Type of annotation */
  type: 'footnote' | 'highlight' | 'comment' | 'sidebar';
  /** Annotation content (text, HTML, or markdown) */
  content: string;
  /** CSS style class or inline style for rendering */
  style?: string;
  /** Arbitrary metadata associated with the annotation */
  metadata?: Record<string, unknown>;
  /** ISO 8601 timestamp of when the annotation was created */
  createdAt: string;
  /** ISO 8601 timestamp of when the annotation was last updated */
  updatedAt: string;
}

/**
 * Data required to create a new annotation.
 * The `id`, `pluginId`, `createdAt`, and `updatedAt` fields are assigned by the host.
 */
export interface NewAnnotation {
  /** Index of the chapter containing the annotated text */
  chapterIndex: number;
  /** Character offset where the annotation starts */
  startOffset: number;
  /** Character offset where the annotation ends */
  endOffset: number;
  /** Type of annotation */
  type: 'footnote' | 'highlight' | 'comment' | 'sidebar';
  /** Annotation content (text, HTML, or markdown) */
  content: string;
  /** CSS style class or inline style for rendering */
  style?: string;
  /** ID of the annotation layer this belongs to, if any */
  layerId?: string;
  /** Arbitrary metadata associated with the annotation */
  metadata?: Record<string, unknown>;
}

/**
 * Represents a plugin-specific grouping of annotations.
 * Layers allow plugins to organize their annotations and toggle visibility.
 */
export interface AnnotationLayer {
  /** Unique identifier for the layer (assigned by host if not provided) */
  id?: string;
  /** ID of the plugin that owns this layer */
  pluginId: string;
  /** Display name of the layer */
  name: string;
  /** Description of the layer's purpose */
  description?: string;
  /** Display color for annotations in this layer */
  color?: string;
  /** Whether annotations in this layer are currently visible */
  visible: boolean;
}
