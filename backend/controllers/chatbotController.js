/**
 * Custom Local Chatbot Controller
 * Processes queries using a rule-based NLP intent-matching engine.
 * Personalizes replies based on the logged-in user's profile details.
 */

const getChatbotResponse = async (req, res) => {
  try {
    const { message, user } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ reply: "Please provide a valid query." });
    }

    const cleaned = message.trim().toLowerCase();
    let reply = "";
    let suggestedQuestions = [];

    // Helper functions for matching
    const containsAny = (keywords) => keywords.some(kw => cleaned.includes(kw));

    // Personalization parameters
    const name = user?.username ? `**${user.username}**` : "there";
    const role = user?.role ? user.role.toLowerCase() : "user";
    const displayRole = role.toUpperCase();
    const department = user?.department ? `**${user.department}**` : "N/A";
    const employeeId = user?.employeeId ? `**${user.employeeId}**` : "N/A";

    if (containsAny(["hi", "hello", "hey", "greetings", "good morning", "good afternoon", "good evening"])) {
      reply = `Hello, ${name}! I am your local **ELMS Assistant**. How can I help you navigate the system today?\n\n(Logged in as: **${displayRole}** ${user?.department ? `| Dept: ${department}` : ""})`;
      
      suggestedQuestions = [
        "How do I apply for a leave?",
        "Show my profile info",
        "What are the leave rules?"
      ];
    } 
    else if (containsAny(["apply", "leave", "vacation", "sick", "casual", "maternity", "paternity", "status", "pending", "history", "rule"])) {
      if (role === "employee") {
        reply = `### Leave Operations (Employee view)\n\n` +
                `Hi ${name}, as an **Employee** (ID: ${employeeId}) in the ${department} department, you can manage your leaves as follows:\n\n` +
                `1. **Apply for Leave:** Go to the **Apply Leave** page in your dashboard. You can select Casual, Sick, or Maternity/Paternity leave.\n` +
                `2. **Leave History:** Track your requests under **Leave History**. Currently, leaves are resolved by HR or System Admins.\n` +
                `3. **Team Calendar:** Check the **Leave Calendar** to see approved leaves of other team members.`;
      } else if (role === "hr") {
        reply = `### Leave Operations (HR view)\n\n` +
                `Hi ${name}, as an **HR Manager** in the ${department} department, you have management access:\n\n` +
                `- **Approve/Reject leaves:** Head to the **Manage Leaves** dashboard to review employee requests.\n` +
                `- **Leave History:** Audit past leave decisions and track department statistics.\n` +
                `- **Team View:** Consult the global Leave Calendar before scheduling operations.`;
      } else {
        reply = `### Leave Operations (Admin view)\n\n` +
                `Hi ${name}, as a System **Admin**, you have full override controls:\n\n` +
                `- **Global Leaves:** Resolve pending requests on the **Manage Leaves** page.\n` +
                `- **Batch Operations:** Delete leave requests in bulk by entering a date range.\n` +
                `- **HR Approvals:** Register and authorize pending HR accounts to delegate approvals.`;
      }

      suggestedQuestions = [
        "Show my profile info",
        "How to contact support?",
        "How to change my password?"
      ];
    }
    else if (containsAny(["password", "reset", "forgot", "recover", "change"])) {
      reply = `### Password Management\n\n` +
              `Hi ${name}, if you need to modify your password, please follow these steps:\n\n` +
              `1. **Active Session:** Go to your **Profile** page, click **Update Profile**, verify your current password, and type in your new password.\n` +
              `2. **Reset/Forgotten:** Use the **Forgot Password** link on the main Login screen to trigger a password reset link to your email (**${user?.email || "registered email"}**).`;
      suggestedQuestions = [
        "Show my profile info",
        "How to contact support?"
      ];
    }
    else if (containsAny(["profile", "avatar", "picture", "upload", "phone", "username", "department", "gender", "details", "info", "me"])) {
      reply = `### Profile Details\n\n` +
              `Hi ${name}, here is your current system card information:\n\n` +
              `- **Username:** ${user?.username || "N/A"}\n` +
              `- **Registered Email:** ${user?.email || "N/A"}\n` +
              `- **Active Role:** \`${displayRole}\`\n` +
              `- **Department:** ${department}\n` +
              `${user?.employeeId ? `- **Employee ID:** ${employeeId}\n` : ""}` +
              `${user?.phone ? `- **Contact Phone:** \`${user.phone}\`\n` : ""}` +
              `\nTo update any of these details or change your avatar photo, navigate to the **Profile** page and click **Update Profile**.`;
      suggestedQuestions = [
        "How to change my password?",
        "How do I apply for a leave?"
      ];
    }
    else if (containsAny(["support", "contact", "admin", "hr", "help", "email", "support team", "developers", "messages", "chat"])) {
      reply = `### Support & Communication\n\n` +
              `Hi ${name}, you can resolve issues and communicate directly inside the portal:\n\n` +
              `1. **Direct Messages:** Use the **Messages** module (in the top bar) to chat with Admins, HRs, or peers.\n` +
              `2. **Support Form:** Visit the **Email Support** page to send a query to the development team.\n` +
              `3. **Report Bug:** Encountered an issue? Submit a ticket under **Report Bug**.`;
      suggestedQuestions = [
        "What is ELMS?",
        "How do I apply for a leave?"
      ];
    }
    else if (containsAny(["what is elms", "about", "features", "system", "app"])) {
      reply = `### About ELMS\n\n` +
              `ELMS is a custom Employee Leave Management System designed for your company. You are currently connected to ELMS as a **${displayRole}**.\n\n` +
              `Key features:\n` +
              `- **Fast Caching:** Powered by Redis for high performance.\n` +
              `- **Authentication:** Double JTW refresh tokens keeping sessions secure.\n` +
              `- **Auditing:** Complete page audit logging.`;
      suggestedQuestions = [
        "Show my profile info",
        "How do I apply for a leave?"
      ];
    }
    else {
      reply = `Hi ${name}, I couldn't match that exact request. I'm a local help bot for ELMS.\n\n` +
              `**Please select one of these topics to guide you:**`;
      suggestedQuestions = [
        "How do I apply for a leave?",
        "Show my profile info",
        "How to reset password?",
        "How to contact support?"
      ];
    }

    res.json({ reply, suggestedQuestions });
  } catch (err) {
    console.error("Chatbot processing error:", err);
    res.status(500).json({ reply: "Sorry, I encountered an error processing your question. Please try again." });
  }
};

module.exports = {
  getChatbotResponse
};
