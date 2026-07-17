import React, { useState } from "react";
import type { Memory } from "./MemoryTimeline";

interface ContradictionResolverProps {
  memory: Memory;
  allMemories: Memory[];
  onResolve: (id: string, resolution: "keep_new" | "keep_old" | "merge", mergedContent?: string) => void;
  onClose: () => void;
}

export function ContradictionResolver({
  memory,
  allMemories,
  onResolve,
  onClose,
}: ContradictionResolverProps) {
  const [resolution, setResolution] = useState<"keep_new" | "keep_old" | "merge">("keep_new");
  const [mergedText, setMergedText] = useState("");

  const contradictionLink = memory.semanticLinks.find((l) => l.relationType === "contradicts");
  const oldMemory = contradictionLink
    ? allMemories.find((m) => m.id === contradictionLink.targetMemoryId)
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onResolve(memory.id, resolution, resolution === "merge" ? mergedText : undefined);
    onClose();
  };

  return (
    <div className="cmd-backdrop" style={{ zIndex: 1100 }}>
      <div className="cmd-palette" style={{ width: "600px", padding: "24px", gap: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "12px" }}>
          <h3 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Resolve Memory Conflict</h3>
          <button style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "1.2rem" }} onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Comparison Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div className="settings-card" style={{ padding: "16px", borderColor: "rgba(239, 68, 68, 0.2)" }}>
              <div style={{ fontSize: "0.8rem", color: "#f87171", fontWeight: 600, marginBottom: "8px" }}>ESTABLISHED FACT</div>
              <p style={{ fontSize: "0.9rem", lineHeight: 1.4 }}>{oldMemory ? oldMemory.content : "Not Found (Archived)"}</p>
            </div>
            <div className="settings-card" style={{ padding: "16px", borderColor: "var(--accent-color)" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--accent-color)", fontWeight: 600, marginBottom: "8px" }}>NEW PROPOSED FACT</div>
              <p style={{ fontSize: "0.9rem", lineHeight: 1.4 }}>{memory.content}</p>
            </div>
          </div>

          {/* Selector */}
          <div>
            <label className="form-label" style={{ marginBottom: "8px" }}>Select Resolution Path</label>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="resolution"
                  checked={resolution === "keep_new"}
                  onChange={() => setResolution("keep_new")}
                />
                <span>Accept New Fact (overwrite established memory)</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="resolution"
                  checked={resolution === "keep_old"}
                  onChange={() => setResolution("keep_old")}
                />
                <span>Keep Established Fact (discard new proposal)</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="resolution"
                  checked={resolution === "merge"}
                  onChange={() => {
                    setResolution("merge");
                    if (!mergedText) setMergedText(memory.content);
                  }}
                />
                <span>Merge / Synthesize custom statement</span>
              </label>
            </div>
          </div>

          {/* Merge Content Textarea */}
          {resolution === "merge" && (
            <div>
              <label className="form-label" style={{ marginBottom: "8px" }}>Merged Statement</label>
              <textarea
                className="note-content-textarea"
                style={{
                  width: "100%",
                  height: "80px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "6px",
                  padding: "10px",
                  color: "white",
                  fontSize: "0.9rem",
                  resize: "none"
                }}
                value={mergedText}
                onChange={(e) => setMergedText(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "16px" }}>
            <button type="button" className="btn-memory-action" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-confirm-memory" style={{ background: "var(--accent-color)" }}>Confirm Resolution</button>
          </div>
        </form>
      </div>
    </div>
  );
}
