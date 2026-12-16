"""dashboard: non-UI data/integration layer for the admin dashboard.

The legacy server-rendered admin UI was removed in the clean-room frontend
reset. The preserved modules hold the SQL/artifact queries (`queries`), the
product-DB aggregate reads (`product`), the cluster Job probes (`cluster`),
and the admin auth session/CSRF logic (`auth`).
"""

from __future__ import annotations

__all__: list[str] = []
