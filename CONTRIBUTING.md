# Contributing to XENOsystem

Thank you for contributing to **XENOsystem** — the open-source Agent OS, Harness, Workspace, and Creative Suite with zero vendor lock-in.

## Licensing & CLA

- **SDKs, protocols, primitives, and local runtime (`T1_APACHE`)** are licensed under the **Apache License 2.0**.
- **Core apps, agent harness, Anima, `xeno-use`, and `xeno-platform` (`T2_AGPL_DUAL`)** are dual-licensed under **AGPL-3.0-only** and a **Commercial License** (`COMMERCIAL-LICENSE.md`).
- All contributions require agreement to the [Contributor License Agreement (`CLA.md`)](https://github.com/XENO-CORPORATION/xeno-platform/blob/main/CLA.md). Every pull request includes a CLA confirmation checkbox.
- Use of XENO names, logos, and product icons is governed by [TRADEMARK.md](https://github.com/XENO-CORPORATION/xeno-platform/blob/main/TRADEMARK.md).

## Architectural Principles

1. **Zero Vendor Lock-In:** Every XENOsystem surface must work standalone with BYO Intelligence (Personal ACP, commercial API keys, local `xeno-rt`/Ollama), BYO Storage (S3/R2/MinIO, Google Drive, OneDrive, WebDAV, GitHub), and BYO Compute (Local PC, custom `ComputeBackend`, RunPod, Hetzner, AWS EC2, Modal, SSH).
2. **Fail-Closed Security:** Never store plaintext credentials, never fall back silently from a user-selected BYO provider to paid credits, and guard every user-supplied URL against SSRF.
3. **Real Tests & Verification:** Every bug fix or feature must ship with deterministic tests (`node --test`, `vitest`, `cargo test`, etc.).

## Pull Request Process

1. Fork the repository and create a focused branch from `main`.
2. Make minimal, well-tested changes following the repo's coding conventions.
3. Run the repo's unit/build checks locally and ensure zero secrets or internal hostnames are committed.
4. Open a pull request, complete the PR template checklist, and confirm the CLA.
