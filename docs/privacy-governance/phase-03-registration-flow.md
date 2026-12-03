# Phase 03 — Registration and guardian verification UI

**Status:** Implemented on the frontend feature branch; CI validation pending  
**Branch:** feat/guardian-registration-flow  
**Backend dependency:** keplex-registration-backend PR #43, based on governance schema PR #42

## User flow

The current registration screen loads the latest published Privacy Notice, Student Terms and Guardian Authorization document versions. If any required document is missing, the screen blocks registration and identifies the missing document types.

1. Student or guardian selects the programme and declares the student's age band.
2. For UNDER_13 and AGE_13_TO_17, the form requires a designated guardian's name, email and relationship.
3. The frontend submits the same age/guardian payload to the backend payment initialization endpoint.
4. If the backend returns guardianVerificationRequired, the frontend does not redirect to Paystack. It fetches and displays the current published guardian authorization notice.
5. The guardian enters the six-digit code sent to the guardian email and affirmatively accepts the displayed notice.
6. The frontend submits the verification token, code, all three document IDs and separate acknowledgement/acceptance assertions to the backend.
7. Only after successful backend verification does the frontend retry payment initialization and redirect to Paystack.

## Data minimization

- The form collects an age band, not an exact date of birth.
- Guardian phone number and identity documents are not collected.
- Guardian email is used for the one-time verification code.
- The verification token remains in component memory and is not written to local storage.
- The guardian authorization document is rendered as text; no untrusted HTML is injected.

## Adult acceptance

Adults must read the current Privacy Notice and Student Terms and separately acknowledge/accept them before checkout. The frontend sends the exact document IDs displayed; the backend validates that they are still the current effective published versions and records separate ConsentEvents.

## Important boundaries

- Frontend validation is usability only. The backend independently validates age, guardian details, challenge state and consent.
- The code confirms access to the guardian mailbox; it does not independently prove legal identity or guardianship.
- The guardian must separately declare authority and accept the versioned notice.
- The flow fails closed if the backend has no current published guardian authorization notice.
- Privacy notice and student terms acceptance are now included in the backend/frontend flow; publication of approved content remains a Phase 04 legal-review dependency.
- Adult registration proceeds through the existing Paystack flow after the required age declaration.

## Validation

The frontend CI workflow runs TypeScript generation, production build, calculator tests and ESLint. This branch has not yet been merged or deployed.


## Public legal pages and admin editor

- Public routes display the latest published Privacy Notice, Student Terms, Refund Policy, Copyright/IP Policy, Cookie Notice, Media Release and Marketing Notice.
- Footer navigation links to the main policy pages.
- The admin workspace now includes a Legal Documents editor for creating/updating drafts, publishing reviewed versions and retiring published versions.
- The backend remains authoritative: the UI cannot publish a draft containing unresolved placeholders, and published versions are immutable.
- If a policy has not been published, its public page clearly says it is not yet available; the frontend does not substitute the working draft.
