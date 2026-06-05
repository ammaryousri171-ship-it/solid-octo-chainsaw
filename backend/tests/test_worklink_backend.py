"""WorkLink backend integration tests.

Covers: auth, categories, workers, jobs (post/bid/accept/status),
bookings, reviews, chat (REST + websocket), AI recommendations,
payments (simulated), admin, and role gating.
"""
import os
import time
import json
import uuid
import asyncio
import pytest
import requests
import websockets

API = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/") + "/api"
WS_BASE = API.replace("https://", "wss://").replace("http://", "ws://")


# -------------------- AUTH --------------------
class TestAuth:
    def test_login_admin(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": "admin@worklink.com", "password": "Admin@123"}, timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert "access_token" in d and d["user"]["role"] == "admin"

    def test_login_client(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": "client@worklink.com", "password": "Client@123"}, timeout=30)
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "client"

    def test_login_worker(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": "mohammed@worklink.com", "password": "Worker@123"}, timeout=30)
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "worker"

    def test_login_invalid(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": "admin@worklink.com", "password": "wrong"}, timeout=30)
        assert r.status_code == 401

    def test_register_client_and_login(self, http):
        em = f"TEST_client_{uuid.uuid4().hex[:8]}@worklink.com"
        r = http.post(f"{API}/auth/register", json={
            "email": em, "password": "Pass@1234",
            "full_name": "TEST Client", "role": "client", "language": "en",
        }, timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["email"] == em
        assert body["user"]["role"] == "client"
        # GET me to verify persistence
        h = {"Authorization": f"Bearer {body['access_token']}"}
        me = http.get(f"{API}/auth/me", headers=h, timeout=30)
        assert me.status_code == 200
        assert me.json()["email"] == em

    def test_register_worker_initializes_profile(self, http):
        em = f"TEST_worker_{uuid.uuid4().hex[:8]}@worklink.com"
        r = http.post(f"{API}/auth/register", json={
            "email": em, "password": "Pass@1234",
            "full_name": "TEST Worker", "role": "worker",
        }, timeout=30)
        assert r.status_code == 200
        u = r.json()["user"]
        assert u["role"] == "worker"
        assert u["worker_profile"] is not None
        assert u["worker_profile"]["category"] == "general"

    def test_register_duplicate_email(self, http):
        r = http.post(f"{API}/auth/register", json={
            "email": "client@worklink.com", "password": "x",
            "full_name": "dup", "role": "client",
        }, timeout=30)
        assert r.status_code == 400

    def test_me_requires_token(self, http):
        r = http.get(f"{API}/auth/me", timeout=30)
        assert r.status_code == 401

    def test_update_me(self, http, client_auth):
        new_name = f"TEST Sarah {uuid.uuid4().hex[:4]}"
        r = http.put(f"{API}/auth/me",
                     headers=client_auth["headers"],
                     json={"full_name": new_name, "language": "ar", "phone": "+966500000099"},
                     timeout=30)
        assert r.status_code == 200
        assert r.json()["full_name"] == new_name
        assert r.json()["language"] == "ar"
        # restore name
        http.put(f"{API}/auth/me", headers=client_auth["headers"],
                 json={"full_name": "Sarah Ahmed", "language": "en"}, timeout=30)


# -------------------- CATEGORIES --------------------
class TestCategories:
    def test_categories_count_and_shape(self, http):
        r = http.get(f"{API}/categories", timeout=30)
        assert r.status_code == 200
        cats = r.json()
        assert isinstance(cats, list)
        assert len(cats) == 13
        for c in cats:
            for k in ("id", "name_en", "name_ar", "name_ur", "icon"):
                assert k in c


# -------------------- WORKERS --------------------
class TestWorkers:
    def test_list_workers(self, http):
        r = http.get(f"{API}/workers", timeout=30)
        assert r.status_code == 200
        ws = r.json()
        assert len(ws) >= 8
        # ensure no hashed_password in any record
        for w in ws:
            assert "hashed_password" not in w
            assert w["role"] == "worker"

    def test_filter_by_category(self, http):
        r = http.get(f"{API}/workers", params={"category": "plumbing"}, timeout=30)
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        for w in items:
            assert w["worker_profile"]["category"] == "plumbing"

    def test_filter_by_city(self, http):
        r = http.get(f"{API}/workers", params={"city": "Riyadh"}, timeout=30)
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        for w in items:
            assert "riyadh" in w["worker_profile"]["city"].lower()

    def test_filter_by_min_rating(self, http):
        r = http.get(f"{API}/workers", params={"min_rating": 4.0}, timeout=30)
        assert r.status_code == 200
        for w in r.json():
            assert w["rating_avg"] >= 4.0

    def test_search_q(self, http):
        r = http.get(f"{API}/workers", params={"q": "wiring"}, timeout=30)
        assert r.status_code == 200
        # Ali has 'wiring' skill
        emails = [w["email"] for w in r.json()]
        assert any("ali@" in e for e in emails)

    def test_get_worker_with_reviews(self, http):
        ws = http.get(f"{API}/workers", params={"category": "plumbing"}, timeout=30).json()
        wid = ws[0]["id"]
        r = http.get(f"{API}/workers/{wid}", timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body["id"] == wid
        assert "reviews" in body and isinstance(body["reviews"], list)

    def test_get_worker_404(self, http):
        r = http.get(f"{API}/workers/nonexistent-id", timeout=30)
        assert r.status_code == 404


# -------------------- JOBS + BIDS + BOOKING --------------------
class TestJobsFlow:
    def test_client_posts_job(self, http, client_auth, job_flow_data):
        payload = {
            "title": "TEST Fix kitchen sink",
            "description": "Leaking pipe under the sink",
            "category": "plumbing",
            "budget": 200,
            "city": "Riyadh",
            "address": "123 Test St",
            "urgency": "normal",
        }
        r = http.post(f"{API}/jobs", headers=client_auth["headers"], json=payload, timeout=30)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["status"] == "open"
        assert j["client_id"] == client_auth["user"]["id"]
        assert "_id" not in j
        job_flow_data["job_id"] = j["id"]

    def test_worker_cannot_post_job(self, http, worker_auth):
        r = http.post(f"{API}/jobs", headers=worker_auth["headers"], json={
            "title": "x", "description": "x", "category": "plumbing",
            "budget": 10, "city": "Riyadh",
        }, timeout=30)
        assert r.status_code == 403

    def test_list_jobs(self, http, job_flow_data):
        r = http.get(f"{API}/jobs", timeout=30)
        assert r.status_code == 200
        assert any(j["id"] == job_flow_data["job_id"] for j in r.json())

    def test_get_job_by_id(self, http, job_flow_data):
        r = http.get(f"{API}/jobs/{job_flow_data['job_id']}", timeout=30)
        assert r.status_code == 200
        assert "bids" in r.json()

    def test_worker_bids(self, http, worker_auth, job_flow_data):
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/bid",
                      headers=worker_auth["headers"],
                      json={"job_id": job_flow_data["job_id"], "amount": 180,
                            "message": "I can do it tomorrow", "estimated_days": 1},
                      timeout=30)
        assert r.status_code == 200, r.text
        bid = r.json()
        assert bid["status"] == "pending"
        assert bid["worker_id"] == worker_auth["user"]["id"]
        job_flow_data["bid_id"] = bid["id"]

    def test_worker2_bids(self, http, worker2_auth, job_flow_data):
        # second worker can also bid
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/bid",
                      headers=worker2_auth["headers"],
                      json={"job_id": job_flow_data["job_id"], "amount": 220,
                            "message": "Premium service", "estimated_days": 2},
                      timeout=30)
        assert r.status_code == 200

    def test_bids_count_incremented(self, http, job_flow_data):
        r = http.get(f"{API}/jobs/{job_flow_data['job_id']}", timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body["bids_count"] >= 2
        assert len(body["bids"]) >= 2

    def test_client_cannot_bid(self, http, client_auth, job_flow_data):
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/bid",
                      headers=client_auth["headers"],
                      json={"job_id": job_flow_data["job_id"], "amount": 100,
                            "message": "x", "estimated_days": 1},
                      timeout=30)
        assert r.status_code == 403

    def test_accept_bid_creates_booking(self, http, client_auth, job_flow_data):
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/accept-bid/{job_flow_data['bid_id']}",
                      headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "booking" in body
        b = body["booking"]
        assert b["job_id"] == job_flow_data["job_id"]
        assert b["status"] == "accepted"
        assert b["payment_status"] == "pending"
        job_flow_data["booking_id"] = b["id"]
        # verify job updated
        j = http.get(f"{API}/jobs/{job_flow_data['job_id']}", timeout=30).json()
        assert j["status"] == "accepted"
        assert j["assigned_worker_id"] is not None

    def test_update_job_status(self, http, client_auth, job_flow_data):
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/status",
                      headers=client_auth["headers"],
                      params={"status_val": "in_progress"}, timeout=30)
        assert r.status_code == 200
        j = http.get(f"{API}/jobs/{job_flow_data['job_id']}", timeout=30).json()
        assert j["status"] == "in_progress"

    def test_non_participant_cannot_update_status(self, http, worker2_auth, job_flow_data):
        r = http.post(f"{API}/jobs/{job_flow_data['job_id']}/status",
                      headers=worker2_auth["headers"],
                      params={"status_val": "completed"}, timeout=30)
        assert r.status_code == 403


# -------------------- BOOKINGS --------------------
class TestBookings:
    def test_client_creates_direct_booking(self, http, client_auth, booking_flow):
        worker = http.get(f"{API}/workers", params={"category": "carpentry"}, timeout=30).json()[0]
        r = http.post(f"{API}/bookings", headers=client_auth["headers"], json={
            "worker_id": worker["id"],
            "job_title": "TEST Build cabinet",
            "description": "Custom kitchen cabinet",
            "scheduled_date": "2026-02-01T10:00:00Z",
            "city": "Jeddah",
            "estimated_amount": 500,
        }, timeout=30)
        assert r.status_code == 200, r.text
        b = r.json()
        assert b["status"] == "pending"
        assert b["worker_id"] == worker["id"]
        booking_flow["booking_id"] = b["id"]
        booking_flow["worker_id"] = worker["id"]

    def test_worker_cannot_create_booking(self, http, worker_auth):
        r = http.post(f"{API}/bookings", headers=worker_auth["headers"], json={
            "worker_id": worker_auth["user"]["id"],
            "job_title": "x", "description": "x",
            "scheduled_date": "2026-02-01T10:00:00Z",
            "city": "Riyadh", "estimated_amount": 1,
        }, timeout=30)
        assert r.status_code == 403

    def test_client_lists_own_bookings(self, http, client_auth, booking_flow):
        r = http.get(f"{API}/bookings", headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200
        items = r.json()
        assert any(b["id"] == booking_flow["booking_id"] for b in items)
        # all bookings should belong to this client
        for b in items:
            assert b["client_id"] == client_auth["user"]["id"]

    def test_worker_sees_own_bookings_only(self, http, worker_auth):
        r = http.get(f"{API}/bookings", headers=worker_auth["headers"], timeout=30)
        assert r.status_code == 200
        for b in r.json():
            assert b["worker_id"] == worker_auth["user"]["id"]

    def test_admin_sees_all(self, http, admin_auth):
        r = http.get(f"{API}/bookings", headers=admin_auth["headers"], timeout=30)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_booking_status_update(self, http, client_auth, booking_flow):
        r = http.post(f"{API}/bookings/{booking_flow['booking_id']}/status",
                      headers=client_auth["headers"],
                      params={"status_val": "confirmed"}, timeout=30)
        assert r.status_code == 200


# -------------------- REVIEWS --------------------
class TestReviews:
    def test_post_review_updates_worker_rating(self, http, client_auth, booking_flow):
        worker_id = booking_flow["worker_id"]
        booking_id = booking_flow["booking_id"]

        r = http.post(f"{API}/reviews", headers=client_auth["headers"], json={
            "worker_id": worker_id, "booking_id": booking_id,
            "rating": 5, "comment": "TEST excellent work",
        }, timeout=30)
        assert r.status_code == 200
        rev = r.json()
        assert rev["rating"] == 5

        # Verify worker rating recalculated from actual reviews collection
        after = http.get(f"{API}/workers/{worker_id}", timeout=30).json()
        # Worker's rating_count should reflect # of real review docs (>=1)
        real_count = len(http.get(f"{API}/reviews/{worker_id}", timeout=30).json())
        assert after["rating_count"] == real_count
        assert after["rating_count"] >= 1
        assert isinstance(after["rating_avg"], (int, float))
        assert 0 < after["rating_avg"] <= 5

    def test_invalid_rating(self, http, client_auth, booking_flow):
        r = http.post(f"{API}/reviews", headers=client_auth["headers"], json={
            "worker_id": booking_flow["worker_id"], "booking_id": booking_flow["booking_id"],
            "rating": 6, "comment": "bad",
        }, timeout=30)
        assert r.status_code == 400

    def test_worker_cannot_post_review(self, http, worker_auth, booking_flow):
        r = http.post(f"{API}/reviews", headers=worker_auth["headers"], json={
            "worker_id": booking_flow["worker_id"], "booking_id": booking_flow["booking_id"],
            "rating": 5, "comment": "self",
        }, timeout=30)
        assert r.status_code == 403

    def test_list_reviews(self, http, booking_flow):
        r = http.get(f"{API}/reviews/{booking_flow['worker_id']}", timeout=30)
        assert r.status_code == 200
        items = r.json()
        assert len(items) >= 1
        assert any("TEST excellent work" == it.get("comment") for it in items)


# -------------------- CHAT --------------------
class TestChat:
    def test_send_message_rest(self, http, client_auth, worker_auth):
        r = http.post(
            f"{API}/messages",
            headers=client_auth["headers"],
            params={"recipient_id": worker_auth["user"]["id"], "content": "TEST hello from client"},
            timeout=30,
        )
        assert r.status_code == 200, r.text
        m = r.json()
        assert m["content"] == "TEST hello from client"
        assert m["sender_id"] == client_auth["user"]["id"]

    def test_get_messages(self, http, client_auth, worker_auth):
        r = http.get(f"{API}/messages/{worker_auth['user']['id']}",
                     headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200
        msgs = r.json()
        assert any("TEST hello from client" == m["content"] for m in msgs)

    def test_list_conversations(self, http, client_auth, worker_auth):
        r = http.get(f"{API}/conversations", headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200
        convs = r.json()
        assert any(c["other_id"] == worker_auth["user"]["id"] for c in convs)
        for c in convs:
            if c["other_id"] == worker_auth["user"]["id"]:
                assert "other_name" in c

    def test_websocket_chat(self, client_auth, worker_auth):
        async def _run():
            url_c = (f"{WS_BASE}/ws/chat?token={client_auth['token']}"
                     f"&other={worker_auth['user']['id']}")
            url_w = (f"{WS_BASE}/ws/chat?token={worker_auth['token']}"
                     f"&other={client_auth['user']['id']}")
            async with websockets.connect(url_w) as ws_w:
                async with websockets.connect(url_c) as ws_c:
                    await asyncio.sleep(0.5)
                    await ws_c.send(json.dumps({"content": "TEST ws ping", "type": "text"}))
                    # worker should receive
                    raw = await asyncio.wait_for(ws_w.recv(), timeout=10)
                    data = json.loads(raw)
                    assert data["content"] == "TEST ws ping"
                    assert data["sender_id"] == client_auth["user"]["id"]

        asyncio.run(_run())

    def test_websocket_invalid_token_rejected(self, worker_auth):
        async def _run():
            url = f"{WS_BASE}/ws/chat?token=badtoken&other={worker_auth['user']['id']}"
            try:
                async with websockets.connect(url) as ws:
                    # Should be closed immediately
                    await asyncio.wait_for(ws.recv(), timeout=5)
                    return False
            except Exception:
                return True
        assert asyncio.run(_run())


# -------------------- AI RECOMMENDATIONS --------------------
class TestAI:
    def test_recommend_workers(self, http, client_auth):
        r = http.post(f"{API}/ai/recommend-workers",
                      headers=client_auth["headers"],
                      json={"job_description": "I need a reliable plumber to fix a leaking sink urgently.",
                            "category": "plumbing", "city": "Riyadh"},
                      timeout=120)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "recommendations" in body
        assert "rationale" in body
        recs = body["recommendations"]
        # Must return up to 5 plumbers
        assert isinstance(recs, list)
        assert 1 <= len(recs) <= 5
        for rec in recs:
            assert rec["worker_profile"]["category"] == "plumbing"
            assert "ai_score" in rec
            assert "ai_reason" in rec

    def test_recommend_empty_category(self, http, client_auth):
        # Use a real category but description should still process
        r = http.post(f"{API}/ai/recommend-workers",
                      headers=client_auth["headers"],
                      json={"job_description": "Welder needed",
                            "category": "welding", "city": "Riyadh"},
                      timeout=120)
        assert r.status_code == 200


# -------------------- PAYMENTS --------------------
class TestPayments:
    def test_payment_marks_booking_paid(self, http, client_auth, booking_flow):
        r = http.post(f"{API}/payments", headers=client_auth["headers"], json={
            "booking_id": booking_flow["booking_id"],
            "amount": 500, "method": "stripe",
        }, timeout=30)
        assert r.status_code == 200, r.text
        p = r.json()
        assert p["status"] == "succeeded"
        assert p["transaction_ref"].startswith("WL-")
        # verify booking payment_status updated
        bookings = http.get(f"{API}/bookings", headers=client_auth["headers"], timeout=30).json()
        b = next((x for x in bookings if x["id"] == booking_flow["booking_id"]), None)
        assert b is not None and b["payment_status"] == "paid"

    def test_list_payments(self, http, client_auth):
        r = http.get(f"{API}/payments", headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200
        assert isinstance(r.json(), list)
        for p in r.json():
            assert p["client_id"] == client_auth["user"]["id"]

    def test_invoice(self, http, client_auth, booking_flow):
        r = http.get(f"{API}/invoices/{booking_flow['booking_id']}",
                     headers=client_auth["headers"], timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert "booking" in body and "payment" in body
        assert body["invoice_no"].startswith("INV-")

    def test_payment_for_missing_booking(self, http, client_auth):
        r = http.post(f"{API}/payments", headers=client_auth["headers"], json={
            "booking_id": "nonexistent", "amount": 10, "method": "stripe",
        }, timeout=30)
        assert r.status_code == 404


# -------------------- ADMIN --------------------
class TestAdmin:
    def test_admin_stats(self, http, admin_auth):
        r = http.get(f"{API}/admin/stats", headers=admin_auth["headers"], timeout=30)
        assert r.status_code == 200
        d = r.json()
        for k in ("users", "workers", "clients", "jobs", "bookings", "revenue"):
            assert k in d
        assert d["workers"] >= 8
        assert d["revenue"] > 0

    def test_admin_users(self, http, admin_auth):
        r = http.get(f"{API}/admin/users", headers=admin_auth["headers"], timeout=30)
        assert r.status_code == 200
        users = r.json()
        assert len(users) >= 10
        for u in users:
            assert "hashed_password" not in u

    def test_non_admin_stats_forbidden(self, http, client_auth):
        r = http.get(f"{API}/admin/stats", headers=client_auth["headers"], timeout=30)
        assert r.status_code == 403

    def test_worker_admin_users_forbidden(self, http, worker_auth):
        r = http.get(f"{API}/admin/users", headers=worker_auth["headers"], timeout=30)
        assert r.status_code == 403

    def test_no_token_admin_forbidden(self, http):
        r = http.get(f"{API}/admin/stats", timeout=30)
        assert r.status_code == 401
