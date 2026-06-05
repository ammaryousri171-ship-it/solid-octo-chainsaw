#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  WorkLink: A modern professional SaaS mobile/web app connecting clients with workers/contractors
  across multiple industries. MVP: Client & worker registration (JWT Auth), multi-language (EN, AR-RTL,
  UR-RTL), AI-powered worker recommendations (Emergent LLM/Claude), Stripe & PayPal payments (simulated),
  real-time chat (WebSocket), job posting, bidding, booking/scheduling, reviews, and an Admin dashboard.

backend:
  - task: "Auth - register & login (JWT, multi-role)"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Scaffolded by previous fork, never tested. bcrypt + pyjwt. Seed creates admin/client/8 workers."
  - task: "Categories & Workers listing/filtering"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "GET /api/categories, GET /api/workers with category/city/rating/q filters, GET /api/workers/{id}."
  - task: "Jobs - post/list/get, bidding, accept-bid -> auto booking"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Role-gated. Client posts job, worker bids, client accepts -> booking auto-created."
  - task: "Bookings create/list/status"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Client creates direct booking; list scoped by role."
  - task: "Reviews create + worker rating aggregation"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Client posts review, recalculates rating_avg/count."
  - task: "Chat - REST messages + conversations + WebSocket"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "GET /api/conversations, GET /api/messages/{other}, POST /api/messages, WS /api/ws/chat."
  - task: "AI worker recommendations (Emergent LLM/Claude)"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "POST /api/ai/recommend-workers using claude-sonnet-4-5. Has rating-based fallback on error."
  - task: "Payments (simulated) & invoices"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "POST /api/payments simulates success, marks booking paid; GET /api/invoices/{booking}."
  - task: "Admin stats & users"
    implemented: true
    working: "NA"
    file: "backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "GET /api/admin/stats, GET /api/admin/users (admin-only)."

frontend:
  - task: "Landing + language selection + auth (login/register)"
    implemented: true
    working: "NA"
    file: "frontend/app/index.tsx, frontend/app/(auth)/*"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Landing renders with EN/AR/UR selection. Auth context stores token+user in storage."
  - task: "Tabs - home, search, jobs, chat, profile, admin"
    implemented: true
    working: "NA"
    file: "frontend/app/(tabs)/*"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Role-based tabs. Needs validation of data binding & navigation."
  - task: "Detail screens - worker, job, chat, booking, job-post, worker-edit"
    implemented: true
    working: "NA"
    file: "frontend/app/worker/[id].tsx, job/[id].tsx, chat/[id].tsx, booking/[id].tsx, job-post.tsx, worker-edit.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        -working: "NA"
        -agent: "main"
        -comment: "Scaffolded, never tested end-to-end."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 0
  run_ui: false

test_plan:
  current_focus:
    - "Auth - register & login (JWT, multi-role)"
    - "Jobs - post/list/get, bidding, accept-bid -> auto booking"
    - "Chat - REST messages + conversations + WebSocket"
    - "AI worker recommendations (Emergent LLM/Claude)"
    - "Bookings create/list/status"
  stuck_tasks: []
  test_all: true
  test_priority: "high_first"

agent_communication:
    -agent: "main"
    -message: |
      Forked job. Entire backend+frontend was scaffolded by previous agent and NEVER tested.
    -agent: "testing"
    -message: |
      Backend iter1: 54/54 pytest passed. Frontend iter2: 12/14 passed; critical modal-overflow bug
      (booking/bid/payment/review confirm buttons off-screen). Frontend iter3 retest: 6/6 modal flows
      pass after ScrollView+maxHeight fix. AI recommend falls back to rating-based due to Emergent LLM
      budget cap (flow works, returns 200).
    -agent: "main"
    -message: |
      Applied fixes: (1) accept-bid idempotency (rejects if job not open), (2) payment ownership check,
      (3) CORS allow_credentials=False (Bearer-token auth), (4) wrapped all 4 bottom-sheet modals in
      ScrollView+maxHeight 88%, (5) null guards on worker/[id].tsx, (6) disambiguated register testIDs,
      (7) guarded booking/[id].tsx fetch on token to fix reload 401 race. All verified working.
      NOTE: Payments are SIMULATED (no real Stripe/PayPal call). AI ranking effectively disabled until
      Emergent LLM budget is raised (graceful fallback active).