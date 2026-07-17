import React, { useState, useEffect } from "react";
import {
  Brain,
  MessageSquare,
  FileText,
  CheckSquare,
  Settings as SettingsIcon,
  LogOut,
  Cpu,
  Activity,
  ShieldAlert,
  Database,
  Lock,
} from "lucide-react";

interface User {
  id: string;
  username: string;
}

interface HardwareProfile {
  totalMemoryGB: number;
  gpuName: string;
  vramGB: number;
  tier: string;
  recommendedModel: string;
}

function renderMarkdown(content: string) {
  if (!content) return "";
  const lines = content.split("\n");
  return lines.map((line, index) => {
    if (line.startsWith("### ")) {
      return (
        <h4
          key={index}
          style={{ fontSize: "1.125rem", fontWeight: "bold", margin: "8px 0" }}
        >
          {renderInline(line.substring(4))}
        </h4>
      );
    }
    if (line.startsWith("## ")) {
      return (
        <h3
          key={index}
          style={{ fontSize: "1.25rem", fontWeight: "bold", margin: "10px 0" }}
        >
          {renderInline(line.substring(3))}
        </h3>
      );
    }
    if (line.startsWith("# ")) {
      return (
        <h2
          key={index}
          style={{ fontSize: "1.5rem", fontWeight: "bold", margin: "12px 0" }}
        >
          {renderInline(line.substring(2))}
        </h2>
      );
    }
    const bulletMatch = line.match(/^(\d+\.\s+|\*\s+|-+)(\s*)(.*)/);
    if (bulletMatch) {
      const prefix = bulletMatch[1];
      const rest = bulletMatch[3];
      const isOrdered = /^\d+/.test(prefix);
      if (isOrdered) {
        return (
          <div key={index} style={{ marginLeft: "16px", margin: "4px 0" }}>
            <span style={{ fontWeight: "bold", marginRight: "4px" }}>
              {prefix}
            </span>
            {renderInline(rest)}
          </div>
        );
      } else {
        return (
          <div key={index} style={{ marginLeft: "16px", margin: "4px 0" }}>
            <span style={{ marginRight: "8px" }}>•</span>
            {renderInline(rest)}
          </div>
        );
      }
    }
    return (
      <p key={index} style={{ margin: "4px 0", minHeight: "1em" }}>
        {renderInline(line)}
      </p>
    );
  });
}

function renderInline(text: string) {
  const parts = [];
  let remaining = text;
  let keyIdx = 0;
  while (remaining) {
    const boldIndex = remaining.indexOf("**");
    const codeIndex = remaining.indexOf("`");
    if (boldIndex === -1 && codeIndex === -1) {
      parts.push(remaining);
      break;
    }
    if (boldIndex !== -1 && (codeIndex === -1 || boldIndex < codeIndex)) {
      if (boldIndex > 0) {
        parts.push(remaining.substring(0, boldIndex));
      }
      const endBoldIndex = remaining.indexOf("**", boldIndex + 2);
      if (endBoldIndex !== -1) {
        parts.push(
          <strong key={keyIdx++} style={{ fontWeight: "bold" }}>
            {remaining.substring(boldIndex + 2, endBoldIndex)}
          </strong>,
        );
        remaining = remaining.substring(endBoldIndex + 2);
      } else {
        parts.push(remaining.substring(boldIndex));
        break;
      }
    } else {
      if (codeIndex > 0) {
        parts.push(remaining.substring(0, codeIndex));
      }
      const endCodeIndex = remaining.indexOf("`", codeIndex + 1);
      if (endCodeIndex !== -1) {
        parts.push(
          <code
            key={keyIdx++}
            style={{
              backgroundColor: "rgba(255,255,255,0.12)",
              padding: "2px 4px",
              borderRadius: "4px",
              fontFamily: "monospace",
            }}
          >
            {remaining.substring(codeIndex + 1, endCodeIndex)}
          </code>,
        );
        remaining = remaining.substring(endCodeIndex + 1);
      } else {
        parts.push(remaining.substring(codeIndex));
        break;
      }
    }
  }
  return parts.length > 0 ? parts : text;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState<string | null>(
    localStorage.getItem("token"),
  );
  const [user, setUser] = useState<User | null>(null);
  const [authView, setAuthView] = useState<"login" | "register">("login");
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "chat" | "memory" | "notes" | "tasks" | "settings"
  >("dashboard");

  // Form fields
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // System Stats
  const [health, setHealth] = useState<"Checking..." | "Online" | "Offline">(
    "Checking...",
  );
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);

  // Chat module interfaces & states
  interface ChatConvo {
    id: string;
    title: string;
    createdAt: string;
  }
  interface ChatMsg {
    id?: string;
    role: "user" | "assistant" | "system" | "tool";
    content: string;
  }

  const [conversations, setConversations] = useState<ChatConvo[]>([]);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);

  // Memory module interfaces & states
  interface UserMemory {
    id: string;
    content: string;
    type: "episodic" | "preference" | "semantic";
    status: "proposed" | "active";
  }
  const [memories, setMemories] = useState<UserMemory[]>([]);
  const [memorySearch, setMemorySearch] = useState("");
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryContent, setEditingMemoryContent] = useState("");

  // Validate session on boot
  useEffect(() => {
    if (token) {
      checkSession(token);
    } else {
      setHealth("Checking...");
      fetchHealth();
    }
  }, [token]);

  // Load hardware profiles when logged in
  useEffect(() => {
    if (isAuthenticated) {
      fetchHardware();
      fetchHealth();
    }
  }, [isAuthenticated]);

  const fetchHealth = async () => {
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        setHealth("Online");
      } else {
        setHealth("Offline");
      }
    } catch {
      setHealth("Offline");
    }
  };

  const fetchHardware = async () => {
    try {
      const res = await fetch("/api/system/hardware", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setHardware(payload.data);
      }
    } catch (e) {
      console.error("Failed to fetch hardware details", e);
    }
  };

  const checkSession = async (sessionToken: string) => {
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setUser(payload.data.user);
        setIsAuthenticated(true);
      } else {
        handleLogout();
      }
    } catch {
      handleLogout();
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const payload = await res.json();
      if (res.ok) {
        const newToken = payload.data.token;
        localStorage.setItem("token", newToken);
        setToken(newToken);
        setUser(payload.data.user);
        setIsAuthenticated(true);
        setUsername("");
        setPassword("");
      } else {
        setError(payload.error?.message || "Login failed");
      }
    } catch {
      setError("Connection to backend failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const payload = await res.json();
      if (res.ok) {
        setAuthView("login");
        setError("Registration successful! Please login.");
        setUsername("");
        setPassword("");
      } else {
        setError(payload.error?.message || "Registration failed");
      }
    } catch {
      setError("Connection to backend failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (e) {
        console.error("Logout request failed");
      }
    }
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    setHardware(null);
  };

  const fetchConversations = async () => {
    try {
      const res = await fetch("/api/conversations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setConversations(payload.data);
      }
    } catch (e) {
      console.error("Failed to fetch conversations", e);
    }
  };

  const selectConversation = async (convoId: string) => {
    setActiveConvoId(convoId);
    setMessages([]);
    try {
      const res = await fetch(`/api/conversations/${convoId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setMessages(payload.data);
      }
    } catch (e) {
      console.error("Failed to fetch messages", e);
    }
  };

  const handleCreateConversation = async () => {
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: `Chat ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        const newConvo = payload.data;
        setConversations((prev) => [newConvo, ...prev]);
        selectConversation(newConvo.id);
      }
    } catch (e) {
      console.error("Failed to create conversation", e);
    }
  };

  const handleDeleteConversation = async (
    convoId: string,
    e: React.MouseEvent,
  ) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/conversations/${convoId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== convoId));
        if (activeConvoId === convoId) {
          setActiveConvoId(null);
          setMessages([]);
        }
      }
    } catch (e) {
      console.error("Failed to delete conversation", e);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeConvoId || isStreaming) return;

    const userText = newMessage;
    setNewMessage("");

    const userMsgObj: ChatMsg = { role: "user", content: userText };
    setMessages((prev) => [...prev, userMsgObj]);
    setIsStreaming(true);

    const assistantMsgObj: ChatMsg = { role: "assistant", content: "" };
    setMessages((prev) => [...prev, assistantMsgObj]);

    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(
        `${wsProtocol}//${window.location.host}/api/conversations/${activeConvoId}/stream?token=${encodeURIComponent(token || "")}`,
      );

      socket.onopen = () => {
        socket.send(JSON.stringify({ type: "message", content: userText }));
      };

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "chunk" && data.content) {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIndex = updated.length - 1;
            if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
              updated[lastIndex] = {
                ...updated[lastIndex],
                content: updated[lastIndex].content + data.content,
              };
            }
            return updated;
          });
        } else if (data.type === "done") {
          socket.close();
        } else if (data.type === "error") {
          console.error("WebSocket chunk generation error:", data.message);
          socket.close();
        }
      };

      socket.onclose = () => {
        setIsStreaming(false);
      };

      socket.onerror = () => {
        setIsStreaming(false);
      };
    } catch (err) {
      console.error("WebSocket setup failed", err);
      setIsStreaming(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === "chat") {
      fetchConversations();
    }
  }, [isAuthenticated, activeTab]);

  const fetchMemories = async () => {
    try {
      const res = await fetch("/api/memories", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setMemories(payload.data);
      }
    } catch (e) {
      console.error("Failed to fetch memories", e);
    }
  };

  const handleConfirmMemory = async (memoryId: string) => {
    try {
      const res = await fetch(`/api/memories/${memoryId}/confirm`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        fetchMemories();
      }
    } catch (e) {
      console.error("Failed to confirm memory", e);
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    try {
      const res = await fetch(`/api/memories/${memoryId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== memoryId));
      }
    } catch (e) {
      console.error("Failed to delete memory", e);
    }
  };

  const handleUpdateMemory = async (memoryId: string, content: string) => {
    try {
      const res = await fetch(`/api/memories/${memoryId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        setEditingMemoryId(null);
        fetchMemories();
      }
    } catch (e) {
      console.error("Failed to update memory", e);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === "memory") {
      fetchMemories();
    }
  }, [isAuthenticated, activeTab]);

  if (!isAuthenticated) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-header">
            <div className="auth-logo">🧠</div>
            <h1 className="auth-title">Nova Assistant</h1>
            <p className="auth-subtitle">
              Your local privacy-first second brain
            </p>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={authView === "login" ? handleLogin : handleRegister}>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input
                type="text"
                className="form-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <button type="submit" className="btn-primary" disabled={isLoading}>
              {isLoading
                ? "Processing..."
                : authView === "login"
                  ? "Sign In"
                  : "Sign Up"}
            </button>
          </form>

          <div className="auth-footer-text">
            {authView === "login" ? (
              <>
                New to Nova?{" "}
                <span
                  className="auth-link"
                  onClick={() => {
                    setAuthView("register");
                    setError(null);
                  }}
                >
                  Create an account
                </span>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <span
                  className="auth-link"
                  onClick={() => {
                    setAuthView("login");
                    setError(null);
                  }}
                >
                  Sign In
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <nav className="sidebar">
        <div className="sidebar-header">
          <span className="logo-icon">🧠</span>
          <span className="logo-text">Nova</span>
        </div>

        <ul className="sidebar-menu">
          <li
            className={`menu-item ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveTab("dashboard")}
          >
            <Activity size={18} />
            <span>Dashboard</span>
          </li>
          <li
            className={`menu-item ${activeTab === "chat" ? "active" : ""}`}
            onClick={() => setActiveTab("chat")}
          >
            <MessageSquare size={18} />
            <span>Chat</span>
          </li>
          <li
            className={`menu-item ${activeTab === "memory" ? "active" : ""}`}
            onClick={() => setActiveTab("memory")}
          >
            <Brain size={18} />
            <span>Memory Bank</span>
          </li>
          <li
            className={`menu-item ${activeTab === "notes" ? "active" : ""}`}
            onClick={() => setActiveTab("notes")}
          >
            <FileText size={18} />
            <span>Notes</span>
          </li>
          <li
            className={`menu-item ${activeTab === "tasks" ? "active" : ""}`}
            onClick={() => setActiveTab("tasks")}
          >
            <CheckSquare size={18} />
            <span>Tasks</span>
          </li>
          <li
            className={`menu-item ${activeTab === "settings" ? "active" : ""}`}
            onClick={() => setActiveTab("settings")}
          >
            <SettingsIcon size={18} />
            <span>Settings</span>
          </li>
        </ul>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">
              {user?.username.substring(0, 2).toUpperCase()}
            </div>
            <span className="user-name">{user?.username}</span>
          </div>
          <button
            className="btn-logout"
            onClick={handleLogout}
            title="Sign Out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="main-content">
        <header className="main-header">
          <h2 className="header-title">
            {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
          </h2>
          <div className="status-indicator">
            <div className="status-dot"></div>
            <span>Local Node: {health}</span>
          </div>
        </header>

        <div className={activeTab === "chat" ? "" : "dashboard-view"}>
          {activeTab === "dashboard" && (
            <div>
              <div style={{ marginBottom: "24px" }}>
                <h3 style={{ fontSize: "1.5rem", marginBottom: "8px" }}>
                  Welcome back, {user?.username}
                </h3>
                <p style={{ color: "var(--text-secondary)" }}>
                  Nova is active and ready to assist you offline.
                </p>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-header">
                    <span className="stat-label">System Health</span>
                    <Activity className="stat-icon" size={20} />
                  </div>
                  <div
                    className="stat-value"
                    style={{
                      color:
                        health === "Online"
                          ? "var(--success-color)"
                          : "var(--error-color)",
                    }}
                  >
                    {health}
                  </div>
                  <span className="stat-desc">
                    Local server connection status
                  </span>
                </div>

                <div className="stat-card">
                  <div className="stat-header">
                    <span className="stat-label">Hardware Tier</span>
                    <Cpu className="stat-icon" size={20} />
                  </div>
                  <div className="stat-value">
                    {hardware ? hardware.tier : "Detecting..."}
                  </div>
                  <span className="stat-desc">
                    {hardware
                      ? `RAM: ${hardware.totalMemoryGB}GB | GPU: ${hardware.gpuName}`
                      : "Retrieving hardware metrics"}
                  </span>
                </div>

                <div className="stat-card">
                  <div className="stat-header">
                    <span className="stat-label">Recommended Model</span>
                    <Database className="stat-icon" size={20} />
                  </div>
                  <div
                    className="stat-value"
                    style={{ fontSize: "1.5rem", marginTop: "6px" }}
                  >
                    {hardware ? hardware.recommendedModel : "Configuring..."}
                  </div>
                  <span className="stat-desc">
                    Optimal LLM footprint for this machine
                  </span>
                </div>
              </div>

              <div
                style={{
                  background: "rgba(18, 18, 23, 0.4)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "12px",
                  padding: "24px",
                  marginTop: "24px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "16px",
                  }}
                >
                  <Lock size={18} style={{ color: "var(--success-color)" }} />
                  <h4 style={{ fontSize: "1.1rem" }}>
                    Offline & Privacy Secured
                  </h4>
                </div>
                <p
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: "0.9375rem",
                    lineHeight: "1.6",
                  }}
                >
                  Nova operates entirely on your physical machine. Under our
                  Zero Egress Policy, all database entries, semantic memories,
                  tasks, and document indices are stored inside local encrypted
                  volumes. No network connections are initiated to external
                  cloud servers.
                </p>
              </div>
            </div>
          )}

          {activeTab === "chat" && (
            <div className="chat-layout">
              {/* Sidebar Threads */}
              <div className="chat-threads-sidebar">
                <div className="new-chat-btn-container">
                  <button
                    className="btn-new-chat"
                    onClick={handleCreateConversation}
                  >
                    <span>+ New Chat</span>
                  </button>
                </div>
                <ul className="threads-list">
                  {conversations.map((convo) => (
                    <li
                      key={convo.id}
                      className={`thread-item ${activeConvoId === convo.id ? "active" : ""}`}
                      onClick={() => selectConversation(convo.id)}
                    >
                      <span className="thread-item-title">{convo.title}</span>
                      <button
                        className="btn-delete-thread"
                        onClick={(e) => handleDeleteConversation(convo.id, e)}
                        title="Delete Thread"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Chat Main Window */}
              <div className="chat-main-window">
                {activeConvoId ? (
                  <>
                    <div className="chat-messages">
                      {messages.map((msg, index) => (
                        <div key={index} className={`message-row ${msg.role}`}>
                          <div className="message-bubble">
                            {msg.content
                              ? renderMarkdown(msg.content)
                              : isStreaming && index === messages.length - 1
                                ? "Thinking..."
                                : ""}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="chat-input-wrapper">
                      <form
                        className="chat-input-form"
                        onSubmit={handleSendMessage}
                      >
                        <textarea
                          className="chat-input-textarea"
                          placeholder="Ask Nova anything..."
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSendMessage(e);
                            }
                          }}
                          rows={1}
                        />
                        <button
                          type="submit"
                          className="btn-send-message"
                          disabled={!newMessage.trim() || isStreaming}
                        >
                          ➔
                        </button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="empty-chat-state">
                    <Brain size={48} style={{ opacity: 0.3 }} />
                    <p>
                      Select an existing thread or start a new conversation.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "memory" && (
            <div className="dashboard-view">
              <div className="memory-layout">
                <div className="memory-header">
                  <h3 style={{ fontSize: "1.5rem", marginBottom: "8px" }}>
                    Memory Bank
                  </h3>
                  <p style={{ color: "var(--text-secondary)" }}>
                    Manage facts and rules Nova has learned about you. Proposed
                    memories are suggested by the assistant during chats and
                    must be approved to become active.
                  </p>
                </div>

                <div className="memory-sections-grid">
                  {/* Proposed Memories Panel */}
                  <div className="memory-card-panel">
                    <div className="memory-panel-title-bar">
                      <h4
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <Brain
                          size={18}
                          style={{ color: "var(--warning-color)" }}
                        />
                        Proposed Suggestions (
                        {memories.filter((m) => m.status === "proposed").length}
                        )
                      </h4>
                    </div>

                    <div className="memory-panel-list">
                      {memories.filter((m) => m.status === "proposed").length >
                      0 ? (
                        memories
                          .filter((m) => m.status === "proposed")
                          .map((m) => (
                            <div key={m.id} className="memory-item-card">
                              <p className="memory-item-text">{m.content}</p>
                              <div className="memory-item-meta">
                                <span className={`memory-type-badge ${m.type}`}>
                                  {m.type}
                                </span>
                                <div className="memory-actions">
                                  <button
                                    className="btn-memory-action approve"
                                    onClick={() => handleConfirmMemory(m.id)}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    className="btn-memory-action delete"
                                    onClick={() => handleDeleteMemory(m.id)}
                                  >
                                    Dismiss
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            height: "100%",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--text-muted)",
                            fontSize: "0.9375rem",
                          }}
                        >
                          No pending suggestions.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Active Memories Panel */}
                  <div className="memory-card-panel">
                    <div
                      className="memory-panel-title-bar"
                      style={{ gap: "16px" }}
                    >
                      <h4
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          minWidth: "160px",
                        }}
                      >
                        <Database
                          size={18}
                          style={{ color: "var(--success-color)" }}
                        />
                        Active memories (
                        {memories.filter((m) => m.status === "active").length})
                      </h4>
                      <input
                        type="text"
                        className="memory-search-input"
                        placeholder="Search saved facts..."
                        value={memorySearch}
                        onChange={(e) => setMemorySearch(e.target.value)}
                      />
                    </div>

                    <div className="memory-panel-list">
                      {memories.filter((m) => m.status === "active").length >
                      0 ? (
                        memories
                          .filter(
                            (m) =>
                              m.status === "active" &&
                              m.content
                                .toLowerCase()
                                .includes(memorySearch.toLowerCase()),
                          )
                          .map((m) => (
                            <div key={m.id} className="memory-item-card">
                              {editingMemoryId === m.id ? (
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "10px",
                                    width: "100%",
                                  }}
                                >
                                  <textarea
                                    className="form-input"
                                    style={{
                                      resize: "none",
                                      fontFamily: "var(--font-sans)",
                                      minHeight: "60px",
                                    }}
                                    value={editingMemoryContent}
                                    onChange={(e) =>
                                      setEditingMemoryContent(e.target.value)
                                    }
                                  />
                                  <div
                                    style={{
                                      display: "flex",
                                      gap: "8px",
                                      justifyContent: "flex-end",
                                    }}
                                  >
                                    <button
                                      className="btn-memory-action approve"
                                      onClick={() =>
                                        handleUpdateMemory(
                                          m.id,
                                          editingMemoryContent,
                                        )
                                      }
                                    >
                                      Save
                                    </button>
                                    <button
                                      className="btn-memory-action edit"
                                      onClick={() => setEditingMemoryId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <p className="memory-item-text">
                                    {m.content}
                                  </p>
                                  <div className="memory-item-meta">
                                    <span
                                      className={`memory-type-badge ${m.type}`}
                                    >
                                      {m.type}
                                    </span>
                                    <div className="memory-actions">
                                      <button
                                        className="btn-memory-action edit"
                                        onClick={() => {
                                          setEditingMemoryId(m.id);
                                          setEditingMemoryContent(m.content);
                                        }}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        className="btn-memory-action delete"
                                        onClick={() => handleDeleteMemory(m.id)}
                                      >
                                        Forget
                                      </button>
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          ))
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            height: "100%",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--text-muted)",
                            fontSize: "0.9375rem",
                          }}
                        >
                          No active memories indexed.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab !== "dashboard" &&
            activeTab !== "chat" &&
            activeTab !== "memory" && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "80%",
                  color: "var(--text-muted)",
                }}
              >
                <ShieldAlert size={48} style={{ marginBottom: "16px" }} />
                <h3 style={{ color: "var(--text-secondary)" }}>
                  Under Construction
                </h3>
                <p style={{ marginTop: "8px" }}>
                  This module will be activated in a subsequent milestone
                  release.
                </p>
              </div>
            )}
        </div>
      </main>
    </div>
  );
}
