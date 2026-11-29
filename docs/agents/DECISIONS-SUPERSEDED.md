# Decisions superseded — proiect_web1

<!-- graffino-agentic:begin v1 -->
> Decisions that no longer apply. **Never obeyed**; read only to explain old code or a
> past choice. Each points to the entry that replaced it. `ledger-lint.py --fix`
> keeps this file in sync: superseded entries move here from `DECISIONS.md`, and
> their index lines move here from its index.
<!-- graffino-agentic:end -->

## Index
- D-005 · Local containerized storage with abstracted interface for audit files · _superseded-by D-016_

---

## D-005 · Local containerized storage with abstracted interface for audit files
- **Status:** superseded-by D-016
- **Date:** 2026-11-19
- **Rule:** Original raw budget files (`.xlsx`, `.pdf`) uploaded for audit must be stored in a dedicated local persistent volume mounted in Docker (`uploads/original_files/`), served securely via `/audit`, and accessed through an abstracted `FileStorageService` interface allowing future migration to S3/MinIO.
- **Why:** Satisfies audit traceability requirements in a local coursework environment without requiring cloud object storage credentials while maintaining an architecture ready for S3.
- **Rejected:** Storing files directly in the PostgreSQL database as BLOBs or tightly coupling storage logic to the local filesystem without an abstraction layer.
- **Evidence:** docs/brief.md#L24, docs/SCOPE.md#L52, docs/agents/OPEN-QUESTIONS.md#L28-L33
- **Source:** user · confidence high
