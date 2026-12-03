# Private preview account links

The VPS-local service at infrastructure/preview-access/server.py was corrected on 2026-12-03. It is not the production authentication service. Do not overwrite the live local configuration during a pull.

The original forward-auth redirect discarded the destination, and the login POST always redirected to /. Account tokens are URL fragments and cannot be recovered server-side.

The deployed correction uses X-Forwarded-Uri from Caddy forward_auth, allows only /, /verify-email, /reset-password and /forgot-password, and redirects to /__preview/login?next=<encoded allowed path>. The browser captures a fragment matching ^#token=[A-Za-z0-9_-]{43}$, submits the existing password via same-origin fetch with X-Preview-Login: 1, and on HTTP 204 navigates to the allowed destination with the fragment only for verification or reset. The server retains its Origin check, rate limit, HMAC session and Secure HttpOnly SameSite=Strict cookie. No token is sent to the gate. The non-JavaScript fallback redirects to /.

Observed on VPS: anonymous requests to /, /verify-email and /reset-password returned 303 with the correct next parameter; real email verification succeeded and PostgreSQL recorded email_verified_at. Password recovery remains to be tested.

The live server.py and Dockerfile remain local for now to avoid a Git pull collision with untracked VPS files. Backups must retain them. Before migrating these files into version control, compare the live files with the proposed tracked version and move the local copies safely; never commit .env.access or .env.preview.
