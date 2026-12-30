# SafeReport

## Setup (Node 22.13+ or 24, no packages)
    export DATA_KEY=$(openssl rand -hex 32)   # keep it: losing it loses all data
    export ADMIN_PASSWORD='choose-a-long-password'
    node server.js
Open http://localhost:3000. Staff page: /#staff.
Production: set TLS_KEY and TLS_CERT, or use an HTTPS proxy. Image fingerprinting needs HTTPS or localhost.

## API (JSON)
| Method and path | Auth | Purpose |
|---|---|---|
| POST /api/cases | none | category, details, consent, files[], fingerprint |
| GET /api/me | x-ref, x-key | read own case |
| POST /api/me/personal, reply, removal, delete | x-ref, x-key | update own case (removal is simulated) |
| POST /api/admin/login | password | 15 minute token |
| GET /api/admin/cases, cases/:ref, files/:id, audit | x-token | review |
| POST /api/admin/cases/:ref | x-token | status, message |

## Database (SQLite)
cases, files, messages, audit. See the schema at the top of server.js.

## Security and privacy
AES-256-GCM for details, contacts, messages and files. Access keys stored hashed. Parameterised SQL. Text-only DOM rendering and CSP against XSS. No cookies, so no CSRF session to ride. Rate limits (in memory). Audit log. 90 day purge.

## Before real use
One shared admin password (add individual accounts, roles and MFA). No malware scanning of uploads. No authority or platform integration. To add one, replace the `/api/me/removal` branch and show success only on the provider's confirmation. Get legal and security review.

## Sample test data (fictional, development only)
    curl -X POST localhost:3000/api/cases -H 'Content-Type: application/json' -d '{"category":"phishing","consent":true,"details":{"what":"TEST: fake bank message","platform":"SMS"}}'
