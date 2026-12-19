# Starter: Python tool

- Run with uv, never bare `python` (it isn't installed on the PC): `uv run --no-project --with <deps> python script.py`
  for loose scripts, or a `pyproject.toml` and `uv run` for a package.
- `.gitignore`: `__pycache__/`, `.venv/`, `*.pyc`, `.pytest_cache/`.
- Checks: `uv run pytest` if tests exist; otherwise run the script on a small real input and show the output.
- Data files people gave us stay read-only; outputs go to a separate folder.
