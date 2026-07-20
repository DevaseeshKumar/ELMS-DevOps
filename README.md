# Employee Leave Management System (ELMS)

A comprehensive full-stack web application designed to streamline employee leave management with real-time approval workflows, geolocation tracking, analytics, and automated notifications.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-6+-brightgreen.svg)](https://www.mongodb.com/)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

ELMS is a modern leave management solution built to enhance organizational efficiency and transparency. The system provides:

- **Automated Workflows**: Streamlined leave application and approval processes
- **Real-time Tracking**: Geolocation and IP logging for application authenticity
- **Smart Analytics**: Data-driven insights into leave patterns and trends
- **Multi-role Support**: Separate dashboards for Employees, HR, and Administrators
- **Audit-ready Reports**: Export capabilities for compliance and record-keeping
- **Security**: Built with secure authentication, refresh tokens, and automated email notifications.
- **Local AI Chatbot**: Interactive glassmorphic chatbot helper answering leave policy questions and system guides using profile metadata.
- **Redis Caching**: High-performance caching on GET APIs with clean auto-invalidations on write operations.

---

## Key Features

### Location Intelligence
- Automatic capture of latitude, longitude, and IP address during leave application
- Google Maps integration for location verification
- Helps monitor remote work locations and application authenticity

### Local Assistant Chatbot
- Floating glassmorphic assistant widget in the bottom-right corner of the app.
- Powered by a local intent-matching engine to solve leave guidelines, password issues, and help inquiries.
- Personalizes greetings and responses using user session data (role, department, employee ID).
- Persists conversation logs in `sessionStorage` to survive page refreshes, with account isolation features.
- Fully compatible with the system's dark and light UI themes.

### Performance & Caching (Redis)
- Injected caching layer using a Dockerized Redis service (`redis:alpine`).
- Centralized `cache.js` manager that falls back gracefully to MongoDB if Redis is offline.
- Real-time invalidations on write operations (approve, apply, delete) to keep data consistent.
- Dynamic key namespace matching query filters (e.g. `cache:leaves:admin:*`, `cache:employees:hr`).

### Email Notifications
- Automated email alerts for leave approvals and rejections
- Password reset functionality with secure token-based authentication
- Real-time updates to keep all stakeholders informed

### Analytics & Reporting
- Interactive charts and visualizations using Recharts
- Leave trend analysis and team utilization metrics
- Export to PDF and Excel for auditing and compliance

### Security & Refresh Tokens
- Session-based authentication using double JSON Web Tokens (JWT).
- Access Token (`token`) expires in 15 minutes.
- Refresh Token (`refreshToken`) is stored in an HTTP-only, secure cookie and logged in MongoDB.
- Axios auto-refresh interceptor handles silent refresh calls without logging out active users.
- Input validation, sanitization, and sensitive data redaction in audit logs.
- API and Authentication rate-limiting middlewares to prevent abuse.

### Real-Time Messaging & Collaboration
- Instant messaging between Admins, HRs, and Employees
- Support for secure file attachments and document sharing (images, PDFs, xlsx, etc.)
- Message tracking and clean, responsive conversation layout

### Persistent Notification Center
- Dropdown header widget indicating unread counts for all roles
- "Clear All" logic that transitions active notifications out of the dropdown view into a persistent Notification History database log
- Option to permanently delete individual notifications from the database
- Visual Toast alerts on completion of operations

### Role-based Access Control

#### Employee Features
- Apply for leave with reason and type selection
- Auto-log location (latitude, longitude, IP)
- View leave status and history
- Calendar view of leave records
- Export personal leave data

#### HR Features
- Approve/reject leave requests
- View all employee leave records
- Search and filter by employee, type, status, or date
- Export leave data for reporting
- Analytics dashboard with leave trends

#### Admin Features
- Full system access and control
- Manage HR accounts (approve/reject registrations)
- Add and manage employees
- Monitor leave locations on Google Maps
- Comprehensive analytics and reporting
- Export capabilities for auditing

---

## Technology Stack

### Frontend
- **Framework**: React 19
- **Styling**: Tailwind CSS, Vanilla CSS
- **HTTP Client**: Axios
- **Charts**: Recharts
- **Notifications**: React Toastify
- **Routing**: React Router DOM v7
- **Calendar**: React Big Calendar
- **Maps**: Google Maps API (@react-google-maps/api)
- **Build Tool**: Vite 7

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Cache**: Redis (`redis` NPM package, Docker backend)
- **Authentication**: JWT & secure HTTP-only Cookies with 15-minute access expiration & 7-day refresh cycles
- **Password Hashing**: bcryptjs
- **Email**: Nodemailer
- **File Upload**: Multer
- **Environment**: dotenv

### Testing & Quality Assurance
- **Test Runner**: Jest 29
- **HTTP Assertions**: Supertest 7
- **In-Memory Database**: MongoDB Memory Server (`mongodb-memory-server`)
- **Code Coverage**: Istanbul / HTML Reports

### DevOps
- **Containerization**: Docker (Docker Compose for application & Redis service)
- **CI/CD**: Jenkins
- **Deployment**: Render
- **Version Control**: Git

---

## Project Structure

```
ELMS-DevOps/
├── backend/
│   ├── __tests__/         # Jest & Supertest integration tests (175 test cases)
│   ├── controllers/       # Business logic (Admin, HR, Employee, Chatbot)
│   ├── models/            # MongoDB schemas (User, Leave, AuditLog, Notification)
│   ├── routes/            # API route definitions
│   ├── middleware/        # Authentication, validation, upload
│   ├── utils/             # Helper functions (email, tokens, cache)
│   ├── uploads/           # File storage for profile pictures
│   ├── jest.config.js     # Jest test runner configuration
│   ├── TESTING.md         # Comprehensive testing & Redis setup guide
│   ├── .env               # Environment variables
│   ├── server.js          # Express server entry point
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI components (Navbars, Card, ChatbotWidget)
│   │   ├── pages/         # Route-based pages (About, Help, Support, Dashboards)
│   │   ├── hooks/         # Custom React hooks (useSession, role wrappers)
│   │   ├── assets/        # Static assets
│   │   └── main.jsx       # React entry point
│   ├── public/            # Public assets
│   ├── .env               # Frontend environment variables
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── docker-compose.yml     # Docker Compose for app services & Redis
├── .gitignore
├── render.yaml            # Render deployment config
├── Dockerfile             # Docker configuration
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB 6+ (local or Atlas)
- Docker (for running the Redis caching instance)
- Git
- Gmail account (for email notifications)

### Installation & Launching

1. **Clone the repository**
   ```bash
   git clone https://github.com/DevaseeshKumar/ELMS-DevOps.git
   cd ELMS-DevOps
   ```

2. **Docker Caching Setup (Redis)**
   Start the Redis caching container in the background:
   ```bash
   docker compose up -d
   ```
   *Note: If Redis is offline, the backend falls back gracefully to MongoDB.*

3. **Backend Setup**
   ```bash
   cd backend
   npm install
   ```

   Create a `.env` file in the `backend` directory:
   ```env
   mongodburl=your_mongodb_connection_string
   SESSION_SECRET=your_secure_session_secret
   JWT_SECRET=your_jwt_signing_secret
   REDIS_URL=redis://localhost:6379
   EMAIL_USER=your_gmail_address
   EMAIL_PASS=your_gmail_app_password
   FRONTEND_URL=http://localhost:5173
   ```

   Start the backend server:
   ```bash
   nodemon server.js
   # or
   npm start
   ```
   Backend will run on `http://localhost:8000`

4. **Running Tests & Coverage (Backend)**
   ```bash
   # Run all 175 Jest & Supertest test cases
   npm test

   # Run tests and generate HTML coverage report
   npm run test:coverage

   # Open coverage report in browser (Windows)
   Start-Process "coverage/lcov-report/index.html"
   ```
   *For detailed Redis & Testing guides, see [TESTING.md](file:///c:/Devaseesh/ELMS%20-%20DevOps/backend/TESTING.md).*

5. **Frontend Setup**
   ```bash
   cd ../frontend
   npm install
   ```

   Start the development server:
   ```bash
   npm run dev
   ```
   Frontend will run on `http://localhost:5173`

6. **Access the Application**
   - Open your browser and navigate to `http://localhost:5173`
   - Create an admin account to get started

---

## Environment Variables

### Backend (.env)

| Variable | Description | Example |
|----------|-------------|---------|
| `mongodburl` | MongoDB connection string | `mongodb://localhost:27017/elms` |
| `SESSION_SECRET` | Secret key for session encryption | `your-super-secret-key-here` |
| `JWT_SECRET` | Token signature seed | `your-jwt-signing-secret` |
| `REDIS_URL` | Redis endpoint | `redis://localhost:6379` |
| `EMAIL_USER` | Gmail address for notifications | `your-email@gmail.com` |
| `EMAIL_PASS` | Gmail app password | `your-16-char-app-password` |
| `FRONTEND_URL` | Frontend URL for CORS and emails | `http://localhost:5173` |

### Frontend (.env)

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps API key | `AIzaSy...` |

### Setting up Gmail App Password

1. Enable 2-Step Verification in your Google Account
2. Go to [App Passwords](https://myaccount.google.com/apppasswords)
3. Generate a new app password for "Mail"
4. Use the 16-character password in your `.env` file

---

## API Documentation

### Authentication Endpoints

#### Unified Auth (All Roles)
- `POST /api/auth/login` - Unified login user
- `GET /api/auth/me` - Retrieve profile info based on token
- `POST /api/auth/refresh` - Request a new access token using refresh cookie
- `POST /api/auth/forgot-password` - Unified password reset request (all roles)
- `POST /api/auth/reset-password/:token` - Unified password reset update (all roles)

#### Admin
- `POST /api/admin/create` - Create admin account
- `POST /api/admin/login` - Admin login
- `POST /api/admin/forgot-password` - Request password reset
- `POST /api/admin/reset-password/:token` - Reset password

#### HR
- `POST /api/hr/register` - HR registration
- `POST /api/hr/login` - HR login
- `POST /api/hr/forgot-password` - Request password reset
- `POST /api/hr/reset-password/:token` - Reset password

#### Employee
- `POST /api/employee/login` - Employee login
- `POST /api/employee/forgot-password` - Request password reset
- `POST /api/employee/reset-password/:token` - Reset password

### Chatbot Endpoint
- `POST /api/chatbot/ask` - Send query and user details to get personalized local answers

### Leave Management

- `POST /api/employee/apply-leave` - Apply for leave
- `GET /api/employee/my-leaves` - Get employee's leaves
- `GET /api/admin/leaves` - Get all leave requests (Admin)
- `GET /api/hr/leaves` - Get all leave requests (HR)
- `PUT /api/admin/leave-decision/:leaveId` - Approve/reject leave (Admin)
- `PUT /api/hr/leaves/:id` - Approve/reject leave (HR)

### User Management

- `POST /api/admin/add-employee` - Add new employee
- `GET /api/admin/employees` - Get all employees
- `PUT /api/admin/employee/:id` - Update employee
- `DELETE /api/admin/employee/:id` - Delete employee

### Notifications

- `GET /api/notifications` - Get active notifications
- `GET /api/notifications/history` - Get cleared notification history (clearedAt not null)
- `POST /api/notifications/clear-all` - Clear all active notifications (moves them to history)
- `PUT /api/notifications/read-all` - Mark all notifications as read
- `PUT /api/notifications/:id/read` - Mark single notification as read
- `DELETE /api/notifications/:id` - Delete a notification permanently

### Messages

- `GET /api/messages/users` - List users available for messaging
- `GET /api/messages/:userId` - Fetch message logs with a specific user
- `POST /api/messages` - Send message (multipart/form-data for attachments)
- `GET /api/messages/download/:filename` - Securely download file attachment

For complete API documentation, see the route files in `backend/routes/`.

---

## Deployment

### Using Docker

```bash
# Build the Docker image
docker build -t elms-app .

# Run the container
docker run -p 8000:8000 -p 5173:5173 elms-app
```

### Deploy to Render

This project includes a `render.yaml` configuration for easy deployment to Render.

1. Push your code to GitHub
2. Connect your repository to Render
3. Render will automatically detect the `render.yaml` file
4. Set environment variables in Render dashboard
5. Deploy!

### CI/CD with Jenkins

The project supports Jenkins for continuous integration and deployment. Configure your Jenkins pipeline to:

1. Pull latest code from repository
2. Run tests
3. Build Docker images
4. Deploy to production

---

## Recent Changes & Architecture Updates

### Redis Caching Layer
GET endpoints in the backend (leaves lists, HRs lists, employee lists, and audit logs) are now cached in Redis to achieve instant response times. Write operations invalidate relevant namespace keys dynamically, while connection issues handle gracefully with silent MongoDB fallbacks.

### Double JWT HTTP-Only Cookies & Refresh Tokens
Switched Express memory sessions to stateless HTTP-Only cookies. A short-lived 15m `token` secures api requests, and a 7d `refreshToken` safely logged in MongoDB handles silent background token updates using custom axios interceptors in the frontend.

### Consolidated Session Hook (`useSession.jsx`)
Unified Employee, HR, and Admin user states into a single `useSession` hook querying `/api/auth/me`. Legacy hooks wrap `useSession` to prevent breaking changes on dashboard page templates.

### Local Assistant Chatbot
Integrated a fully custom chatbot helper using local keyword/intent recognition. It personalizes answers based on the client username, role, department, and ID, and retains active conversations in `sessionStorage` across page refreshes.

### Design & Accessibility Enhancements
- Expanded multi-column rich footer with system services checks.
- Redesigned static Help, About, and Inquiry pages using custom inline SVGs and clean layouts.
- Circular progress indicators detailing leave balances.

---

## Custom Audit Logging (Without OpenTelemetry or UA Agent)

The system records system-wide user actions and API lifecycle audits dynamically **without external dependencies** like OpenTelemetry or a User Agent daemon:

### How it Works
1. **Express Response Hook Middleware (`auditMiddleware`)**:
   We hook directly into the standard Express middleware pipeline. Before passing control down to the router, we attach a callback listening to the Node.js HTTP `res.on("finish")` event.
2. **Post-Response Audit Execution**:
   Once the response has finished transferring to the client (guaranteeing correct outcome/status logging), the listener intercepts the operation context, collecting:
   - **Actor metadata**: Resolves role, user ID, email, and IP address.
   - **API lifecycle parameters**: Method (e.g. GET/POST), route path, outcome (success/failure), and response HTTP status code.
   - **Sensitive Data Redaction**: The request body is sanitized; sensitive fields such as `password` or `token` are automatically replaced with `[REDACTED]` prior to storage.
3. **Database Write**:
   The resulting payload is written immediately to a Mongoose-managed `AuditLog` collection, making the logs instantly queryable on the administrator's Audit Log screen.

---

## Production Application Logging (Winston Setup)

The application uses **Winston** alongside **Winston Daily Rotate File** to manage standard runtime, HTTP request tracing, and error logs:

### Configured Transports
1. **Console Transport**:
   - Prints colorized logs (green for info, red for error, yellow for warn, magenta for http) inside the terminal.
   - Formatted as readable timestamps and message strings.
2. **Combined Log Rotation** (`logs/combined-%DATE%.log`):
   - Stores all runtime logs (`info` level and above) in structured JSON format.
   - Automatically rolls over to a new file daily.
3. **Error Log Rotation** (`logs/error-%DATE%.log`):
   - Filters and stores only `error` level warnings in structured JSON format.

### Log Management Policy
- Log files are compressed automatically to save space (`zippedArchive: true`).
- Max file size threshold is set to `20m` per log file.
- Retention window is limited to `14d` (14 days), automatically deleting older logs.

---

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Author

**Devaseesh Kumar**

- GitHub: [@DevaseeshKumar](https://github.com/DevaseeshKumar)
- Project Link: [ELMS-DevOps](https://github.com/DevaseeshKumar/ELMS-DevOps)

---

## Acknowledgments

- React team for the amazing framework
- MongoDB for the robust database
- All contributors who helped improve this project

---

## Support

For support, open an issue in the GitHub repository.
