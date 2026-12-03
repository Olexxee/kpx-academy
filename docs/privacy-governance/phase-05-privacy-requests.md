# Phase 05 — Privacy request frontend

**Status:** Public intake and admin case-management UI implemented; CI validation pending  
**Branch:** feat/privacy-request-ui  
**Backend dependency:** keplex-registration-backend PR #45

## Public form

The public /privacy-request page accepts request type, requester type, name, email and optional details. It:
- does not accept registration IDs or file attachments;
- limits details to 5,000 characters;
- warns users not to submit passwords, payment card details, government ID numbers or identity document copies;
- displays the request reference after successful submission;
- explains that submission is not identity verification or completion of the requested action.

## Admin case management

The /admin/privacy-requests page provides:
- status and request-type filters;
- a case list with reference, requester, received date and due date;
- case details;
- status transitions;
- identity/guardian-authority verification method and note;
- optional assignment and registration linkage;
- optional due date;
- decision reason and resolution summary.

The backend remains authoritative for all state transitions and verification gates. The UI cannot bypass identity verification before substantive review.

## Limitations

- No requester email confirmation or one-time identity challenge.
- No self-service status tracking.
- No automated data export, correction, erasure, restriction or consent withdrawal.
- No file uploads.
- No automatic legal deadline calculation.
- Admins must set due dates using the Academy's legally approved procedure.

The UI is a case intake and administration tool, not a guarantee that a privacy request has been fulfilled.
