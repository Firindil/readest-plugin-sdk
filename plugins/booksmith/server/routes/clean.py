"""
Cleaning and analysis routes for the Booksmith sidecar server.

Provides endpoints for chapter cleaning (LLM-powered text transformation)
and chapter analysis (content filtering decisions).
"""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


# ---- Request/Response Models ----


class CleanConfig(BaseModel):
    """Configuration for the cleaning process."""

    model: str
    filter_profile: Optional[str] = None
    prompts: Optional[dict[str, str]] = None


class CleanChapterRequest(BaseModel):
    """Request body for POST /api/clean-chapter."""

    chapter_html: str
    config: CleanConfig


class ParagraphChange(BaseModel):
    """A single paragraph change produced by cleaning."""

    index: int
    original: str
    cleaned: str


class CleanChapterResponse(BaseModel):
    """Response body from POST /api/clean-chapter."""

    changes: list[ParagraphChange]
    total_paragraphs: int
    modified_paragraphs: int


class AnalyzeChapterRequest(BaseModel):
    """Request body for POST /api/analyze-chapter."""

    chapter_html: str
    config: CleanConfig


class ParagraphAnalysis(BaseModel):
    """Analysis result for a single paragraph."""

    index: int
    decision: str  # "KEEP", "FILTER", or "MODIFY"
    reason: str


class AnalyzeChapterResponse(BaseModel):
    """Response body from POST /api/analyze-chapter."""

    decision: str  # "KEEP", "FILTER", or "MODIFY"
    paragraphs: list[ParagraphAnalysis]


# ---- Routes ----


@router.post("/clean-chapter", response_model=CleanChapterResponse)
async def clean_chapter(request: CleanChapterRequest) -> CleanChapterResponse:
    """
    POST /api/clean-chapter

    Run LLM-powered cleaning on a chapter. Analyzes each paragraph and
    returns the changes that should be applied.

    TODO: Integrate with the real Booksmith library from epub-llm-cleaner.
    Currently returns stub/mock data for development.
    """
    # TODO: Import and call the real Booksmith library:
    #   from booksmith_lib import clean_chapter as bs_clean
    #   result = bs_clean(request.chapter_html, config=request.config.dict())

    # Stub implementation: return mock data indicating no changes needed
    # Count paragraphs by looking for <p> tags as a rough heuristic
    paragraph_count = request.chapter_html.count("<p")
    if paragraph_count == 0:
        paragraph_count = 1

    return CleanChapterResponse(
        changes=[],
        total_paragraphs=paragraph_count,
        modified_paragraphs=0,
    )


@router.post("/analyze-chapter", response_model=AnalyzeChapterResponse)
async def analyze_chapter(
    request: AnalyzeChapterRequest,
) -> AnalyzeChapterResponse:
    """
    POST /api/analyze-chapter

    Analyze a chapter to determine filtering decisions per paragraph.
    Returns whether each paragraph should be kept, filtered, or modified.

    TODO: Integrate with the real Booksmith library from epub-llm-cleaner.
    Currently returns stub/mock data for development.
    """
    # TODO: Import and call the real Booksmith library:
    #   from booksmith_lib import analyze_chapter as bs_analyze
    #   result = bs_analyze(request.chapter_html, config=request.config.dict())

    # Stub implementation: mark all paragraphs as KEEP
    paragraph_count = request.chapter_html.count("<p")
    if paragraph_count == 0:
        paragraph_count = 1

    paragraphs = [
        ParagraphAnalysis(
            index=i,
            decision="KEEP",
            reason="No issues detected (stub implementation)",
        )
        for i in range(paragraph_count)
    ]

    return AnalyzeChapterResponse(
        decision="KEEP",
        paragraphs=paragraphs,
    )
