import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  FaPaperPlane,
  FaSearch,
  FaUser,
  FaComments,
  FaCheckDouble,
  FaClock,
  FaFileAlt,
  FaPaperclip,
  FaTimes,
} from "react-icons/fa";

const Messages = () => {
  const navigate = useNavigate();
  const role = localStorage.getItem("role") || "employee";

  // Data State
  const [currentUserId, setCurrentUserId] = useState(null);
  const [users, setUsers] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [sent, setSent] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [chatFilter, setChatFilter] = useState("all");
  const [selectedFile, setSelectedFile] = useState(null);

  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchProfile();
    fetchData();

    // Poll message list every 5 seconds for real-time feel
    const interval = setInterval(() => {
      fetchData(false);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Scroll to bottom when selected user or messages list updates
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedUser, inbox, sent]);

  const fetchProfile = async () => {
    try {
      let endpoint = "/api/employee/my-profile";
      if (role === "admin") endpoint = "/api/admin/my-profile";
      else if (role === "hr") endpoint = "/api/hr/profile";

      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}${endpoint}`, {
        withCredentials: true,
      });
      setCurrentUserId(res.data._id);
    } catch (err) {
      console.error("Failed to load profile:", err);
    }
  };

  const fetchData = async (showLoader = true) => {
    if (showLoader) setIsLoading(true);
    try {
      const msgRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages`, {
        withCredentials: true,
      });
      setInbox(msgRes.data.inbox || []);
      setSent(msgRes.data.sent || []);

      const usersRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages/users`, {
        withCredentials: true,
      });
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error("Fetch messages/users error:", err);
    } finally {
      if (showLoader) setIsLoading(false);
    }
  };

  const handleSelectUser = async (user) => {
    setSelectedUser(user);

    // Read the conversation
    try {
      await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/api/messages/read-conversation/${user._id}`,
        {},
        { withCredentials: true }
      );
      // Instantly mark local inbox messages as read
      setInbox((prev) =>
        prev.map((m) =>
          getUserId(m.sender) === user._id ? { ...m, isRead: true } : m
        )
      );
      // Immediately pull fresh state without full spinner
      await fetchData(false);
    } catch (err) {
      console.error("Failed to read conversation:", err);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (!newMessage.trim() && !selectedFile) return;

    setIsSending(true);
    const bodyText = newMessage;
    const fileToUpload = selectedFile;

    // Reset early
    setNewMessage("");
    setSelectedFile(null);

    try {
      const formData = new FormData();
      formData.append("receiverId", selectedUser._id);
      formData.append("body", bodyText);
      if (fileToUpload) {
        formData.append("file", fileToUpload);
      }

      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/api/messages`,
        formData,
        {
          withCredentials: true,
        }
      );
      // Reload lists
      await fetchData(false);
    } catch (err) {
      console.error("[Messages] Send error:", err);
      console.error("[Messages] Response data:", err.response?.data);
      console.error("[Messages] Response status:", err.response?.status);
      const errMsg = err.response?.data?.message || err.message || "Failed to send message";
      toast.error(errMsg);
    } finally {
      setIsSending(false);
    }
  };

  // Helper: extract raw ID string from receiver/sender reference
  const getUserId = (u) => (u && typeof u === "object" ? u._id : u);

  // Group and format conversations
  const allMessages = [...inbox, ...sent].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  const formattedUsers = users.map((user) => {
    const conversation = allMessages.filter((m) => {
      const sId = getUserId(m.sender);
      const rId = getUserId(m.receiver);
      return sId === user._id || rId === user._id;
    });

    const lastMsg = conversation[conversation.length - 1];
    const unreadCount = conversation.filter(
      (m) => getUserId(m.sender) === user._id && !m.isRead
    ).length;

    return {
      ...user,
      conversation,
      lastMsg,
      unreadCount,
    };
  });

  // Filter based on search query
  const searchedUsers = formattedUsers.filter((u) =>
    u.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter based on selected filter pill (all, unread, sent)
  let filteredByPill = searchedUsers;
  if (chatFilter === "unread") {
    filteredByPill = searchedUsers.filter((u) => u.unreadCount > 0);
  } else if (chatFilter === "sent") {
    filteredByPill = searchedUsers.filter((u) =>
      u.conversation.some((m) => getUserId(m.sender) === currentUserId)
    );
  }

  // Sort by last message date desc (recent conversations first)
  const sortedUsers = filteredByPill.sort((a, b) => {
    const timeA = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
    const timeB = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
    return timeB - timeA;
  });

  // Get active chat messages list
  const activeConversation = selectedUser
    ? allMessages.filter((m) => {
        const sId = getUserId(m.sender);
        const rId = getUserId(m.receiver);
        return sId === selectedUser._id || rId === selectedUser._id;
      })
    : [];

  const renderNavbar = () => {
    if (role === "admin") return <AdminNavbar />;
    if (role === "hr") return <HrNavbar />;
    return <EmployeeNavbar />;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-cyan-950 text-slate-800 dark:text-white flex flex-col justify-between">
      <div>
        {renderNavbar()}
        <ToastContainer position="top-right" autoClose={3000} theme="colored" />

        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          <div className="h-[75vh] min-h-[500px] border border-slate-200 dark:border-cyan-800 rounded-2xl shadow-xl overflow-hidden bg-white dark:bg-cyan-900 flex flex-col md:flex-row">
            
            {/* Left Pane: WhatsApp-like Sidebar */}
            <div className="w-full md:w-80 border-r border-slate-200 dark:border-cyan-800 flex flex-col bg-slate-50/50 dark:bg-cyan-950/20">
              
              {/* Search Bar */}
              <div className="p-4 border-b border-slate-200 dark:border-cyan-800 flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                    <FaSearch size={13} />
                  </span>
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full border border-slate-200 dark:border-cyan-800 bg-white dark:bg-cyan-950 rounded-xl py-2 pl-9 pr-4 text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex gap-2 px-4 pb-3 pt-1 border-b border-slate-200 dark:border-cyan-800 text-[10px] sm:text-xs">
                <button
                  onClick={() => setChatFilter("all")}
                  className={`px-3 py-1 rounded-full font-semibold transition ${
                    chatFilter === "all"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "bg-slate-200 hover:bg-slate-300 dark:bg-cyan-950 dark:hover:bg-cyan-900 text-slate-600 dark:text-cyan-200"
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setChatFilter("unread")}
                  className={`px-3 py-1 rounded-full font-semibold transition ${
                    chatFilter === "unread"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "bg-slate-200 hover:bg-slate-300 dark:bg-cyan-950 dark:hover:bg-cyan-900 text-slate-600 dark:text-cyan-200"
                  }`}
                >
                  Unread
                </button>
                <button
                  onClick={() => setChatFilter("sent")}
                  className={`px-3 py-1 rounded-full font-semibold transition ${
                    chatFilter === "sent"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "bg-slate-200 hover:bg-slate-300 dark:bg-cyan-950 dark:hover:bg-cyan-900 text-slate-600 dark:text-cyan-200"
                  }`}
                >
                  Sent
                </button>
              </div>

              {/* Users List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-cyan-800/40">
                {isLoading ? (
                  <div className="animate-pulse p-4 space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="flex gap-3 items-center">
                        <div className="w-10 h-10 bg-slate-200 dark:bg-cyan-800 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 bg-slate-200 dark:bg-cyan-800 rounded w-1/2" />
                          <div className="h-2.5 bg-slate-200 dark:bg-cyan-800 rounded w-3/4" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : sortedUsers.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    No active users found
                  </div>
                ) : (
                  sortedUsers.map((u) => {
                    const isActive = selectedUser && selectedUser._id === u._id;
                    const fallbackAvatar = `https://ui-avatars.com/api/?name=${u.username}&background=0ea5e9&color=fff`;

                    return (
                      <div
                        key={u._id}
                        onClick={() => handleSelectUser(u)}
                        className={`flex items-center gap-3 p-4 cursor-pointer transition hover:bg-slate-100 dark:hover:bg-cyan-800/30 ${
                          isActive ? "bg-cyan-50 dark:bg-cyan-800/40 border-r-4 border-cyan-500" : ""
                        }`}
                      >
                        <img
                          src={
                            u.profileImage
                              ? `${import.meta.env.VITE_API_BASE_URL}${u.profileImage}`
                              : fallbackAvatar
                          }
                          alt={u.username}
                          className="w-11 h-11 rounded-full object-cover border dark:border-cyan-800 flex-shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="text-sm font-bold truncate text-slate-800 dark:text-white">
                              {u.username}
                            </h3>
                            {u.lastMsg && (
                              <span className="text-[10px] text-slate-400">
                                {new Date(u.lastMsg.createdAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-slate-100 dark:bg-cyan-950 dark:text-cyan-300 text-slate-500 rounded uppercase">
                              {u.role}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 dark:text-cyan-200 truncate mt-1">
                            {u.lastMsg
                              ? `${getUserId(u.lastMsg.sender) === currentUserId ? "You: " : ""}${u.lastMsg.body}`
                              : "No messages yet"}
                          </p>
                        </div>

                        {u.unreadCount > 0 && (
                          <span className="h-5 w-5 bg-emerald-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                            {u.unreadCount}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Pane: WhatsApp-like Chat area */}
            <div className="flex-1 flex flex-col bg-slate-100/30 dark:bg-cyan-900/40">
              {selectedUser ? (
                <>
                  {/* Chat Area Header */}
                  <div className="p-4 bg-white dark:bg-cyan-900 border-b border-slate-200 dark:border-cyan-800 flex items-center gap-3">
                    <img
                      src={
                        selectedUser.profileImage
                          ? `${import.meta.env.VITE_API_BASE_URL}${selectedUser.profileImage}`
                          : `https://ui-avatars.com/api/?name=${selectedUser.username}&background=0ea5e9&color=fff`
                      }
                      alt={selectedUser.username}
                      className="w-10 h-10 rounded-full object-cover border dark:border-cyan-800"
                    />
                    <div>
                      <h2 className="text-sm font-bold">{selectedUser.username}</h2>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        {selectedUser.role} • {selectedUser.department || "No Department"}
                      </p>
                    </div>
                  </div>

                  {/* Chat History Messages Scroll area */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]">
                    {activeConversation.map((msg) => {
                      const isMine = getUserId(msg.sender) === currentUserId;
                      return (
                        <div
                          key={msg._id}
                          className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm text-sm relative group ${
                              isMine
                                ? "bg-cyan-600 text-white rounded-br-none"
                                : "bg-white dark:bg-cyan-950 text-slate-800 dark:text-white rounded-bl-none border border-slate-100 dark:border-cyan-800"
                            }`}
                          >
                            {msg.fileUrl && (
                              <div className="mb-2">
                                {msg.fileType?.startsWith("image") ? (
                                  <a href={`${import.meta.env.VITE_API_BASE_URL}${msg.fileUrl}`} target="_blank" rel="noopener noreferrer" className="block">
                                    <img
                                      src={`${import.meta.env.VITE_API_BASE_URL}${msg.fileUrl}`}
                                      alt={msg.fileName}
                                      className="max-w-[200px] max-h-[150px] rounded-lg object-cover hover:opacity-90 transition border dark:border-cyan-800"
                                    />
                                  </a>
                                ) : (
                                  <a
                                    href={`${import.meta.env.VITE_API_BASE_URL}${msg.fileUrl}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs transition ${
                                      isMine
                                        ? "bg-cyan-700/50 border-cyan-500 text-white hover:bg-cyan-700"
                                        : "bg-slate-50 dark:bg-cyan-900 border-slate-200 dark:border-cyan-800 text-slate-800 dark:text-cyan-100 hover:bg-slate-100"
                                    }`}
                                  >
                                    <FaFileAlt className="text-lg flex-shrink-0" />
                                    <span className="truncate max-w-[150px] font-semibold">{msg.fileName || "Download File"}</span>
                                  </a>
                                )}
                              </div>
                            )}
                            {msg.body && <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>}
                            <div className={`flex items-center justify-end gap-1.5 mt-1.5 text-[9px] ${
                              isMine ? "text-cyan-100/95" : "text-slate-400 dark:text-cyan-300/80"
                            }`}>
                              <FaClock size={8} />
                              <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              {isMine && (
                                <FaCheckDouble
                                  size={10}
                                  className={msg.isRead ? "text-cyan-300 font-bold" : "text-white/50"}
                                  title={msg.isRead ? "Read" : "Delivered"}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Input Form Bar */}
                  <div className="border-t border-slate-200 dark:border-cyan-800 bg-white dark:bg-cyan-900">
                    {/* Selected File Preview Banner */}
                    {selectedFile && (
                      <div className="px-4 py-2 bg-slate-50 dark:bg-cyan-950 border-b border-slate-100 dark:border-cyan-850 flex items-center justify-between text-xs text-slate-600 dark:text-cyan-200 animate-fadeIn">
                        <div className="flex items-center gap-2 truncate">
                          <FaFileAlt className="text-cyan-600" />
                          <span className="truncate font-semibold">{selectedFile.name}</span>
                          <span className="text-[10px] text-slate-400">
                            ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-cyan-800 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                        >
                          <FaTimes size={10} />
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendMessage}
                      className="p-4 flex items-center gap-2"
                    >
                      {/* Hidden File Input */}
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            const file = e.target.files[0];
                            if (file.size > 5 * 1024 * 1024) {
                              toast.error("File size exceeds the 5MB limit");
                            } else {
                              setSelectedFile(file);
                            }
                          }
                          e.target.value = null; // reset
                        }}
                        className="hidden"
                      />

                      {/* Attachment Button */}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isSending}
                        className="p-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-cyan-100 hover:bg-slate-50 dark:hover:bg-cyan-950 rounded-xl transition flex-shrink-0"
                        title="Attach file (Max 5MB)"
                      >
                        <FaPaperclip size={16} />
                      </button>

                      <input
                        type="text"
                        placeholder={selectedFile ? "Add a caption..." : "Type a message..."}
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        className="flex-1 border border-slate-200 dark:border-cyan-800 bg-slate-50 dark:bg-cyan-950 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-800 dark:text-white"
                        disabled={isSending}
                      />
                      <button
                        type="submit"
                        disabled={isSending || (!newMessage.trim() && !selectedFile)}
                        className="bg-cyan-600 hover:bg-cyan-700 text-white p-2.5 rounded-xl shadow transition disabled:opacity-50 flex items-center justify-center flex-shrink-0"
                      >
                        <FaPaperPlane size={14} />
                      </button>
                    </form>
                  </div>
                </>
              ) : (
                <div className="flex-grow flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-cyan-300 bg-slate-50/50 dark:bg-cyan-950/20">
                  <FaComments size={64} className="mb-4 text-slate-300 dark:text-cyan-800" />
                  <h2 className="text-lg font-bold text-slate-600 dark:text-cyan-200">
                    Leavo Messenger
                  </h2>
                  <p className="text-xs max-w-sm mt-1">
                    Select a conversation from the active users list on the left sidebar to start chatting.
                  </p>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Messages;
