# Hospital Blood Bank Monitoring and Intelligent Inventory Management System

## 1. Project overview

**Project type:** Hospital-internal web application\
**Architecture:** MERN stack, modular monolith, REST API\
**Initial deployment scope:** One hospital, one centralized blood bank,
multiple clinical departments\
**Primary users:** Hospital administrator, blood bank staff,
department/doctor users\
**Primary goal:** Provide a reliable, traceable view of blood-component
inventory and support controlled request, allocation, issue, expiry, and
reporting workflows.

This is not a public donor-finder or patient-to-donor matching website.
It is an internal operational system for a hospital blood bank. Donor
records are maintained by authorized staff. Clinical decisions, donor
eligibility, compatibility testing, and final release remain with
qualified personnel under the hospital's approved procedures.

## 2. Problem statement

Blood-bank operations involve multiple connected activities: donor and
donation registration, screening, component preparation, storage, stock
monitoring, internal requests, allocation, issuing, returns, and
disposal. When records are split across paper registers, spreadsheets,
or disconnected systems, staff may face:

-   Delayed visibility of current component availability.
-   Manual effort to identify units nearing expiry.
-   Difficulty tracing a component unit back to its donation and
    processing history.
-   Phone-based coordination between departments and the blood bank.
-   Duplicate, incomplete, or inconsistent inventory records.
-   Limited visibility into request turnaround time and demand patterns.
-   Difficulty reconciling recorded stock with physical stock.
-   Incomplete audit history when records are changed.

The proposed system centralizes these workflows and creates a traceable
record for each component unit.

## 3. Objectives and success measures

### Objectives

1.  Maintain unit-level inventory for each blood component.
2.  Preserve the relationship between a donation and the components
    prepared from it.
3.  Record screening and approval status before a unit can become
    available.
4.  Support department requests, review, allocation, issue,
    cancellation, and partial fulfilment.
5.  Identify low-stock, near-expiry, expired, and overdue-verification
    items.
6.  Provide QR-based lookup for authorized traceability.
7.  Record critical user actions in an audit log.
8.  Provide operational reports and historical demand summaries.
9.  Protect sensitive donor and clinical information through role-based
    access.

### Suggested project acceptance indicators

-   Every inventory unit has a unique identifier and traceable donation
    reference.
-   Unapproved, quarantined, expired, or otherwise ineligible units
    cannot be allocated through the application.
-   The same unit cannot be allocated to two active requests.
-   All issue, return, discard, and status-change actions create an
    audit record.
-   Dashboard counts are derived from unit records and defined statuses,
    not manually edited totals.
-   Users can identify pending requests and configured expiry/low-stock
    alerts.
-   Role permissions are verified through automated or documented API
    tests.

These indicators are software acceptance criteria, not clinical safety
certification.

## 4. Scope

### In scope for the first release

-   Authentication, user administration, and role-based authorization.
-   Hospital department setup.
-   Donor master records and donation history.
-   Donation registration and collection records.
-   Screening/test result recording and authorized approval.
-   Component preparation records and individual component-unit
    creation.
-   Unit-level inventory, location, status, and expiry tracking.
-   Department blood requests and request status tracking.
-   Authorized review, unit allocation, issuing, and disposition
    records.
-   Near-expiry, expired, low-stock, pending-request, and
    stock-verification alerts.
-   QR code generation and authenticated QR lookup.
-   Audit trail and basic reports.
-   Historical demand summaries and simple trend analysis.

### Out of scope for the first release

-   Public donor search, public patient portal, or direct donor-patient
    matching.
-   Autonomous clinical compatibility decisions or transfusion
    recommendations.
-   Automated donor eligibility decisions.
-   Direct integration with laboratory analysers, hospital information
    systems, or national health platforms.
-   IoT temperature sensor integration and automated cold-chain control.
-   Multi-hospital stock pooling or inter-hospital transfer.
-   Native Android/iOS applications.
-   Payment processing.
-   Machine-learning predictions presented as clinically reliable
    forecasts.

These may be considered in later releases after stakeholder, regulatory,
security, and integration assessments.

## 5. User roles and permissions

  -----------------------------------------------------------------------
  Role                                Main permissions
  ----------------------------------- -----------------------------------
  Hospital administrator              Manage users, roles, departments,
                                      configuration, reports, audit
                                      visibility

  Blood bank staff                    Manage donors, donations, test
                                      records within permission,
                                      components, inventory, requests,
                                      allocation, issue and disposition

  Doctor/department staff             View permitted availability
                                      summary, create requests, track
                                      requests, view department history

  Auditor/read-only user (optional)   Read approved reports and audit
                                      information without modifying
                                      operational records
  -----------------------------------------------------------------------

Apply least-privilege access. Sensitive donor details and screening
results should be restricted to specifically authorized roles. A user
must not gain access merely by hiding a frontend menu; authorization
must be enforced on the server for every protected API.

## 6. Core modules and functional requirements

### 6.1 Authentication and user administration

-   Login and logout.
-   Secure password hashing using bcrypt or Argon2.
-   JWT-based access with an appropriate expiry and refresh/session
    strategy.
-   Role-based authorization middleware.
-   User creation, activation, deactivation, and password reset
    workflow.
-   Login and security event logging.
-   Server-side validation for every input.

### 6.2 Donor management

-   Create and update donor demographic/contact records.
-   Assign a unique donor identifier.
-   Search by donor identifier and permitted search fields.
-   View donation history.
-   Record deferral/eligibility decisions only as entered by authorized
    personnel.
-   Avoid automatically declaring medical eligibility based only on age
    or a date calculation.

### 6.3 Donation and collection management

-   Create a unique donation record linked to a donor.
-   Record collection date/time, collection reference, collection staff,
    and relevant operational details.
-   Maintain lifecycle status such as `COLLECTED`, `TESTING_PENDING`,
    `APPROVED`, `REJECTED`, or `DEFERRED`.
-   Prevent unapproved donations from producing available inventory.
-   Support a donation producing multiple component records.

### 6.4 Screening and component preparation

-   Record required screening results, test metadata, result status,
    reviewer, and timestamps.
-   Restrict sensitive results to authorized roles.
-   Record component preparation and the parent donation.
-   Support configured component types such as whole blood, packed red
    blood cells (PRBC), platelets, fresh frozen plasma (FFP), and
    cryoprecipitate where applicable to the hospital.
-   Component-specific storage conditions and expiry rules must be
    configurable and approved by the hospital's blood-bank experts. Do
    not hard-code one shelf life for every component.

### 6.5 Unit-level inventory

Each physical component unit should have its own unique record.

Suggested fields:

  Field                   Description
  ----------------------- -------------------------------------------
  `unitId`                Unique human-readable unit identifier
  `donationId`            Parent donation reference
  `componentType`         Component type
  `aboGroup` / `rhType`   Recorded blood group information
  `collectionDate`        Relevant collection date
  `expiryDate`            Approved component expiry date
  `screeningStatus`       Screening workflow status
  `releaseStatus`         Authorized release/approval state
  `storageLocationId`     Storage location reference
  `status`                Current operational unit status
  `qrCodeRef`             QR identifier or encoded lookup reference
  `lastVerifiedAt`        Last physical stock verification time

Suggested operational statuses: `QUARANTINED`, `AVAILABLE`, `RESERVED`,
`ISSUED`, `RETURNED_PENDING_REVIEW`, `EXPIRED`, `DISCARDED`,
`TRANSFERRED` (only if transfer is later supported).

The exact state machine must be agreed with blood-bank stakeholders. Do
not allow arbitrary status changes from the UI.

### 6.6 Department request management

-   Department users submit a request with component, required quantity,
    required-by time, urgency category, and authorized clinical
    reference fields.
-   Requests move through controlled states such as `SUBMITTED`,
    `UNDER_REVIEW`, `APPROVED`, `PARTIALLY_FULFILLED`, `ALLOCATED`,
    `ISSUED`, `REJECTED`, or `CANCELLED`.
-   Authorized blood-bank staff review the request.
-   The system displays potentially eligible inventory based on
    configured rules.
-   Final compatibility checks and release decisions remain with
    qualified staff.
-   Record rejection, cancellation, and partial fulfilment reasons.
-   Notify the requester when status changes.

### 6.7 Allocation and issue

-   Allocate one or more individual units to a request.
-   Use a database transaction or equivalent concurrency-safe approach.
-   Enforce a unique active allocation constraint so a unit cannot be
    reserved twice.
-   Record allocator, reviewer, timestamps, request, and unit
    references.
-   Revalidate unit status, expiry, approval, and other configured
    constraints immediately before issue.
-   Record issue/hand-over details according to hospital policy.
-   Support cancellation/release of an allocation with a reason.
-   A returned unit must not automatically become available; it must
    follow an authorized review workflow.

### 6.8 Expiry, low-stock, and operational alerts

-   Near-expiry alerts based on configurable warning windows.
-   Expired-unit alerts and prevention of allocation.
-   Low-stock thresholds configurable by component and blood group.
-   Critical-shortage alerts.
-   Pending-request and overdue-processing alerts.
-   Stock verification overdue alerts.
-   In-app notification centre; email/SMS can be a later integration.
-   Alerts should be idempotent and avoid repeatedly creating duplicate
    notifications for the same condition.

### 6.9 QR-based traceability

-   Generate a QR code for each component unit.
-   QR should contain an opaque identifier or secure application URL,
    not donor personal information or test results.
-   Require authentication and authorization to view unit details.
-   Show permitted traceability details: unit ID, component, status,
    relevant dates, and authorized event history.
-   Log QR lookups where appropriate.
-   Do not treat possession of a QR code as authorization.

### 6.10 Stock verification and discrepancy management

-   Create a physical verification session for a storage location or
    selected inventory.
-   Record expected units and physically observed units.
-   Record missing, extra, damaged, or mismatched items as
    discrepancies.
-   Assign discrepancies for review and resolution.
-   Preserve original records and resolution history; do not silently
    overwrite stock data.

### 6.11 Reports and analytics

-   Current inventory by blood group and component.
-   Units by operational status.
-   Near-expiry and expired units.
-   Collection and issue trends over time.
-   Requests by department, component, and urgency.
-   Request turnaround time.
-   Discarded/expired units and recorded reasons.
-   Stock verification discrepancies.
-   Audit activity reports.
-   Export to CSV/PDF with role-based access and appropriate data
    minimization.

Demand prediction should initially be descriptive (historical trends and
moving averages). Predictions must show the period, data volume, and
limitations, and must not be represented as clinical decisions.

## 7. Main workflows

### 7.1 Donation-to-inventory workflow

1.  Authorized staff register or identify the donor.
2.  Staff create a donation record and collection reference.
3.  Donation enters `TESTING_PENDING`.
4.  Authorized personnel record screening outcomes.
5.  Authorized personnel approve or reject according to hospital
    procedures.
6.  Approved donation is processed into component records.
7.  Each component receives its own unit ID, component-specific expiry,
    storage details, and status.
8.  The unit becomes `AVAILABLE` only after all configured release
    conditions are satisfied.
9.  Every transition is timestamped and auditable.

### 7.2 Department request-to-issue workflow

1.  Department user submits a request.
2.  Backend validates required fields and user permissions.
3.  Request appears in the blood-bank queue.
4.  Authorized staff review request details.
5.  System lists potentially eligible units; staff perform required
    checks.
6.  Staff allocate selected units using a concurrency-safe transaction.
7.  Staff complete required release checks and record issue.
8.  Unit status and request status are updated atomically.
9.  Requester receives a status notification.
10. Audit history records the actions.

### 7.3 Expiry monitoring workflow

1.  A scheduled backend job checks units at a configured interval.
2.  It compares the current date/time with approved expiry data and
    warning thresholds.
3.  It creates or updates near-expiry/expired alerts without duplicates.
4.  Expired units are blocked from allocation by backend validation,
    regardless of whether a scheduled job has run.
5.  Authorized staff review and record disposition.
6.  Reports reflect the resulting status and audit history.

### 7.4 Stock verification workflow

1.  Authorized staff open a verification session.
2.  The system captures expected unit records for the selected scope.
3.  Staff scan or manually verify physical units.
4.  The system compares expected and observed lists.
5.  Discrepancies are recorded and assigned.
6.  An authorized reviewer resolves each discrepancy with a reason.
7.  The system retains the verification and resolution history.

## 8. Proposed technical stack

  -----------------------------------------------------------------------
  Layer                   Technology              Purpose
  ----------------------- ----------------------- -----------------------
  Frontend                React.js + Vite         Single-page web
                                                  application

  UI styling              Tailwind CSS            Responsive interface

  Routing                 React Router            Role-aware page routing

  Server state            TanStack Query or       API caching and
                          equivalent              synchronization

  Forms                   React Hook Form + Zod   Form handling and
                                                  validation

  HTTP                    Axios or Fetch          REST API communication

  Backend                 Node.js                 JavaScript runtime

  API framework           Express.js              REST endpoints and
                                                  middleware

  Database                MongoDB Atlas           Operational data
                                                  persistence

  ODM                     Mongoose                Schema validation and
                                                  data access

  Authentication          JWT with secure session Authentication
                          strategy                

  Password hashing        bcrypt or Argon2        Password protection

  Real-time updates       Socket.IO (optional)    Live
                                                  request/notification
                                                  updates

  QR generation           `qrcode`                QR image creation

  QR scanning             `html5-qrcode` or       Browser-based scanning
                          equivalent              

  Scheduled jobs          `node-cron` or managed  Expiry and alert checks
                          scheduler               

  Charts                  Recharts                Dashboard
                                                  visualizations

  PDF reports             PDFKit or equivalent    Report generation

  Testing                 Vitest, React Testing   Unit, component, and
                          Library, Jest/Supertest API tests

  API testing             Postman                 Manual API verification

  Version control         Git + GitHub            Source control and
                                                  review

  Deployment              Managed                 Application deployment
                          frontend/backend        
                          hosting                 

  Monitoring              Structured logs and     Operational diagnostics
                          hosting monitoring      
  -----------------------------------------------------------------------

Use compatible, supported package versions at implementation time. Do
not place secrets, database credentials, JWT signing keys, or
third-party API keys in frontend environment variables.

## 9. Architecture

### 9.1 Recommended architecture: modular monolith

For a student project and first hospital deployment, use a modular
monolith rather than microservices. It is easier to develop, test,
deploy, and maintain while keeping module boundaries clear.

``` text
Browser
  |
  v
React SPA (Vite)
  |  HTTPS / REST / optional Socket.IO
  v
Express API (Node.js)
  |
  +-- Authentication & Authorization
  +-- User / Department Management
  +-- Donor & Donation Management
  +-- Screening & Component Processing
  +-- Inventory & Unit Traceability
  +-- Requests & Allocation
  +-- Alerts & Scheduled Jobs
  +-- Reports & Analytics
  +-- Audit & Verification
  |
  v
Service / Repository Layer
  |
  v
MongoDB Atlas
```

### 9.2 Backend request flow

1.  Route receives the HTTP request.
2.  Authentication middleware validates the session/token.
3.  Authorization middleware checks the role and resource permissions.
4.  Validation middleware checks request data.
5.  Controller coordinates the use case.
6.  Service layer enforces business rules.
7.  Repository/model layer accesses MongoDB.
8.  Audit event is recorded for relevant mutations.
9.  Response is returned using a consistent API format.

Controllers should remain thin. Critical business rules belong in
services, not in React components.

### 9.3 Suggested backend folder structure

``` text
server/
  src/
    config/
      db.js
      env.js
    middleware/
      authenticate.js
      authorize.js
      validate.js
      errorHandler.js
      rateLimiter.js
    modules/
      auth/
      users/
      departments/
      donors/
      donations/
      screening/
      components/
      inventory/
      requests/
      allocations/
      notifications/
      verification/
      reports/
      audit/
    jobs/
      expiryMonitor.job.js
      lowStockMonitor.job.js
    shared/
      errors/
      constants/
      utils/
    app.js
    server.js
  tests/
  .env.example
```

### 9.4 Suggested frontend folder structure

``` text
client/
  src/
    app/
      router.jsx
      providers.jsx
    components/
      layout/
      forms/
      tables/
      charts/
      feedback/
    features/
      auth/
      dashboard/
      donors/
      donations/
      screening/
      inventory/
      requests/
      allocations/
      alerts/
      verification/
      reports/
      users/
    services/
      apiClient.js
    hooks/
    utils/
    styles/
    main.jsx
```

### 9.5 Suggested MongoDB collections

  Collection                    Purpose
  ----------------------------- --------------------------------------------
  `users`                       User accounts, roles, status
  `departments`                 Hospital departments
  `donors`                      Donor master records
  `donations`                   Collection events
  `screeningRecords`            Screening/test records and review metadata
  `componentUnits`              Individual component inventory units
  `storageLocations`            Approved storage-location master data
  `bloodRequests`               Department requests
  `allocations`                 Unit-to-request allocation history
  `dispositions`                Discard/expiry/other disposition records
  `stockVerificationSessions`   Physical verification sessions
  `stockDiscrepancies`          Mismatch records and resolution
  `notifications`               In-app alerts
  `auditLogs`                   Append-oriented audit events

Use references for relationships and indexes for frequent searches. Add
unique indexes for unit IDs and other identifiers. Use transactions for
multi-document operations such as allocation and issue where supported
by the MongoDB deployment. Plan retention, backup, and restore testing
with the hospital.

## 10. API design

Use versioned REST endpoints, for example `/api/v1`.

  Domain            Example endpoint                     Method
  ----------------- ------------------------------------ -----------
  Authentication    `/api/v1/auth/login`                 POST
  Users             `/api/v1/users`                      GET/POST
  Departments       `/api/v1/departments`                GET/POST
  Donors            `/api/v1/donors`                     GET/POST
  Donor detail      `/api/v1/donors/:id`                 GET/PATCH
  Donations         `/api/v1/donations`                  GET/POST
  Screening         `/api/v1/donations/:id/screening`    POST
  Component units   `/api/v1/units`                      GET/POST
  Unit detail       `/api/v1/units/:id`                  GET
  Requests          `/api/v1/requests`                   GET/POST
  Request review    `/api/v1/requests/:id/review`        POST
  Allocations       `/api/v1/requests/:id/allocations`   POST
  Issue             `/api/v1/allocations/:id/issue`      POST
  Alerts            `/api/v1/notifications`              GET
  Verification      `/api/v1/verification-sessions`      GET/POST
  Reports           `/api/v1/reports/inventory`          GET
  Audit             `/api/v1/audit-logs`                 GET

Use consistent response envelopes, pagination, filtering, sorting,
validation errors, and centralized error handling. Never trust a
client-supplied role, price-like value, stock count, approval state, or
unit status.

## 11. Critical business rules and data integrity

1.  **Inventory is unit-derived:** Dashboard stock counts are computed
    from component-unit records and their current valid states.
2.  **Approval gate:** A component unit cannot become available until
    required screening, processing, and authorization steps are
    complete.
3.  **Expiry gate:** Expired units cannot be allocated or issued, even
    if an alert job has not yet run.
4.  **No double allocation:** Enforce allocation uniqueness and
    concurrency-safe updates at the database/service level.
5.  **Revalidation at issue:** Recheck unit state and all required
    release conditions immediately before issue.
6.  **No silent deletion:** Operational records should generally be
    deactivated or corrected through auditable workflows, not physically
    deleted.
7.  **Controlled state transitions:** Define allowed transitions for
    donations, units, requests, and allocations.
8.  **Component-specific rules:** Expiry, storage, and handling rules
    must be configurable and validated by domain experts.
9.  **Compatibility is not autonomous:** Software filtering is only
    decision support. Qualified personnel perform final compatibility
    and release checks.
10. **Audit all critical mutations:** Capture actor, action, target,
    timestamp, reason, and relevant before/after values while avoiding
    unnecessary sensitive data in logs.

## 12. Non-functional requirements

### Security and privacy

-   Enforce least privilege and server-side authorization.
-   Use HTTPS in deployed environments.
-   Store secrets in a secret manager or protected environment
    configuration.
-   Use secure cookies/session controls where appropriate.
-   Apply rate limiting to authentication and sensitive endpoints.
-   Validate and sanitize inputs; protect against injection and common
    web vulnerabilities.
-   Avoid exposing sensitive information in logs, QR payloads, URLs, or
    notifications.
-   Define data access, retention, backup, and deletion policies with
    the hospital and applicable law.

### Reliability and consistency

-   Use database transactions for critical multi-record workflows.
-   Add unique constraints and indexes.
-   Make scheduled alert jobs idempotent.
-   Handle retries without duplicate allocation or issue events.
-   Back up data and test restoration.
-   Provide meaningful error handling and operational logs.

### Usability and accessibility

-   Responsive desktop/tablet interface for hospital work areas.
-   Clear status labels and timestamps.
-   Search, filtering, sorting, and pagination for large tables.
-   Accessible forms, keyboard navigation, and readable contrast.
-   Confirmation for irreversible or high-impact actions.

### Performance

-   Paginate large datasets.
-   Index common filters such as unit ID, component, blood group,
    status, expiry date, and request status.
-   Avoid loading all inventory records into the browser.
-   Define performance targets after expected user and data volumes are
    agreed.

## 13. Limitations and risks

  -----------------------------------------------------------------------
  Limitation / risk       Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  No live integration     Staff may need to enter Start with controlled
  with hospital           the same information in manual entry; evaluate
  information systems     multiple systems        APIs and integration
                                                  agreements later

  No laboratory analyser  Test results must be    Record operator,
  integration             entered by authorized   reviewer, timestamps,
                          staff                   and source; plan
                                                  validated integration
                                                  later

  No IoT temperature      System cannot           Record manual checks;
  monitoring              independently verify    consider sensor
                          storage temperature or  integration as a
                          cold-chain conditions   separate validated
                                                  phase

  Forecasts rely on       Sparse or biased data   Show data volume and
  historical data         can make forecasts      uncertainty; start with
                          unreliable              descriptive trends

  Incorrect data entry    Inventory and reports   Validation,
                          may become inaccurate   confirmation, audit
                                                  history, and periodic
                                                  physical verification

  Network or hosting      Users may temporarily   Backup, monitoring,
  outage                  lose access             recovery plan, and
                                                  documented downtime
                                                  procedures

  QR label damage or      Unit lookup may be      Human-readable unit ID
  scanning failure        delayed                 and manual search
                                                  fallback

  Role misconfiguration   Sensitive information   Least privilege,
                          may be exposed or       permission tests,
                          changed                 periodic access review

  Clinical rules vary by  Generic software rules  Configure rules only
  institution and         may be unsafe or        after approval by
  jurisdiction            non-compliant           qualified hospital
                                                  personnel

  Prototype not           Cannot be assumed safe  Use synthetic/demo
  clinically validated    for live transfusion    data; conduct formal
                          operations              validation and
                                                  approvals before real
                                                  deployment

  Multi-hospital          Cannot share or         Keep tenant/hospital
  workflows not included  transfer inventory      boundaries in the
                          between institutions    design; scope
                                                  multi-site support
                                                  separately

  Notifications may be    Staff may not see an    Show alerts in the
  delayed                 alert immediately       application, monitor
                                                  jobs, and retain manual
                                                  verification procedures
  -----------------------------------------------------------------------

## 14. Testing strategy

-   Unit tests for status transitions, expiry logic, stock calculations,
    permissions, and validation.
-   API integration tests for donor, donation, screening, inventory,
    request, allocation, and issue workflows.
-   Concurrency tests proving that two users cannot reserve the same
    unit.
-   Security tests for unauthorized roles, object-level access, input
    validation, and token expiry.
-   UI tests for critical forms, filters, error states, and
    role-specific navigation.
-   End-to-end tests for donation-to-inventory and request-to-issue
    workflows.
-   Backup/restore and scheduled-job retry tests.
-   User acceptance testing with representative hospital stakeholders
    using synthetic data.

Test cases must include expired units, quarantined units, rejected
donations, partial fulfilment, cancellation, returned units, duplicate
requests, concurrent allocation, and failed database operations.

## 15. Delivery approach

Use Agile Scrum with two-week development sprints, a prioritized product
backlog, sprint planning, daily stand-ups, sprint reviews, and
retrospectives. Define a working, tested increment at the end of each
sprint.

Recommended artefacts: - Product vision and scope. -
Stakeholder-approved workflow diagrams. - Product backlog with user
stories and acceptance criteria. - Sprint backlog and task estimates. -
API contract and database schema. - Test plan and test evidence. -
Deployment and rollback notes. - User guide and final demonstration
script.

## 16. Assumptions requiring stakeholder confirmation

Before implementation, confirm:

-   Whether the hospital has one blood bank or multiple storage
    locations.
-   Which components are handled by the institution.
-   Who may enter, review, approve, allocate, issue, and dispose of
    units.
-   Required request fields and approval steps.
-   Component-specific storage, expiry, and release rules.
-   Required audit retention and reporting periods.
-   Applicable privacy, health-record, blood-bank, and institutional
    policies.
-   Whether the prototype will use synthetic data only or undergo a
    formal deployment approval process.

## 17. Definition of Done

A feature is done only when:

-   Acceptance criteria are met.
-   Frontend and backend validation are implemented.
-   Server-side authorization is tested.
-   Relevant unit/API/UI tests pass.
-   Critical mutations create audit events.
-   Error, empty, loading, and success states are handled.
-   Code is reviewed and merged.
-   Documentation is updated.
-   No unresolved critical or high-severity defect remains for that
    feature.

## 18. Final recommendation

Build the first release as a single-hospital, modular MERN application
focused on **unit-level inventory integrity, controlled internal
requests, expiry monitoring, traceability, and auditability**. Implement
QR lookup, stock verification, and historical demand analytics as
differentiating features. Keep clinical decisions and final release
under qualified human control. Treat real-hospital deployment as a
separate validation, security, compliance, and integration project.
