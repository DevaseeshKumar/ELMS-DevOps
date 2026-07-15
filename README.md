# 🏢 Employee Leave Management System (ELMS)

A comprehensive full-stack web application designed to streamline employee leave management with real-time approval workflows, geolocation tracking, analytics, and automated notifications.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://reactjs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-6+-brightgreen.svg)](https://www.mongodb.com/)

---

## 📋 Table of Contents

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

## 🎯 Overview

ELMS is a modern leave management solution built to enhance organizational efficiency and transparency. The system provides:

- **Automated Workflows**: Streamlined leave application and approval processes
- **Real-time Tracking**: Geolocation and IP logging for application authenticity
- **Smart Analytics**: Data-driven insights into leave patterns and trends
- **Multi-role Support**: Separate dashboards for Employees, HR, and Administrators
- **Audit-ready Reports**: Export capabilities for compliance and record-keeping

---

## ✨ Key Features

### 🌍 Location Intelligence
- Automatic capture of latitude, longitude, and IP address during leave application
- Google Maps integration for location verification
- Helps monitor remote work locations and application authenticity

### 📧 Email Notifications
- Automated email alerts for leave approvals and rejections
- Password reset functionality with secure token-based authentication
- Real-time updates to keep all stakeholders informed

### 📊 Analytics & Reporting
- Interactive charts and visualizations using Recharts
- Leave trend analysis and team utilization metrics
- Export to PDF and Excel for auditing and compliance

### 🔐 Security Features
- Session-based authentication with secure cookies
- Password hashing using bcrypt
- Input validation, sanitization, and sensitive data redaction in audit logs
- CORS protection and environment-based configuration
- API and Authentication rate-limiting middlewares to prevent abuse

### 💬 Real-Time Messaging & Collaboration
- Instant messaging between Admins, HRs, and Employees
- Support for secure file attachments and document sharing (images, PDFs, xlsx, etc.)
- Message tracking and clean, responsive conversation layout

### 🔔 Persistent Notification Center
- Dropdown header widget indicating unread counts for all roles
- "Clear All" logic that transitions active notifications out of the dropdown view into a persistent Notification History database log
- Option to permanently delete individual notifications from the database
- Visual Toast alerts on completion of operations

### 👥 Role-based Access Control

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

## 🛠️ Technology Stack

### Frontend
- **Framework**: React 19
- **Styling**: Tailwind CSS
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
- **Authentication**: JSON Web Tokens (JWT) inside secure httpOnly Cookies with 15-minute expiration
- **Password Hashing**: bcryptjs
- **Email**: Nodemailer
- **File Upload**: Multer
- **Environment**: dotenv

### DevOps
- **Containerization**: Docker
- **CI/CD**: Jenkins
- **Deployment**: Render
- **Version Control**: Git

---

## 📁 Project Structure

```
ELMS-DevOps/
├── backend/
│   ├── controllers/        # Business logic (Admin, HR, Employee)
│   ├── models/            # MongoDB schemas
│   ├── routes/            # API route definitions
│   ├── middleware/        # Authentication, validation, upload
│   ├── utils/             # Helper functions (email, tokens, constants)
│   ├── uploads/           # File storage for profile pictures
│   ├── .env               # Environment variables
│   ├── server.js          # Express server entry point
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Route-based page components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── assets/        # Static assets
│   │   └── main.jsx       # React entry point
│   ├── public/            # Public assets
│   ├── .env               # Frontend environment variables
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── .gitignore
├── render.yaml            # Render deployment config
├── Dockerfile             # Docker configuration
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB 6+ (local or Atlas)
- Git
- Gmail account (for email notifications)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/DevaseeshKumar/ELMS-DevOps.git
   cd ELMS-DevOps
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   ```

   Create a `.env` file in the `backend` directory:
   ```env
   mongodburl=your_mongodb_connection_string
   SESSION_SECRET=your_secure_session_secret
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

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   ```

   Create a `.env` file in the `frontend` directory:
   ```env
   VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
   ```

   Start the development server:
   ```bash
   npm run dev
   ```
   Frontend will run on `http://localhost:5173`

4. **Access the Application**
   - Open your browser and navigate to `http://localhost:5173`
   - Create an admin account to get started

---

## 🔑 Environment Variables

### Backend (.env)

| Variable | Description | Example |
|----------|-------------|---------|
| `mongodburl` | MongoDB connection string | `mongodb://localhost:27017/elms` |
| `SESSION_SECRET` | Secret key for session encryption | `your-super-secret-key-here` |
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

## 📡 API Documentation

### Authentication Endpoints

#### Unified Auth (All Roles)
- `POST /api/auth/login` - Unified login user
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

## 🐳 Deployment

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

## 🔄 Recent Changes & Architecture Updates

This project recently transitioned from memory-stored Express sessions to secure, stateless **JWT Cookie-based Authentication**:
- **Authentication tokens** are signed using `jsonwebtoken` and stored inside a client browser cookie (`token`) with the `httpOnly` and `sameSite: "lax"` properties.
- **Token expiration** is strictly set to **15 minutes**.
- **Automated Redirects**: Front-end custom React hooks (`useAdminSession.jsx`, `useEmployeeSession.jsx`, `useHRSession.jsx`) detect HTTP `401 Unauthorized` responses and route the client back to `/login` with warning toast notifications.
- **De-duplication**: Replaced redundant auth screens with a single unified `/login` page and a sequential checker matching roles automatically.

### 🌟 New Features & Middleware Implementations (DevOps Ready)

1. **Real-Time Interactive Messaging**:
   - Built a secure inter-role message system using custom REST routes.
   - Integrated `multer` to handle secure file uploads (`uploads/message-files/`) with strict original filename sanitization and safe serving for downloads.
   - Built frontend `Messages.jsx` to render real-time-like updates, profile context, and downloadable attachments.

2. **Persistent Notification Dropdowns & Dedicated History View**:
   - Redesigned header navbar widget templates across `AdminNavbar`, `HRNavbar`, and `EmployeeNavbar` to fetch active notifications, update unread state indicators, and offer one-click "Clear All".
   - Implemented `NotificationHistory.jsx` leveraging dynamic pathname queries to auto-mount correct layout containers (sidebar/headers/footers) based on current roles.
   - Added permanent delete operations utilizing backend standard DELETE request mappings, supported by user-facing visual `react-toastify` response alerts.

3. **Rate Limiting & Threat Mitigation**:
   - Added custom rate-limiter express configurations using `express-rate-limit` inside `middleware/rateLimiter.js`.
   - Setup `authLimiter` allowing maximum 300 sequential authentications within 15 minutes before temporary client block (429 status code), preventing brute-force attacks on credentials.
   - Set up `apiLimiter` applying general usage thresholds across general operations.

4. **Expanded Native Node.js Test Runner Suite**:
   - Integrated native test runner module (`node:test`) under `backend/tests/` to avoid external dependencies.
   - Expanded coverage with `tests/notification.test.js` validating authentication checks, read status alterations, and deletion outcomes using mock requests and responses.

5. **Premium Leave Balance Dashboard (Doughnut Progress)**:
   - Designed custom SVG-based circular progress doughnut widgets showing exact Taken vs. Allowed balances for Earned, Sick, and Casual leaves on the Employee Dashboard.
   
6. **Automated Holiday Calendar Sync & Day Exclusions**:
   - Added automated weekend and holiday filters that exclude non-working days from leave calculations when applying for leaves and tabulating summaries.
   - Synchronized corporate public holiday records to dynamically overlay on the interactive Leave History calendar.

---

## 📋 Custom Audit Logging (Without OpenTelemetry or UA Agent)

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

## 🪵 Production Application Logging (Winston Setup)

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

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Devaseesh Kumar**

- GitHub: [@DevaseeshKumar](https://github.com/DevaseeshKumar)
- Project Link: [ELMS-DevOps](https://github.com/DevaseeshKumar/ELMS-DevOps)

---

## 🙏 Acknowledgments

- React team for the amazing framework
- MongoDB for the robust database
- All contributors who helped improve this project

---

## 📞 Support

For support, open an issue in the GitHub repository.

---

