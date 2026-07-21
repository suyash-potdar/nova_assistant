import { useState, useEffect } from "react";
import {
  Zap,
  FolderPlus,
  Trash2,
  CheckCircle,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Terminal,
} from "lucide-react";

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: string;
  actionType: string;
  lastRunAt?: string;
}

export interface WatchedFolder {
  id: string;
  path: string;
  enabled: boolean;
  autoIndex: boolean;
}

export interface ExecutionLog {
  id: string;
  trigger: string;
  action: string;
  status: "success" | "failure";
  details: string;
  timestamp: string;
}

interface AutomationManagerProps {
  token: string | null;
}

export function AutomationManager({ token }: AutomationManagerProps) {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [watchers, setWatchers] = useState<WatchedFolder[]>([]);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [newFolderPath, setNewFolderPath] = useState("");
  const [newRuleName, setNewRuleName] = useState("");
  const [newRuleTrigger, setNewRuleTrigger] = useState("file_created");
  const [newRuleAction, setNewRuleAction] = useState("auto_index_document");

  const fetchData = async () => {
    try {
      const [rulesRes, watchersRes, logsRes] = await Promise.all([
        fetch("/api/automation/rules", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/automation/watchers", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/automation/logs", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (rulesRes.ok) setRules((await rulesRes.json()).data || []);
      if (watchersRes.ok) setWatchers((await watchersRes.json()).data || []);
      if (logsRes.ok) setLogs((await logsRes.json()).data || []);
    } catch (e) {
      console.error("Failed to load automation data", e);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleAddFolder = async () => {
    if (!newFolderPath.trim()) return;
    try {
      const res = await fetch("/api/automation/watchers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path: newFolderPath.trim() }),
      });
      if (res.ok) {
        setNewFolderPath("");
        fetchData();
      }
    } catch (e) {
      console.error("Failed to add watched folder", e);
    }
  };

  const handleRemoveFolder = async (id: string) => {
    try {
      await fetch(`/api/automation/watchers/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
    } catch (e) {
      console.error("Failed to remove watcher", e);
    }
  };

  const handleCreateRule = async () => {
    if (!newRuleName.trim()) return;
    try {
      const res = await fetch("/api/automation/rules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newRuleName.trim(),
          triggerType: newRuleTrigger,
          actionType: newRuleAction,
        }),
      });
      if (res.ok) {
        setNewRuleName("");
        fetchData();
      }
    } catch (e) {
      console.error("Failed to create rule", e);
    }
  };

  const handleToggleRule = async (id: string, currentEnabled: boolean) => {
    try {
      await fetch(`/api/automation/rules/${id}/toggle`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      fetchData();
    } catch (e) {
      console.error("Failed to toggle rule", e);
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await fetch(`/api/automation/rules/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
    } catch (e) {
      console.error("Failed to delete rule", e);
    }
  };

  return (
    <div className="graph-workspace-container" style={{ gap: "20px" }}>
      {/* Header Bar */}
      <div className="graph-header-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Zap size={24} style={{ color: "#eab308" }} />
          <div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              Offline Automation Platform
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Configure background directory watchers, autonomous trigger-action
              workflows, and log streams.
            </p>
          </div>
        </div>
      </div>

      <div
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}
      >
        {/* Watched Directory Panel */}
        <div className="activity-timeline-card">
          <h3
            style={{
              fontSize: "1.1rem",
              fontWeight: 600,
              marginBottom: "12px",
            }}
          >
            📁 Watched Local Directories
          </h3>

          <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
            <input
              type="text"
              className="cmd-input"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid var(--border-color)",
                borderRadius: "8px",
                padding: "6px 12px",
                flex: 1,
              }}
              placeholder="e.g. C:\Users\Docs or ./watch_dir"
              value={newFolderPath}
              onChange={(e) => setNewFolderPath(e.target.value)}
            />
            <button className="btn-memory-action" onClick={handleAddFolder}>
              <FolderPlus size={14} />
              <span>Add Watcher</span>
            </button>
          </div>

          <div className="activity-items">
            {watchers.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
                No watched directories configured.
              </p>
            ) : (
              watchers.map((w) => (
                <div
                  key={w.id}
                  className="activity-item-row"
                  style={{ justifyContent: "space-between" }}
                >
                  <div>
                    <strong style={{ fontSize: "0.9rem" }}>{w.path}</strong>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      Auto Vector Indexing Enabled
                    </p>
                  </div>
                  <button
                    className="btn-memory-action btn-delete-memory"
                    onClick={() => handleRemoveFolder(w.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Automation Rules Panel */}
        <div className="activity-timeline-card">
          <h3
            style={{
              fontSize: "1.1rem",
              fontWeight: 600,
              marginBottom: "12px",
            }}
          >
            ⚡ Trigger-Action Rules
          </h3>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            <input
              type="text"
              className="cmd-input"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid var(--border-color)",
                borderRadius: "8px",
                padding: "6px 12px",
              }}
              placeholder="Rule Name (e.g. Auto-summarize new PDFs)"
              value={newRuleName}
              onChange={(e) => setNewRuleName(e.target.value)}
            />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px",
              }}
            >
              <select
                className="cmd-input"
                style={{ background: "rgba(255,255,255,0.05)", padding: "6px" }}
                value={newRuleTrigger}
                onChange={(e) => setNewRuleTrigger(e.target.value)}
              >
                <option value="file_created">Trigger: File Created</option>
                <option value="note_created">Trigger: Note Created</option>
                <option value="task_completed">Trigger: Task Completed</option>
              </select>
              <select
                className="cmd-input"
                style={{ background: "rgba(255,255,255,0.05)", padding: "6px" }}
                value={newRuleAction}
                onChange={(e) => setNewRuleAction(e.target.value)}
              >
                <option value="auto_index_document">
                  Action: Auto Vector Index
                </option>
                <option value="create_summary_note">
                  Action: Create Summary Note
                </option>
                <option value="extract_knowledge_graph">
                  Action: Extract Knowledge Graph
                </option>
              </select>
            </div>
            <button
              className="btn-memory-action"
              style={{ alignSelf: "flex-end" }}
              onClick={handleCreateRule}
            >
              Add Rule
            </button>
          </div>

          <div className="activity-items">
            {rules.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
                No automation rules defined.
              </p>
            ) : (
              rules.map((r) => (
                <div
                  key={r.id}
                  className="activity-item-row"
                  style={{ justifyContent: "space-between" }}
                >
                  <div>
                    <strong style={{ fontSize: "0.9rem" }}>{r.name}</strong>
                    <p
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      {r.triggerType} ➜ {r.actionType}
                    </p>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      alignItems: "center",
                    }}
                  >
                    <button
                      className="btn-memory-action"
                      style={{ border: "none" }}
                      onClick={() => handleToggleRule(r.id, r.enabled)}
                    >
                      {r.enabled ? (
                        <ToggleRight
                          size={20}
                          style={{ color: "var(--success-color)" }}
                        />
                      ) : (
                        <ToggleLeft
                          size={20}
                          style={{ color: "var(--text-muted)" }}
                        />
                      )}
                    </button>
                    <button
                      className="btn-memory-action btn-delete-memory"
                      onClick={() => handleDeleteRule(r.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Execution Log Stream */}
      <div className="activity-timeline-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "12px",
          }}
        >
          <Terminal size={18} style={{ color: "var(--accent-color)" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>
            Live Execution Stream
          </h3>
        </div>

        <div className="activity-items">
          {logs.length === 0 ? (
            <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
              No automation logs executed yet.
            </p>
          ) : (
            logs.slice(0, 15).map((log) => (
              <div
                key={log.id}
                className="activity-item-row"
                style={{ justifyContent: "space-between" }}
              >
                <div
                  style={{ display: "flex", gap: "8px", alignItems: "center" }}
                >
                  {log.status === "success" ? (
                    <CheckCircle
                      size={16}
                      style={{ color: "var(--success-color)" }}
                    />
                  ) : (
                    <AlertCircle
                      size={16}
                      style={{ color: "var(--error-color)" }}
                    />
                  )}
                  <div>
                    <strong style={{ fontSize: "0.85rem" }}>
                      {log.trigger}
                    </strong>
                    <p
                      style={{
                        fontSize: "0.8rem",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {log.details}
                    </p>
                  </div>
                </div>
                <span className="activity-item-time">
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
