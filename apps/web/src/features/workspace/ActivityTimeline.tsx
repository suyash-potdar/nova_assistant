import { useState, useEffect } from "react";
import { Clock, FileText, CheckSquare, Camera, FolderOpen } from "lucide-react";

export interface ActivityItem {
  id: string;
  type: "snapshot" | "note" | "task" | "document";
  title: string;
  description: string;
  timestamp: string;
  groupLabel: "Today" | "Yesterday" | "Earlier";
}

interface ActivityTimelineProps {
  token: string | null;
}

export function ActivityTimeline({ token }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/workspace/activity", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = await res.json();
        setActivities(payload.data || []);
      }
    } catch (e) {
      console.error("Failed to fetch activity timeline", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, [token]);

  const renderIcon = (type: ActivityItem["type"]) => {
    switch (type) {
      case "snapshot":
        return <Camera size={14} style={{ color: "#a855f7" }} />;
      case "note":
        return <FileText size={14} style={{ color: "#6366f1" }} />;
      case "task":
        return <CheckSquare size={14} style={{ color: "#10b981" }} />;
      case "document":
        return <FolderOpen size={14} style={{ color: "#f59e0b" }} />;
    }
  };

  const groups = ["Today", "Yesterday", "Earlier"] as const;

  return (
    <div className="activity-timeline-card">
      <div className="activity-timeline-header">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Clock size={18} style={{ color: "var(--accent-color)" }} />
          <h3 style={{ fontSize: "1.1rem", fontWeight: 600 }}>
            Recent Activity Feed
          </h3>
        </div>
        <button className="btn-memory-action" onClick={fetchActivities}>
          Refresh Feed
        </button>
      </div>

      {loading ? (
        <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
          Loading activity...
        </p>
      ) : activities.length === 0 ? (
        <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
          No recent activity recorded yet.
        </p>
      ) : (
        <div className="activity-group-list">
          {groups.map((group) => {
            const items = activities.filter((a) => a.groupLabel === group);
            if (items.length === 0) return null;

            return (
              <div key={group} className="activity-group-section">
                <span className="activity-group-badge">{group}</span>
                <div className="activity-items">
                  {items.map((item) => (
                    <div key={item.id} className="activity-item-row">
                      <span className="activity-type-icon">
                        {renderIcon(item.type)}
                      </span>
                      <div className="activity-content">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: "12px",
                          }}
                        >
                          <strong className="activity-item-title">
                            {item.title}
                          </strong>
                          <span className="activity-item-time">
                            {new Date(item.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="activity-item-desc">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
