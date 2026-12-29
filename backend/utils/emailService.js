const nodemailer = require("nodemailer");
const { EMAIL_USER, EMAIL_PASS, FRONTEND_URL } = require("./constants");
const User = require("../models/User");
const Notification = require("../models/Notification");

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

// Helper to store inside-app Notification
const addNotification = async (email, title, message) => {
    try {
        const user = await User.findOne({ email });
        if (user) {
            const notification = new Notification({
                recipient: user._id,
                title,
                message
            });
            await notification.save();
        }
    } catch (err) {
        console.error("Failed to add notification:", err);
    }
};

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
    await addNotification(email, "Registration Successful", `Admin account ${username} has been registered successfully.`);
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
    await addNotification(email, "Password Reset Link", "A password reset email has been sent to your email address.");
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
    await addNotification(email, "Account Approved", `Your HR account has been approved. Please check your email to set your password.`);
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
    // Skip notification since rejected HR account is deleted from DB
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
    await addNotification(email, "Welcome to ELMS!", `Welcome ${username}! You have been added to the system. Please set your password.`);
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

    const { enqueueEmail } = require("../services/emailQueueService");
    await enqueueEmail({
        to: leave.employee.email,
        subject: `Leave Request ${action}`,
        text: emailText
    });

    await addNotification(
        leave.employee.email, 
        `Leave Request ${action}`, 
        `Your leave request from ${leave.startDate.toDateString()} to ${leave.endDate.toDateString()} has been ${action.toLowerCase()}.`
    );
};

module.exports = {
    transporter,
    EMAIL_USER,
    sendAdminRegistrationEmail,
    sendPasswordResetEmail,
    sendHRApprovalEmail,
    sendHRRejectionEmail,
    sendEmployeeWelcomeEmail,
    sendLeaveDecisionEmail
};
