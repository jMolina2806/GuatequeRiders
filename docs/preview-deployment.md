# Private preview deployment

This workflow is intentionally inactive until server setup and backup recovery tests are complete.

- Use a dedicated SSH key, never the existing personal or GitHub checkout key.
- Install a root-owned forced-command entry point for the key, with authorized_keys options restrict,command="/usr/local/sbin/guatequeriders-deploy-preview". Reject any SSH_ORIGINAL_COMMAND other than deploy-preview. Do not grant general sudo or Docker group membership to the automation account.
- The entry point must be installed and reviewed locally by the VPS administrator, not executed from an untrusted repository checkout. Use a fixed repository, branch, compose files and service names. The existing deploy user permissions must be audited before enabling this key.
- Acquire a deployment lock, reject tracked local changes that would conflict with updating (preserve existing preview configuration), fetch develop, and use fast-forward-only updates. Require successful CI for the exact revision to deploy before activation. Run the existing backup service and require success before replacing services. Build api and web before restarting them. Never remove volumes. Check internal API health with a bounded retry and verify the private access gate. Report failures without dumping environment variables. Do not automatically roll back database migrations.
- Configure the preview-deployment GitHub environment to allow only develop and require approval if supported by the repository plan. Store PREVIEW_DEPLOY_SSH_KEY and PREVIEW_DEPLOY_KNOWN_HOSTS as environment secrets and PREVIEW_DEPLOY_HOST as an environment variable. Verify the SSH host key through the existing trusted VPS connection, not unauthenticated ssh-keyscan alone.
- Manual workflow dispatch requires the workflow to exist on the repository default branch. Do not change the default branch or merge the application into main just to activate this workflow without an explicit release decision.
- Repository code deployed through Docker can access application data and secrets; a forced command limits SSH operations but does not make untrusted application code safe. Protect develop and review changes before deployment.

No server credentials, private keys or environment files belong in Git. The server entry point and environment configuration remain activation prerequisites. Do not enable until backup testing and server-side review are complete.
