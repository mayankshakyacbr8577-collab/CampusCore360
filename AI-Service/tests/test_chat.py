"""Phase-3D M1: AI service tests — schema validation, mode separation,
document-context behavior, deterministic refusal, error mapping, auth.

No real Gemini calls: gemini_service.generate is monkeypatched. No real
embeddings: retriever.retrieve is monkeypatched. No secrets are printed.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.utils.config import settings
from app.services import gemini_service
from app.rag import retriever

client = TestClient(app)

VALID_KEY = settings.internal_secret  # from env — never hardcoded
AUTH = {"X-AI-Internal-Key": VALID_KEY} if VALID_KEY else {}


def _ctx(role="student", **kw):
    base = {
        "user_id": "u1",
        "role": role,
        "student_id": "s1" if role == "student" else None,
        "faculty_id": "f1" if role == "faculty" else None,
        "allowed_course_ids": ["c1"] if role == "faculty" else [],
    }
    base.update(kw)
    return base


def _payload(**kw):
    p = {"message": "hello", "user_context": _ctx()}
    p.update(kw)
    return p


# ---------- Auth ----------

def test_missing_internal_key_rejected():
    r = client.post("/api/ai/chat", json=_payload())
    assert r.status_code == 401


def test_wrong_internal_key_rejected():
    r = client.post(
        "/api/ai/chat",
        json=_payload(),
        headers={"X-AI-Internal-Key": "definitely-wrong"},
    )
    assert r.status_code == 401


# ---------- Schema validation ----------

def test_missing_message_rejected():
    r = client.post("/api/ai/chat", json={"user_context": _ctx()}, headers=AUTH)
    assert r.status_code == 422


def test_invalid_role_rejected():
    r = client.post(
        "/api/ai/chat",
        json=_payload(user_context=_ctx(role="superadmin")),
        headers=AUTH,
    )
    assert r.status_code == 422


def test_invalid_mode_rejected():
    r = client.post("/api/ai/chat", json=_payload(mode="evil"), headers=AUTH)
    assert r.status_code == 422


def test_history_too_long_rejected():
    hist = [{"role": "user", "content": "x"}] * 21
    r = client.post(
        "/api/ai/chat", json=_payload(history=hist), headers=AUTH
    )
    assert r.status_code == 422


def test_oversized_erp_context_rejected():
    r = client.post(
        "/api/ai/chat",
        json=_payload(erp_context="x" * 16001),
        headers=AUTH,
    )
    assert r.status_code == 422


# ---------- Mode separation + document behavior ----------

def test_assistant_mode_never_retrieves(monkeypatch):
    called = {"retrieve": False, "generate": False}

    async def fake_retrieve(**kw):
        called["retrieve"] = True
        return [{"document": "d", "page": 1, "text": "t"}]

    async def fake_generate(**kw):
        called["generate"] = True
        return "assistant reply"

    monkeypatch.setattr(retriever, "retrieve", fake_retrieve)
    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)

    r = client.post(
        "/api/ai/chat",
        json=_payload(mode="assistant", erp_context='{"ok":true}'),
        headers=AUTH,
    )
    assert r.status_code == 200
    assert r.json()["reply"] == "assistant reply"
    assert r.json()["sources"] == []
    assert "documents" not in r.json()["context_used"]
    assert "erp" in r.json()["context_used"]
    assert called["retrieve"] is False  # assistant mode: zero retrieval
    assert called["generate"] is True


def test_knowledge_mode_retrieves_and_cites(monkeypatch):
    async def fake_retrieve(**kw):
        return [{"document": "Handbook.pdf", "page": 3, "text": "fee is 500"}]

    async def fake_generate(**kw):
        return "The fee is 500 per Handbook.pdf page 3."

    monkeypatch.setattr(retriever, "retrieve", fake_retrieve)
    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)

    r = client.post(
        "/api/ai/chat",
        json=_payload(mode="knowledge"),
        headers=AUTH,
    )
    assert r.status_code == 200
    body = r.json()
    assert body["sources"] == [{"document": "Handbook.pdf", "page": 3}]
    assert "documents" in body["context_used"]


def test_knowledge_mode_no_docs_deterministic_refusal(monkeypatch):
    """Knowledge mode + zero retrieved excerpts -> fixed refusal, NO Gemini call."""
    called = {"generate": False}

    async def fake_retrieve(**kw):
        return []

    async def fake_generate(**kw):
        called["generate"] = True
        return "should never happen"

    monkeypatch.setattr(retriever, "retrieve", fake_retrieve)
    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)

    r = client.post(
        "/api/ai/chat",
        json=_payload(mode="knowledge"),
        headers=AUTH,
    )
    assert r.status_code == 200
    assert "couldn't find" in r.json()["reply"].lower()
    assert r.json()["sources"] == []
    assert called["generate"] is False  # deterministic refusal, no model call


def test_knowledge_mode_retrieval_failure_still_refuses(monkeypatch):
    async def fake_retrieve(**kw):
        raise RuntimeError("vector store down")

    monkeypatch.setattr(retriever, "retrieve", fake_retrieve)
    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)

    r = client.post(
        "/api/ai/chat",
        json=_payload(mode="knowledge"),
        headers=AUTH,
    )
    assert r.status_code == 200
    assert "couldn't find" in r.json()["reply"].lower()


# ---------- Gemini error mapping ----------

def test_gemini_unconfigured_503(monkeypatch):
    monkeypatch.setattr(gemini_service, "is_configured", lambda: False)
    r = client.post("/api/ai/chat", json=_payload(), headers=AUTH)
    assert r.status_code == 503


def test_gemini_permission_error_502(monkeypatch):
    async def fake_generate(**kw):
        raise PermissionError("bad key")

    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)
    r = client.post("/api/ai/chat", json=_payload(), headers=AUTH)
    assert r.status_code == 502


def test_gemini_timeout_504(monkeypatch):
    async def fake_generate(**kw):
        raise TimeoutError("slow")

    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)
    r = client.post("/api/ai/chat", json=_payload(), headers=AUTH)
    assert r.status_code == 504


def test_gemini_runtime_error_502(monkeypatch):
    async def fake_generate(**kw):
        raise RuntimeError("quota")

    monkeypatch.setattr(gemini_service, "is_configured", lambda: True)
    monkeypatch.setattr(gemini_service, "generate", fake_generate)
    r = client.post("/api/ai/chat", json=_payload(), headers=AUTH)
    assert r.status_code == 502
