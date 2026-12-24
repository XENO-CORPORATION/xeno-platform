# Security Policy

XENO Corporation takes the security of **XENOsystem** (open source) and **XENO Compute** (hosted infrastructure) seriously.

## Supported Versions

Security fixes are released on the latest `main` branch and latest stable release tag of each active XENOsystem repository.

## Reporting a Vulnerability

**Do NOT open a public GitHub issue for security vulnerabilities.**

Please report security issues privately via one of:

1. **GitHub Private Vulnerability Reporting** — use the **Security → Advisories → Report a vulnerability** button in this repository.
2. **Email:** `security@xenosystem.ai`

Please include:
- Affected repository, commit/version, and component
- Clear reproduction steps or proof-of-concept
- Potential impact (e.g., SSRF, credential disclosure, privilege escalation, RCE)

## Response Targets

- **Acknowledgement:** within 48 hours
- **Initial triage & severity assessment:** within 5 business days
- **Coordinated disclosure:** we will work with you on patch verification and credit before publishing an advisory.

## Out-of-Scope / Known Security Boundaries

- Running untrusted local prompts or plugins inside your own local machine harness (e.g., Personal ACP) executes under your local user account by design.
- Self-hosted deployments must supply their own `JWT_SECRET` and `SECRET_BOX_KEY` and terminate TLS at a reverse proxy.
