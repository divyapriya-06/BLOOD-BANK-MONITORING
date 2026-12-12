# Agile Scrum Sprint Plan

## Hospital Blood Bank Monitoring and Intelligent Inventory Management System

## 1. Delivery summary

  -----------------------------------------------------------------------
  Item                                Plan
  ----------------------------------- -----------------------------------
  Delivery method                     Agile Scrum

  Sprint length                       2 weeks

  Planned development sprints         10

  Total planned duration              20 weeks

  Team assumption                     1--2 React developers, 1--2
                                      Node/MongoDB developers, 1 QA
                                      (shared roles are acceptable), 1
                                      Scrum Master/Project Lead, Product
                                      Owner/domain representative

  Architecture                        MERN modular monolith

  Release target                      Tested single-hospital prototype

  Data for demo                       Synthetic/demo data unless formally
                                      approved otherwise
  -----------------------------------------------------------------------

**Planning note:** Ten two-week sprints is a realistic baseline for a
student/final-year team implementing the core workflows and selected
advanced features. It is an estimate, not a guarantee. If the team is
smaller, domain decisions are delayed, or real integrations are
required, extend the schedule. A short pre-project discovery activity
can be completed before Sprint 1; it is not counted as a development
sprint.

## 2. Product vision

Deliver a hospital-internal application that provides accurate,
traceable, unit-level blood-component inventory and supports controlled
donation, screening, request, allocation, issue, expiry, verification,
and reporting workflows.

The product is not a public donor-finder and does not automate clinical
eligibility, compatibility, or transfusion decisions.

## 3. Scrum operating model

### Roles

-   **Product Owner:** Prioritizes backlog, clarifies business value,
    accepts completed stories, and obtains blood-bank stakeholder
    decisions.
-   **Scrum Master / Project Lead:** Facilitates Scrum events, tracks
    impediments, protects sprint focus, and supports delivery.
-   **Development Team:** Builds React UI, Express APIs, MongoDB models,
    integrations, and automated tests.
-   **QA / Test Owner:** Defines test scenarios, validates acceptance
    criteria, and manages defect retesting.
-   **Domain stakeholders:** Blood-bank representative, department
    representative, hospital IT/security representative. They validate
    workflows and policy-dependent rules.

One person may hold multiple delivery roles in a small academic team,
but product acceptance and clinical-domain approval should remain
clearly assigned.

### Scrum events

  -----------------------------------------------------------------------
  Event                   Frequency               Purpose
  ----------------------- ----------------------- -----------------------
  Sprint planning         First day of each       Set sprint goal and
                          sprint                  select backlog items

  Daily Scrum             Daily, 10--15 minutes   Inspect progress and
                                                  surface blockers

  Backlog refinement      Once per week           Clarify and estimate
                                                  upcoming stories

  Sprint review           Last day of each sprint Demonstrate working
                                                  increment and gather
                                                  feedback

  Sprint retrospective    Last day of each sprint Agree one or two
                                                  process improvements
  -----------------------------------------------------------------------

### Working agreements

-   Use a visible task board: To Do → In Progress → Code Review →
    Testing → Done.
-   Every story must have acceptance criteria before sprint commitment.
-   Keep pull requests small and reviewed.
-   Do not mark work Done merely because code was written; tests and
    acceptance criteria must pass.
-   Protect time for testing, bug fixing, documentation, and stakeholder
    feedback in every sprint.
-   Do not introduce clinical rules without approval from qualified
    domain stakeholders.

## 4. Product backlog epics

  -----------------------------------------------------------------------
  Epic                    Description             Priority
  ----------------------- ----------------------- -----------------------
  E1 -- Foundation and    Project setup,          Must
  access                  authentication, users,  
                          roles, departments      

  E2 -- Donor and         Donor records and       Must
  donation                collection workflow     

  E3 -- Screening and     Test records, approval  Must
  components              gates, component        
                          preparation             

  E4 -- Unit inventory    Unit-level stock,       Must
                          status, storage, expiry 

  E5 -- Department        Request creation,       Must
  requests                review, tracking        

  E6 -- Allocation and    Concurrency-safe        Must
  issue                   allocation and          
                          controlled issue        

  E7 -- Alerts and        Expiry, low stock,      Must
  notifications           pending requests        

  E8 -- Traceability and  QR lookup, physical     Should
  verification            verification,           
                          discrepancy records     

  E9 -- Reports and       Inventory, operational  Should
  analytics               reports, trend          
                          summaries               

  E10 -- Quality and      Security, testing,      Must
  release                 deployment,             
                          documentation           
  -----------------------------------------------------------------------

## 5. Sprint overview

  -----------------------------------------------------------------------------
  Sprint                        Duration Sprint goal      Main deliverable
  ---------------- --------------------- ---------------- ---------------------
  Sprint 1                    Weeks 1--2 Establish        Running MERN app,
                                         project          login, roles,
                                         foundation and   department setup
                                         access control   

  Sprint 2                    Weeks 3--4 Implement donor  Donor and donation
                                         and donation     workflows
                                         registration     

  Sprint 3                    Weeks 5--6 Implement        Approval-controlled
                                         screening and    component creation
                                         component        
                                         preparation      

  Sprint 4                    Weeks 7--8 Build unit-level Inventory dashboard
                                         inventory        and unit lifecycle

  Sprint 5                   Weeks 9--10 Implement        Request submission
                                         department       and review
                                         requests         

  Sprint 6                  Weeks 11--12 Implement        Safe allocation and
                                         allocation and   issue workflow
                                         issue            

  Sprint 7                  Weeks 13--14 Automate         Expiry, low-stock,
                                         operational      and pending alerts
                                         alerts           

  Sprint 8                  Weeks 15--16 Add QR           QR lookup and
                                         traceability and discrepancy workflow
                                         stock            
                                         verification     

  Sprint 9                  Weeks 17--18 Add reporting    Reports, charts,
                                         and demand       historical trends
                                         insights         

  Sprint 10                 Weeks 19--20 Stabilize,       Tested release,
                                         validate, and    documentation, demo
                                         release          
                                         prototype        
  -----------------------------------------------------------------------------

------------------------------------------------------------------------

# 6. Detailed sprint plans

## Sprint 1 -- Foundation, architecture, and access control

**Duration:** Weeks 1--2\
**Sprint goal:** Create the MERN project foundation and secure
role-aware access.

### User stories

-   As a user, I can log in and log out securely.
-   As an administrator, I can create and deactivate users.
-   As an administrator, I can assign approved roles.
-   As an administrator, I can manage hospital departments.
-   As a user, I can access only the pages and APIs allowed for my role.

### Development tasks

**Frontend** - Create React + Vite application. - Configure Tailwind CSS
and React Router. - Create shared layout, navigation, login page, and
dashboard shell. - Create route guards for user experience (server
authorization remains authoritative). - Create reusable form, table,
modal, and notification components.

**Backend** - Initialize Node.js and Express. - Configure environment
variables and MongoDB connection. - Create centralized error handling
and validation. - Create user and department models. - Implement
password hashing, login, token/session handling, and authorization
middleware. - Add user and department APIs. - Add authentication rate
limiting and security logging.

**Testing** - Test login success/failure and token expiry. - Test each
role against protected endpoints. - Test disabled-user access. - Test
invalid payloads and duplicate user identifiers.

### Sprint acceptance criteria

-   All three primary roles can authenticate using seeded test accounts.
-   Unauthorized API access returns the correct status.
-   Admin can create and deactivate users.
-   Department records can be created and listed.
-   No secret is committed to source control.
-   Frontend and backend run locally using documented instructions.

### Sprint deliverable

A working MERN foundation with login, role enforcement, user management,
and department setup.

------------------------------------------------------------------------

## Sprint 2 -- Donor and donation management

**Duration:** Weeks 3--4\
**Sprint goal:** Record donor profiles and donation collection events.

### User stories

-   As authorized blood-bank staff, I can register a donor.
-   As authorized staff, I can search and update a donor record.
-   As authorized staff, I can register a donation linked to a donor.
-   As authorized staff, I can view a donor's donation history.

### Development tasks

**Backend** - Create donor and donation schemas. - Define unique donor
and donation identifiers. - Implement create, list, detail, update, and
search APIs. - Add pagination and filters. - Validate required fields
and duplicate records. - Implement donation status transitions. - Add
audit events for create/update operations.

**Frontend** - Donor list, search, filter, and detail pages. - Donor
registration/edit forms. - Donation registration form. - Donor
donation-history view. - Form validation and useful error messages.

**Testing** - Duplicate donor identifier tests. - Donation-to-donor
relationship tests. - Permission tests for donor personal information. -
Required-field and invalid-date tests.

### Sprint acceptance criteria

-   Staff can create and search donors.
-   A donation must reference an existing donor.
-   Donation records receive unique identifiers.
-   Donation history is visible to authorized users.
-   Donor and donation changes are auditable.

### Sprint deliverable

Donor management and donation registration workflows.

------------------------------------------------------------------------

## Sprint 3 -- Screening, approval, and component preparation

**Duration:** Weeks 5--6\
**Sprint goal:** Ensure only properly approved donations can produce
available component units.

### User stories

-   As authorized staff, I can record screening information.
-   As an authorized reviewer, I can approve or reject a donation
    according to configured workflow.
-   As authorized staff, I can record components prepared from an
    approved donation.
-   As staff, I can see why a donation is pending or rejected.

### Development tasks

**Backend** - Create screening-record model. - Define donation approval
state machine. - Create component preparation and component-unit
creation services. - Validate that available inventory cannot be created
from an unapproved donation. - Store reviewer and timestamp metadata. -
Configure component-specific expiry and storage policy values through
approved configuration. - Add audit logging for review and approval
actions.

**Frontend** - Screening entry page. - Pending review queue. - Donation
approval/rejection screen. - Component preparation form. - Donation
lifecycle timeline.

**Testing** - Verify rejected/pending donations cannot create available
units. - Verify only permitted roles can approve. - Test invalid state
transitions. - Test one donation producing multiple components.

### Sprint acceptance criteria

-   Screening records are linked to donations.
-   Approval actions require authorized roles.
-   Component records retain their parent donation reference.
-   Component expiry values are not based on one universal hard-coded
    shelf life.
-   All approval and rejection actions are auditable.

### Sprint deliverable

Screening and controlled component-preparation workflow.

------------------------------------------------------------------------

## Sprint 4 -- Unit-level inventory management

**Duration:** Weeks 7--8\
**Sprint goal:** Build a trustworthy inventory view based on individual
component units.

### User stories

-   As blood-bank staff, I can view all units I am permitted to access.
-   As staff, I can search/filter by unit ID, blood group, component,
    status, and expiry.
-   As staff, I can view a unit's details and history.
-   As an administrator, I can see stock summaries.

### Development tasks

**Backend** - Finalize component-unit schema and indexes. - Implement
inventory list, detail, and summary APIs. - Define allowed unit status
transitions. - Implement server-side eligibility filters. - Prevent
ordinary users from editing derived stock counts. - Add storage-location
master data. - Add pagination and sorting.

**Frontend** - Inventory dashboard cards. - Inventory table with search,
filters, and pagination. - Unit detail page and lifecycle history. -
Blood-group/component summary charts. - Status badges and clear
empty/error states.

**Testing** - Verify stock totals against unit records. - Verify
expired, quarantined, and unapproved units are excluded from available
counts. - Test filters and pagination. - Test unauthorized unit access.

### Sprint acceptance criteria

-   Every component unit has a unique ID.
-   Unit records link to the parent donation.
-   Dashboard stock totals are derived from unit status.
-   Search and filters return correct results.
-   Ineligible units do not appear as available.

### Sprint deliverable

Unit-level inventory dashboard and traceable unit details.

------------------------------------------------------------------------

## Sprint 5 -- Department blood requests

**Duration:** Weeks 9--10\
**Sprint goal:** Enable internal hospital departments to submit and
track blood requests.

### User stories

-   As a department user, I can submit a request for a component and
    quantity.
-   As a department user, I can track my request.
-   As blood-bank staff, I can view and review incoming requests.
-   As staff, I can record approval, rejection, or partial fulfilment
    decisions.

### Development tasks

**Backend** - Create department request schema. - Define request status
state machine. - Implement request creation and listing APIs. - Enforce
department-level access to request records. - Implement review and
status-update services. - Add request history and audit records. - Add
notification event generation.

**Frontend** - Department dashboard. - Request creation form. - Request
list and detail/timeline. - Blood-bank incoming-request queue. - Review
and rejection-reason forms.

**Testing** - Department isolation tests. - Invalid quantity and date
tests. - Request state-transition tests. - Duplicate submission and
retry tests.

### Sprint acceptance criteria

-   Department users can submit requests.
-   Users can view only requests they are authorized to access.
-   Blood-bank staff can review requests.
-   Rejection and cancellation require a reason where configured.
-   Request history is preserved.

### Sprint deliverable

Internal department request and review workflow.

------------------------------------------------------------------------

## Sprint 6 -- Allocation, issuing, and disposition

**Duration:** Weeks 11--12\
**Sprint goal:** Allocate individual units safely and record controlled
issue actions.

### User stories

-   As authorized blood-bank staff, I can allocate eligible units to an
    approved request.
-   As staff, I cannot allocate a unit already reserved or issued.
-   As an authorized user, I can record issue details.
-   As staff, I can record cancellation, return for review, expiry, or
    discard disposition.

### Development tasks

**Backend** - Create allocation and disposition schemas. - Implement
transactional allocation service. - Add concurrency protection and
unique active-allocation constraints. - Revalidate unit status and
expiry before allocation and issue. - Implement issue endpoint and
atomic status/request updates. - Implement cancellation and release
workflow. - Add return-pending-review and discard workflows. - Audit all
allocation, issue, and disposition events.

**Frontend** - Eligible-unit selection screen. - Allocation summary and
confirmation. - Issue confirmation form. - Allocation history. -
Disposition workflow screens.

**Testing** - Concurrent allocation test: two users attempt to reserve
the same unit. - Expired/quarantined/unapproved unit rejection tests. -
Transaction rollback tests. - Partial fulfilment and cancellation
tests. - Issue audit-history tests.

### Sprint acceptance criteria

-   A unit cannot be actively allocated to two requests.
-   Allocation and unit status changes are transactionally consistent.
-   Issue rechecks all configured release conditions.
-   Cancelled allocations release units only through an authorized
    workflow.
-   Returned units do not automatically become available.
-   All actions are auditable.

### Sprint deliverable

Concurrency-safe allocation, issuing, and disposition workflows.

------------------------------------------------------------------------

## Sprint 7 -- Expiry, low-stock, and notification engine

**Duration:** Weeks 13--14\
**Sprint goal:** Proactively identify inventory conditions that require
staff attention.

### User stories

-   As staff, I receive near-expiry and expired-unit alerts.
-   As staff, I can see low-stock and critical-shortage alerts.
-   As staff, I can see pending requests and overdue actions.
-   As an administrator, I can configure warning periods and stock
    thresholds.

### Development tasks

**Backend** - Implement scheduled expiry-monitor job. - Implement
low-stock calculation by component and blood group. - Implement alert
generation with duplicate prevention. - Add notification read/unread
state. - Add alert configuration APIs. - Ensure allocation/issue
validation blocks expired units independently of scheduled jobs. - Add
structured job logs and failure handling.

**Frontend** - Notification centre. - Near-expiry and expired inventory
views. - Low-stock dashboard indicators. - Alert configuration screen
for authorized administrators. - Notification read/unread interactions.

**Testing** - Date-boundary tests. - Duplicate-alert/idempotency
tests. - Job retry and failure tests. - Threshold calculation tests. -
Verify expired-unit backend block even when scheduled job is disabled.

### Sprint acceptance criteria

-   Configured expiry warnings produce alerts.
-   Expired units are blocked by business logic.
-   Low-stock alerts use configured thresholds.
-   Repeated job runs do not create duplicate active alerts.
-   Authorized staff can view and acknowledge alerts.

### Sprint deliverable

Automated operational monitoring and in-app alerts.

------------------------------------------------------------------------

## Sprint 8 -- QR traceability and physical stock verification

**Duration:** Weeks 15--16\
**Sprint goal:** Improve unit lookup and identify differences between
recorded and physical stock.

### User stories

-   As authorized staff, I can generate and scan a unit QR code.
-   As authorized staff, I can view permitted unit traceability details
    after authentication.
-   As staff, I can start a physical stock verification session.
-   As a reviewer, I can resolve recorded stock discrepancies with a
    reason.

### Development tasks

**Backend** - Generate opaque QR references for units. - Implement
authenticated QR lookup endpoint. - Ensure QR payload contains no donor
personal or screening information. - Create verification-session and
discrepancy models. - Implement expected-versus-observed
reconciliation. - Implement discrepancy assignment and resolution
history. - Audit QR lookups and verification actions where appropriate.

**Frontend** - QR display/print view. - Browser QR scanner. - Manual
unit-ID fallback. - Verification session screen. - Scan/observed unit
list. - Discrepancy review and resolution screen.

**Testing** - Invalid QR and unauthorized lookup tests. - QR
label/manual lookup fallback tests. - Duplicate scan tests. -
Missing/extra/mismatched unit reconciliation tests. -
Discrepancy-resolution audit tests.

### Sprint acceptance criteria

-   Each unit has a unique QR reference.
-   QR lookup requires authorization.
-   QR does not expose sensitive information to an unauthenticated
    scanner.
-   Physical verification sessions preserve expected and observed
    records.
-   Discrepancies can be resolved only by authorized roles with a
    reason.

### Sprint deliverable

QR-based unit traceability and stock-verification workflow.

------------------------------------------------------------------------

## Sprint 9 -- Reports, dashboards, and demand insights

**Duration:** Weeks 17--18\
**Sprint goal:** Provide operational visibility and useful historical
analysis.

### User stories

-   As an administrator, I can view inventory and request reports.
-   As staff, I can view collection, issue, expiry, and discard trends.
-   As an administrator, I can filter reports by date, component, blood
    group, and department.
-   As users with permission, I can export reports.

### Development tasks

**Backend** - Implement aggregation/report services. - Create
inventory-by-component and blood-group reports. - Create
collection-versus-issue trends. - Create request turnaround and
department demand summaries. - Create expiry/discard and discrepancy
reports. - Add pagination/limits for large reports. - Implement CSV/PDF
export with permission checks. - Implement simple moving-average demand
summaries if enough sample data exists.

**Frontend** - Analytics dashboard. - Date-range and category filters. -
Recharts visualizations. - Report tables. - CSV/PDF export controls. -
Clear labels for historical versus forecast values.

**Testing** - Compare report totals against source records. - Test
date-range boundaries and filters. - Test role-based report access. -
Test export contents and data minimization. - Test empty and low-volume
historical datasets.

### Sprint acceptance criteria

-   Reports reconcile with underlying unit/request records.
-   Filters produce correct results.
-   Exported data respects user permissions.
-   Demand insights are clearly labelled as historical estimates, not
    clinical decisions.
-   Dashboard loading remains responsive for expected demo data volume.

### Sprint deliverable

Operational analytics, exportable reports, and historical demand
insights.

------------------------------------------------------------------------

## Sprint 10 -- Hardening, UAT, deployment, and handover

**Duration:** Weeks 19--20\
**Sprint goal:** Deliver a stable, documented, demonstrable prototype.

### User stories

-   As a stakeholder, I can test the complete end-to-end workflow.
-   As an administrator, I can deploy and configure the application
    using documented steps.
-   As a project evaluator, I can review the architecture, tests,
    limitations, and demonstration data.
-   As a user, I receive understandable errors and consistent behaviour.

### Development tasks

**Quality and security** - Run full regression suite. - Review role and
object-level permissions. - Review secrets, CORS, HTTPS, rate limits,
and validation. - Test transaction failures and concurrent actions. -
Test scheduled job retries and duplicate prevention. - Fix critical and
high-severity defects.

**Deployment** - Configure production-like environment variables. -
Deploy frontend, backend, and database. - Configure allowed origins and
secure transport. - Configure database indexes and backup strategy. -
Verify health checks, logs, and rollback procedure.

**Documentation** - Finalize README and setup guide. - Document API
endpoints and example payloads. - Document database schema and state
transitions. - Prepare user guide and admin guide. - Prepare test report
and known limitations. - Prepare final demo script and synthetic seed
data.

**UAT** - Walk through donor-to-inventory. - Walk through department
request-to-issue. - Walk through expiry alert. - Walk through QR
lookup. - Walk through physical stock verification. - Walk through
analytics and audit history.

### Sprint acceptance criteria

-   Critical end-to-end workflows pass.
-   No open critical/high-severity defect remains.
-   Deployment and rollback instructions are tested.
-   Documentation is complete enough for another developer to run the
    project.
-   Stakeholders review the prototype and record feedback.
-   Demo uses synthetic or explicitly approved data.

### Sprint deliverable

Deployed, tested, documented single-hospital prototype.

------------------------------------------------------------------------

# 7. Definition of Ready

A backlog item is ready for sprint selection when:

-   The user/business need is clear.
-   Acceptance criteria are written and testable.
-   Dependencies are identified.
-   UI/API/data requirements are understood.
-   Policy-dependent details have a named stakeholder responsible for
    clarification.
-   The team can estimate the work.
-   The story is small enough to complete within a sprint.

# 8. Definition of Done

A backlog item is Done when:

-   Code is implemented and reviewed.
-   Frontend and backend validation are present.
-   Server-side authorization is tested.
-   Relevant automated tests pass.
-   Critical mutations are auditable.
-   Loading, empty, success, and error states are handled.
-   No known critical/high defect remains for the story.
-   Documentation is updated.
-   The Product Owner accepts the story against its acceptance criteria.

# 9. Dependencies and critical path

The following dependencies should be respected:

``` text
Foundation & roles
       |
       v
Donor & donation records
       |
       v
Screening & approval
       |
       v
Component unit creation
       |
       v
Unit-level inventory
       |
       +----------------------+
       |                      |
       v                      v
Department requests      Expiry/low-stock alerts
       |
       v
Allocation & issue
       |
       v
QR traceability & verification
       |
       v
Reports, UAT & release
```

Some work can proceed in parallel. For example, the frontend team can
build screens against agreed API contracts while backend endpoints are
being implemented. However, inventory allocation must not be finalized
before unit status and approval rules are agreed.

# 10. Suggested team allocation

  -----------------------------------------------------------------------
  Workstream                          Primary responsibility
  ----------------------------------- -----------------------------------
  React UI and UX                     Frontend developer

  Express APIs and business services  Backend developer

  MongoDB schemas, indexes,           Backend developer
  transactions                        

  API/UI test cases                   QA / shared team

  CI, deployment, environment         DevOps-capable team member
  configuration                       

  Backlog, stakeholder clarification, Product Owner / Project Lead
  acceptance                          

  Domain workflow review              Blood-bank stakeholder
  -----------------------------------------------------------------------

For a small academic team, team members can own multiple workstreams.
Avoid having one person as the only reviewer of their own critical
allocation or authorization logic.

# 11. Risks and mitigation plan

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Delayed stakeholder clarification   Confirm workflow and policy
                                      decisions before the dependent
                                      sprint

  Scope creep                         Keep MVP and advanced features
                                      separate; use Product Owner
                                      prioritization

  Incorrect expiry assumptions        Obtain component-specific values
                                      from authorized domain experts

  Inventory race conditions           Use transactions, constraints, and
                                      concurrency tests

  Poor sample data                    Seed realistic synthetic records
                                      for all key statuses and edge cases

  Incomplete testing                  Reserve test capacity in every
                                      sprint, not only Sprint 10

  Deployment delays                   Deploy a thin vertical slice early
                                      and maintain staging

  Forecasting overclaim               Label insights as estimates and
                                      document data limitations

  Sensitive data exposure             Use synthetic demo data and perform
                                      access-control/security reviews
  -----------------------------------------------------------------------

# 12. Release strategy

### Release 1 -- Core operational prototype

Target: End of Sprint 6

Includes: - Authentication and roles. - Donors and donations. -
Screening and component preparation. - Unit inventory. - Department
requests. - Allocation and issuing.

### Release 2 -- Monitoring and traceability

Target: End of Sprint 8

Adds: - Expiry and low-stock alerts. - QR-based unit lookup. - Physical
stock verification. - Discrepancy workflow.

### Release 3 -- Analytics and final prototype

Target: End of Sprint 10

Adds: - Reports and exports. - Historical demand insights. -
Regression/security testing. - Deployment, documentation, and final
demonstration.

# 13. Sprint review demonstration checklist

  -----------------------------------------------------------------------
  Sprint                              Demonstration
  ----------------------------------- -----------------------------------
  1                                   Login as admin, staff, and
                                      department user; demonstrate access
                                      restrictions

  2                                   Register donor, record donation,
                                      view history

  3                                   Enter screening result,
                                      approve/reject, prepare components

  4                                   View individual units and filter
                                      inventory

  5                                   Submit department request and
                                      review it

  6                                   Allocate units, prevent duplicate
                                      allocation, record issue

  7                                   Trigger near-expiry and low-stock
                                      alerts with test data

  8                                   Scan QR and reconcile physical
                                      stock

  9                                   Filter charts and export reports

  10                                  Demonstrate complete workflow,
                                      tests, deployment, and known
                                      limitations
  -----------------------------------------------------------------------

# 14. Final schedule and recommendation

**Total planned sprints: 10**\
**Sprint duration: 2 weeks**\
**Total planned development duration: 20 weeks**

This schedule assumes: - A stable project team. - Timely stakeholder
feedback. - No major external system integrations. - Use of synthetic
data for the academic prototype. - A single hospital and centralized
blood bank in the first release.

If only one or two developers are available, plan for a longer calendar
duration or reduce advanced scope. Do not remove security, auditability,
unit-level inventory integrity, or concurrency protection to meet a
date. Demand forecasting, email/SMS integration, and IoT monitoring
should be deferred before compromising core correctness.

The first sprint should begin only after the Product Owner confirms the
initial user roles, department request process, component list, and who
is authorized to approve and issue units.
