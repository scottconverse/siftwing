"""Adapted from Wigolo sdks/python/src/wigolo/_errors.py (AGPL-3.0-only)."""
from typing import Optional

class SiftwingError(Exception):
    """Base class for SDK errors."""

class SiftwingAPIError(SiftwingError):
    """HTTP error; bounded status/code metadata without raw response/token text."""
    def __init__(self, message: str, *, status: int, code: Optional[str] = None,
                 retry_after: Optional[int] = None) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.retry_after = retry_after

class SiftwingConnectionError(SiftwingError):
    """Transport failure, invalid protocol or oversized response."""
