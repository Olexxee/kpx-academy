# Phase 04.1 — Legal-document approval UI and registration readiness

**Status:** Frontend CI passed on 5 December 2026. Awaiting backend migration/API deployment and pull-request review; no production deployment or legal publication has been performed. No production deployment or legal publication has been performed.  
**Date:** 5 December 2026

## Admin legal-document management

The admin legal-document workspace now supports:
- creating and editing draft versions, including date-only effective-date selection; required registration documents cannot be submitted until the effective date is set and the content Version/Effective date lines match the registry values;
- complete-text preview;
- submitting a draft for review;
- showing the review, approval, publication and withdrawal states/timestamps;
- a Super Admin-only approval panel requiring attestations for legal counsel review, privacy/compliance review and Academy factual verification, plus an internal review reference;
- returning an in-review document to draft with a reason;
- publishing only approved versions;
- withdrawing published versions;
- viewing append-only administrator audit history;
- displaying registration blockers from effective published versions.

The UI does not treat an AI-generated draft as legally approved. It also explains that an incomplete draft can be saved but cannot enter review until its required sections, version and effective date are complete. Approval is an administrator attestation that the external legal and privacy reviews and Academy factual checks have occurred. The internal reference is an audit pointer, not independent proof.

The backend enforces authorization. ADMIN can create/edit/submit and view history; SUPER_ADMIN can request changes, approve, publish and withdraw. Hiding controls in the frontend is not a security boundary.

## Adult and minor registration readiness

The public registration readiness helper now distinguishes:
- common requirements: `PRIVACY_NOTICE`, `STUDENT_TERMS`;
- conditional requirement: `GUARDIAN_AUTHORIZATION` for under-18 students under the current Academy policy.

Adults are not blocked by an unavailable Guardian Authorization document. Minors are blocked unless all three current effective published versions exist.

The helper remains backward compatible with the earlier API response that included all three types in `missingTypes`. The backend remains authoritative and independently checks document IDs, publication state, effective dates, age band, guardian challenge and consent.

## Consent and rendering

- The registration page displays the actual published document text and version before acknowledgement.
- Consent checkboxes remain unchecked by default.
- Adult acceptance sends the exact Privacy Notice and Student Terms document IDs.
- Guardian acceptance sends the exact Privacy Notice, Student Terms and Guardian Authorization document IDs after the guardian email challenge.
- The backend records the exact document row and timestamp in append-only consent evidence.
- Legal content is rendered as text; the UI does not inject untrusted HTML.

## Tests

Added `src/features/payment/legalDocumentReadiness.test.mjs` coverage for:
- adult registration when only guardian authorization is missing;
- adult registration when universal documents are missing;
- minor registration requiring all three documents;
- compatibility with the earlier combined response;
- fail-closed behavior when readiness data is absent.

The frontend `npm test` script now includes this regression suite alongside the calculator tests. Full build, TypeScript and ESLint validation remain required before merge.

## Dependency and release order

1. Merge the backend approval workflow only after its PostgreSQL migration and integration CI pass.
2. Apply the backend migrations to production using the approved manual migration procedure.
3. Deploy the backend API contract.
4. Merge/deploy this frontend change.
5. Confirm that no legal documents have been published until Academy facts and legal approvals are complete.
6. Test adult and minor registration separately against the live API without creating real production payments.
