# Employee Leave Management System

ELMS is a full-stack web application that gives an organization one place to submit, review, and track employee leave. It replaces a scattered email or spreadsheet process with role-specific screens and a backend record of each request and its status. Employees can apply for leave and review their leave information; HR users and administrators have tools for reviewing requests and managing users.

### How a leave request flows

1. An employee signs in through the React application.
2. The employee fills out a leave request with dates, leave type, and a reason. The application sends it to the Express API.
3. The API checks the signed-in user's JWT and employee role, then the backend leave logic processes the request and persists it in MongoDB through Mongoose.
4. HR or an administrator reviews requests through their role-specific interface. Their decision is saved to the leave record, which the employee can view later.

The application also has pages and backend routes for profiles, leave balances and policies, notifications, messaging, audit records, and support. Redis cache helpers can serve selected data when Redis is available. The repository contains the React frontend, Express API, MongoDB integration, optional Redis caching, and Docker Compose/Jenkins configuration. See the implementation sections below for details on what each component does.

## Repository layout

```text
.
├── backend/
│   ├── __tests__/       Jest and Supertest tests
│   ├── controllers/     Request handlers and feature logic
│   ├── middleware/      Authentication, validation, rate limiting, uploads
│   ├── models/          Mongoose schemas
│   ├── public/          Static page and CSS served by the API
│   ├── routes/          Express route definitions
│   ├── services/        Leave, email queue, and scheduled operations
│   ├── utils/           Logging, cache, email, token, audit, and API docs helpers
│   ├── Dockerfile
│   ├── jest.config.js
│   ├── package.json
│   ├── TESTING.md
│   └── server.js        API and Socket.IO startup
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/  Shared React UI components
│   │   ├── hooks/       Session and theme hooks
│   │   ├── pages/       Application pages
│   │   ├── utils/       Frontend helpers
│   │   ├── App.jsx      Browser routes and request interceptors
│   │   └── main.jsx     React entry point
│   ├── public/
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
├── Jenkinsfile
├── netlify.toml
└── README.md
```

## Roles and functionality

The `User` model supports `employee`, `hr`, and `admin` roles. The frontend has pages for login, employee leave application/history/calendar, HR leave management, administrator user and leave management, profiles, notifications, messaging, audit logs, and support.

The backend includes models for users, leave requests and balances, leave policies, holidays, notifications, messages, chat groups, email jobs, and audit logs. Routes are grouped under `/api/auth`, `/api/employee`, `/api/hr`, `/api/admin`, `/api/notifications`, `/api/messages`, `/api/groups`, `/api/chatbot`, and other feature prefixes. See the route files under `backend/routes/` for the implemented endpoints.

Authentication uses JWTs in cookies and role-aware middleware. The application also includes password reset flows, request rate limiters, upload handling, audit recording, email helpers, Redis cache helpers, and Socket.IO functionality for authenticated messaging-related presence and typing events.

## Technology

- **Frontend:** React 19, React Router, Vite, Axios, Tailwind CSS, Recharts, and supporting UI libraries.
- **Backend:** Node.js, Express 5, Mongoose, JWT, bcryptjs, Multer, Nodemailer, and Socket.IO.
- **Data services:** MongoDB is the application database. Redis is used as an optional cache; cache operations are skipped when Redis is unavailable.
- **Testing:** Jest, Supertest, and MongoDB Memory Server are included in the backend project. Test setup and guidance are in `backend/TESTING.md`.
- **DevOps:** Dockerfiles and Docker Compose provide a development-oriented container setup. `Jenkinsfile` defines a Jenkins pipeline. `netlify.toml` configures a frontend build for Netlify.

## Run locally with Node.js

Requirements: Node.js and npm, a reachable MongoDB instance, and optionally Redis. The backend reads its environment from `backend/.env` when run from the backend directory.

1. Copy `backend/.env.example` to `backend/.env` and set at least `mongodburl` and a strong `JWT_SECRET`. Set email settings if you want email features. `REDIS_URL` is optional.
2. Install and start the backend:

   ```bash
   cd backend
   npm install
   npm start
   ```

   The server listens on port `8000` (`server.js` currently uses a fixed port).

3. In another terminal, install and start the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Vite serves the frontend on port `5173`. Set `VITE_API_BASE_URL` in `frontend/.env` if the API is not reachable at the URL used by the frontend configuration. `VITE_GOOGLE_MAPS_API_KEY` is used by map-related UI when configured.

4. The API documentation is served at `/api-docs` when the backend is running. Health routes are available at `/health` and `/api/health`.

## Run with Docker Compose

The Compose file starts four services: backend, frontend, MongoDB, and Redis. It mounts the source directories into the application containers and runs the frontend/backend development commands; this is a development setup, not a production image pipeline.

Compose loads a **repository-root `.env`** into the backend. Create that file with values appropriate for containers. For MongoDB and Redis on the Compose network, use service hostnames:

```env
mongodburl=mongodb://mongo:27017/elms
JWT_SECRET=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:5173
REDIS_URL=redis://redis:6379
VITE_API_BASE_URL=http://localhost:8000
```

Also create `frontend/.env` with `VITE_API_BASE_URL=http://localhost:8000`, so browser requests can reach the API. Then start the services from the repository root:

```bash
docker compose up --build
```

The frontend is published on host port `5173` and the backend on `8000`. MongoDB data is stored in the named `mongo_data` volume. The Compose file publishes MongoDB on a dynamically assigned host port; other Compose services reach it internally as `mongo:27017`.

## Tests and code quality

From `backend/`:

```bash
npm test
npm run test:coverage
```

Jest configuration is in `backend/jest.config.js`; test cases are in `backend/__tests__/`. The frontend package defines `npm run lint` and `npm run build` scripts. These scripts are available locally; the current Jenkinsfile does not run the project test or frontend lint/build commands as separate validation stages.

## Jenkins pipeline

The checked-in `Jenkinsfile` checks out the Jenkins job's configured source using `checkout scm`, then runs `docker compose up --build -d`. The Compose command builds the backend and frontend images and starts the configured services on the Jenkins agent. Compose recreates services when their configuration or image has changed; the pipeline does not first run `docker compose down`.

A GitHub webhook is configured in Jenkins to trigger the job when a commit is pushed to the configured repository/branch. The webhook configuration is maintained in GitHub and Jenkins rather than in this repository's `Jenkinsfile`. A local commit triggers the pipeline only after it is pushed and GitHub delivers the webhook.

The pipeline reads its root `.env` from a Jenkins Secret file credential with the ID `elms-env-file`, copies it into the workspace for the Compose command, and deletes the workspace copy afterward. Configure that credential in Jenkins with the variables required by `docker-compose.yml` and the backend. It must include `mongodburl`, `JWT_SECRET`, and `VITE_API_BASE_URL`; email settings are needed if email delivery should work. The agent must be a Windows agent with the `bat` step and Docker Compose available. This pipeline does not run tests, dependency scanning, or a container scan; those would need separate stages if you want them enforced by CI.

## Deployment configuration

`netlify.toml` builds the frontend from `frontend/`, publishes `dist`, and redirects routes to `index.html` for client-side routing. The backend Dockerfile uses Node and starts the server with Nodemon; the frontend Dockerfile runs Vite’s development server. These Dockerfiles and the Compose configuration should be reviewed and adapted before using them as production deployment artifacts.

## Configuration templates

- `backend/.env.example` documents backend variables, including `mongodburl`, `PORT`, `JWT_SECRET`, `FRONTEND_URL`, Redis, and email settings.
- `frontend/.env.example` documents `VITE_API_BASE_URL` and the optional Google Maps key.
- Vite exposes variables prefixed with `VITE_` to browser code. Do not put server-only secrets in frontend variables.

## License

See [LICENSE](LICENSE).
