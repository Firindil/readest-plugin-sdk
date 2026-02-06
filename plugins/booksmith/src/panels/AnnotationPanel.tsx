/**
 * @module panels/AnnotationPanel
 * Annotation sidebar panel for the Booksmith plugin.
 * Lists annotations for the current chapter and provides visibility toggle controls.
 */

import React, { useCallback, useEffect, useState } from 'react';
import type { PanelProps, Annotation, AnnotationLayer } from '@readest/plugin-sdk';

/** The ID of the Booksmith annotation layer */
const BOOKSMITH_LAYER_ID = 'booksmith.annotations';

/**
 * Annotation sidebar panel component for Booksmith.
 * Displays LLM-generated annotations for the current chapter and provides
 * controls to toggle annotation layer visibility.
 *
 * @param props - Panel props including the plugin API and visibility state
 */
export const AnnotationPanel: React.FC<PanelProps> = ({ api, visible }) => {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [layer, setLayer] = useState<AnnotationLayer | null>(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState<number>(-1);

  useEffect(() => {
    if (!visible) return;

    let disposed = false;

    const loadAnnotations = async () => {
      const chapter = await api.books.getCurrentChapter();
      if (disposed) return;

      if (chapter) {
        setCurrentChapterIndex(chapter.index);
        const allAnnotations = await api.annotations.getAnnotations(chapter.index);
        if (disposed) return;

        // Filter to only booksmith annotations
        const booksmithAnnotations = allAnnotations.filter(
          (a) => a.pluginId === api.pluginId
        );
        setAnnotations(booksmithAnnotations);
      } else {
        setAnnotations([]);
        setCurrentChapterIndex(-1);
      }

      // Load layer state
      const layerData = await api.annotations.getLayer(BOOKSMITH_LAYER_ID);
      if (!disposed) {
        setLayer(layerData);
      }
    };

    void loadAnnotations();

    const chapterDisposable = api.books.onChapterLoad(() => {
      void loadAnnotations();
    });

    const createDisposable = api.annotations.onAnnotationCreate(() => {
      void loadAnnotations();
    });

    const deleteDisposable = api.annotations.onAnnotationDelete(() => {
      void loadAnnotations();
    });

    return () => {
      disposed = true;
      chapterDisposable.dispose();
      createDisposable.dispose();
      deleteDisposable.dispose();
    };
  }, [api, visible]);

  const handleToggleVisibility = useCallback(async () => {
    if (!layer) return;
    const newVisible = !layer.visible;
    await api.annotations.setLayerVisible(BOOKSMITH_LAYER_ID, newVisible);
    setLayer({ ...layer, visible: newVisible });
  }, [api, layer]);

  const handleDeleteAnnotation = useCallback(async (annotationId: string) => {
    const confirmed = await api.ui.showConfirm(
      'Delete Annotation',
      'Are you sure you want to delete this annotation?'
    );
    if (confirmed) {
      await api.annotations.deleteAnnotation(annotationId);
    }
  }, [api]);

  if (!visible) {
    return null;
  }

  return (
    <div className="booksmith-annotation-panel">
      <div className="booksmith-panel-header">
        <h3>Annotations</h3>
        {layer && (
          <button
            className="booksmith-toggle-button"
            onClick={() => void handleToggleVisibility()}
            title={layer.visible ? 'Hide annotations' : 'Show annotations'}
          >
            {layer.visible ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      {currentChapterIndex >= 0 ? (
        <div className="booksmith-annotation-list">
          {annotations.length > 0 ? (
            annotations.map((annotation) => (
              <div key={annotation.id} className="booksmith-annotation-item">
                <div className="booksmith-annotation-content">
                  <p className="booksmith-annotation-text">{annotation.content}</p>
                  {annotation.style && (
                    <span className="booksmith-annotation-style">
                      {annotation.style}
                    </span>
                  )}
                </div>
                <button
                  className="booksmith-annotation-delete"
                  onClick={() => void handleDeleteAnnotation(annotation.id)}
                  title="Delete annotation"
                >
                  x
                </button>
              </div>
            ))
          ) : (
            <p className="booksmith-no-annotations">
              No annotations in this chapter. Select text and use
              &quot;Annotate with Booksmith&quot; to generate annotations.
            </p>
          )}
        </div>
      ) : (
        <p className="booksmith-no-chapter">
          No chapter is currently loaded.
        </p>
      )}
    </div>
  );
};
