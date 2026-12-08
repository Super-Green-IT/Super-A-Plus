# Super A Plus implementation plan

**Planning window:** January–July 2027 (7 months; the first six months deliver the staff system, with month 7 reserved for pilot and stabilization).  
**Baseline:** SRS v1.0, repository progress reviewed 8 December 2026.  
**Delivery scope:** Internal staff operations and supporting backend only. This plan excludes the client-facing portal/web experience and all payment gateway work.

## Scope boundaries

### Included

- Complete and harden the existing staff workflows for members, loans, cash collections, branches/centres, accounting, arrears, and reports.
- Add the staff features in the SRS that are missing or incomplete: centre collection sessions, member blacklist rules, loan cancellation/write-off and schedule edge cases, fee management, and the specified operational reports and Excel exports.
- Apply role and branch access rules consistently on the server; keep financial mutations auditable and safe to retry.
- Prepare and reconcile existing Excel data through repeatable import tooling.
- Add automated unit, integration, and end-to-end coverage, then run staff UAT and a controlled pilot.
- Improve field-officer collection usability on mobile and resilience to intermittent connectivity, subject to a short technical spike and data integrity review.
- Add operational logging, monitoring, backups, deployment automation, and handover documentation appropriate to the selected hosting setup.

### Explicitly deferred

- Any client-facing portal or public client web experience, including OTP login, client dashboard, client repayment schedule, payment receipt, or client language toggle.
- PayHere or any other payment gateway, hosted checkout, webhook, card payment reconciliation, or gateway status UI.
- SMS/client notifications and mobile money.
- Native mobile app, Tamil support, regulatory/credit-bureau integrations, and public loan application flow.

Staff-facing internal web pages remain in scope. All repayments in this plan are staff-recorded cash entries. Keep data and service boundaries extensible for future portal/gateway work, but do not build or expose those flows.

## Month-by-month phases

| Month | Phase and delivery focus | Main work | Test and exit evidence |
|---|---|---|---|
| **1 — Jan 2027** | **Baseline, decisions, and quality foundation** | Confirm SRS open items affecting staff scope: interest method against current records, product limits/rates, fee policy, branch setup, Excel source formats, device/connectivity assumptions, and hosting/data ownership. Map SRS requirements to implemented, partial, and missing behavior. Review Prisma schema and current authorization boundaries. Establish migration rehearsal environment, release checklist, and test data with representative LKR/loan cases. | Unit tests for validation, money/date handling, interest and schedule calculations; add regression cases for discovered defects. Integration checks for authentication, branch scoping, and key write routes. Document requirement traceability and baseline defect list. **Exit:** management decisions recorded; scope and acceptance criteria signed off; test and migration environments usable. |
| **2 — Feb 2027** | **Member, branch, centre, and staff controls** | Close member workflow gaps from the SRS: Active/Inactive/Blacklisted behavior, admin-only blacklist, duplicate NIC/mobile handling and any justified override with audit reason. Complete branch edit/deactivate if required by operations. Verify centre lifecycle and staff assignment/role changes. Fix profile visibility/edit rules and guarantor exposure rules in staff views. | Unit tests for validation and permission policy; integration tests for duplicate detection, blacklist restrictions, CRUD guards, and cross-branch access denial. E2E scenarios for staff creating/searching/editing a member and changing staff/centre assignment. **Exit:** role matrix passes for member and settings workflows; no cross-branch leakage in tested APIs. |
| **3 — Mar 2027** | **Loan lifecycle and financial correctness** | Complete loan draft, approval, cancellation, cash disbursement, repayment schedule, overdue, settlement, and admin write-off behavior required for staff operations. Enforce one active loan per member, guarantor eligibility/exposure rules, product limits, and audit history. Compare schedule outputs to approved finance examples. Review whether corrections/reversals need a controlled staff workflow and define its ledger treatment before implementation. | Table-driven unit tests for flat/reducing schedules (as decided), rounding, term/frequency, due dates, and boundary cases. Integration tests for legal/illegal state transitions, concurrency/duplicate submissions, and ledger consistency. E2E loan path from draft through cash disbursement and schedule review. **Exit:** finance-approved golden cases reconcile to expected totals; every transition is guarded and audited. |
| **4 — Apr 2027** | **Cash collection operations** | Build centre/date collection sessions with atomic submission, no future dates, and manager-authorized corrections; complete walk-in repayments and DC/NP/Partial/Full/SET semantics. Make retry behavior idempotent, protect accounting-day locks, and ensure session and individual entries update installments, loan status, ledger, and audit records consistently. Improve mobile staff collection usability. Spike offline queue/sync; implement only if conflicts and duplicate handling can be made safe within this phase. | Unit tests for allocation and each payment flag; integration tests for atomic rollback, retry/idempotency, duplicate session submission, concurrent entries, accounting-day locks, and ledger totals. E2E mobile viewport coverage for session open → entry → submit → review. If offline sync is accepted, test reconnect, duplicate retries, stale data, and conflict resolution. **Exit:** cash collection totals reconcile and no partial session writes occur on failure. |
| **5 — May 2027** | **Fees, reports, and operational review** | Add loan fee application and admin void with retained history, separate from schedule values but included in outstanding calculations as approved. Deliver SRS reports: GL cash flow, outstanding by centre, overdue, guarantor exposure, and collection rate. Add date/branch/centre filters and Excel export. Repair audit-log review UI and confirm dashboard/accounting totals use the same definitions. | Unit tests for fee balance calculations and report aggregates; integration tests against known ledger/loan fixtures, branch/centre filters, void audit history, and exported workbook contents. E2E manager workflow for fee review and report export. Include datasets above 500 rows to verify loading/async behavior. **Exit:** finance/operations sign off report totals against sample reconciliations. |
| **6 — Jun 2027** | **Data migration, deployment, and full-system QA** | Build idempotent Excel import, dry-run validation, discrepancy report, and controlled commit/re-run process. Reconcile member counts, loan balances, schedules, and repayment history with operations/finance. Complete CI checks, deployment workflow, backup/restore rehearsal, structured logs, uptime/error alerts, and environment/secret handling for the staff system. No gateway credentials or gateway endpoints are introduced. | Import unit/integration tests for duplicates, malformed rows, reruns, and rollback; rehearse on a copy of source data and compare control totals. Full regression E2E for member → loan → cash collection → accounting/report flows. Run authorization/security checks, accessibility checks on staff core workflows, and performance checks against the 1,000-member launch target. **Exit:** signed migration reconciliation; successful restore rehearsal; release candidate passes regression and operational checklist. |
| **7 — Jul 2027** | **Staff UAT, pilot, and stabilization** | Train a small group of staff; pilot with agreed branch/centre subset or controlled production data. Triage defects by financial impact and operational severity. Fix usability issues, finalize procedures and handover, and make the go/no-go decision for broader staff rollout. Keep portal and gateway explicitly deferred. | UAT scripts cover all staff roles and main workflows; verify audit trace for every financial mutation. Run daily reconciliation during pilot, smoke tests after each release, and regression tests for every fixed defect. **Exit:** UAT acceptance, no unresolved critical/high financial or access-control defects, reconciled pilot totals, documented rollback/support plan, and management approval to expand internal use. |

## Continuous testing and release gates

- **Every change:** lint/type checks and focused unit tests; add regression tests with every defect fix.
- **Every phase:** API/database integration tests for authorization, validation, idempotency, audit logging, and money/state consistency.
- **Before each release:** end-to-end tests for the affected staff journeys, migration checks, and a smoke test in the target environment.
- **Before pilot:** full regression, branch isolation/security checks, keyboard/accessibility review of core staff workflows, load/performance check, backup restore, and staff UAT.
- **Financial invariants:** use Decimal values; totals reconcile across repayments, installments, loans, ledger, cash close, and reports; retries never duplicate money movements.

## Dependencies and decisions to close early

1. Finance confirms the interest calculation and provides approved example schedules and balances from current records.
2. Operations/finance supplies authoritative product limits, rates, fee rules, collection flags, and report definitions.
3. Management confirms Excel source ownership, migration sign-off owner, branch/centre mappings, and whether personal phones are the field test target.
4. Confirm current hosting/database direction and who owns production accounts, backups, and incident response; reconcile this with the SRS architecture and the existing repository before deployment work.
5. Decide the supported collection correction/reversal process and accounting treatment before finalizing collection workflows.
6. Confirm whether the first release needs disconnected/offline collection. If safe sync cannot be completed and tested in Month 4, keep it as a separately approved follow-up rather than risking duplicate or missing collections.

## Planning assumptions

- The plan starts in January 2027 and targets internal staff rollout by the end of July 2027. If work starts later, move the calendar while preserving phase order and exit gates.
- Existing functionality listed in `progres.md` is treated as implemented, but still receives regression and acceptance coverage. A route/model alone does not count as a complete workflow.
- Scope is limited to a staff-ready release for the existing 2–3 branch, approximately 1,000-member target. New legal, regulatory, or business requirements go through explicit scope review.
- Month 7 is reserved for UAT and stabilization; do not use it to silently reintroduce the client portal or gateway.
