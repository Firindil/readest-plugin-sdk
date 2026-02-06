"""
Booksmith sidecar server — FastAPI application.

This server wraps the Booksmith library (epub-llm-cleaner) and exposes
its functionality as HTTP endpoints for the Readest plugin.

Usage:
    python -m server.app --port 9100
"""

import argparse
import sys

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routes.health import router as health_router
from .routes.clean import router as clean_router
from .routes.annotate import router as annotate_router
from .routes.estimate import router as estimate_router

app = FastAPI(
    title="Booksmith Sidecar Server",
    description="LLM-powered EPUB editing and annotation backend",
    version="1.0.0",
)

# Allow requests from the Readest frontend (localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register route modules
app.include_router(health_router, prefix="/api")
app.include_router(clean_router, prefix="/api")
app.include_router(annotate_router, prefix="/api")
app.include_router(estimate_router, prefix="/api")


def main() -> None:
    """Parse CLI arguments and start the server."""
    parser = argparse.ArgumentParser(description="Booksmith sidecar server")
    parser.add_argument(
        "--port",
        type=int,
        default=9100,
        help="Port to listen on (default: 9100)",
    )
    parser.add_argument(
        "--host",
        type=str,
        default="127.0.0.1",
        help="Host to bind to (default: 127.0.0.1)",
    )
    args = parser.parse_args()

    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
