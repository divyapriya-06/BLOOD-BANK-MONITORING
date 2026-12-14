# Hospital Blood Bank Monitoring System

## 1. Project Description

The **Hospital Blood Bank Monitoring System** is a web-based application designed to manage and monitor blood bank operations within a hospital.

The system provides a centralized platform for administrators, blood bank staff, and hospital departments to manage donor information, blood screening records, blood inventory, department blood requests, allocations, and blood issue records.

It aims to reduce manual recordkeeping, improve inventory visibility, maintain accurate transaction histories, and simplify coordination between hospital departments and blood bank staff.

This project is developed as an academic prototype using the MERN stack.

## 2. Features and Functionality

### Admin Module
- View overall blood bank dashboard.
- Monitor donor and blood inventory summaries.
- View blood requests, allocations, and issue reports.
- Access reports and operational analytics.
- Monitor system activities through available records.

### Blood Bank Staff Module
- Register and manage donor details.
- Record donor screening information.
- Record donations after screening approval.
- Register and manage blood units.
- Monitor available, reserved, issued, and expired inventory.
- View low-stock and expiry alerts.
- Review department blood requests.
- Allocate and reserve blood units.
- Record authorized blood issues.
- View blood transaction and allocation history.

### Department Module
- Submit blood requests to the hospital blood bank.
- View submitted requests.
- Track request status.
- View allocation and fulfillment information.
- Access only its own department's request records.

### Inventory Management
- Maintain centralized blood unit records.
- Track inventory status and availability.
- Monitor expiry information.
- Display low-stock and expiry alerts.
- Maintain allocation and issue history.

### Dashboard and Reports
- Role-based dashboards.
- Summary of donors, inventory, requests, allocations, and issues.
- Report filtering and pagination.
- Department-specific request information.
- Operational analytics and data summaries.

### Security Features
- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based access control.
- Request validation using Zod.
- Protected API routes.
- Department-level data access restrictions.

## 3. Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JSON Web Token (JWT) |
| Password Security | bcrypt |
| Validation | Zod |
| Testing | Vitest |
| Development Tools | VS Code, Git, GitHub |
| AI Development | Code0 |

## 4. Application Architecture

The application follows a client-server architecture based on the MERN stack.

### Architecture Flow

Users (Admin / Blood Bank Staff / Department)

↓

React.js Frontend (Vite)

↓

Express.js REST API

↓

Authentication, Authorization, Validation, Controllers and Business Logic

↓

Mongoose ODM

↓

MongoDB Database

### Main Application Modules

- User and Department Management
- Donor Management
- Screening and Donation Management
- Blood Inventory Management
- Department Blood Requests
- Blood Allocation and Reservation
- Blood Issue Management
- Dashboard and Reports

## 5. Setup and Installation

### Prerequisites

Install the following before running the application:

- Node.js
- npm
- MongoDB or MongoDB Atlas account
- Git
- Visual Studio Code

### Step 1: Clone the Repository

```bash
git clone https://github.com/divyapriya-06/BLOOD-BANK-MONITORING.git
```

### Step 2: Navigate to the Project

```bash
cd BLOOD-BANK-MONITORING
```

### Step 3: Install Backend Dependencies

```bash
cd server
npm install
```

### Step 4: Configure Environment Variables

Create the required environment configuration file inside the server directory.

Configure the MongoDB connection string, JWT signing secret, port, and other required settings according to the environment variables used by the application.

**Important:** Never upload `.env` files, database credentials, JWT secrets, or other sensitive information to GitHub.

### Step 5: Install Frontend Dependencies

Open another terminal:

```bash
cd client
npm install
```

## 6. Instructions to Run the Application

### Start the Backend

Open a terminal:

```bash
cd server
npm run dev
```

### Start the Frontend

Open another terminal:

```bash
cd client
npm run dev
```

Open the local URL displayed by Vite in your browser. It is commonly:

```text
http://localhost:5173
```

The frontend communicates with the backend API, which connects to MongoDB.

## 7. Demonstration

This repository currently uses this section to describe the application demonstration.

To demonstrate the application, run the frontend and backend locally and explore the following workflows:

1. User authentication and role-based navigation.
2. Donor registration and screening records.
3. Blood unit registration and inventory monitoring.
4. Department blood request submission.
5. Staff request review and blood allocation.
6. Authorized blood issue recording.
7. Role-based dashboards and reports.

A demonstration video or screenshots can be added to this section when available.

## 8. AI Development Experience – Code0

Code0 was used as an AI-assisted development tool throughout the project development process.

Instead of using AI only for generating code, Code0 was used to support Agile project planning, implementation, testing, debugging, and verification.

The project was divided into multiple development sprints. Each sprint contained individual tasks, dependencies, implementation requirements, and acceptance criteria.

Code0 helped organize the development workflow and maintain a structured approach to building the application.

### Specific Tasks Completed with Code0

**1. Agile Sprint Planning and Task Management**
- Prepared sprint-wise development plans.
- Divided major modules into smaller development tasks.
- Defined task dependencies and acceptance criteria.
- Tracked task progress and completion.

**2. Backend API and Database Development**
- Implemented MongoDB models using Mongoose.
- Developed REST APIs using Express.js.
- Implemented authentication and role-based authorization.
- Added request validation and database operations.

**3. Blood Inventory and Request Management**
- Developed blood inventory management functionality.
- Implemented department blood requests.
- Added allocation, reservation, cancellation, and issue workflows.
- Implemented inventory state management and transaction history.

**4. Frontend Development**
- Developed role-based dashboards.
- Implemented donor, inventory, request, and report pages.
- Integrated frontend pages with backend APIs.
- Added navigation, filtering, pagination, and UI states.

**5. Testing, Debugging, and Security Improvements**
- Used Code0 to support test implementation and debugging.
- Verified API and frontend functionality.
- Worked on MongoDB integration testing.
- Addressed dependency compatibility and security improvements.
- Performed final sprint verification and production-build checks.

### Learning Experience

Using Code0 provided practical experience with AI-assisted software development, Agile methodology, sprint-based implementation, debugging, testing, and full-stack application development.

It also helped me understand how to review AI-generated code, verify implementation results, and maintain development quality.

## 9. Limitations and Future Scope

### Current Limitations
- The application is an academic prototype and is not approved for real hospital deployment.
- Clinical eligibility and blood compatibility decisions are not automated.
- Final screening, compatibility verification, and blood release authorization must be performed by qualified medical personnel.
- Production deployment requires institutional approval, security assessment, clinical workflow validation, and operational testing.

### Future Enhancements
- Integration with hospital management systems.
- Advanced inventory forecasting and analytics.
- Automated notifications for low stock and approaching expiry.
- Enhanced audit and compliance reporting.
- Improved deployment and monitoring infrastructure.

## 10. Testing and Verification

The project was developed with backend and frontend testing using Vitest.

Recorded Sprint 6 Task 1 verification results:

- Backend: 63 tests passed across 9 test files.
- Frontend: 32 tests passed across 10 test files.
- Frontend production build: 123 modules.

These figures represent the recorded verification for that task, not a guarantee of production readiness.

## 11. Developer

**Divya Priya B**  
B.Tech – Computer Technology  
Bannari Amman Institute of Technology

## 12. Repository

GitHub: https://github.com/divyapriya-06/BLOOD-BANK-MONITORING
