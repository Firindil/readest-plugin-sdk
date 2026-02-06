"""
Annotation routes for the Booksmith sidecar server.

Provides the endpoint for generating LLM-powered annotations for
passages in a chapter.
"""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


# ---- Request/Response Models ----


class AnnotatePassagesRequest(BaseModel):
    """Request body for POST /api/annotate-passages."""

    chapter_html: str
    styles: list[str]
    count: int


class SidecarAnnotation(BaseModel):
    """A single generated annotation."""

    offset: int
    end: int
    content: str
    style: str


class AnnotatePassagesResponse(BaseModel):
    """Response body from POST /api/annotate-passages."""

    annotations: list[SidecarAnnotation]


# ---- Routes ----


@router.post("/annotate-passages", response_model=AnnotatePassagesResponse)
async def annotate_passages(
    request: AnnotatePassagesRequest,
) -> AnnotatePassagesResponse:
    """
    POST /api/annotate-passages

    Generate LLM-powered annotations for passages in a chapter.
    The annotations are generated in the requested styles and limited
    to the requested count.

    TODO: Integrate with the real Booksmith library from epub-llm-cleaner.
    Currently returns stub/mock data for development.
    """
    # TODO: Import and call the real Booksmith library:
    #   from booksmith_lib import annotate_passages as bs_annotate
    #   result = bs_annotate(
    #       request.chapter_html,
    #       styles=request.styles,
    #       count=request.count,
    #   )

    # Stub implementation: return mock annotations
    style = request.styles[0] if request.styles else "scholarly"
    annotations: list[SidecarAnnotation] = []

    content_length = len(request.chapter_html)
    if content_length > 100 and request.count > 0:
        # Generate mock annotations spread across the content
        step = content_length // (request.count + 1)
        for i in range(min(request.count, 5)):
            offset = step * (i + 1)
            end = min(offset + 50, content_length)
            annotations.append(
                SidecarAnnotation(
                    offset=offset,
                    end=end,
                    content=f"[Stub annotation {i + 1}] This passage demonstrates "
                    f"an interesting use of literary technique. ({style})",
                    style=style,
                )
            )

    return AnnotatePassagesResponse(annotations=annotations)
