import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import BackButton from "../components/BackButton";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  FaPaperPlane,
  FaSearch,
  FaUser,
  FaComments,
  FaClock,
  FaFileAlt,
  FaPaperclip,
  FaTimes,
  FaEye,
  FaDownload,
  FaThumbtack,
  FaEllipsisV,
  FaEdit,
  FaTrash,
  FaCheck,
  FaStar,
  FaReply,
  FaShare,
  FaMicrophone,
  FaStop,
  FaUsers,
  FaPoll,
} from "react-icons/fa";

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

const formatFileSize = (bytes) => {
  if (!bytes) return "Size unavailable";
  const units = ["B", "KB", "MB", "GB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
};

const Messages = () => {
  const role = localStorage.getItem("role") || "employee";

  // Data State
  const [currentUserId, setCurrentUserId] = useState(null);
  const [users, setUsers] = useState([]);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [sent, setSent] = useState([]);
  const [groupMessages, setGroupMessages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [chatFilter, setChatFilter] = useState("all");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedFilePreview, setSelectedFilePreview] = useState("");
  const [sendOnce, setSendOnce] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [messageMenuId, setMessageMenuId] = useState(null);
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [previewFile, setPreviewFile] = useState(null);
  const [viewOnceContent, setViewOnceContent] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [pinMessage, setPinMessage] = useState(null);
  const [chatMenuUserId, setChatMenuUserId] = useState(null);
  const [typingUser, setTypingUser] = useState(null);
  const [showChatDetails, setShowChatDetails] = useState(false);
  const [showStarredMessages, setShowStarredMessages] = useState(false);
  const [fullProfileImage, setFullProfileImage] = useState("");
  const [onlineUsers, setOnlineUsers] = useState({});
  const [replyingTo, setReplyingTo] = useState(null);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState("");
  const [unreadSeparatorMessageId, setUnreadSeparatorMessageId] = useState(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [showGroupCreator, setShowGroupCreator] = useState(false);
  const [groupDraft, setGroupDraft] = useState({ name: "", description: "", memberIds: [] });
  const [pollDraft, setPollDraft] = useState(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [showGroupDetails, setShowGroupDetails] = useState(false);
  const [groupMemberSearch, setGroupMemberSearch] = useState("");
  const [receiptMessage, setReceiptMessage] = useState(null);

  const chatScrollRef = useRef(null);
  const shouldScrollToBottomRef = useRef(false);
  const fileInputRef = useRef(null);
  const socketRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const incomingTypingTimeoutRef = useRef(null);
  const selectedUserRef = useRef(null);
  const lastTypingPresenceAtRef = useRef(0);
  const mediaRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const groupImageInputRef = useRef(null);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  // A chat can be opened from the list, a profile image, or a group panel.
  // Keep read state tied to the active conversation rather than to one click handler.
  useEffect(() => {
    if (!selectedUser?._id || !currentUserId) return;
    const markActiveChatRead = async () => {
      try {
        if (selectedUser.isGroup) {
          await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/read-group/${selectedUser._id}`, {}, { withCredentials: true });
          const readAt = new Date().toISOString();
          setGroupMessages((messages) => messages.map((message) => (
            String(getUserId(message.group)) === String(selectedUser._id) && String(getUserId(message.sender)) !== String(currentUserId) && !(message.readBy || []).some((id) => String(getUserId(id)) === String(currentUserId))
              ? { ...message, readBy: [...(message.readBy || []), currentUserId], groupReadReceipts: [...(message.groupReadReceipts || []), { user: currentUserId, readAt }] }
              : message
          )));
        } else if (!selectedUser.isSelf) {
          await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/read-conversation/${selectedUser._id}`, {}, { withCredentials: true });
          setInbox((messages) => messages.map((message) => (
            String(getUserId(message.sender)) === String(selectedUser._id) && String(getUserId(message.receiver)) === String(currentUserId)
              ? { ...message, isRead: true, readAt: new Date().toISOString() }
              : message
          )));
        }
      } catch (error) {
        console.error("Could not mark active conversation as read:", error);
      }
    };
    markActiveChatRead();
  }, [selectedUser?._id, selectedUser?.isGroup, selectedUser?.isSelf, currentUserId]);

  useEffect(() => {
    fetchProfile();
    fetchData();

    // Poll message list every 5 seconds for real-time feel
    const interval = setInterval(() => {
      fetchData(false);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const pollTyping = async () => {
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages/typing`, { withCredentials: true });
        const activeUserId = String(selectedUserRef.current?._id || "");
        setTypingUser(response.data?.userIds?.some((id) => String(id) === activeUserId) ? activeUserId : null);
      } catch {
        // Socket.IO remains the primary route; a failed fallback check is harmless.
      }
    };
    const interval = setInterval(pollTyping, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const socket = io(import.meta.env.VITE_API_BASE_URL || window.location.origin, { withCredentials: true });
    socketRef.current = socket;
    socket.on("message:new", () => fetchData(false));
    socket.on("message:read", () => fetchData(false));
    socket.on("typing", ({ userId, groupId, isTyping }) => {
      const activeChat = selectedUserRef.current;
      const isCurrentDirectChat = !groupId && String(activeChat?._id || "") === String(userId || "");
      const isCurrentGroup = groupId && activeChat?.isGroup && String(activeChat._id) === String(groupId);
      if (!isCurrentDirectChat && !isCurrentGroup) return;
      clearTimeout(incomingTypingTimeoutRef.current);
      setTypingUser(isTyping ? userId : null);
      if (isTyping) {
        incomingTypingTimeoutRef.current = setTimeout(() => setTypingUser(null), 3500);
      }
    });
    socket.on("presence:update", ({ userId, online, lastSeen }) => {
      setOnlineUsers((previous) => ({ ...previous, [userId]: { online, lastSeen } }));
    });
    socket.on("presence:list", (userIds) => {
      setOnlineUsers(Object.fromEntries((userIds || []).map((userId) => [userId, { online: true }])));
    });
    return () => { clearTimeout(incomingTypingTimeoutRef.current); socket.disconnect(); };
  }, []);

  const emitTyping = (isTyping) => {
    if (!selectedUser || selectedUser.isSelf) return;
    // Socket.IO queues events while it is reconnecting; do not discard typing
    // updates just because the connection state has not updated in React yet.
    socketRef.current?.emit("typing", selectedUser.isGroup ? { groupId: String(selectedUser._id), isTyping: Boolean(isTyping) } : { recipientId: String(selectedUser._id), isTyping: Boolean(isTyping) });
    const now = Date.now();
    if (!selectedUser.isGroup && (!isTyping || now - lastTypingPresenceAtRef.current > 900)) {
      lastTypingPresenceAtRef.current = now;
      axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/messages/typing/${selectedUser._id}`, { isTyping: Boolean(isTyping) }, { withCredentials: true }).catch(() => {});
    }
    clearTimeout(typingTimeoutRef.current);
    if (isTyping) {
      typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1800);
    }
  };

  // Only scroll after the current user sends a message. Initial loading and
  // background polling must not move the conversation or the page.
  useEffect(() => {
    if (!shouldScrollToBottomRef.current || !chatScrollRef.current) return;

    chatScrollRef.current.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: "smooth",
    });
    shouldScrollToBottomRef.current = false;
  }, [inbox, sent]);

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
      setGroupMessages(msgRes.data.groupMessages || []);

      const usersRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages/users`, {
        withCredentials: true,
      });
      setUsers(usersRes.data || []);
      const groupsRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/groups`, { withCredentials: true });
      setGroups(groupsRes.data || []);
      const blockedRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages/chats/blocked`, { withCredentials: true });
      setBlockedUsers(blockedRes.data || []);
    } catch (err) {
      console.error("Fetch messages/users error:", err);
    } finally {
      if (showLoader) setIsLoading(false);
    }
  };

  const handleSelectUser = async (user) => {
    emitTyping(false);
    setTypingUser(null);
    const firstUnread = allMessages.find((message) =>
      getUserId(message.sender) === user._id && getUserId(message.receiver) === currentUserId && !message.isRead
    );
    setUnreadSeparatorMessageId(firstUnread?._id || null);
    setSelectedUser(user);
    // Match WhatsApp: open at the latest message, then scroll upward for history.
    shouldScrollToBottomRef.current = true;

    // Read the conversation
    try {
      if (user.isGroup) {
        await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/read-group/${user._id}`, {}, { withCredentials: true });
        const readAt = new Date().toISOString();
        setGroupMessages((messages) => messages.map((message) => getUserId(message.group) === user._id && getUserId(message.sender) !== currentUserId ? { ...message, readBy: [...(message.readBy || []), currentUserId], groupReadReceipts: [...(message.groupReadReceipts || []), { user: currentUserId, readAt }] } : message));
        await fetchData(false);
        return;
      }
      await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/api/messages/read-conversation/${user._id}`,
        {},
        { withCredentials: true }
      );
      // Instantly mark local inbox messages as read
      setInbox((prev) =>
        prev.map((m) =>
          getUserId(m.sender) === user._id ? { ...m, isRead: true, readAt: new Date().toISOString() } : m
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
    if (!newMessage.trim() && !selectedFile && !pollDraft) return;

    setIsSending(true);
    const bodyText = newMessage;
    const replyTo = replyingTo?._id;
    const filesToUpload = selectedFiles.length ? selectedFiles : (selectedFile ? [selectedFile] : []);
    emitTyping(false);

    // Reset early
    setNewMessage("");
    setSelectedFile(null);
    setSelectedFiles([]);
    setSelectedFilePreview("");
    setSendOnce(false);
    setReplyingTo(null);
    setPollDraft(null);
    setScheduleAt("");
    setShowSchedulePicker(false);

    try {
      const formData = new FormData();
      if (selectedUser.isGroup) formData.append("groupId", selectedUser._id);
      else formData.append("receiverId", selectedUser._id);
      formData.append("body", bodyText);
      formData.append("viewOnce", String(sendOnce));
      if (replyTo) formData.append("replyTo", replyTo);
      if (pollDraft) formData.append("poll", JSON.stringify(pollDraft));
      if (scheduleAt) formData.append("scheduledFor", new Date(scheduleAt).toISOString());
      filesToUpload.forEach((file) => formData.append("files", file));

      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/api/messages`,
        formData,
        {
          withCredentials: true,
        }
      );
      // Reload lists
      shouldScrollToBottomRef.current = true;
      await fetchData(false);
    } catch (err) {
      shouldScrollToBottomRef.current = false;
      console.error("[Messages] Send error:", err);
      console.error("[Messages] Response data:", err.response?.data);
      console.error("[Messages] Response status:", err.response?.status);
      const errMsg = err.response?.data?.message || err.message || "Failed to send message";
      toast.error(errMsg);
    } finally {
      setIsSending(false);
    }
  };

  const getAttachmentUrl = (fileUrl) => `${import.meta.env.VITE_API_BASE_URL || ""}${fileUrl}`;

  const handlePreview = (fileUrl) => {
    setPreviewFile(fileUrl);
  };

  const openViewOnceMessage = async (messageId) => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}/view-once`, { withCredentials: true });
      setViewOnceContent(response.data.data);
      refreshMessages();
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to open this view-once message.");
    }
  };

  const handleDownload = async (fileUrl, fileName) => {
    try {
      const response = await axios.get(getAttachmentUrl(fileUrl), {
        withCredentials: true,
        responseType: "blob",
      });
      const downloadUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName || "attachment";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Attachment download failed:", err);
      toast.error("Unable to download this attachment.");
    }
  };

  const refreshMessages = () => fetchData(false);

  const toggleChatPin = async (user) => {
    try {
      await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/chats/${user._id}/pin`, {}, { withCredentials: true });
      setChatMenuOpen(false);
      refreshMessages();
    } catch { toast.error("Could not update the pinned chat."); }
  };

  const toggleMessagePin = async (message, duration) => {
    try {
      await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${message._id}/pin`, { duration }, { withCredentials: true });
      setMessageMenuId(null);
      refreshMessages();
    } catch { toast.error("Could not update the pinned message."); }
  };

  const saveMessageEdit = async (messageId) => {
    try {
      await axios.patch(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}`, { body: editingText }, { withCredentials: true });
      setEditingMessageId(null);
      refreshMessages();
    } catch (err) { toast.error(err.response?.data?.message || "Could not edit the message."); }
  };

  const removeMessage = async (messageId) => {
    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}`, { withCredentials: true });
      setMessageMenuId(null);
      refreshMessages();
    } catch { toast.error("Could not delete the message."); }
  };

  const toggleStar = async (messageId) => {
    try { await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}/star`, {}, { withCredentials: true }); refreshMessages(); }
    catch { toast.error("Could not update the starred message."); }
  };

  const toggleReaction = async (messageId, emoji) => {
    try { await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}/reaction`, { emoji }, { withCredentials: true }); refreshMessages(); }
    catch { toast.error("Could not update the reaction."); }
  };

  const forwardMessage = async (recipient) => {
    if (!forwardingMessage) return;
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${forwardingMessage._id}/forward`, { receiverId: recipient._id }, { withCredentials: true });
      setForwardingMessage(null);
      toast.success(`Forwarded to ${recipient.username}`);
      refreshMessages();
    } catch (err) { toast.error(err.response?.data?.message || "Could not forward the message."); }
  };

  const selectAttachment = (file) => {
    if (file.size > MAX_ATTACHMENT_BYTES) { toast.error("File size exceeds the 25 MB limit"); return; }
    setSelectedFile(file);
    setSelectedFiles((files) => [...files, file].slice(0, 10));
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setSelectedFilePreview(reader.result);
      reader.readAsDataURL(file);
    } else setSelectedFilePreview("");
  };

  const toggleVoiceRecording = async () => {
    if (isRecordingVoice) {
      mediaRecorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast.error("Voice recording is not supported by this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      const chunks = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        setIsRecordingVoice(false);
        if (chunks.length) selectAttachment(new File([new Blob(chunks, { type: recorder.mimeType || "audio/webm" })], `Voice note ${new Date().toLocaleTimeString()}.webm`, { type: recorder.mimeType || "audio/webm" }));
      };
      recorder.start();
      setIsRecordingVoice(true);
    } catch {
      toast.error("Microphone permission is required to record a voice note.");
    }
  };

  const removeChat = async (userId) => {
    try { await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/messages/chats/${userId}`, { withCredentials: true }); setSelectedUser(null); setChatMenuOpen(false); refreshMessages(); }
    catch { toast.error("Could not delete this chat."); }
  };

  const updateChatPreference = async (user, action) => {
    try {
      await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/chats/${user._id}/preference`, { action }, { withCredentials: true });
      setChatMenuOpen(false); setChatMenuUserId(null); refreshMessages();
    } catch { toast.error("Could not update this chat preference."); }
  };

  const createGroup = async () => {
    if (!groupDraft.name.trim()) return toast.error("Enter a group name.");
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/groups`, groupDraft, { withCredentials: true });
      setGroupDraft({ name: "", description: "", memberIds: [] });
      setShowGroupCreator(false);
      await fetchData(false);
      toast.success("Group created.");
    } catch (error) { toast.error(error.response?.data?.message || "Could not create group."); }
  };

  const votePoll = async (messageId, optionIndex) => {
    try { await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/messages/${messageId}/poll/vote`, { optionIndex }, { withCredentials: true }); refreshMessages(); }
    catch (error) { toast.error(error.response?.data?.message || "Could not record vote."); }
  };

  const updateGroup = async (changes) => {
    try {
      const response = await axios.patch(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}`, changes, { withCredentials: true });
      setSelectedUser({ ...response.data, _id: response.data._id, username: response.data.name, isGroup: true });
      await fetchData(false);
      toast.success("Group updated.");
    } catch (error) { toast.error(error.response?.data?.message || "Could not update group."); }
  };

  const manageGroupMember = async (memberId, payload) => {
    try {
      const response = await axios.patch(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/members/${memberId}`, payload, { withCredentials: true });
      setSelectedUser({ ...response.data, _id: response.data._id, username: response.data.name, isGroup: true });
      await fetchData(false);
    } catch (error) { toast.error(error.response?.data?.message || "Could not update group member."); }
  };

  const addGroupMember = async (memberId) => {
    try {
      const response = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/members`, { memberIds: [memberId] }, { withCredentials: true });
      setSelectedUser({ ...response.data, _id: response.data._id, username: response.data.name, isGroup: true });
      await fetchData(false);
    } catch (error) { toast.error(error.response?.data?.message || "Could not add member."); }
  };

  const updateGroupPreference = async (action) => {
    try {
      await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/preference`, { action }, { withCredentials: true });
      setChatMenuOpen(false);
      await fetchData(false);
    } catch (error) { toast.error(error.response?.data?.message || "Could not update group preference."); }
  };

  const uploadGroupImage = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose an image for the group photo.");
    if (file.size > MAX_ATTACHMENT_BYTES) return toast.error("Image size exceeds the 25 MB limit.");
    try {
      const data = new FormData(); data.append("image", file);
      const response = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/image`, data, { withCredentials: true });
      setSelectedUser({ ...response.data, _id: response.data._id, username: response.data.name, isGroup: true });
      await fetchData(false);
    } catch (error) { toast.error(error.response?.data?.message || "Could not update group photo."); }
  };

  const clearGroupChat = async () => {
    try { await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/chat`, { withCredentials: true }); setChatMenuOpen(false); setSelectedUser(null); await fetchData(false); }
    catch (error) { toast.error(error.response?.data?.message || "Could not clear group chat."); }
  };

  // Helper: extract raw ID string from receiver/sender reference
  const getUserId = (u) => (u && typeof u === "object" ? u._id : u);

  // Group and format conversations
  // Self-messages appear in both inbox and sent; de-duplicate by ID.
  const allMessages = Array.from(
    new Map([...inbox, ...sent, ...groupMessages].map((message) => [message._id, message])).values()
  ).sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  const formattedUsers = users.map((user) => {
    // Group messages are rendered only in their group conversation. Without
    // this guard, a group message's sender could make it appear in a direct chat.
    const conversation = allMessages.filter((m) => {
      if (m.group) return false;
      const sId = getUserId(m.sender);
      const rId = getUserId(m.receiver);
      if (user.isSelf) {
        return sId === user._id && rId === user._id;
      }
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

  const groupSummaries = groups.map((group) => {
    const conversation = groupMessages.filter((message) => String(getUserId(message.group)) === String(group._id));
    const lastMsg = [...conversation].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    const unreadCount = conversation.filter((message) => String(getUserId(message.sender)) !== String(currentUserId) && !(message.readBy || []).some((id) => String(getUserId(id)) === String(currentUserId))).length;
    return { ...group, isGroup: true, username: group.name, conversation, lastMsg, unreadCount };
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
  const visibleUsers = chatFilter === "blocked" ? blockedUsers : filteredByPill;

  // Sort by last message date desc (recent conversations first)
  const sortedUsers = visibleUsers.sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const timeA = a.lastMsg ? new Date(a.lastMsg.createdAt).getTime() : 0;
    const timeB = b.lastMsg ? new Date(b.lastMsg.createdAt).getTime() : 0;
    return timeB - timeA;
  });
  const matchingGroups = groupSummaries.filter((group) => group.name.toLowerCase().includes(searchQuery.toLowerCase()));
  const chatItems = (chatFilter === "groups" ? matchingGroups : chatFilter === "all" ? [...sortedUsers, ...matchingGroups] : sortedUsers).sort((a, b) => new Date(b.lastMsg?.createdAt || 0) - new Date(a.lastMsg?.createdAt || 0));

  // Get active chat messages list
  const activeConversation = selectedUser
    ? allMessages.filter((m) => {
        if (selectedUser.isGroup) return getUserId(m.group) === selectedUser._id;
        const sId = getUserId(m.sender);
        const rId = getUserId(m.receiver);
        if (selectedUser.isSelf) {
          return sId === selectedUser._id && rId === selectedUser._id;
        }
        return sId === selectedUser._id || rId === selectedUser._id;
      })
    : [];
  // Keep chronological order, showing the newest message at the bottom.
  const recentConversation = activeConversation.slice(-50);
  const displayedConversation = recentConversation.filter((message) => {
    const query = messageSearchQuery.trim().toLowerCase();
    return !query || [message.body, message.fileName, message.replyTo?.body].filter(Boolean).some((value) => value.toLowerCase().includes(query));
  });
  const isSelectedUserTyping = String(typingUser || "") === String(selectedUser?._id || "");
  const typingMember = selectedUser?.isGroup ? selectedUser.members?.find((member) => String(getUserId(member.user)) === String(typingUser)) : null;
  const typingLabel = typingMember ? `${typingMember.user?.username || "A member"} is typing…` : isSelectedUserTyping ? "typing…" : "";
  const mentionMatch = selectedUser?.isGroup ? newMessage.match(/(?:^|\s)@([a-zA-Z0-9_.-]*)$/) : null;
  const mentionQuery = mentionMatch?.[1]?.toLowerCase() || "";
  const mentionCandidates = mentionMatch ? (selectedUser.members || []).filter((member) => {
    const username = member.user?.username || "";
    return username.toLowerCase().includes(mentionQuery);
  }).slice(0, 6) : [];

  const insertMention = (username) => {
    setNewMessage((message) => message.replace(/@([a-zA-Z0-9_.-]*)$/, `@${username} `));
  };
  const isStarredByMe = (message) => message.starredBy?.some((id) => (typeof id === "object" ? id._id : id) === currentUserId);
  const starredConversation = activeConversation.filter((message) => isStarredByMe(message));
  const attachmentEntries = activeConversation.flatMap((message) => {
    const attachments = message.attachments?.length ? message.attachments : (message.fileUrl ? [{ fileUrl: message.fileUrl, fileName: message.fileName, fileType: message.fileType, fileSize: message.fileSize }] : []);
    return attachments.map((attachment) => ({ ...attachment, message }));
  });
  const mediaMessages = attachmentEntries.filter(({ fileType }) => fileType?.startsWith("image/") || fileType?.startsWith("video/") || fileType?.startsWith("audio/"));
  const fileMessages = attachmentEntries.filter(({ fileType }) => fileType && !fileType.startsWith("image/") && !fileType.startsWith("video/") && !fileType.startsWith("audio/"));
  const linkMessages = activeConversation.filter((message) => /https?:\/\//i.test(message.body));

  const renderMessageText = (body, isMine) => body.split(/(https?:\/\/[^\s]+|@[a-zA-Z0-9_.-]+)/gi).map((part, index) => {
    if (/^https?:\/\//i.test(part)) return <a key={`${part}-${index}`} href={part} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className={`underline break-all ${isMine ? "text-white hover:text-cyan-100" : "text-cyan-700 hover:text-cyan-900 dark:text-cyan-300 dark:hover:text-cyan-100"}`}>{part}</a>;
    if (/^@/i.test(part)) return <span key={`${part}-${index}`} className={`font-bold ${isMine ? "text-amber-100" : "text-cyan-700 dark:text-cyan-300"}`}>{part}</span>;
    return part;
  });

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
          <BackButton className="mb-3" />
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
                <button onClick={() => setChatFilter("groups")} className={`px-3 py-1 rounded-full font-semibold transition ${chatFilter === "groups" ? "bg-cyan-600 text-white shadow-sm" : "bg-slate-200 hover:bg-slate-300 dark:bg-cyan-950 dark:hover:bg-cyan-900 text-slate-600 dark:text-cyan-200"}`}>Groups</button>
                <button onClick={() => setChatFilter("blocked")} className={`px-3 py-1 rounded-full font-semibold transition ${chatFilter === "blocked" ? "bg-rose-600 text-white shadow-sm" : "bg-slate-200 hover:bg-slate-300 dark:bg-cyan-950 dark:hover:bg-cyan-900 text-slate-600 dark:text-cyan-200"}`}>Blocked</button>
              </div>

              {/* Users List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-cyan-800/40">
                <div className="border-b border-slate-200 p-3 dark:border-cyan-800"><button type="button" onClick={() => setShowGroupCreator(true)} className="w-full rounded bg-cyan-600 px-2 py-1 text-[10px] font-bold text-white"><FaUsers className="mr-1 inline" />New group</button></div>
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
                ) : chatItems.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    No active users found
                  </div>
                ) : (
                  chatItems.map((u) => {
                    const isActive = selectedUser && selectedUser._id === u._id;
                    const fallbackAvatar = `https://ui-avatars.com/api/?name=${u.username}&background=0ea5e9&color=fff`;

                    return (
                      <div
                        key={u._id}
                        onClick={() => handleSelectUser(u.isGroup ? { ...u, username: u.name, isGroup: true } : u)}
                        className={`flex items-center gap-3 p-4 cursor-pointer transition hover:bg-slate-100 dark:hover:bg-cyan-800/30 ${
                          isActive ? "bg-cyan-50 dark:bg-cyan-800/40 border-r-4 border-cyan-500" : ""
                        }`}
                      >
                        <img
                          onClick={(event) => { event.stopPropagation(); setSelectedUser(u); if (u.isGroup) { setGroupMemberSearch(""); setShowGroupDetails(true); } else setShowChatDetails(true); }}
                          src={
                            (u.isGroup ? u.image : u.profileImage)
                              ? `${import.meta.env.VITE_API_BASE_URL}${u.isGroup ? u.image : u.profileImage}`
                              : fallbackAvatar
                          }
                          alt={u.isGroup ? u.name : u.username}
                          className="w-11 h-11 rounded-full object-cover border dark:border-cyan-800 flex-shrink-0 cursor-pointer"
                          title="View profile"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="text-sm font-bold truncate text-slate-800 dark:text-white">
                              {u.isSelf ? "Notes to myself" : u.isGroup ? u.name : u.username}
                            </h3>
                            {(u.isSelf || u.isPinned) && <FaThumbtack size={10} className="text-amber-500 shrink-0" title={u.isSelf ? "Always at the top" : "Pinned chat"} />}
                            {u.lastMsg && (
                              <span className="text-[10px] text-slate-400">
                                {new Date(u.lastMsg.createdAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] font-bold px-1.5 py-0.2 bg-slate-100 dark:bg-cyan-950 dark:text-cyan-300 text-slate-500 rounded uppercase">
                              {u.isSelf ? "Private" : u.isGroup ? "Group" : u.role}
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
                        {!u.isSelf && !u.isGroup && <div className="relative">
                          <button type="button" onClick={(event) => { event.stopPropagation(); setChatMenuUserId(chatMenuUserId === u._id ? null : u._id); }} className="rounded p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-cyan-800 dark:hover:text-white" title="Manage chat"><FaEllipsisV size={12} /></button>
                          {chatMenuUserId === u._id && <div className="absolute right-0 top-8 z-30 w-36 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold text-slate-700 shadow-xl dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-100">
                            <button type="button" onClick={() => { toggleChatPin(u); setChatMenuUserId(null); }} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-cyan-900"><FaThumbtack /> {u.isPinned ? "Unpin chat" : "Pin chat"}</button>
                            {u.isBlocked && <button type="button" onClick={() => updateChatPreference(u, "block")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-100 dark:hover:bg-cyan-900">Unblock</button>}
                            <button type="button" onClick={() => { setConfirmAction({ type: "chat", id: u._id }); setChatMenuUserId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:text-rose-300"><FaTrash /> Clear chat</button>
                          </div>}
                        </div>}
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
                        (selectedUser.isGroup ? selectedUser.image : selectedUser.profileImage)
                          ? `${import.meta.env.VITE_API_BASE_URL}${selectedUser.isGroup ? selectedUser.image : selectedUser.profileImage}`
                          : `https://ui-avatars.com/api/?name=${selectedUser.username}&background=0ea5e9&color=fff`
                      }
                      alt={selectedUser.username}
                      className="w-10 h-10 rounded-full object-cover border dark:border-cyan-800"
                    />
                    <div>
                      <h2 className="text-sm font-bold">
                        {selectedUser.isSelf ? "Notes to myself" : selectedUser.username}
                      </h2>
                      <p className="hidden text-[10px] text-slate-400 uppercase font-semibold">
                        {typingUser === selectedUser._id ? "typing…" : selectedUser.isSelf ? "Private notes" : `${selectedUser.role} • ${selectedUser.department || "No Department"}`}
                      </p>
                      <p className="text-[10px] text-slate-400 font-semibold">{typingLabel || (selectedUser.isGroup ? `${selectedUser.members?.length || 0} members` : selectedUser.isSelf ? "Private notes" : "")}</p>
                    </div>
                    <div className="relative ml-auto flex items-center gap-1">
                      <button type="button" onClick={() => { setMessageSearchOpen((open) => !open); setMessageSearchQuery(""); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-cyan-200 dark:hover:bg-cyan-800" title="Search messages"><FaSearch /></button>
                      {selectedUser.isGroup && <button type="button" onClick={() => window.open(`${import.meta.env.VITE_API_BASE_URL}/api/groups/${selectedUser._id}/export?format=csv`, "_blank", "noopener,noreferrer")} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-cyan-200 dark:hover:bg-cyan-800" title="Export group chat as CSV"><FaDownload /></button>}
                      {selectedUser.isGroup && <button type="button" onClick={() => { setGroupMemberSearch(""); setShowGroupDetails(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-cyan-200 dark:hover:bg-cyan-800" title="Group info and members"><FaUsers /></button>}
                    {!selectedUser.isSelf && !selectedUser.isGroup && (
                      <div className="relative">
                        <button type="button" onClick={() => setChatMenuOpen((open) => !open)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-cyan-200 dark:hover:bg-cyan-800 dark:hover:text-white" title="Manage chat">
                          <FaEllipsisV />
                        </button>
                        {chatMenuOpen && <div className="absolute right-0 top-10 z-20 w-36 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold text-slate-700 shadow-lg dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-100">
                          <button type="button" onClick={() => toggleChatPin(selectedUser)} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900"><FaThumbtack /> {selectedUser.isPinned ? "Unpin chat" : "Pin chat"}</button>
                          <button type="button" onClick={() => updateChatPreference(selectedUser, "mute")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">{selectedUser.isMuted ? "Unmute" : "Mute"}</button>
                          <button type="button" onClick={() => updateChatPreference(selectedUser, "archive")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">{selectedUser.isArchived ? "Unarchive" : "Archive"}</button>
                          <button type="button" onClick={() => updateChatPreference(selectedUser, "block")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">{selectedUser.isBlocked ? "Unblock" : "Block"}</button>
                          <button type="button" onClick={() => { setShowStarredMessages(true); setChatMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900"><FaStar className="text-amber-500" /> Starred messages</button>
                          <button type="button" onClick={() => setShowChatDetails(true)} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">View profile</button>
                          <button type="button" onClick={() => { setConfirmAction({ type: "chat", id: selectedUser._id }); setChatMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"><FaTrash /> Clear chat</button>
                        </div>}
                      </div>
                    )}
                    {selectedUser.isGroup && <div className="relative"><button type="button" onClick={() => setChatMenuOpen((open) => !open)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-cyan-200 dark:hover:bg-cyan-800" title="Manage group"><FaEllipsisV /></button>{chatMenuOpen && <div className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 text-xs font-semibold text-slate-700 shadow-lg dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-100"><button type="button" onClick={() => updateGroupPreference("pin")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900"><FaThumbtack /> {selectedUser.isPinned ? "Unpin group" : "Pin group"}</button><button type="button" onClick={() => updateGroupPreference("mute")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">{selectedUser.isMuted ? "Unmute" : "Mute"}</button><button type="button" onClick={() => updateGroupPreference("archive")} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">{selectedUser.isArchived ? "Unarchive" : "Archive"}</button><button type="button" onClick={() => { setShowStarredMessages(true); setChatMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900"><FaStar className="text-amber-500" /> Starred messages</button><button type="button" onClick={() => { setGroupMemberSearch(""); setShowGroupDetails(true); setChatMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-cyan-900">View group profile</button><button type="button" onClick={clearGroupChat} className="flex w-full items-center gap-2 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:text-rose-300"><FaTrash /> Clear chat</button></div>}</div>}
                    </div>
                  </div>
                  {messageSearchOpen && <div className="border-b border-slate-200 bg-white px-4 py-2 dark:border-cyan-800 dark:bg-cyan-900"><div className="flex items-center gap-2"><FaSearch className="text-slate-400" /><input autoFocus value={messageSearchQuery} onChange={(event) => setMessageSearchQuery(event.target.value)} placeholder="Search messages in this chat" className="flex-1 bg-transparent text-sm outline-none" /><button type="button" onClick={() => { setMessageSearchOpen(false); setMessageSearchQuery(""); }}><FaTimes /></button></div>{messageSearchQuery && <p className="mt-1 text-[10px] text-slate-500">{displayedConversation.length} result{displayedConversation.length === 1 ? "" : "s"}</p>}</div>}

                  {/* Chat History Messages Scroll area */}
                  <div
                    ref={chatScrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]"
                  >
                    {recentConversation.filter((message) => message.isPinned).map((message) => <div key={`pin-${message._id}`} className="rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-xs text-cyan-900 dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-100"><FaThumbtack className="mr-1 inline" /> {message.body || message.fileName || "Pinned attachment"}<span className="ml-2 opacity-70">— pinned by {getUserId(message.pinnedBy) === currentUserId ? "you" : selectedUser.username}</span></div>)}
                    {displayedConversation.map((msg) => {
                      const isMine = getUserId(msg.sender) === currentUserId;
                      const isUnreadBoundary = unreadSeparatorMessageId === msg._id;
                      if (msg.systemEvent) return <React.Fragment key={msg._id}>{isUnreadBoundary && <div className="flex items-center gap-3 py-2"><span className="h-px flex-1 bg-cyan-300 dark:bg-cyan-700" /><span className="rounded-full bg-cyan-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-800 dark:bg-cyan-900 dark:text-cyan-100">Unread messages</span><span className="h-px flex-1 bg-cyan-300 dark:bg-cyan-700" /></div>}<div className="py-1 text-center"><span className="inline-block rounded-full bg-slate-200 px-3 py-1 text-[10px] font-semibold text-slate-600 dark:bg-cyan-800 dark:text-cyan-100">{msg.body}</span></div></React.Fragment>;
                      return (
                        <React.Fragment key={msg._id}>
                        {isUnreadBoundary && <div className="flex items-center gap-3 py-2" aria-label="Unread messages"><span className="h-px flex-1 bg-cyan-300 dark:bg-cyan-700" /><span className="rounded-full bg-cyan-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-800 dark:bg-cyan-900 dark:text-cyan-100">Unread messages</span><span className="h-px flex-1 bg-cyan-300 dark:bg-cyan-700" /></div>}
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
                            <div className="absolute right-1 top-1">
                              <button type="button" onClick={() => setMessageMenuId(messageMenuId === msg._id ? null : msg._id)} className={`rounded p-1.5 opacity-0 transition group-hover:opacity-100 ${isMine ? "hover:bg-cyan-500/50" : "hover:bg-slate-100 dark:hover:bg-cyan-900"}`} title="Message options">
                                <FaEllipsisV size={11} />
                              </button>
                              {messageMenuId === msg._id && (
                                <div className="absolute right-0 top-7 z-20 w-32 rounded-lg border border-slate-200 bg-white py-1 text-xs text-slate-700 shadow-xl dark:border-cyan-700 dark:bg-cyan-950 dark:text-cyan-100">
                                  <button type="button" onClick={() => toggleStar(msg._id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaStar className={isStarredByMe(msg) ? "text-amber-400" : ""} /> {isStarredByMe(msg) ? "Unstar" : "Star"}</button>
                                  <button type="button" onClick={() => { setReplyingTo(msg); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaReply /> Reply</button>
                                  <button type="button" onClick={() => { setForwardingMessage(msg); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaShare /> Forward</button>
                                  <button type="button" onClick={() => { setReactionPickerMessageId(msg._id); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900">React</button>
                                  {isMine && selectedUser.isGroup && <button type="button" onClick={() => { setReceiptMessage(msg); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaCheck /> Message info</button>}
                                  {msg.isPinned ? <button type="button" onClick={() => toggleMessagePin(msg)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaThumbtack /> Unpin</button> : <button type="button" onClick={() => { setPinMessage(msg); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaThumbtack /> Pin message</button>}
                                  {isMine && msg.body && <button type="button" onClick={() => { setEditingMessageId(msg._id); setEditingText(msg.body); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><FaEdit /> Edit</button>}
                                  {isMine && <button type="button" onClick={() => { setConfirmAction({ type: "message", id: msg._id }); setMessageMenuId(null); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"><FaTrash /> Delete</button>}
                                </div>
                              )}
                            </div>
                            {msg.isPinned && <div className={`mb-2 flex items-center gap-1 text-[10px] font-bold ${isMine ? "text-cyan-100" : "text-amber-600 dark:text-amber-300"}`}><FaThumbtack /> Pinned message</div>}
                            {msg.forwardedFrom && <div className={`mb-1 text-[10px] font-semibold ${isMine ? "text-cyan-100" : "text-slate-500 dark:text-cyan-300"}`}>Forwarded</div>}
                            {msg.replyTo && <div className={`mb-2 rounded-lg border-l-2 px-2 py-1 text-xs ${isMine ? "border-cyan-200 bg-cyan-700/40 text-cyan-50" : "border-cyan-500 bg-slate-50 text-slate-600 dark:bg-cyan-900 dark:text-cyan-100"}`}><span className="font-bold">{msg.replyTo.sender?.username || "Reply"}</span><p className="truncate">{msg.replyTo.body || msg.replyTo.fileName || "Attachment"}</p></div>}
                            {msg.poll?.options?.length > 0 && <div className={`mb-2 rounded-xl border p-2 ${isMine ? "border-cyan-300/40 bg-cyan-700/30" : "border-cyan-200 bg-slate-50 dark:border-cyan-800 dark:bg-cyan-900"}`}><b className="text-xs">{msg.poll.question}</b><div className="mt-2 space-y-1">{msg.poll.options.map((option, index) => <button key={`${option.text}-${index}`} type="button" onClick={() => votePoll(msg._id, index)} className="flex w-full items-center justify-between rounded-lg border border-current/20 px-2 py-1 text-left text-xs hover:bg-white/20"><span>{option.text}</span><b>{option.votes?.length || 0}</b></button>)}</div></div>}
                            {msg.viewOnce && !isMine && <div className={`mb-2 rounded-xl border p-3 text-xs ${isMine ? "border-cyan-300/40 bg-cyan-700/30" : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100"}`}>
                              <b>View once message</b>
                              <p className="mt-1">{msg.viewOnceAvailable ? "Open it now. It cannot be viewed again." : "This message has already been viewed."}</p>
                              {msg.viewOnceAvailable && <button type="button" onClick={() => openViewOnceMessage(msg._id)} className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700">Open once</button>}
                            </div>}
                            {msg.fileUrl && (
                              <div className={`mb-2.5 overflow-hidden rounded-xl border ${
                                isMine
                                  ? "border-cyan-400/50 bg-cyan-700/40"
                                  : "border-slate-200 bg-slate-50 dark:border-cyan-800 dark:bg-cyan-900"
                              }`}>
                                {msg.fileType?.startsWith("image/") && (
                                  <button type="button" onClick={() => handlePreview(msg.fileUrl)} className="block w-full">
                                    <img
                                      src={getAttachmentUrl(msg.fileUrl)}
                                      alt={msg.fileName || "Attachment preview"}
                                      className="max-h-44 w-full object-cover transition hover:opacity-90"
                                    />
                                  </button>
                                )}
                                {msg.fileType?.startsWith("video/") && <video controls preload="metadata" src={getAttachmentUrl(msg.fileUrl)} className="max-h-56 w-full bg-slate-950" />}
                                {msg.fileType?.startsWith("audio/") && <div className="p-3"><audio controls src={getAttachmentUrl(msg.fileUrl)} className="w-full" /></div>}
                                <div className="flex items-center gap-2.5 p-3">
                                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                    isMine ? "bg-cyan-500/50" : "bg-cyan-100 text-cyan-700 dark:bg-cyan-800 dark:text-cyan-100"
                                  }`}>
                                    <FaFileAlt />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold">{msg.fileName || "Attachment"}</p>
                                    <p className={`mt-0.5 text-[10px] ${isMine ? "text-cyan-100/90" : "text-slate-500 dark:text-cyan-300"}`}>
                                      {formatFileSize(msg.fileSize)}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handlePreview(msg.fileUrl)}
                                      className={`rounded-lg p-2 transition ${isMine ? "hover:bg-cyan-500/50" : "hover:bg-slate-200 dark:hover:bg-cyan-800"}`}
                                      title="Preview attachment"
                                    >
                                      <FaEye size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownload(msg.fileUrl, msg.fileName)}
                                      className={`rounded-lg p-2 transition ${isMine ? "hover:bg-cyan-500/50" : "hover:bg-slate-200 dark:hover:bg-cyan-800"}`}
                                      title="Download attachment"
                                    >
                                      <FaDownload size={13} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                            {editingMessageId === msg._id ? (
                              <div className="flex items-center gap-2 pr-5">
                                <input value={editingText} onChange={(event) => setEditingText(event.target.value)} className="min-w-0 flex-1 rounded border border-cyan-300 bg-white px-2 py-1 text-sm text-slate-800" autoFocus />
                                <button type="button" onClick={() => saveMessageEdit(msg._id)} className="rounded p-1.5 hover:bg-cyan-500/50" title="Save edit"><FaCheck /></button>
                                <button type="button" onClick={() => setEditingMessageId(null)} className="rounded p-1.5 hover:bg-cyan-500/50" title="Cancel edit"><FaTimes /></button>
                              </div>
                            ) : msg.body && <p className="leading-relaxed whitespace-pre-wrap pr-4">{renderMessageText(msg.body, isMine)}</p>}
                            {reactionPickerMessageId === msg._id && <div className="mt-2 flex flex-wrap gap-1 rounded-lg bg-white/80 p-1 shadow dark:bg-cyan-950">{[["like", "👍"], ["love", "❤️"], ["laugh", "😂"], ["surprised", "😮"], ["sad", "😢"], ["angry", "😡"], ["thanks", "🙏"]].map(([reaction, icon]) => <button key={reaction} type="button" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-cyan-900" onClick={() => { toggleReaction(msg._id, reaction); setReactionPickerMessageId(null); }}>{icon}</button>)}</div>}
                            {msg.reactions?.some((reaction) => reaction.users?.length) && <div className="mt-2 flex flex-wrap items-center gap-1">
                              {msg.reactions.filter((reaction) => reaction.users?.length).map((reaction) => {
                                const reactionIcons = { like: "👍", love: "❤️", laugh: "😂", surprised: "😮", sad: "😢", angry: "😡", thanks: "🙏" };
                                const active = reaction.users?.some((id) => String(typeof id === "object" ? id._id : id) === String(currentUserId));
                                return <button key={reaction.emoji} type="button" onClick={() => toggleReaction(msg._id, reaction.emoji)} className={`rounded-full border px-2 py-0.5 text-xs font-bold ${active ? "border-amber-500 bg-amber-100 text-amber-900" : "border-current/20 hover:bg-white/20"}`}>{reactionIcons[reaction.emoji]} <span className="ml-1 text-sm">{reaction.users.length}</span></button>;
                              })}
                            </div>}
                            <div className={`flex items-center justify-end gap-1.5 mt-1.5 text-[9px] ${
                              isMine ? "text-cyan-100/95" : "text-slate-400 dark:text-cyan-300/80"
                            }`}>
                              <FaClock size={8} />
                              <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              {msg.editedAt && <span className="opacity-80">edited</span>}
                              {isMine && (msg.isRead ? (
                                <span title={msg.readAt ? `Read ${new Date(msg.readAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Read"} className="relative flex h-4 w-5 items-center justify-center text-emerald-200" aria-label="Read receipt">
                                  <FaCheck size={10} className="absolute left-0.5" /><FaCheck size={10} className="absolute right-0.5" />
                                </span>
                              ) : (
                                <span title={msg.deliveredAt ? `Delivered ${new Date(msg.deliveredAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Delivered"} className="relative flex h-4 w-5 items-center justify-center text-cyan-100/85" aria-label="Delivered receipt">
                                  <FaCheck size={10} className="absolute left-0.5" /><FaCheck size={10} className="absolute right-0.5" />
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Input Form Bar */}
                  <div className="border-t border-slate-200 dark:border-cyan-800 bg-white dark:bg-cyan-900">
                    {pollDraft && <div className="mx-4 mt-2 rounded-lg border border-cyan-200 bg-cyan-50 p-2 text-xs dark:border-cyan-800 dark:bg-cyan-950"><div className="flex justify-between"><b>New poll</b><button type="button" onClick={() => setPollDraft(null)}><FaTimes /></button></div><input value={pollDraft.question} onChange={(event) => setPollDraft((poll) => ({ ...poll, question: event.target.value }))} placeholder="Poll question" className="mt-2 w-full rounded border p-1 text-slate-800" />{pollDraft.options.map((option, index) => <input key={index} value={option} onChange={(event) => setPollDraft((poll) => ({ ...poll, options: poll.options.map((value, optionIndex) => optionIndex === index ? event.target.value : value) }))} placeholder={`Option ${index + 1}`} className="mt-1 w-full rounded border p-1 text-slate-800" />)}</div>}
                    {scheduleAt && <div className="mx-4 mt-2 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"><span>Scheduled for {new Date(scheduleAt).toLocaleString()}</span><button type="button" onClick={() => { setScheduleAt(""); setShowSchedulePicker(false); }}><FaTimes /></button></div>}
                    {replyingTo && <div className="mx-4 mt-2 flex items-center justify-between rounded-lg border-l-4 border-cyan-500 bg-cyan-50 px-3 py-2 text-xs text-slate-700 dark:bg-cyan-950 dark:text-cyan-100"><div><b>Replying to {getUserId(replyingTo.sender) === currentUserId ? "yourself" : selectedUser.username}</b><p className="max-w-md truncate">{replyingTo.body || replyingTo.fileName || "Attachment"}</p></div><button type="button" onClick={() => setReplyingTo(null)} title="Cancel reply"><FaTimes /></button></div>}
                    {/* Selected File Preview Banner */}
                    {selectedFile && (
                      <div className="px-4 py-2 bg-slate-50 dark:bg-cyan-950 border-b border-slate-100 dark:border-cyan-850 flex items-center justify-between text-xs text-slate-600 dark:text-cyan-200 animate-fadeIn">
                        <div className="flex items-center gap-2 truncate">
                          <FaFileAlt className="text-cyan-600" />
                          <span className="truncate font-semibold">{selectedFile.name}</span>
                          <span className="text-[10px] text-slate-400">({formatFileSize(selectedFile.size)})</span>
                          {selectedFilePreview && <img src={selectedFilePreview} alt="Attachment preview" className="h-10 w-10 rounded object-cover" />}
                          {selectedFiles.length > 1 && <span className="text-[10px] text-slate-400">+{selectedFiles.length - 1} files</span>}
                        </div>
                        <button
                          type="button"
                          onClick={() => { setSelectedFile(null); setSelectedFiles([]); setSelectedFilePreview(""); }}
                          className="p-1 hover:bg-slate-200 dark:hover:bg-cyan-800 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
                        >
                          <FaTimes size={10} />
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendMessage}
                      className="relative p-4 flex items-center gap-2"
                    >
                      {/* Hidden File Input */}
                      <input
                        type="file"
                        multiple
                        ref={fileInputRef}
                        onChange={(e) => {
                          [...(e.target.files || [])].forEach(selectAttachment);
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
                        title="Attach file (Maximum 25 MB)"
                      >
                        <FaPaperclip size={16} />
                      </button>
                      <button type="button" onClick={toggleVoiceRecording} disabled={isSending} className={`rounded-xl p-2.5 transition ${isRecordingVoice ? "bg-rose-600 text-white animate-pulse" : "text-slate-400 hover:bg-slate-50 hover:text-slate-600 dark:hover:bg-cyan-950 dark:hover:text-cyan-100"}`} title={isRecordingVoice ? "Stop and attach voice note" : "Record voice note"}>{isRecordingVoice ? <FaStop size={14} /> : <FaMicrophone size={16} />}</button>
                      {selectedUser.isGroup && <button type="button" onClick={() => setPollDraft({ question: "", options: ["", ""] })} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-cyan-950" title="Create poll"><FaPoll /></button>}
                      <div className="relative"><button type="button" onClick={() => setShowSchedulePicker((show) => !show)} className={`rounded-xl p-2 ${scheduleAt ? "bg-amber-500 text-white" : "text-slate-400 hover:bg-slate-100 dark:hover:bg-cyan-950"}`} title="Schedule message"><FaClock /></button>{showSchedulePicker && <div className="absolute bottom-11 right-0 z-30 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-cyan-700 dark:bg-cyan-950"><label className="block text-xs font-bold">Send later</label><input type="datetime-local" value={scheduleAt} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} onChange={(event) => { setScheduleAt(event.target.value); setShowSchedulePicker(false); }} className="mt-2 w-full rounded border p-2 text-xs text-slate-800" /></div>}</div>
                      <div className="relative"><button type="button" onClick={() => setShowEmojiPicker((value) => !value)} className="rounded-xl p-2 text-lg hover:bg-slate-100 dark:hover:bg-cyan-950" title="Add emoji">☺</button>{showEmojiPicker && <div className="absolute bottom-11 left-0 z-30 flex gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-cyan-700 dark:bg-cyan-950">{["😀", "😂", "❤️", "👍", "🎉", "🙏", "🔥", "😮"].map((emoji) => <button key={emoji} type="button" onClick={() => { setNewMessage((value) => value + emoji); setShowEmojiPicker(false); }} className="rounded p-1 text-lg hover:bg-slate-100 dark:hover:bg-cyan-900">{emoji}</button>)}</div>}</div>

                      <input
                        type="text"
                        placeholder={selectedFile ? "Add a caption..." : "Type a message..."}
                        value={newMessage}
                        onChange={(e) => { setNewMessage(e.target.value); emitTyping(Boolean(e.target.value)); }}
                        onFocus={() => { if (newMessage.trim()) emitTyping(true); }}
                        onKeyDown={(event) => { if (event.key !== "Enter") emitTyping(true); }}
                        onBlur={() => emitTyping(false)}
                        onPaste={(event) => { const image = [...event.clipboardData.items].find((item) => item.type.startsWith("image/")); if (image) { event.preventDefault(); selectAttachment(image.getAsFile()); } }}
                        className="flex-1 border border-slate-200 dark:border-cyan-800 bg-slate-50 dark:bg-cyan-950 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 text-slate-800 dark:text-white"
                        disabled={isSending}
                      />
                      {mentionMatch && <div className="absolute bottom-[calc(100%+2px)] left-20 z-30 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-cyan-700 dark:bg-cyan-950">{mentionCandidates.length ? mentionCandidates.map((member) => <button key={getUserId(member.user)} type="button" onMouseDown={(event) => { event.preventDefault(); insertMention(member.user.username); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-cyan-900"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-700 text-[10px] font-bold text-white">{member.user.username.slice(0, 2).toUpperCase()}</span><span className="min-w-0"><b className="block truncate">{member.user.username}</b><small className="capitalize text-slate-500">{member.role}</small></span></button>) : <p className="px-3 py-2 text-xs text-slate-500">No group member found.</p>}</div>}
                      <button
                        type="submit"
                        disabled={isSending || (!newMessage.trim() && !selectedFile && !pollDraft)}
                        className="bg-cyan-600 hover:bg-cyan-700 text-white p-2.5 rounded-xl shadow transition disabled:opacity-50 flex items-center justify-center flex-shrink-0"
                      >
                        <FaPaperPlane size={14} />
                      </button>
                      <button type="button" onClick={() => setSendOnce((selected) => !selected)} title="Send as a one-time message" className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-black transition ${sendOnce ? "border-amber-300 bg-amber-500 text-white shadow" : "border-slate-300 text-slate-500 hover:border-amber-400 hover:text-amber-600 dark:border-cyan-700 dark:text-cyan-200"}`}>1</button>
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
      {previewFile && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4" onClick={() => setPreviewFile(null)}>
        <div className="relative h-[85vh] w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => setPreviewFile(null)} className="absolute right-3 top-3 z-10 rounded-full bg-slate-900/80 p-2 text-white"><FaTimes /></button>
          <iframe title="Attachment preview" src={getAttachmentUrl(previewFile)} className="h-full w-full" />
        </div>
      </div>}
      {viewOnceContent && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setViewOnceContent(null)}>
        <div className="relative max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => setViewOnceContent(null)} className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-2 text-white"><FaTimes /></button>
          <h2 className="pr-10 text-lg font-bold">View-once message</h2>
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-300">This content is no longer available after you close it.</p>
          {viewOnceContent.body && <p className="mt-4 whitespace-pre-wrap text-sm">{viewOnceContent.body}</p>}
          <div className="mt-4 space-y-3">{(viewOnceContent.attachments?.length ? viewOnceContent.attachments : (viewOnceContent.fileUrl ? [{ fileUrl: viewOnceContent.fileUrl, fileName: viewOnceContent.fileName, fileType: viewOnceContent.fileType }] : [])).map((attachment, index) => attachment.fileType?.startsWith("image/") ? <img key={`${attachment.fileUrl}-${index}`} src={getAttachmentUrl(attachment.fileUrl)} alt={attachment.fileName || "View-once attachment"} className="max-h-[65vh] w-full rounded-xl object-contain" /> : attachment.fileType?.startsWith("video/") ? <video key={`${attachment.fileUrl}-${index}`} controls autoPlay src={getAttachmentUrl(attachment.fileUrl)} className="max-h-[65vh] w-full rounded-xl bg-black" /> : attachment.fileType?.startsWith("audio/") ? <audio key={`${attachment.fileUrl}-${index}`} controls autoPlay src={getAttachmentUrl(attachment.fileUrl)} className="w-full" /> : <iframe key={`${attachment.fileUrl}-${index}`} title={attachment.fileName || "View-once attachment"} src={getAttachmentUrl(attachment.fileUrl)} className="h-[65vh] w-full rounded-xl border" />)}</div>
        </div>
      </div>}
      {confirmAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950">
          <h2 className="text-lg font-bold">{confirmAction.type === "chat" ? "Clear chat" : "Delete message"}?</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-cyan-200">{confirmAction.type === "chat" ? "This removes the conversation from your inbox only; it does not delete it for the other person." : "This cannot be undone."}</p>
          <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setConfirmAction(null)} className="rounded-lg px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-cyan-900">Cancel</button><button type="button" onClick={() => { const action = confirmAction; setConfirmAction(null); action.type === "chat" ? removeChat(action.id) : removeMessage(action.id); }} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700">Delete</button></div>
        </div>
      </div>}
      {pinMessage && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950"><h2 className="text-lg font-bold">Pin message</h2><p className="mt-2 text-sm text-slate-500 dark:text-cyan-200">Choose how long this message remains pinned.</p><div className="mt-5 grid gap-2">{[["1h", "1 hour"], ["1d", "1 day"], ["1w", "1 week"]].map(([duration, label]) => <button key={duration} type="button" onClick={() => { toggleMessagePin(pinMessage, duration); setPinMessage(null); }} className="rounded-lg border border-slate-200 px-4 py-2 text-left text-sm font-semibold hover:bg-slate-50 dark:border-cyan-700 dark:hover:bg-cyan-900">{label}</button>)}</div><button type="button" onClick={() => setPinMessage(null)} className="mt-4 text-sm text-slate-500">Cancel</button></div>
      </div>}
      {receiptMessage && selectedUser?.isGroup && (() => { const recipients = (selectedUser.members || []).filter((member) => String(getUserId(member.user)) !== String(currentUserId)); const receiptFor = (member) => (receiptMessage.groupReadReceipts || []).find((receipt) => String(getUserId(receipt.user)) === String(getUserId(member.user))); const readers = recipients.filter(receiptFor); const unread = recipients.filter((member) => !receiptFor(member)); const deliveredAt = new Date(receiptMessage.deliveredAt || receiptMessage.createdAt).toLocaleString(); return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setReceiptMessage(null)}><div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setReceiptMessage(null)} className="float-right rounded p-2"><FaTimes /></button><h2 className="text-lg font-bold">Message info</h2><p className="mt-2 truncate text-sm text-slate-500 dark:text-cyan-200">{receiptMessage.body || receiptMessage.fileName || "Attachment"}</p><p className="mt-3 text-xs text-slate-500">Delivered at {deliveredAt}</p><section className="mt-5"><h3 className="text-xs font-bold uppercase text-cyan-700 dark:text-cyan-300">Read by ({readers.length})</h3><div className="mt-2 space-y-1">{readers.length ? readers.map((member) => <p key={getUserId(member.user)} className="rounded bg-slate-100 px-3 py-2 text-sm dark:bg-cyan-900">{member.user?.username || "Member"}<small className="mt-0.5 block text-xs text-slate-500">Read {new Date(receiptFor(member).readAt).toLocaleString()}</small></p>) : <p className="text-sm text-slate-500">No one has read it yet.</p>}</div></section><section className="mt-4"><h3 className="text-xs font-bold uppercase text-cyan-700 dark:text-cyan-300">Delivered to ({recipients.length})</h3><div className="mt-2 space-y-1">{unread.length ? unread.map((member) => <p key={getUserId(member.user)} className="rounded bg-slate-100 px-3 py-2 text-sm dark:bg-cyan-900">{member.user?.username || "Member"}<small className="mt-0.5 block text-xs text-slate-500">Delivered {deliveredAt}</small></p>) : <p className="text-sm text-slate-500">Everyone has read it.</p>}</div></section></div></div>; })()}
      {showChatDetails && selectedUser && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setShowChatDetails(false)}><div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={() => setShowChatDetails(false)} className="float-right rounded p-2"><FaTimes /></button><button type="button" onClick={() => setFullProfileImage(selectedUser.profileImage ? `${import.meta.env.VITE_API_BASE_URL}${selectedUser.profileImage}` : `https://ui-avatars.com/api/?name=${selectedUser.username}&background=0ea5e9&color=fff`)} className="mx-auto block"><img src={selectedUser.profileImage ? `${import.meta.env.VITE_API_BASE_URL}${selectedUser.profileImage}` : `https://ui-avatars.com/api/?name=${selectedUser.username}&background=0ea5e9&color=fff`} alt="Profile" className="h-24 w-24 rounded-full object-cover ring-2 ring-cyan-500"/></button><h2 className="mt-3 text-center text-lg font-bold">{selectedUser.username}</h2><p className="text-center text-sm text-slate-500">{selectedUser.role} · {selectedUser.department || "No department"}</p>
        <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs"><div className="rounded-xl bg-slate-100 p-3 dark:bg-cyan-900"><b>{mediaMessages.length}</b><br />Media</div><div className="rounded-xl bg-slate-100 p-3 dark:bg-cyan-900"><b>{fileMessages.length}</b><br />Files</div><div className="rounded-xl bg-slate-100 p-3 dark:bg-cyan-900"><b>{linkMessages.length}</b><br />Links</div></div>
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-cyan-900/60"><p><b>Email:</b> {selectedUser.email || "Not shared"}</p><p className="mt-1"><b>Phone:</b> {selectedUser.phone || "Not shared"}</p></div>
        <div className="mt-5 space-y-4 text-sm"><section><h3 className="font-bold">Media & voice notes</h3><div className="mt-2 grid grid-cols-3 gap-2">{mediaMessages.length ? mediaMessages.map((entry, index) => <button key={`${entry.message._id}-${index}`} type="button" onClick={() => handlePreview(entry.fileUrl)} className="overflow-hidden rounded-lg bg-slate-100 text-left dark:bg-cyan-900">{entry.fileType?.startsWith("image/") ? <img src={getAttachmentUrl(entry.fileUrl)} alt="Media" className="h-20 w-full object-cover" /> : <span className="block p-3 text-xs font-semibold">{entry.fileType?.startsWith("audio/") ? "Voice note" : "Video"}</span>}</button>) : <p className="text-slate-500">No media shared.</p>}</div></section><section><h3 className="font-bold">Documents</h3><div className="mt-2 space-y-1">{fileMessages.length ? fileMessages.map((entry, index) => <button key={`${entry.message._id}-${index}`} type="button" onClick={() => handlePreview(entry.fileUrl)} className="block w-full truncate rounded bg-slate-100 p-2 text-left dark:bg-cyan-900">{entry.fileName}</button>) : <p className="text-slate-500">No files shared.</p>}</div></section><section><h3 className="font-bold">Links</h3><div className="mt-2 space-y-2">{linkMessages.length ? linkMessages.map((message) => { const url = message.body.match(/https?:\/\/\S+/i)?.[0]; let host = "Link"; try { host = new URL(url).hostname; } catch {} return <a key={message._id} href={url} target="_blank" rel="noreferrer" className="block rounded-lg border border-cyan-100 bg-slate-100 p-3 text-cyan-700 dark:border-cyan-800 dark:bg-cyan-900 dark:text-cyan-200"><b className="block text-xs">{host}</b><span className="mt-1 block truncate text-xs">{message.body}</span></a>; }) : <p className="text-slate-500">No links shared.</p>}</div></section></div>
      </div></div>}
      {showStarredMessages && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setShowStarredMessages(false)}><div className="max-h-[75vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setShowStarredMessages(false)} className="float-right rounded p-2"><FaTimes /></button><h2 className="text-lg font-bold"><FaStar className="mr-2 inline text-amber-500" />Starred messages</h2><div className="mt-4 space-y-2">{starredConversation.length ? starredConversation.map((message) => <div key={message._id} className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-cyan-900">{message.body || message.fileName || "Attachment"}</div>) : <p className="text-sm text-slate-500">No starred messages in this chat.</p>}</div></div></div>}
      {forwardingMessage && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setForwardingMessage(null)}><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setForwardingMessage(null)} className="float-right rounded p-2"><FaTimes /></button><h2 className="text-lg font-bold"><FaShare className="mr-2 inline" />Forward message</h2><p className="mt-1 truncate text-sm text-slate-500 dark:text-cyan-200">{forwardingMessage.body || forwardingMessage.fileName || "Attachment"}</p><div className="mt-4 max-h-72 space-y-1 overflow-y-auto">{formattedUsers.filter((user) => !user.isSelf).map((user) => <button key={user._id} type="button" onClick={() => forwardMessage(user)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-cyan-900"><img src={user.profileImage ? `${import.meta.env.VITE_API_BASE_URL}${user.profileImage}` : `https://ui-avatars.com/api/?name=${user.username}&background=0ea5e9&color=fff`} alt="" className="h-8 w-8 rounded-full object-cover" /><span className="text-sm font-semibold">{user.username}</span></button>)}</div></div></div>}
      {showGroupCreator && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setShowGroupCreator(false)}><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setShowGroupCreator(false)} className="float-right rounded p-2"><FaTimes /></button><h2 className="text-lg font-bold"><FaUsers className="mr-2 inline" />Create group</h2><input value={groupDraft.name} onChange={(event) => setGroupDraft((draft) => ({ ...draft, name: event.target.value }))} placeholder="Group name" className="mt-4 w-full rounded-lg border p-2 text-sm text-slate-800" /><textarea value={groupDraft.description} onChange={(event) => setGroupDraft((draft) => ({ ...draft, description: event.target.value }))} placeholder="Description (optional)" className="mt-2 w-full rounded-lg border p-2 text-sm text-slate-800" /><p className="mt-3 text-xs font-bold">Members</p><div className="mt-1 max-h-48 space-y-1 overflow-y-auto">{users.filter((user) => !user.isSelf).map((user) => <label key={user._id} className="flex items-center gap-2 rounded p-2 text-sm hover:bg-slate-100 dark:hover:bg-cyan-900"><input type="checkbox" checked={groupDraft.memberIds.includes(user._id)} onChange={(event) => setGroupDraft((draft) => ({ ...draft, memberIds: event.target.checked ? [...draft.memberIds, user._id] : draft.memberIds.filter((id) => id !== user._id) }))} />{user.username}</label>)}</div><button type="button" onClick={createGroup} className="mt-4 w-full rounded-lg bg-cyan-600 px-4 py-2 text-sm font-bold text-white">Create group</button></div></div>}
      {showGroupDetails && selectedUser?.isGroup && (() => { const myMembership = selectedUser.members?.find((member) => String(getUserId(member.user)) === String(currentUserId)); const canManageMembers = ["owner", "admin"].includes(myMembership?.role); const isOwner = myMembership?.role === "owner"; const memberIds = new Set((selectedUser.members || []).map((member) => String(getUserId(member.user)))); const candidates = users.filter((user) => !user.isSelf && !memberIds.has(String(user._id)) && user.username.toLowerCase().includes(groupMemberSearch.toLowerCase())); return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4" onClick={() => setShowGroupDetails(false)}><div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-cyan-950" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setShowGroupDetails(false)} className="float-right rounded p-2"><FaTimes /></button><div className="flex items-center gap-3"><button type="button" onClick={() => setFullProfileImage(selectedUser.image ? `${import.meta.env.VITE_API_BASE_URL}${selectedUser.image}` : "")} className="relative"><span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-cyan-700 text-white">{selectedUser.image ? <img src={`${import.meta.env.VITE_API_BASE_URL}${selectedUser.image}`} alt="Group" className="h-full w-full object-cover" /> : <FaUsers />}</span></button><div><h2 className="text-lg font-bold">{selectedUser.name}</h2><p className="text-xs text-slate-500">Your role: <b>{myMembership?.role || "member"}</b> · {selectedUser.members?.length || 0} members</p></div></div>{canManageMembers && <><input ref={groupImageInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => { uploadGroupImage(event.target.files?.[0]); event.target.value = ""; }} /><button type="button" onClick={() => groupImageInputRef.current?.click()} className="mt-2 rounded border px-3 py-1 text-xs">Change group photo</button></>}<div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-cyan-900"><label className="block text-xs font-bold">Disappearing messages</label><select disabled={!canManageMembers} value={selectedUser.disappearingDuration || "off"} onChange={(event) => updateGroup({ disappearingDuration: event.target.value })} className="mt-1 rounded border bg-white p-2 text-sm text-slate-800 disabled:opacity-60"><option value="off">Off</option><option value="24h">24 hours</option><option value="7d">7 days</option></select>{!canManageMembers && <p className="mt-1 text-[10px] text-slate-500">Only owners and admins can change this.</p>}</div><h3 className="mt-5 text-sm font-bold">Members</h3><div className="mt-2 space-y-2">{selectedUser.members?.map((member) => { const person = member.user || {}; const memberId = String(getUserId(member.user)); const canEditThisMember = canManageMembers && member.role !== "owner" && (isOwner || member.role !== "admin"); return <div key={memberId} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2 dark:border-cyan-800"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-700 text-xs text-white">{person.username?.slice(0, 2).toUpperCase() || "?"}</span><div className="min-w-0 flex-1"><b className="block truncate text-sm">{person.username || memberId}</b><small className="capitalize text-slate-500">{member.role}</small></div>{canEditThisMember && <><button type="button" onClick={() => manageGroupMember(memberId, { role: member.role === "admin" ? "member" : "admin" })} className="rounded border px-2 py-1 text-[10px]">{member.role === "admin" ? "Demote" : "Admin"}</button><button type="button" onClick={() => manageGroupMember(memberId, { action: "remove" })} className="rounded border border-rose-200 px-2 py-1 text-[10px] text-rose-600">Remove</button></>}</div>; })}</div>{canManageMembers && <><h3 className="mt-5 text-sm font-bold">Add members</h3><input value={groupMemberSearch} onChange={(event) => setGroupMemberSearch(event.target.value)} placeholder="Search users by name" className="mt-2 w-full rounded-lg border p-2 text-sm text-slate-800" />{groupMemberSearch && <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">{candidates.length ? candidates.map((user) => <button key={user._id} type="button" onClick={() => addGroupMember(user._id)} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-cyan-900"><span>{user.username}</span><b className="text-cyan-600">Add</b></button>) : <p className="p-2 text-xs text-slate-500">No matching users.</p>}</div>}</>}</div></div>; })()}
      {fullProfileImage && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setFullProfileImage("")}><img src={fullProfileImage} alt="Full profile" className="max-h-[90vh] max-w-full rounded-2xl object-contain shadow-2xl" /></div>}
    </div>
  );
};

export default Messages;
