"""Regression test for the FAMILY_MEDICAL_HISTORY write path.

Run from the repo root or backend/ with the backend virtualenv:

    backend/.venv/Scripts/python.exe backend/tests/test_family_history_write.py

The live table has one jsonb column, `conditions` (plus id and patient_id).
This test checks that the write payload uses that column and never the old
`condition` / `other_condition` names.
"""

import json
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.repositories.patient_repositories import PatientRepository
from app.schemas.patient import FamilyHistory


class FakeQuery:
    """Minimal stand-in for the Supabase client that records calls."""

    def __init__(self, log):
        self.log = log

    def table(self, name):
        self.log.append(("table", name))
        return self

    def insert(self, payload):
        self.log.append(("insert", payload))
        return self

    def execute(self):
        return SimpleNamespace(data=[{"id": "42"}])


def test_payload_uses_live_columns():
    payload = FamilyHistory(conditions=["Hypertension"]).to_db_dict("PT-1")
    assert payload == {"patient_id": "PT-1", "conditions": ["Hypertension"]}
    assert set(payload) == {"patient_id", "conditions"}
    assert "condition" not in payload
    assert "other_condition" not in payload
    # jsonb column: the list must serialize to a JSON array of strings.
    assert json.loads(json.dumps(payload))["conditions"] == ["Hypertension"]


def test_from_parts_merges_form_fields():
    model = FamilyHistory.from_parts(
        ["Hypertension", " Asthma ", "", "Hypertension"],
        " Diabetes ",
    )
    assert model.to_db_dict("PT-2") == {
        "patient_id": "PT-2",
        "conditions": ["Hypertension", "Asthma", "Diabetes"],
    }


def test_from_parts_empty_gives_empty_list():
    assert FamilyHistory.from_parts(None, None).to_db_dict("PT-3") == {
        "patient_id": "PT-3",
        "conditions": [],
    }
    assert FamilyHistory.from_parts([], "   ").to_db_dict("PT-3")["conditions"] == []


def test_repository_inserts_conditions_jsonb():
    log = []
    repo = PatientRepository(FakeQuery(log))
    result = repo.insert_family_history("PT-4", FamilyHistory(conditions=["Asthma"]))
    assert result == "42"
    assert log[0] == ("table", "FAMILY_MEDICAL_HISTORY")
    assert log[1] == ("insert", {"patient_id": "PT-4", "conditions": ["Asthma"]})


def main():
    tests = [
        test_payload_uses_live_columns,
        test_from_parts_merges_form_fields,
        test_from_parts_empty_gives_empty_list,
        test_repository_inserts_conditions_jsonb,
    ]
    for test in tests:
        test()
        print("PASS", test.__name__)
    print("All family history write tests passed.")


if __name__ == "__main__":
    main()
