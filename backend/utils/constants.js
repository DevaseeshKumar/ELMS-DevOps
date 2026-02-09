// Application constants
module.exports = {
    // Token expiry times
    PASSWORD_RESET_TOKEN_EXPIRY: 15 * 60 * 1000, // 15 minutes

    // Bcrypt salt rounds
    BCRYPT_SALT_ROUNDS: 10,

    // Email configuration
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASS: process.env.EMAIL_PASS,
    FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",

    // Leave statuses
    LEAVE_STATUS: {
        PENDING: "Pending",
        APPROVED: "Approved",
        REJECTED: "Rejected"
    },

    // User roles
    ROLES: {
        ADMIN: "Admin",
        HR: "HR",
        EMPLOYEE: "Employee"
    }
};
