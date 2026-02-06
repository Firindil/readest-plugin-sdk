/**
 * @module api/AnnotationAPIImpl
 * Host-side implementation of the {@link AnnotationAPI} interface.
 * Delegates CRUD operations to an AnnotationDataProvider and manages event subscriptions.
 */

import type { AnnotationAPI } from '../types/api.js';
import type { Annotation, NewAnnotation, AnnotationLayer } from '../types/data.js';
import type { Disposable } from '../types/events.js';

/**
 * Abstraction over the actual annotation data source.
 * The host application implements this interface to provide
 * annotation data and persistence to plugins through the AnnotationAPI.
 */
export interface AnnotationDataProvider {
  /** Get annotations, optionally filtered by chapter */
  getAnnotations(chapterIndex?: number): Promise<Annotation[]>;
  /** Create a new annotation */
  createAnnotation(annotation: NewAnnotation): Promise<Annotation>;
  /** Create multiple annotations in batch */
  createAnnotations(annotations: NewAnnotation[]): Promise<Annotation[]>;
  /** Delete an annotation by ID */
  deleteAnnotation(annotationId: string): Promise<void>;
  /** Create a new annotation layer */
  createLayer(layer: AnnotationLayer): Promise<string>;
  /** Get an annotation layer by ID */
  getLayer(layerId: string): Promise<AnnotationLayer | null>;
  /** Set the visibility of an annotation layer */
  setLayerVisible(layerId: string, visible: boolean): Promise<void>;
  /** Delete an annotation layer */
  deleteLayer(layerId: string): Promise<void>;
}

/**
 * Host-side implementation of the {@link AnnotationAPI} interface.
 * Delegates all CRUD operations to the injected {@link AnnotationDataProvider}
 * and emits events when annotations are created or deleted.
 *
 * The host application should call the `emit*` methods when annotation events
 * occur from other sources (e.g., user actions outside of plugin calls).
 *
 * @example
 * ```typescript
 * const provider: AnnotationDataProvider = { ... };
 * const annotationAPI = new AnnotationAPIImpl(provider);
 *
 * annotationAPI.onAnnotationCreate((annotation) => {
 *   console.log(`Created: ${annotation.id}`);
 * });
 *
 * const annotation = await annotationAPI.createAnnotation({
 *   chapterIndex: 0,
 *   startOffset: 10,
 *   endOffset: 20,
 *   type: 'highlight',
 *   content: 'Important passage',
 * });
 * ```
 */
export class AnnotationAPIImpl implements AnnotationAPI {
  /** The injected data provider */
  private readonly _provider: AnnotationDataProvider;

  /** Handlers for annotation create events */
  private readonly _createHandlers: Set<(annotation: Annotation) => void> = new Set();

  /** Handlers for annotation delete events */
  private readonly _deleteHandlers: Set<(annotationId: string) => void> = new Set();

  /**
   * Create a new AnnotationAPIImpl with the given data provider.
   *
   * @param provider - The annotation data provider that supplies actual data
   */
  constructor(provider: AnnotationDataProvider) {
    this._provider = provider;
  }

  /**
   * Get annotations, optionally filtered by chapter.
   * @param chapterIndex - Optional chapter index to filter by
   * @returns Array of annotations
   */
  getAnnotations(chapterIndex?: number): Promise<Annotation[]> {
    return this._provider.getAnnotations(chapterIndex);
  }

  /**
   * Register a handler for when an annotation is created.
   * @param handler - Callback receiving the new annotation
   * @returns A disposable to unsubscribe
   */
  onAnnotationCreate(handler: (annotation: Annotation) => void): Disposable {
    this._createHandlers.add(handler);
    return {
      dispose: () => {
        this._createHandlers.delete(handler);
      },
    };
  }

  /**
   * Register a handler for when an annotation is deleted.
   * @param handler - Callback receiving the deleted annotation's ID
   * @returns A disposable to unsubscribe
   */
  onAnnotationDelete(handler: (annotationId: string) => void): Disposable {
    this._deleteHandlers.add(handler);
    return {
      dispose: () => {
        this._deleteHandlers.delete(handler);
      },
    };
  }

  /**
   * Create a new annotation and notify listeners.
   * @param annotation - The annotation data
   * @returns The created annotation with assigned ID and timestamps
   */
  async createAnnotation(annotation: NewAnnotation): Promise<Annotation> {
    const created = await this._provider.createAnnotation(annotation);
    this._emitCreate(created);
    return created;
  }

  /**
   * Create multiple annotations in batch and notify listeners for each.
   * @param annotations - Array of annotation data
   * @returns Array of created annotations
   */
  async createAnnotations(annotations: NewAnnotation[]): Promise<Annotation[]> {
    const created = await this._provider.createAnnotations(annotations);
    for (const annotation of created) {
      this._emitCreate(annotation);
    }
    return created;
  }

  /**
   * Delete an annotation and notify listeners.
   * @param annotationId - The ID of the annotation to delete
   */
  async deleteAnnotation(annotationId: string): Promise<void> {
    await this._provider.deleteAnnotation(annotationId);
    this._emitDelete(annotationId);
  }

  /**
   * Create a new annotation layer.
   * @param layer - The layer definition
   * @returns The ID of the created layer
   */
  createLayer(layer: AnnotationLayer): Promise<string> {
    return this._provider.createLayer(layer);
  }

  /**
   * Get an annotation layer by ID.
   * @param layerId - The layer ID
   * @returns The layer or null if not found
   */
  getLayer(layerId: string): Promise<AnnotationLayer | null> {
    return this._provider.getLayer(layerId);
  }

  /**
   * Set the visibility of an annotation layer.
   * @param layerId - The layer ID
   * @param visible - Whether the layer should be visible
   */
  setLayerVisible(layerId: string, visible: boolean): Promise<void> {
    return this._provider.setLayerVisible(layerId, visible);
  }

  /**
   * Delete an annotation layer.
   * @param layerId - The layer ID to delete
   */
  deleteLayer(layerId: string): Promise<void> {
    return this._provider.deleteLayer(layerId);
  }

  // --- Host-facing emit methods ---

  /**
   * Emit an annotation create event to all registered handlers.
   * Called internally after createAnnotation/createAnnotations,
   * or by the host for external annotation creation events.
   *
   * @param annotation - The annotation that was created
   */
  emitAnnotationCreate(annotation: Annotation): void {
    this._emitCreate(annotation);
  }

  /**
   * Emit an annotation delete event to all registered handlers.
   * Called internally after deleteAnnotation,
   * or by the host for external annotation deletion events.
   *
   * @param annotationId - The ID of the annotation that was deleted
   */
  emitAnnotationDelete(annotationId: string): void {
    this._emitDelete(annotationId);
  }

  /**
   * Internal helper to emit create events.
   *
   * @param annotation - The created annotation
   */
  private _emitCreate(annotation: Annotation): void {
    for (const handler of this._createHandlers) {
      try {
        handler(annotation);
      } catch (error) {
        console.error('Error in annotation create handler:', error);
      }
    }
  }

  /**
   * Internal helper to emit delete events.
   *
   * @param annotationId - The ID of the deleted annotation
   */
  private _emitDelete(annotationId: string): void {
    for (const handler of this._deleteHandlers) {
      try {
        handler(annotationId);
      } catch (error) {
        console.error('Error in annotation delete handler:', error);
      }
    }
  }
}
