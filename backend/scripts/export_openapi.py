"""Export the FastAPI OpenAPI schema to frontend/openapi.json.

Run from anywhere:  python backend/scripts/export_openapi.py
No server and no database connection are needed.
"""

import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
OUTPUT = REPO_ROOT / "frontend" / "openapi.json"

sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402


def main() -> None:
    spec = app.openapi()
    OUTPUT.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    paths = len(spec.get("paths", {}))
    schemas = len(spec.get("components", {}).get("schemas", {}))
    print(f"Wrote {OUTPUT} ({paths} paths, {schemas} schemas)")


if __name__ == "__main__":
    main()
