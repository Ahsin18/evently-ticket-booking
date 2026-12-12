import importlib
import os
import pytest
import app.security as security


def test_security_refuses_missing_or_default_secret_key(monkeypatch):
    original_key = os.environ.get("SECRET_KEY", "test-secret-key-for-pytest-only-32chars")
    try:
        monkeypatch.delenv("SECRET_KEY", raising=False)
        with pytest.raises(RuntimeError):
            importlib.reload(security)

        monkeypatch.setenv("SECRET_KEY", "   ")
        with pytest.raises(RuntimeError):
            importlib.reload(security)
    finally:
        monkeypatch.setenv("SECRET_KEY", original_key)
        importlib.reload(security)