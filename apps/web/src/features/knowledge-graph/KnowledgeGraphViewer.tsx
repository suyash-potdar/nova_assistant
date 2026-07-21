import { useState, useEffect, useRef } from "react";
import { Share2, RefreshCw, ZoomIn, ZoomOut, Info } from "lucide-react";

export interface GraphNode {
  id: string;
  userId: string;
  entityType:
    | "project"
    | "note"
    | "task"
    | "person"
    | "document"
    | "conversation"
    | "memory"
    | "topic";
  label: string;
  sourceRefId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface GraphEdge {
  id: string;
  userId: string;
  sourceNodeId: string;
  targetNodeId: string;
  relationType:
    | "relates_to"
    | "references"
    | "created_for"
    | "depends_on"
    | "mentions"
    | "belongs_to";
  weight: number;
}

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface KnowledgeGraphViewerProps {
  token: string | null;
}

const ENTITY_COLORS: Record<GraphNode["entityType"], string> = {
  project: "#a855f7",
  person: "#ec4899",
  topic: "#3b82f6",
  note: "#6366f1",
  task: "#10b981",
  document: "#f59e0b",
  conversation: "#06b6d4",
  memory: "#8b5cf6",
};

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function KnowledgeGraphViewer({ token }: KnowledgeGraphViewerProps) {
  const [graphData, setGraphData] = useState<GraphData>({
    nodes: [],
    edges: [],
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [zoom, setZoom] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simNodesRef = useRef<SimNode[]>([]);
  const animFrameRef = useRef<number | null>(null);

  const draggingNodeRef = useRef<SimNode | null>(null);

  const initSimulation = (nodes: GraphNode[]) => {
    const width = canvasRef.current?.width || 800;
    const height = canvasRef.current?.height || 500;
    simNodesRef.current = nodes.map((n, i) => {
      const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2;
      const radius = 100 + Math.random() * 150;
      return {
        ...n,
        x: width / 2 + Math.cos(angle) * radius,
        y: height / 2 + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
      };
    });
  };

  const fetchGraph = async (query?: string) => {
    setLoading(true);
    try {
      const url = query
        ? `/api/graph/search?q=${encodeURIComponent(query)}`
        : `/api/graph`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setGraphData(payload.data);
        initSimulation(payload.data.nodes);
      }
    } catch (e) {
      console.error("Failed to fetch knowledge graph", e);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncGraph = async () => {
    setLoading(true);
    try {
      await fetch("/api/graph/sync", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e) {
      console.error("Failed to sync graph", e);
    } finally {
      await fetchGraph();
    }
  };

  useEffect(() => {
    handleSyncGraph();
  }, [token]);

  // Canvas Force Simulation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (canvas.width !== rect.width || canvas.height !== rect.height) {
          canvas.width = rect.width;
          canvas.height = rect.height;
        }
      }
    };
    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);

    let isRunning = true;

    const tick = () => {
      const nodes = simNodesRef.current;
      const edges = graphData.edges;
      const width = canvas.width;
      const height = canvas.height;

      // 1. Repulsion between all node pairs
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x - nodes[i].x;
          const dy = nodes[j].y - nodes[i].y;
          const distSq = dx * dx + dy * dy + 1;
          const force = 1200 / distSq;
          const fx = (dx / Math.sqrt(distSq)) * force;
          const fy = (dy / Math.sqrt(distSq)) * force;
          nodes[i].vx -= fx;
          nodes[i].vy -= fy;
          nodes[j].vx += fx;
          nodes[j].vy += fy;
        }
      }

      // 2. Attraction along edges
      for (const edge of edges) {
        const source = nodes.find((n) => n.id === edge.sourceNodeId);
        const target = nodes.find((n) => n.id === edge.targetNodeId);
        if (source && target) {
          const dx = target.x - source.x;
          const dy = target.y - source.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = (dist - 120) * 0.03;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          source.vx += fx;
          source.vy += fy;
          target.vx -= fx;
          target.vy -= fy;
        }
      }

      // 3. Center gravity & position update with friction
      for (const node of nodes) {
        if (draggingNodeRef.current?.id === node.id) {
          continue; // keep dragged node at mouse position
        }
        node.vx += (width / 2 - node.x) * 0.005;
        node.vy += (height / 2 - node.y) * 0.005;
        node.vx *= 0.85;
        node.vy *= 0.85;
        node.x += node.vx;
        node.y += node.vy;
      }

      // Render Frame
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.scale(zoom, zoom);

      // Draw Edges
      for (const edge of edges) {
        const source = nodes.find((n) => n.id === edge.sourceNodeId);
        const target = nodes.find((n) => n.id === edge.targetNodeId);
        if (source && target) {
          ctx.beginPath();
          ctx.moveTo(source.x, source.y);
          ctx.lineTo(target.x, target.y);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Draw Nodes
      for (const node of nodes) {
        const isSelected = selectedNode?.id === node.id;
        const color = ENTITY_COLORS[node.entityType] || "#94a3b8";

        // Outer Glow for selected node
        if (isSelected) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, 18, 0, Math.PI * 2);
          ctx.fillStyle = `${color}44`;
          ctx.fill();
        }

        // Node Circle
        ctx.beginPath();
        ctx.arc(node.x, node.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = isSelected ? "#ffffff" : "rgba(0, 0, 0, 0.4)";
        ctx.lineWidth = isSelected ? 2.5 : 1;
        ctx.stroke();

        // Label Text
        ctx.font = "11px system-ui, sans-serif";
        ctx.fillStyle = isSelected ? "#ffffff" : "rgba(255, 255, 255, 0.75)";
        ctx.fillText(node.label, node.x + 14, node.y + 4);
      }

      ctx.restore();

      if (isRunning) {
        animFrameRef.current = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      isRunning = false;
      window.removeEventListener("resize", updateCanvasSize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [graphData, zoom, selectedNode]);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clickX = ((e.clientX - rect.left) * scaleX) / zoom;
    const clickY = ((e.clientY - rect.top) * scaleY) / zoom;

    return { clickX, clickY };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    if (!coords) return;

    const hit = simNodesRef.current.find((node) => {
      const dx = node.x - coords.clickX;
      const dy = node.y - coords.clickY;
      return Math.sqrt(dx * dx + dy * dy) <= 20;
    });

    if (hit) {
      draggingNodeRef.current = hit;
      setSelectedNode(hit);
    } else {
      setSelectedNode(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!coords || !canvas) return;

    if (draggingNodeRef.current) {
      draggingNodeRef.current.x = coords.clickX;
      draggingNodeRef.current.y = coords.clickY;
      draggingNodeRef.current.vx = 0;
      draggingNodeRef.current.vy = 0;
      canvas.style.cursor = "grabbing";
      return;
    }

    const hit = simNodesRef.current.find((node) => {
      const dx = node.x - coords.clickX;
      const dy = node.y - coords.clickY;
      return Math.sqrt(dx * dx + dy * dy) <= 20;
    });

    canvas.style.cursor = hit ? "pointer" : "grab";
  };

  const handleMouseUp = () => {
    draggingNodeRef.current = null;
  };

  const selectedConnectedEdges = selectedNode
    ? graphData.edges.filter(
        (e) =>
          e.sourceNodeId === selectedNode.id ||
          e.targetNodeId === selectedNode.id,
      )
    : [];

  return (
    <div className="graph-workspace-container">
      {/* Header Toolbar */}
      <div className="graph-header-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Share2 size={24} style={{ color: "var(--accent-color)" }} />
          <div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700 }}>
              Personal Knowledge Graph
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Explore connected entities, projects, notes, and tasks in your
              Second Brain.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <input
            type="text"
            className="cmd-input"
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid var(--border-color)",
              borderRadius: "8px",
              padding: "6px 12px",
              width: "220px",
            }}
            placeholder="Search graph..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchGraph(searchQuery)}
          />
          <button
            className="btn-memory-action"
            onClick={() => fetchGraph(searchQuery)}
          >
            Search
          </button>
          <button
            className="btn-memory-action"
            onClick={handleSyncGraph}
            title="Resync workspace items into graph"
            style={{ display: "flex", alignItems: "center", gap: "6px" }}
          >
            <RefreshCw
              size={14}
              style={{
                animation: loading ? "spin 1s linear infinite" : "none",
              }}
            />
            <span>Sync Graph</span>
          </button>
        </div>
      </div>

      {/* Main Graph Body */}
      <div className="graph-body-grid">
        {/* Canvas Render Area */}
        <div className="graph-canvas-wrapper">
          <div className="graph-controls-dock">
            <button onClick={() => setZoom((z) => Math.min(z + 0.2, 2.5))}>
              <ZoomIn size={16} />
            </button>
            <button onClick={() => setZoom((z) => Math.max(z - 0.2, 0.4))}>
              <ZoomOut size={16} />
            </button>
          </div>

          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="graph-canvas"
          />

          {/* Type Legend Bar */}
          <div className="graph-legend-bar">
            {Object.entries(ENTITY_COLORS).map(([type, color]) => (
              <span key={type} className="legend-item">
                <span className="legend-dot" style={{ background: color }} />
                <span className="legend-label">{type}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Selected Node Details Sidebar */}
        <div className="graph-inspector-card">
          {selectedNode ? (
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                <span
                  className="legend-dot"
                  style={{
                    background: ENTITY_COLORS[selectedNode.entityType],
                    width: "12px",
                    height: "12px",
                  }}
                />
                <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>
                  {selectedNode.label}
                </h3>
              </div>
              <span
                className={`memory-type-badge`}
                style={{
                  background: `${ENTITY_COLORS[selectedNode.entityType]}22`,
                  color: ENTITY_COLORS[selectedNode.entityType],
                }}
              >
                {selectedNode.entityType.toUpperCase()}
              </span>

              <div style={{ marginTop: "20px" }}>
                <h4
                  style={{
                    fontSize: "0.875rem",
                    color: "var(--text-muted)",
                    marginBottom: "8px",
                  }}
                >
                  Connected Relationships ({selectedConnectedEdges.length})
                </h4>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  {selectedConnectedEdges.map((edge) => {
                    const isSource = edge.sourceNodeId === selectedNode.id;
                    const otherNodeId = isSource
                      ? edge.targetNodeId
                      : edge.sourceNodeId;
                    const otherNode = graphData.nodes.find(
                      (n) => n.id === otherNodeId,
                    );
                    return (
                      <div key={edge.id} className="timeline-semantic-links">
                        <span>{isSource ? "➜ " : "← "}</span>
                        <strong>{edge.relationType.toUpperCase()}</strong>:{" "}
                        {otherNode
                          ? otherNode.label
                          : otherNodeId.substring(0, 8)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="graph-inspector-empty">
              <Info size={32} style={{ opacity: 0.3, marginBottom: "8px" }} />
              <p>
                Click any node in the graph to inspect connected relationships.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
