const crypto = require("crypto");
const { PASSWORD_RESET_TOKEN_EXPIRY } = require("./constants");

/**
 * Generate a secure random token and expiry timestamp
 * @returns {Object} Object containing token and expiry timestamp
 */
const generateResetToken = () => {
    const token = crypto.randomBytes(32).toString("hex");
    const expiry = Date.now() + PASSWORD_RESET_TOKEN_EXPIRY;

    return { token, expiry };
};

module.exports = {
    generateResetToken
};
