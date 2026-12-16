"""dashboard: non-UI admin data and integration modules.

The legacy server-rendered admin app, templates, and static assets were
removed in the clean-room frontend reset. `queries`, `product`, `cluster`, and
`auth` remain as the aggregate-read/integration layer a new admin surface can
consume; there is no app entry point here anymore.
"""
