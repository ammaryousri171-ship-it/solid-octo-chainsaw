"""
Targeted retest for two refactored endpoints:
- GET /api/admin/stats (aggregation-based revenue)
- GET /api/conversations (batched $in user enrichment)
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://link-workers.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@worklink.com", "password": "Admin@123"}
CLIENT = {"email": "client@worklink.com", "password": "Client@123"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"login failed for {creds['email']}: {r.status_code} {r.text}"
    data = r.json()
    token = data.get("token") or data.get("access_token")
    assert token, f"no token in login response: {data}"
    return token


@pytest.fixture(scope="module")
def admin_token():
    return _login(ADMIN)


@pytest.fixture(scope="module")
def client_token():
    return _login(CLIENT)


# --- /api/admin/stats ---
class TestAdminStats:
    def test_admin_stats_success(self, admin_token):
        r = requests.get(
            f"{API}/admin/stats",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=30,
        )
        assert r.status_code == 200, f"unexpected status: {r.status_code} body={r.text}"
        data = r.json()
        # Required fields
        for key in ("users", "workers", "clients", "jobs", "bookings", "revenue"):
            assert key in data, f"missing key '{key}' in stats response: {data}"
        # Type/value validations
        for key in ("users", "workers", "clients", "jobs", "bookings"):
            assert isinstance(data[key], int), f"{key} should be int, got {type(data[key]).__name__}"
            assert data[key] >= 0, f"{key} should be >= 0, got {data[key]}"
        assert isinstance(data["revenue"], (int, float)), f"revenue must be numeric, got {type(data['revenue']).__name__}"
        assert data["revenue"] >= 0, f"revenue should be >= 0, got {data['revenue']}"
        print(f"admin/stats OK: {data}")

    def test_admin_stats_forbidden_for_client(self, client_token):
        r = requests.get(
            f"{API}/admin/stats",
            headers={"Authorization": f"Bearer {client_token}"},
            timeout=30,
        )
        assert r.status_code == 403, f"expected 403 for non-admin, got {r.status_code} body={r.text}"

    def test_admin_stats_unauthorized_without_token(self):
        r = requests.get(f"{API}/admin/stats", timeout=30)
        assert r.status_code in (401, 403), f"expected 401/403 without token, got {r.status_code}"


# --- /api/conversations ---
class TestConversations:
    def test_conversations_for_client(self, client_token):
        r = requests.get(
            f"{API}/conversations",
            headers={"Authorization": f"Bearer {client_token}"},
            timeout=30,
        )
        assert r.status_code == 200, f"unexpected status: {r.status_code} body={r.text}"
        data = r.json()
        assert isinstance(data, list), f"expected list, got {type(data).__name__}"
        print(f"conversations count for client: {len(data)}")
        # Enrichment validation
        for idx, conv in enumerate(data):
            # Required enriched fields from batched $in lookup
            assert "other_name" in conv, f"conv[{idx}] missing 'other_name': {conv}"
            assert "other_avatar" in conv, f"conv[{idx}] missing 'other_avatar': {conv}"
            assert "other_role" in conv, f"conv[{idx}] missing 'other_role': {conv}"
            # other_name should be populated (string, non-empty for valid users)
            assert conv["other_name"] is not None, f"conv[{idx}] other_name is None"
            # other_role should be a sensible role string
            assert conv["other_role"] in (
                "worker", "client", "admin", None, ""
            ) or isinstance(conv["other_role"], str), f"conv[{idx}] unexpected other_role: {conv['other_role']}"
            # Mongo _id should not leak
            assert "_id" not in conv, f"conv[{idx}] leaks mongo _id: {conv}"

    def test_conversations_for_admin(self, admin_token):
        r = requests.get(
            f"{API}/conversations",
            headers={"Authorization": f"Bearer {admin_token}"},
            timeout=30,
        )
        assert r.status_code == 200, f"unexpected status: {r.status_code} body={r.text}"
        assert isinstance(r.json(), list)

    def test_conversations_unauthorized(self):
        r = requests.get(f"{API}/conversations", timeout=30)
        assert r.status_code in (401, 403), f"expected 401/403, got {r.status_code}"
