#!/usr/bin/env python3
"""The one error the shell's scripts raise for bad input, kept alone so a script that ships in dist/ can use it."""
from __future__ import annotations


class AssetError(ValueError):
    """A release input is absent, unsafe, stale, or inconsistent."""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssetError(message)
