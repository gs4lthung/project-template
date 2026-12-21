# Security standards: {{PROJECT_NAME}}

> Mandatory for all code in the repo, including AI-written code. This is the detailed security source; the short checklist in `docs/06` section 8 points here.
> This is the **technology-independent** part. Concrete practice for the framework and platform (where secrets live, header config, CSP, rate limiting…) is in the stack docs.

## 1. General principles

1. **Do not trust client data.** Forms, URLs, headers, cookies, JSON bodies, hidden fields, browser storage: the user controls all of them. Re-check on the server, every time.
2. **Deny by default.** New pages, actions and endpoints start blocked, then get opened. A missing condition returns an error, never "let it through for now".
3. **Least privilege.** Queries select only the columns needed. Components receive only the data they display. Database roles have only the permissions needed. Secrets go only to the service that needs them.
4. **Defense in depth.** One failed layer must not expose data.
5. **Fail closed.** If a check service (anti-bot, auth) has a network error, treat it as failed. If settings cannot be read, use a safe default; do not disable limits.
6. **Personal data needs the most protection.** Identify early which data is the product's most sensitive and design around it.

## 2. Authentication and authorization

- **The permission check is the first line** of every page, action and endpoint that requires login. Even if the layout or UI already checked: server actions can be called directly over HTTP without the UI.
- Check account role and lock status **on every request**, so locking an account takes effect on the next request.
- Users cannot assign their own role or status through the API.
- Server actions follow this order: check permission → validate → read → pure function → write in a transaction → audit.
- **Check ownership inside the write statement** (ownership condition in the `WHERE`), then check the affected row count. Do not read then compare in code: easy to forget, and leaves a gap between read and write.
- Not found and not permitted return the same "not found" error, so you do not reveal that data exists.
- Keep a permission matrix (who can do what) as the source of truth. Update the matrix first when adding a new action.
- Admin accounts: use two-factor auth, no self-registration, and limit login attempts.
- Endpoints that accept `POST` from the browser need a CSRF layer (check `Origin` or equivalent).

## 3. Input validation

- **Validate every input with a schema**: forms, JSON bodies, server action parameters, URL parameters.
- **Every string has a length limit**, as a named constant. Unbounded strings are a way to burn server CPU.
- **URL parameters** are read safely: ignore unknown values instead of returning 500; page numbers have upper and lower bounds.
- **Ids** are checked for format before touching the DB.
- Data with a standard format (phone number, email…) always goes through **one** shared normalization function; no scattered ad-hoc regexes.
- **Do not trust hidden fields.** Ids, statuses, prices, permissions sent from a form are only a "request"; the server must re-check against the DB (does it exist, is the status right, who owns it).
- Errors returned to users contain no technical details or other people's data.

## 4. Personal data

- **Do not return personal data when not needed.** Public page queries do not select sensitive columns. If you only need "yes or no", send only a true/false value to the browser.
- Sensitive data never goes into HTML, metadata, props sent to the browser, URLs, or logs.
- Admin-only data is read only in the admin app.
- Do not collect personal data the product does not need.
- IP and user agent (if stored for counting or limiting) are stored as **hashes with a secret salt**, never raw.
- Each type of personal data has a **retention period** and automatic cleanup on expiry. When adding a column or table with personal data, add it to the retention table.
- Have a process for **deleting data on request** from the data subject.
- Sensitive responses set `Cache-Control: no-store`. Pages with a logged-in user's private data must not be shared-cached.

## 5. Abuse prevention

- **Rate limit** login and every public endpoint that writes or exposes data. Counters live in a store shared across instances, not in one process's memory.
- Take the IP from a header set by the infrastructure. **Never** trust client-sent `X-Forwarded-For` or `X-Real-IP`. Count IPv6 by range, because one machine gets a whole range and can rotate addresses.
- Public actions that bots can easily abuse get an anti-bot layer, with the token checked **on the server**, failing closed.
- **Honest but generic messages.** When outsiders hit a filter or blocklist, say only "Cannot complete this action" or similar; **do not** say which rule matched, so attackers cannot probe the rules. Details are shown only to admins.
- Every new public endpoint must answer: who can call it, how many times, what happens under a burst, does it need anti-bot.

## 6. Database

- **Parameterized queries only.** Never build SQL by concatenating external data. `LIKE` with user input must escape wildcards.
- **Conditional state transitions**: write with the expected-state condition, then check the row count. Increment counters in SQL.
- Multiple writes use a transaction; no network calls inside it.
- **Least-privilege roles in production:** the app uses a role with only read/write on the app's tables; migrations use a separate role with DDL rights; set a statement timeout.
- Migrations must be reviewed by a person before commit. Never edit a migration that has run.
- Enable backups with point-in-time recovery and test a real restore before launch.

## 7. Output, XSS and headers

- Do not render raw HTML from user input. Where injection is unavoidable (e.g. JSON-LD), escape it and block it with lint everywhere else.
- **Do not render user-entered URLs as links** without normalizing: allow only `http:`/`https:`, never let `javascript:` through; external links carry `rel="nofollow ugc noopener noreferrer"`.
- **Uploads:** check file size and **real type from the leading bytes**, which must match the declared type; store under a random key; sensitive files are not served publicly.
- **Security headers** on every response:

| Header                      | Suggested value                                                               |
| --------------------------- | ----------------------------------------------------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`                                         |
| `X-Content-Type-Options`    | `nosniff`                                                                     |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                             |
| `X-Frame-Options`           | `DENY` (admin pages), `SAMEORIGIN` or `DENY` (other pages)                    |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()` (disable what is unused)           |
| `Content-Security-Policy`   | Allow scripts, styles, connections only from own domain and declared services |

- **CSP:** no `unsafe-inline` for scripts where possible (use nonces); shared-cached pages that cannot use nonces state the reason and still restrict sources. Adding a new external service (script, iframe, browser-called API) means adding its host to the CSP. Have a test that catches CSP violations on the main pages.

## 8. Secrets and configuration

- Secrets live **only** in the environment's secret store (local file blocked by `.gitignore`, the platform's secret store, GitHub Secrets for CI).
- **Never** put secrets in code, comments, logs, URLs (query string), error messages, screenshots or commits.
- `.gitignore` blocks every real env file. Example files (`.env.example`…) contain only fake values or public test keys.
- Test keys and local passwords are used only locally and in CI. Never reuse them in real environments.
- CI generates **single-use** secrets per job (random), stored nowhere.
- Secrets stored in the DB (if any) are encrypted with a key kept outside the DB; the UI shows only the last few characters.
- **Rotate a leaked secret immediately** (section 11); do not wait to see whether anyone used it.

## 9. Dependencies and supply chain

- **Do not add a dependency without stating why.** Before adding: verify the exact name on the registry (tools have installed look-alike packages), download count, maintainers, source repo, release date. Priority: don't add → use what exists → a popular, maintained package.
- CI installs with a **frozen lockfile**; the lockfile is always committed and reviewed when it changes.
- Allow install scripts only for approved packages. Do not install releases that are too new; exceptions must state the reason in the PR.
- **Dependabot** opens periodic update PRs for dependencies and actions into `staging`; enable Dependabot alerts and security updates. PR handling is in `docs/11` section 5.
- **Audit dependencies** with the package manager's audit command or a scanner on every PR. Transitive dependencies pinned by a parent are patched with `overrides`.
- **Scan for secrets with gitleaks** in CI, over the full git history on every PR and every push.
- **Scan for secrets before commit** (`.githooks/pre-commit` → `scripts/hooks/secret-scan.mjs`): blocks env files, private keys and common key patterns locally, and also runs gitleaks if installed. A secret that reached the remote must be rotated, so blocking early is much cheaper. False positive: add `gitleaks:allow` at the end of the line.
- GitHub Actions: use official actions, pinned to a commit SHA with a version comment (`@<sha> # v4.4.0`); workflows declare `permissions: contents: read`.

## 10. Logging, audit and monitoring

### 10.1 Audit

- Sensitive actions (approve, lock, delete, edit blocklist, edit settings, edit permissions) write an audit record **in the same transaction** as the write, with before/after state.
- Actions done automatically by the system are audited too, with an empty actor.
- The app has no way to edit or delete audit records. Personal data in audit is masked when its retention period ends.

### 10.2 Never log

- Personal data (phone, email, raw IP, raw user agent), tokens, cookies, the `Authorization` header, secrets.
- **The raw error object from the DB library**: its message often contains the statement's parameter values. When logging DB errors, log only the error name and code.
- Errors sent to the monitoring tool must have personal data masked first.

### 10.3 Monitoring

- Enable logging and error monitoring in every real environment.
- Write structured events (single-line JSON, no personal data) for abuse signals: rate limit exceeded, failed login. Set alerts on those events and cost alerts.

## 11. Incident response

Whoever finds it does step 1 immediately, then tells the project owner. After each incident: record it in `docs/09` (symptom → cause → fix → prevention) and add a test or lint rule that blocks recurrence.

**Personal data leak (in HTML, payload, logs, cache):**

1. Fix and deploy the patch. If cached: purge the cache for the affected URLs.
2. Determine scope: which data, since when, whether search engines indexed it.
3. Delete logs containing the data if the platform allows.
4. Notify affected people. For a wide leak, check notification obligations under current data protection law.

**Secret leak:**

1. Rotate the secret in the secret store immediately and redeploy.
2. If a session-signing secret leaked: after rotating, delete all sessions to force re-login.
3. Leaked in a commit: rotating is mandatory; removing it from Git history does not replace rotation.

**Admin account compromised:**

1. Lock the account (effective on the next request), delete all its sessions, change the password.
2. Review audit by actor to see what was done, and revert.
3. Check that protections (2FA, access limits) are enabled.

## 12. Checklist for every PR

- [ ] New pages, actions, endpoints check permission on the first line; owned data has ownership checked in the write statement?
- [ ] Every input validated, strings length-limited, unknown URL parameters don't cause 500?
- [ ] No personal or admin-only data in HTML, props, browser payloads, logs?
- [ ] New public endpoints are rate-limited (and anti-bot if needed); sensitive responses have `no-store`?
- [ ] No concatenated SQL; state transitions are conditional?
- [ ] Sensitive actions write audit in the transaction?
- [ ] No raw HTML from user data, no links from un-normalized user URLs?
- [ ] No secrets in the diff; new secrets are in the example file with fake values?
- [ ] New dependencies (if any) have a stated reason and a trust check?
- [ ] Errors are logged without the raw DB error object?
- [ ] New external services added to the CSP?

**Security "done"** (in addition to `AGENTS.md`): the checklist above is complete; changes to permissions, personal data or limits have tests (unit in the core, or E2E).

## 13. Project setup checklist

Go through once when setting up the project, and review before launch. Items not yet possible: record the reason in the requirements log.

- [ ] Server-side permission checks on every page, action, endpoint that requires login
- [ ] Role and lock status checked on every request; users cannot assign their own role
- [ ] Login rate limit, stored in a shared store
- [ ] CSRF protection for browser write actions
- [ ] 2FA for admin accounts
- [ ] Validate every input with a schema
- [ ] Salted hash of IP/UA if stored
- [ ] Retention periods for personal data and automatic cleanup
- [ ] Data deletion on request
- [ ] Security headers and CSP, with tests
- [ ] Lint blocks raw HTML rendering
- [ ] Least-privilege DB roles, statement timeout
- [ ] Backups and a real restore test
- [ ] Secrets only in the secret store; `.gitignore` blocks env files; example files have only fake values
- [ ] Single-use secrets in CI
- [ ] Audit for sensitive and system actions
- [ ] Logs contain no personal data; errors sent to monitoring are masked
- [ ] Error monitoring, abuse event alerts, cost alerts
- [ ] Frozen lockfile in CI; install scripts only for approved packages
- [ ] Dependabot (updates, alerts, security updates) and dependency audit
- [ ] Secret scanning with gitleaks in CI and in the pre-commit hook
- [ ] GitHub Actions pinned by SHA, minimal `permissions`
- [ ] GitHub rulesets for `main`/`staging` (`node scripts/protect-branches.mjs`) if the plan supports it; always the `pre-push` hook
- [ ] AI agents run with the deny rules in `.claude/settings.json`; unattended runs in a sandbox or container (section 14)
- [ ] Local services (DB…) listen only on `127.0.0.1`

## 14. Working with AI agents

An agent can read everything it touches and runs commands with the user's permissions. Written rules are followed only most of the time, so things that **must not happen** have to be blocked by the machine.

- **Deny rules** in `.claude/settings.json` (committed with the repo, applied to the whole team): no reading env files or private keys, no `git push --force`, no pushing directly to `main`/`staging`, no `--no-verify`, no `git remote add` or `set-url`, no `gh pr merge`. Commands that discard changes (`git reset --hard`, `git clean`) must ask. Add machine-specific permissions to `.claude/settings.local.json` (not committed); do not loosen the shared deny rules.
- Read-tool deny rules do **not** block shell commands that read files (`cat .env`). The real barrier is the **sandbox**: on macOS, Linux, WSL2 enable it with `/sandbox` in Claude Code (limits files and network for every Bash command). Native Windows has no sandbox yet: work in WSL2 or a dev container when you need this level of safety.
- **Unattended runs** (`--dangerously-skip-permissions`, auto-approve mode, scheduled or cloud agents) only in a container or VM with no real secrets, restricted network, and a repo that already has GitHub-side rulesets (`docs/11` section 6). Never run that way on a machine with production keys.
- **Lethal trifecta**: never let one agent session at the same time (1) read untrusted content (web, issues, email, downloaded files), (2) access private data or secrets and (3) send data out (push, network calls). External content can hide instructions telling the agent to push the repo or secrets elsewhere.
- An **MCP server** is code running with your permissions, and its tool descriptions go straight into the agent's context: add servers only from trusted sources, and record the reason as for a dependency (section 9). Where an equivalent CLI exists (`gh`, the DB CLI), prefer the CLI.
- The `CLAUDE_CODE_OAUTH_TOKEN` token (Claude on GitHub, `docs/11` section 8) is a secret of your Claude account: store it only in GitHub Secrets, never paste it into issues, logs or files. If leaked, revoke it in the Claude account settings and create a new one. The workflow lets only the repo owner and collaborators call `@claude`.
- Agents **do not merge PRs** or release on their own: a person is responsible for every merge (`docs/11` section 5).
