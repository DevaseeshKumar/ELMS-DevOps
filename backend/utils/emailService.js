const nodemailer = require("nodemailer");
const { EMAIL_USER, EMAIL_PASS, FRONTEND_URL } = require("./constants");

// Mail transporter - Using port 587 with STARTTLS for better compatibility
const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS
    }
});

/**
 * Send admin registration email
 */
const sendAdminRegistrationEmail = async (email, username) => {
    await transporter.sendMail({
        from: `"ELMS Support" <${EMAIL_USER}>`,
        to: email,
        subject: "Admin Registration Successful",
        text: `Hi ${username},\n\nYour admin account is ready.\nLogin here: ${FRONTEND_URL}/login\n\n- ELMS`
    });
};

/**
 * Send password reset email
 */
const sendPasswordResetEmail = async (email, token, userType = "admin") => {
    const resetUrl = `${FRONTEND_URL}/${userType === "admin" ? "" : userType + "/"}reset-password/${token}`;

    await transporter.sendMail({
        from: `"ELMS Support" <${EMAIL_USER}>`,
        to: email,
        subject: "Reset Your Password",
        text: `Click to reset: ${resetUrl}\nValid for 15 minutes.`
    });
};

/**
 * Send HR approval email with password setup link
 */
const sendHRApprovalEmail = async (email, username, token) => {
    const resetUrl = `${FRONTEND_URL}/hr/reset-password/${token}`;

    await transporter.sendMail({
        from: `"ELMS Support" <${EMAIL_USER}>`,
        to: email,
        subject: "Set Your Password to Activate Your HR Account",
        text: `Hi ${username},\n\nYour HR account has been approved!\nSet your password here: ${resetUrl}\n\nThis link expires in 15 minutes.\n\n- ELMS Team`
    });
};

/**
 * Send HR rejection email
 */
const sendHRRejectionEmail = async (email, username) => {
    await transporter.sendMail({
        from: `"ELMS Support" <${EMAIL_USER}>`,
        to: email,
        subject: "HR Registration Rejected",
        text: `Hi ${username},\n\nWe regret to inform you that your HR registration was rejected.\n\n- ELMS Team`
    });
};

/**
 * Send employee welcome email with password setup link
 */
const sendEmployeeWelcomeEmail = async (email, username, token) => {
    const resetUrl = `${FRONTEND_URL}/employee/reset-password/${token}`;

    await transporter.sendMail({
        from: `"ELMS Admin" <${EMAIL_USER}>`,
        to: email,
        subject: "You've been added to ELMS!",
        text: `Hi ${username},\n\nYou've been added to ELMS. Click the link below to set your password and login:\n${resetUrl}\n\nThis link expires in 15 minutes.\n\n- ELMS Team`
    });
};

/**
 * Send leave decision email
 */
const sendLeaveDecisionEmail = async (leave, action, reason) => {
    let emailText = `Hi ${leave.employee.username},\n\nYour leave request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} has been ${action.toLowerCase()}.`;

    if (action === "Rejected" && reason) {
        emailText += `\n\nRejection Reason: ${reason}`;
    }

    // Handle reviewedBy properly whether it's an object or string
    const reviewerName = typeof leave.reviewedBy === 'object'
        ? `${leave.reviewedBy.username} (${leave.reviewedBy.role})`
        : leave.reviewedBy;

    emailText += `\n\nReviewed By: ${reviewerName}`;
    emailText += `\nReviewed At: ${leave.reviewedAt.toLocaleString()}`;
    emailText += `\n\nRegards,\nELMS Team`;

    await transporter.sendMail({
        from: `"ELMS" <${EMAIL_USER}>`,
        to: leave.employee.email,
        subject: `Leave Request ${action}`,
        text: emailText
    });
};

module.exports = {
    sendAdminRegistrationEmail,
    sendPasswordResetEmail,
    sendHRApprovalEmail,
    sendHRRejectionEmail,
    sendEmployeeWelcomeEmail,
    sendLeaveDecisionEmail
};
