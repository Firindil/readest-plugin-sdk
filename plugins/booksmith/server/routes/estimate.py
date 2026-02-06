"""
Cost estimation and filter profile routes for the Booksmith sidecar server.

Provides endpoints for estimating API costs and retrieving available
content filter profiles.
"""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


# ---- Request/Response Models ----


class BookStats(BaseModel):
    """Statistics about a book used for cost estimation."""

    chapters: int
    words: int


class EstimateCostRequest(BaseModel):
    """Request body for POST /api/estimate-cost."""

    book_stats: BookStats
    workflow: str  # "filter", "clean", "annotate", or "full"


class CostBreakdown(BaseModel):
    """Cost breakdown by processing step."""

    analysis: float
    processing: float
    output: float


class EstimateCostResponse(BaseModel):
    """Response body from POST /api/estimate-cost."""

    estimated_cost: float
    breakdown: CostBreakdown


class FilterProfilesResponse(BaseModel):
    """Response body from GET /api/filter-profiles."""

    profiles: list[str]


# ---- Routes ----


@router.post("/estimate-cost", response_model=EstimateCostResponse)
async def estimate_cost(request: EstimateCostRequest) -> EstimateCostResponse:
    """
    POST /api/estimate-cost

    Estimate the API cost for processing a book with the given workflow.
    Cost is estimated based on word count and the number of chapters.

    TODO: Integrate with the real Booksmith library from epub-llm-cleaner
    for accurate cost estimation based on actual token counts and model pricing.
    Currently returns a rough estimate based on word count.
    """
    # TODO: Import and call the real Booksmith library:
    #   from booksmith_lib import estimate_cost as bs_estimate
    #   result = bs_estimate(request.book_stats.dict(), workflow=request.workflow)

    # Rough cost estimation based on word count
    # Assumes ~0.75 tokens per word, and typical Claude pricing
    words = request.book_stats.words
    token_estimate = words * 0.75

    # Cost per 1M tokens (rough Claude Sonnet pricing)
    input_cost_per_million = 3.0
    output_cost_per_million = 15.0

    # Estimate input/output ratio by workflow
    workflow_multipliers: dict[str, tuple[float, float]] = {
        "filter": (1.0, 0.1),
        "clean": (1.5, 1.0),
        "annotate": (1.0, 0.5),
        "full": (2.5, 1.5),
    }

    input_mult, output_mult = workflow_multipliers.get(
        request.workflow, (1.0, 0.5)
    )

    input_tokens = token_estimate * input_mult
    output_tokens = token_estimate * output_mult

    analysis_cost = (input_tokens / 1_000_000) * input_cost_per_million * 0.3
    processing_cost = (input_tokens / 1_000_000) * input_cost_per_million * 0.7
    output_cost = (output_tokens / 1_000_000) * output_cost_per_million

    total_cost = analysis_cost + processing_cost + output_cost

    return EstimateCostResponse(
        estimated_cost=round(total_cost, 2),
        breakdown=CostBreakdown(
            analysis=round(analysis_cost, 2),
            processing=round(processing_cost, 2),
            output=round(output_cost, 2),
        ),
    )


@router.get("/filter-profiles", response_model=FilterProfilesResponse)
async def get_filter_profiles() -> FilterProfilesResponse:
    """
    GET /api/filter-profiles

    Return the list of available content filter profiles.

    TODO: Load profiles from the real Booksmith library configuration.
    Currently returns a static list.
    """
    # TODO: Import and call the real Booksmith library:
    #   from booksmith_lib import get_filter_profiles as bs_profiles
    #   profiles = bs_profiles()

    return FilterProfilesResponse(
        profiles=["strict", "moderate", "minimal"]
    )
