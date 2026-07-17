import { useState } from "react";

export interface Memory {
  id: string;
  userId: string;
  type: "episodic" | "preference" | "semantic";
  content: string;
  status: "proposed" | "active" | "archived" | "contradiction";
  importance: number;
  confidence: number;
  frequency: number;
  recency: string;
  source: string;
  verificationStatus: "unverified" | "verified" | "refuted";
  semanticLinks: {
    targetMemoryId: string;
    relationType: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

interface MemoryTimelineProps {
  memories: Memory[];
  onConfirm: (id: string) => void;
  onDelete: (id: string) => void;
  onResolveClick: (memory: Memory) => void;
}

export function MemoryTimeline({
  memories,
  onConfirm,
  onDelete,
  onResolveClick,
}: MemoryTimelineProps) {
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [search, setSearch] = useState("");

  const filtered = memories.filter((m) => {
    if (filterType !== "all" && m.type !== filterType) return false;
    if (filterStatus !== "all" && m.status !== filterStatus) return false;
    if (search.trim() && !m.content.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="memory-timeline-container">
      <div className="memory-header" style={{ marginBottom: "20px" }}>
        <h3 style={{ fontSize: "1.5rem", marginBottom: "8px" }}>Memory Timeline & Linker</h3>
        <p style={{ color: "var(--text-secondary)" }}>
          Browse biological decay scores, check source attribution pathways, and handle semantic conflicts.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="memory-filter-bar" style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
        <input
          type="text"
          className="memory-search-input"
          placeholder="Search memories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: "200px" }}
        />
        <select
          className="memory-select-filter"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="all">All Types</option>
          <option value="episodic">Episodic</option>
          <option value="preference">Preference</option>
          <option value="semantic">Semantic</option>
        </select>
        <select
          className="memory-select-filter"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="proposed">Proposed</option>
          <option value="contradiction">Conflict</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Timeline Stream */}
      <div className="timeline-stream">
        {filtered.length === 0 ? (
          <div className="timeline-empty">No memories match your active filters.</div>
        ) : (
          filtered.map((memory) => {
            const dateStr = new Date(memory.recency).toLocaleString();
            return (
              <div key={memory.id} className={`timeline-node ${memory.status}`}>
                <div className="timeline-node-time">{dateStr}</div>
                <div className="timeline-node-body">
                  <div className="timeline-node-content">{memory.content}</div>

                  {/* Semantic Links Section */}
                  {memory.semanticLinks && memory.semanticLinks.length > 0 && (
                    <div className="timeline-semantic-links">
                      {memory.semanticLinks.map((link) => (
                        <div key={link.targetMemoryId} className="timeline-link-item">
                          🔗 <strong>{link.relationType.toUpperCase()}</strong>: Link Id: {link.targetMemoryId.substring(0, 8)}...
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Attributes Badges */}
                  <div className="timeline-badges">
                    <span className={`memory-type-badge ${memory.type}`}>{memory.type}</span>
                    <span className={`memory-status-badge ${memory.status}`}>{memory.status}</span>
                    <span className="metadata-badge">🔥 Imp: {Math.round(memory.importance * 100)}%</span>
                    <span className="metadata-badge">🎯 Conf: {Math.round(memory.confidence * 100)}%</span>
                    <span className="metadata-badge">🔄 Freq: {memory.frequency}</span>
                    <span className="metadata-badge">📍 Source: {memory.source}</span>
                    <span className={`verification-badge ${memory.verificationStatus}`}>
                      {memory.verificationStatus}
                    </span>
                  </div>

                  {/* Action Controllers */}
                  <div className="timeline-actions">
                    {memory.status === "proposed" && (
                      <>
                        <button className="btn-confirm-memory" onClick={() => onConfirm(memory.id)}>
                          Approve
                        </button>
                        <button className="btn-delete-memory" onClick={() => onDelete(memory.id)}>
                          Dismiss
                        </button>
                      </>
                    )}
                    {memory.status === "contradiction" && (
                      <button className="btn-resolve-conflict" onClick={() => onResolveClick(memory)}>
                        Resolve Conflict
                      </button>
                    )}
                    {memory.status === "active" && (
                      <button className="btn-delete-memory" onClick={() => onDelete(memory.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
