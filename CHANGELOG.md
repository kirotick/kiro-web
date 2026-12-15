# Changelog for kiro-web

All notable changes are recorded here. Versions follow semantic versioning.

## Unreleased
- POS app at /app/ now kiro-pos v2.0.0 (the app tested as the claude.ai artifact, with the UPI reference rule kept).
  The first production build after #9 failed because it ran before the kiro-pos tag v2.0.0 existed; this change
  triggers the build again now that the tag is published.
- POS app at /app/ now kiro-pos v1.1.0 (UPI reference required, UPI shown as not verified, close-day UPI check).
- Added /.well-known/security.txt (RFC 9116): private reporting through GitHub security advisories, expires 2027-11-05 (G-22).

## v1.0.0 (2026-11-05)
- Created from `kirotick/KIRO_POS` (commit `252de09`) with the full history of the files it owns.
- Added README, CONTRIBUTING, SECURITY, CODEOWNERS, pull request template, Dependabot and CI with pinned actions.
