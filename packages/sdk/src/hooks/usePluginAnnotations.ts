/**
 * @module hooks/usePluginAnnotations
 * React hook for accessing annotations with live updates.
 * Fetches annotations on mount and subscribes to create/delete events.
 */

import { useState, useEffect, useCallback } from 'react';
import type { AnnotationAPI } from '../types/api.js';
import type { Annotation, NewAnnotation } from '../types/data.js';

/**
 * Return type of the {@link usePluginAnnotations} hook.
 */
export interface UsePluginAnnotationsResult {
  /** The current array of annotations (filtered by chapterIndex if provided) */
  readonly annotations: readonly Annotation[];
  /** Whether annotations are currently being loaded */
  readonly isLoading: boolean;
  /**
   * Create a new annotation. The returned annotation includes the assigned ID and timestamps.
   * @param annotation - The annotation data to create
   * @returns The created annotation
   */
  readonly createAnnotation: (annotation: NewAnnotation) => Promise<Annotation>;
  /**
   * Delete an annotation by its ID.
   * @param annotationId - The ID of the annotation to delete
   */
  readonly deleteAnnotation: (annotationId: string) => Promise<void>;
}

/**
 * React hook that provides reactive access to annotations with live updates.
 * Fetches annotations on mount and whenever `chapterIndex` changes.
 * Subscribes to annotation create and delete events from the {@link AnnotationAPI}
 * to keep the annotation list in sync without manual refetching.
 *
 * @param annotationAPI - The {@link AnnotationAPI} instance to use
 * @param chapterIndex - Optional chapter index to filter annotations by.
 *   When undefined, all annotations are returned. When changed, annotations
 *   are re-fetched for the new chapter.
 * @returns An object with the current annotations, loading state, and CRUD functions
 *
 * @example
 * ```tsx
 * function AnnotationList({ annotationAPI, chapter }: Props) {
 *   const { annotations, isLoading, createAnnotation, deleteAnnotation } =
 *     usePluginAnnotations(annotationAPI, chapter?.index);
 *
 *   if (isLoading) return <div>Loading...</div>;
 *
 *   return (
 *     <ul>
 *       {annotations.map(a => (
 *         <li key={a.id}>
 *           {a.content}
 *           <button onClick={() => deleteAnnotation(a.id)}>Delete</button>
 *         </li>
 *       ))}
 *     </ul>
 *   );
 * }
 * ```
 */
export function usePluginAnnotations(
  annotationAPI: AnnotationAPI,
  chapterIndex?: number,
): UsePluginAnnotationsResult {
  const [annotations, setAnnotations] = useState<readonly Annotation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fetch annotations when the API or chapterIndex changes
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    void annotationAPI.getAnnotations(chapterIndex).then((result) => {
      if (!cancelled) {
        setAnnotations(result);
        setIsLoading(false);
      }
    }).catch((error: unknown) => {
      if (!cancelled) {
        console.error('Failed to fetch annotations:', error);
        setAnnotations([]);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [annotationAPI, chapterIndex]);

  // Subscribe to annotation create/delete events for live updates
  useEffect(() => {
    const createSub = annotationAPI.onAnnotationCreate((annotation) => {
      // Only add if it matches our filter (or we have no filter)
      if (chapterIndex === undefined || annotation.chapterIndex === chapterIndex) {
        setAnnotations((prev) => [...prev, annotation]);
      }
    });

    const deleteSub = annotationAPI.onAnnotationDelete((annotationId) => {
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
    });

    return () => {
      createSub.dispose();
      deleteSub.dispose();
    };
  }, [annotationAPI, chapterIndex]);

  const createAnnotation = useCallback(
    async (annotation: NewAnnotation): Promise<Annotation> => {
      return annotationAPI.createAnnotation(annotation);
    },
    [annotationAPI],
  );

  const deleteAnnotation = useCallback(
    async (annotationId: string): Promise<void> => {
      await annotationAPI.deleteAnnotation(annotationId);
    },
    [annotationAPI],
  );

  return {
    annotations,
    isLoading,
    createAnnotation,
    deleteAnnotation,
  };
}
