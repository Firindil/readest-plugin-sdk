"""
Health check route for the Booksmith sidecar server.

Provides a simple endpoint for the SDK to verify the sidecar is running
and ready to accept requests.
"""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


class HealthResponse(BaseModel):
    """Response model for the health check endpoint."""

    status: str
    version: str


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """
    GET /api/health

    Returns the server status and version. Used by the SDK to verify
    the sidecar is running after startup.
    """
    return HealthResponse(status="ok", version="1.0.0")
