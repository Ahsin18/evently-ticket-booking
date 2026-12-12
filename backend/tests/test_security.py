import importlib
import pytest
import app.security as security


def test_security_refuses_missing_or_default_secret_key(monkeypatch):
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError):
        importlib.reload(security)

    monkeypatch.setenv("SECRET_KEY", "   ")
    with pytest.raises(RuntimeError):
        importlib.reload(security)