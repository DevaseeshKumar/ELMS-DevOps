/**
 * Validation middleware for input sanitization and validation
 */

// Validate email format
const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

// Validate phone format (basic validation)
const isValidPhone = (phone) => {
    const phoneRegex = /^[0-9]{10,15}$/;
    return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''));
};

// Validate password strength
const isValidPassword = (password) => {
    // At least 6 characters
    return password && password.length >= 6;
};

// Sanitize string input (trim and limit length)
const sanitizeString = (str, maxLength = 255) => {
    if (!str) return str;
    return str.trim().substring(0, maxLength);
};

// Validate admin creation input
const validateAdminCreation = (req, res, next) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ message: "All fields are required" });
    }

    if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Invalid email format" });
    }

    if (!isValidPassword(password)) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    // Sanitize inputs
    req.body.username = sanitizeString(username, 100);
    req.body.email = sanitizeString(email, 255);

    next();
};

// Validate employee creation input
const validateEmployeeCreation = (req, res, next) => {
    const { username, employeeId, email, phone, gender, department } = req.body;

    if (!username || !employeeId || !email || !phone || !gender || !department) {
        return res.status(400).json({ message: "All fields are required" });
    }

    if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Invalid email format" });
    }

    if (!isValidPhone(phone)) {
        return res.status(400).json({ message: "Invalid phone number format" });
    }

    // Sanitize inputs
    req.body.username = sanitizeString(username, 100);
    req.body.employeeId = sanitizeString(employeeId, 50);
    req.body.email = sanitizeString(email, 255);
    req.body.phone = sanitizeString(phone, 20);
    req.body.gender = sanitizeString(gender, 20);
    req.body.department = sanitizeString(department, 100);

    next();
};

// Validate profile update input
const validateProfileUpdate = (req, res, next) => {
    const { username, phone, email } = req.body;

    if (email && !isValidEmail(email)) {
        return res.status(400).json({ message: "Invalid email format" });
    }

    if (phone && !isValidPhone(phone)) {
        return res.status(400).json({ message: "Invalid phone number format" });
    }

    // Sanitize inputs
    if (username) req.body.username = sanitizeString(username, 100);
    if (phone) req.body.phone = sanitizeString(phone, 20);
    if (email) req.body.email = sanitizeString(email, 255);

    next();
};

// Validate password change input
const validatePasswordChange = (req, res, next) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Both current and new password are required" });
    }

    if (!isValidPassword(newPassword)) {
        return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    next();
};

// Validate leave action
const validateLeaveAction = (req, res, next) => {
    const { action } = req.body;

    if (!["Approved", "Rejected"].includes(action)) {
        return res.status(400).json({ message: "Invalid action. Must be 'Approved' or 'Rejected'" });
    }

    next();
};

module.exports = {
    validateAdminCreation,
    validateEmployeeCreation,
    validateProfileUpdate,
    validatePasswordChange,
    validateLeaveAction,
    sanitizeString,
    isValidEmail
};
