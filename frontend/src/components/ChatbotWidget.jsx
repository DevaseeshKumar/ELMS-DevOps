import { useState, useEffect, useRef } from "react";
import axios from "axios";

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(() => {
    return sessionStorage.getItem("elms_chatbot_open") === "true";
  });
  
  const [messages, setMessages] = useState(() => {
    const saved = sessionStorage.getItem("elms_chatbot_history");
    try {
      return saved ? JSON.parse(saved) : [
        {
          sender: "bot",
          text: "Welcome to **ELMS Help Center**!\n\nI am your local assistant. Feel free to ask about leave rules, password resets, profile edits, or click one of the quick suggestions below.",
          suggestedQuestions: [
            "How do I apply for a leave?",
            "How to reset password?",
            "What are the leave rules?",
            "How to contact HR/Support?"
          ]
        }
      ];
    } catch {
      return [];
    }
  });

  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  
  const messagesEndRef = useRef(null);

  // Persist messages and open state to sessionStorage
  useEffect(() => {
    sessionStorage.setItem("elms_chatbot_history", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    sessionStorage.setItem("elms_chatbot_open", isOpen);
  }, [isOpen]);

  // Monitor login status to only show chatbot inside authenticated sessions
  useEffect(() => {
    const checkLogin = () => {
      const session = localStorage.getItem("elms_session");
      if (!session) {
        setIsLoggedIn(false);
        setIsOpen(false);
        sessionStorage.removeItem("elms_chatbot_history");
        sessionStorage.removeItem("elms_chatbot_open");
        sessionStorage.removeItem("elms_chatbot_user");
      } else {
        setIsLoggedIn(true);
        try {
          const parsed = JSON.parse(session);
          const activeUserId = parsed?._id;
          const savedUserId = sessionStorage.getItem("elms_chatbot_user");
          
          if (activeUserId && savedUserId !== activeUserId) {
            // User has changed (different account). Clear history and re-init message
            sessionStorage.setItem("elms_chatbot_user", activeUserId);
            sessionStorage.removeItem("elms_chatbot_history");
            sessionStorage.removeItem("elms_chatbot_open");
            setIsOpen(false);
            setMessages([
              {
                sender: "bot",
                text: `Welcome to **ELMS Help Center**, **${parsed.username || "there"}**!\n\nI am your local assistant. Feel free to ask about leave rules, password resets, profile updates, or click one of the quick suggestions below.`,
                suggestedQuestions: [
                  "How do I apply for a leave?",
                  "Show my profile info",
                  "What are the leave rules?",
                  "How to contact HR/Support?"
                ]
              }
            ]);
          }
        } catch (e) {
          console.error("Error checking user session in chatbot:", e);
        }
      }
    };

    checkLogin();
    // Listen for storage changes
    window.addEventListener("storage", checkLogin);
    // Interval check as backup
    const interval = setInterval(checkLogin, 2000);

    return () => {
      window.removeEventListener("storage", checkLogin);
      clearInterval(interval);
    };
  }, []);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping]);

  // Dynamically personalize welcome message when chat opens
  useEffect(() => {
    if (isOpen) {
      const session = localStorage.getItem("elms_session");
      if (session) {
        try {
          const parsed = JSON.parse(session);
          if (parsed && parsed.username) {
            const saved = sessionStorage.getItem("elms_chatbot_history");
            let hasHistory = false;
            if (saved) {
              const parsedHistory = JSON.parse(saved);
              if (parsedHistory && parsedHistory.length > 1) {
                hasHistory = true;
              }
            }
            if (!hasHistory) {
              setMessages([
                {
                  sender: "bot",
                  text: `Welcome to **ELMS Help Center**, **${parsed.username}**!\n\nI am your local assistant. Feel free to ask about leave rules, password resets, profile updates, or click one of the quick suggestions below.`,
                  suggestedQuestions: [
                    "How do I apply for a leave?",
                    "Show my profile info",
                    "What are the leave rules?",
                    "How to contact HR/Support?"
                  ]
                }
              ]);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, [isOpen]);

  if (!isLoggedIn) return null;

  const handleSend = async (textToSend) => {
    const query = textToSend || inputText;
    if (!query.trim()) return;

    // Add user message
    const userMsg = { sender: "user", text: query };
    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsTyping(true);

    let userObj = null;
    const session = localStorage.getItem("elms_session");
    if (session) {
      try {
        userObj = JSON.parse(session);
      } catch (e) {
        console.error("Failed to parse user session in chatbot", e);
      }
    }

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL || ""}/api/chatbot/ask`,
        { message: query, user: userObj },
        { withCredentials: true }
      );

      // Simulate a natural thinking delay
      setTimeout(() => {
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            sender: "bot",
            text: response.data.reply,
            suggestedQuestions: response.data.suggestedQuestions || []
          }
        ]);
      }, 600);
    } catch (err) {
      console.error("Chatbot query error:", err);
      setTimeout(() => {
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            sender: "bot",
            text: "Sorry, I am having trouble connecting to the helper service right now. Please try again later."
          }
        ]);
      }, 600);
    }
  };

  // Helper function to format bold markdown, lists, and headings cleanly
  const formatMessage = (text) => {
    const lines = text.split("\n");
    return lines.map((line, idx) => {
      const content = line.trim();
      if (!content) return <div key={idx} style={{ height: "8px" }} />;
      
      // Headings
      if (content.startsWith("### ")) {
        return <h4 key={idx} className="bot-msg-h4">{content.slice(4)}</h4>;
      }
      if (content.startsWith("## ")) {
        return <h3 key={idx} className="bot-msg-h3">{content.slice(3)}</h3>;
      }
      
      // Bullets
      if (content.startsWith("- ") || content.startsWith("* ")) {
        return <li key={idx} className="bot-msg-li">{parseBold(content.slice(2))}</li>;
      }
      
      // Numbered lists
      const matchNumbered = content.match(/^(\d+)\.\s(.*)/);
      if (matchNumbered) {
        return (
          <div key={idx} className="bot-msg-numbered">
            <strong>{matchNumbered[1]}.</strong> {parseBold(matchNumbered[2])}
          </div>
        );
      }

      return <p key={idx} className="bot-msg-p">{parseBold(content)}</p>;
    });
  };

  const parseBold = (str) => {
    const parts = str.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={index}>{part}</strong>;
      }
      return part;
    });
  };

  return (
    <div className="elms-chatbot-container">
      {/* Floating Action Button */}
      <button 
        className={`elms-chatbot-toggle ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        title="Open Portal Help Support"
      >
        {isOpen ? (
          <svg className="chatbot-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="chatbot-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        )}
      </button>

      {/* Chat window */}
      {isOpen && (
        <div className="elms-chatbot-window">
          {/* Header */}
          <div className="elms-chatbot-header">
            <div className="chatbot-header-info">
              <span className="chatbot-header-dot"></span>
              <div>
                <h4>ELMS Assistant</h4>
                <p>Online Support</p>
              </div>
            </div>
            <button className="chatbot-header-close" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          {/* Messages Area */}
          <div className="elms-chatbot-body">
            {messages.map((msg, i) => (
              <div key={i} className={`chatbot-msg-row ${msg.sender}`}>
                {msg.sender === "bot" && (
                  <div className="chatbot-avatar-circle bg-cyan-600 text-white flex items-center justify-center">
                    <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="9" width="16" height="11" rx="2" />
                      <circle cx="12" cy="4" r="1.5" />
                      <path d="M12 5.5v3.5" />
                      <circle cx="9" cy="14.5" r="1" fill="currentColor" />
                      <circle cx="15" cy="14.5" r="1" fill="currentColor" />
                    </svg>
                  </div>
                )}
                <div className={`chatbot-bubble ${msg.sender}`}>
                  {formatMessage(msg.text)}

                  {/* Reply quick-chips attached to this message */}
                  {msg.sender === "bot" && msg.suggestedQuestions && msg.suggestedQuestions.length > 0 && (
                    <div className="chatbot-suggestions">
                      {msg.suggestedQuestions.map((q, qidx) => (
                        <button 
                          key={qidx} 
                          className="chatbot-suggestion-chip"
                          onClick={() => handleSend(q)}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            
            {isTyping && (
              <div className="chatbot-msg-row bot">
                <div className="chatbot-avatar-circle bg-cyan-600 text-white flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="9" width="16" height="11" rx="2" />
                    <circle cx="12" cy="4" r="1.5" />
                    <path d="M12 5.5v3.5" />
                    <circle cx="9" cy="14.5" r="1" fill="currentColor" />
                    <circle cx="15" cy="14.5" r="1" fill="currentColor" />
                  </svg>
                </div>
                <div className="chatbot-bubble bot typing">
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form 
            className="elms-chatbot-footer" 
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input 
              type="text" 
              placeholder="Ask a question..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isTyping}
            />
            <button type="submit" disabled={!inputText.trim() || isTyping}>
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
