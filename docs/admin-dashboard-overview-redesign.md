# Admin dashboard overview redesign

## Objective

Replace the basic administrator landing page with an operational overview that provides clear entry points into existing KPX Academy workflows without inventing operational data.

## Scope

- Rework `src/pages/admin/AdminDashboardPage.tsx`.
- Preserve the existing admin route tree, `AdminRoute` authorization boundary, API clients, query hooks and dedicated management pages.
- Keep the existing programme catalogue metrics backed by `useAdminTrainingPrograms`.
- Add grouped, responsive links to existing registrations, creative-workspace, souvenir, refund, privacy, certificate, testimonial, content and legal-document routes.
- Keep payment verification, refund decisions, privacy fulfilment and email operations inside their existing dedicated workflows.

## Data integrity rules

- Do not render fabricated registration, payment, booking, refund or privacy queue counts.
- Do not infer API, email or Paystack health from the fact that an admin page can be opened.
- Programme metrics show a loading placeholder while loading and an explicit unavailable state on query failure.
- This page is an overview and navigation surface, not a replacement for the underlying workflows.

## Verification

- TypeScript/build and lint must pass in the frontend CI/Vercel build.
- Manually verify direct navigation from each dashboard card to its existing route.
- Verify desktop and mobile layout, keyboard focus visibility, loading state and programme query failure state.
- Verify admin authentication remains enforced by the existing route guard.
- No backend, database, payment, email, or authorization behavior is changed in this phase.

## Out of scope

- New aggregate dashboard endpoints or database queries.
- Queue badges/counts until authoritative APIs and their status semantics are agreed.
- Admin notification center, global search, audit log or service-health widgets.
- Redesign of each individual management page.
