import { useState, useEffect } from "react";
import { Play, Layers, CheckSquare, FileText, FolderGit2 } from "lucide-react";

export interface ContextRestorationPacket {
  latestSnapshot: any;
  activeProjectName: string;
  recentOpenFiles: string[];
  pendingTasks: Array<{ id: string; title: string }>;
  recentNotes: Array<{ id: string; title: string }>;
  restorationPrompt: string;
}

interface ProjectContextCardProps {
  token: string | null;
  onSelectProjectPrompt?: (prompt: string) => void;
}

export function ProjectContextCard({
  token,
  onSelectProjectPrompt,
}: ProjectContextCardProps) {
  const [contextPacket, setContextPacket] =
    useState<ContextRestorationPacket | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchContext = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/workspace/restore", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setContextPacket(payload.data);
      }
    } catch (e) {
      console.error("Failed to restore workspace context", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContext();
  }, [token]);

  if (loading) {
    return (
      <div className="activity-timeline-card">
        <p>Loading workspace context...</p>
      </div>
    );
  }

  if (!contextPacket) return null;

  return (
    <div
      className="activity-timeline-card"
      style={{ borderColor: "rgba(168, 85, 247, 0.3)" }}
    >
      <div className="activity-timeline-header">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <FolderGit2 size={18} style={{ color: "#a855f7" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>
            Active Project Context
          </h3>
        </div>
        <button
          className="btn-memory-action"
          style={{ background: "var(--accent-color)", color: "#fff" }}
          onClick={() =>
            onSelectProjectPrompt?.(contextPacket.restorationPrompt)
          }
        >
          <Play size={14} style={{ fill: "currentColor" }} />
          <span>Resume Session</span>
        </button>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          marginTop: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Layers size={16} style={{ color: "var(--text-muted)" }} />
          <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
            {contextPacket.activeProjectName}
          </span>
        </div>

        {contextPacket.recentOpenFiles.length > 0 && (
          <div>
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--text-muted)",
                textTransform: "uppercase",
              }}
            >
              Active Files
            </span>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "6px",
                marginTop: "4px",
              }}
            >
              {contextPacket.recentOpenFiles.map((file, idx) => (
                <span
                  key={idx}
                  className="memory-type-badge"
                  style={{ background: "rgba(255,255,255,0.06)" }}
                >
                  {file}
                </span>
              ))}
            </div>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
            marginTop: "4px",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "0.8rem",
                color: "var(--text-muted)",
              }}
            >
              <CheckSquare size={12} />
              <span>Pending Tasks ({contextPacket.pendingTasks.length})</span>
            </div>
            <ul
              style={{
                paddingLeft: "16px",
                marginTop: "4px",
                fontSize: "0.85rem",
              }}
            >
              {contextPacket.pendingTasks.slice(0, 3).map((t) => (
                <li key={t.id}>{t.title}</li>
              ))}
            </ul>
          </div>

          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "0.8rem",
                color: "var(--text-muted)",
              }}
            >
              <FileText size={12} />
              <span>Recent Notes ({contextPacket.recentNotes.length})</span>
            </div>
            <ul
              style={{
                paddingLeft: "16px",
                marginTop: "4px",
                fontSize: "0.85rem",
              }}
            >
              {contextPacket.recentNotes.slice(0, 3).map((n) => (
                <li key={n.id}>{n.title}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
