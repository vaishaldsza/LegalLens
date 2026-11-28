import React, { useState, useRef, useMemo } from "react";

export default function ContractKnowledgeGraph({ graphData, onSelectClause }) {
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("all");
  const [selectedPartyFilter, setSelectedPartyFilter] = useState("all");
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const containerRef = useRef(null);

  const nodes = graphData?.nodes || [];
  const edges = graphData?.edges || [];

  // Extract available parties from party nodes
  const availableParties = useMemo(() => {
    return nodes.filter((n) => n.type === "party").map((n) => n.label);
  }, [nodes]);

  // Position nodes radially / topologically for clear visualization
  const positionedNodes = useMemo(() => {
    const width = 850;
    const height = 550;
    const centerX = width / 2;
    const centerY = height / 2;

    const partyNodes = nodes.filter((n) => n.type === "party");
    const clauseNodes = nodes.filter((n) => n.type === "clause");
    const oblNodes = nodes.filter((n) => n.type === "obligation");
    const deadlineNodes = nodes.filter((n) => n.type === "deadline");
    const penaltyNodes = nodes.filter((n) => n.type === "penalty");

    const positions = {};

    // Position Parties at Center / Core
    partyNodes.forEach((n, idx) => {
      const offset = (idx - (partyNodes.length - 1) / 2) * 180;
      positions[n.id] = {
        ...n,
        x: centerX + offset,
        y: centerY - 40,
      };
    });

    // Position Clauses in an upper arc
    clauseNodes.forEach((n, idx) => {
      const angle = Math.PI * 0.15 + (idx / Math.max(1, clauseNodes.length - 1)) * (Math.PI * 0.7);
      const radius = 220;
      positions[n.id] = {
        ...n,
        x: centerX + Math.cos(angle - Math.PI) * radius,
        y: centerY - 140 + Math.sin(angle - Math.PI) * 90,
      };
    });

    // Position Obligations in a lower arc
    oblNodes.forEach((n, idx) => {
      const angle = (idx / Math.max(1, oblNodes.length - 1)) * Math.PI;
      const radius = 240;
      positions[n.id] = {
        ...n,
        x: centerX + Math.cos(angle) * radius * 1.05,
        y: centerY + 80 + Math.sin(angle) * 110,
      };
    });

    // Position Deadlines on Left flank
    deadlineNodes.forEach((n, idx) => {
      positions[n.id] = {
        ...n,
        x: 100 + (idx % 2) * 40,
        y: 120 + idx * 75,
      };
    });

    // Position Penalties on Right flank
    penaltyNodes.forEach((n, idx) => {
      positions[n.id] = {
        ...n,
        x: width - 120 - (idx % 2) * 40,
        y: 120 + idx * 75,
      };
    });

    return Object.values(positions);
  }, [nodes]);

  // Filter nodes
  const filteredNodes = useMemo(() => {
    return positionedNodes.filter((n) => {
      if (selectedTypeFilter !== "all" && n.type !== selectedTypeFilter) return false;
      if (selectedPartyFilter !== "all") {
        if (n.type === "party" && n.label !== selectedPartyFilter) return false;
        if (n.party && !n.party.toLowerCase().includes(selectedPartyFilter.toLowerCase())) return false;
      }
      return true;
    });
  }, [positionedNodes, selectedTypeFilter, selectedPartyFilter]);

  const filteredNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  // Filter edges where both source and target are visible
  const filteredEdges = useMemo(() => {
    return edges.filter((e) => filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target));
  }, [edges, filteredNodeIds]);

  const nodeMap = useMemo(() => {
    const map = {};
    positionedNodes.forEach((n) => {
      map[n.id] = n;
    });
    return map;
  }, [positionedNodes]);

  // Pan handlers
  const handleMouseDown = (e) => {
    if (e.target.tagName === "svg" || e.target.tagName === "g") {
      setIsDragging(true);
      setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      setPanOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  return (
    <div className="knowledge-graph-container glass">
      <div className="graph-toolbar">
        <div className="toolbar-left">
          <div className="graph-title-pill">
            <span>🕸️</span>
            <strong>Contract Knowledge Graph</strong>
            <span className="badge-count">{filteredNodes.length} Nodes</span>
          </div>

          <div className="filter-group">
            <label>Type:</label>
            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="graph-select"
            >
              <option value="all">All Entity Types</option>
              <option value="party">Parties</option>
              <option value="clause">Clauses</option>
              <option value="obligation">Obligations</option>
              <option value="deadline">Deadlines</option>
              <option value="penalty">Penalties</option>
            </select>
          </div>

          {availableParties.length > 0 && (
            <div className="filter-group">
              <label>Party:</label>
              <select
                value={selectedPartyFilter}
                onChange={(e) => setSelectedPartyFilter(e.target.value)}
                className="graph-select"
              >
                <option value="all">All Contracting Parties</option>
                {availableParties.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="toolbar-right">
          <button
            type="button"
            className="btn-graph-tool"
            onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.15))}
            title="Zoom In"
          >
            +
          </button>
          <button
            type="button"
            className="btn-graph-tool"
            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.15))}
            title="Zoom Out"
          >
            -
          </button>
          <button
            type="button"
            className="btn-graph-tool"
            onClick={() => {
              setZoomLevel(1);
              setPanOffset({ x: 0, y: 0 });
              setSelectedNode(null);
            }}
            title="Reset View"
          >
            ↺ Reset
          </button>
        </div>
      </div>

      <div className="graph-viewport-wrapper">
        <svg
          ref={containerRef}
          className="knowledge-graph-svg"
          viewBox="0 0 850 550"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          style={{ cursor: isDragging ? "grabbing" : "grab" }}
        >
          <defs>
            <marker
              id="arrowhead"
              markerWidth="7"
              markerHeight="5"
              refX="16"
              refY="2.5"
              orient="auto"
            >
              <polygon points="0 0, 7 2.5, 0 5" fill="#94a3b8" />
            </marker>
            <marker
              id="arrowhead-conflict"
              markerWidth="8"
              markerHeight="6"
              refX="18"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 8 3, 0 6" fill="#ef4444" />
            </marker>
          </defs>

          <g transform={`translate(${panOffset.x}, ${panOffset.y}) scale(${zoomLevel})`}>
            {/* Draw Edges */}
            {filteredEdges.map((e) => {
              const src = nodeMap[e.source];
              const tgt = nodeMap[e.target];
              if (!src || !tgt) return null;

              const isConflict = e.is_conflict || e.label === "POTENTIAL_CONFLICT";
              const isHighlighted =
                selectedNode && (selectedNode.id === src.id || selectedNode.id === tgt.id);

              return (
                <g key={e.id} className="graph-edge-group">
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={tgt.x}
                    y2={tgt.y}
                    stroke={isConflict ? "#ef4444" : isHighlighted ? "#3b82f6" : "#cbd5e1"}
                    strokeWidth={isConflict ? 2.5 : isHighlighted ? 2.2 : 1.2}
                    strokeDasharray={isConflict ? "5,4" : "none"}
                    markerEnd={isConflict ? "url(#arrowhead-conflict)" : "url(#arrowhead)"}
                    opacity={selectedNode && !isHighlighted ? 0.25 : 0.85}
                  />
                  {isConflict && (
                    <text
                      x={(src.x + tgt.x) / 2}
                      y={(src.y + tgt.y) / 2 - 8}
                      fill="#ef4444"
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      ⚠️ CONFLICT
                    </text>
                  )}
                </g>
              );
            })}

            {/* Draw Nodes */}
            {filteredNodes.map((n) => {
              const isSelected = selectedNode?.id === n.id;
              const radius = n.size || 18;

              return (
                <g
                  key={n.id}
                  className={`graph-node-group ${isSelected ? "selected" : ""}`}
                  transform={`translate(${n.x}, ${n.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNode(n);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  {/* Outer halo if selected */}
                  {isSelected && (
                    <circle
                      r={radius + 6}
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="3"
                      strokeDasharray="4,3"
                      className="animate-spin-slow"
                    />
                  )}

                  <circle
                    r={radius}
                    fill={n.color || "#64748b"}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    className="graph-node-circle"
                  />

                  {/* Icon or Type symbol */}
                  <text
                    textAnchor="middle"
                    dy="4"
                    fill="#ffffff"
                    fontSize={radius * 0.75}
                    fontWeight="800"
                    pointerEvents="none"
                  >
                    {n.type === "party"
                      ? "👤"
                      : n.type === "clause"
                      ? "§"
                      : n.type === "obligation"
                      ? "✓"
                      : n.type === "deadline"
                      ? "⏰"
                      : "⚠️"}
                  </text>

                  {/* Label below node */}
                  <text
                    textAnchor="middle"
                    y={radius + 14}
                    fill="#1e293b"
                    fontSize="10"
                    fontWeight="600"
                    className="graph-node-label"
                  >
                    {n.label?.length > 22 ? n.label.slice(0, 20) + "..." : n.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Legend */}
        <div className="graph-legend">
          <div className="legend-item">
            <span className="dot" style={{ background: "#3b82f6" }} />
            <span>Party</span>
          </div>
          <div className="legend-item">
            <span className="dot" style={{ background: "#8b5cf6" }} />
            <span>Clause</span>
          </div>
          <div className="legend-item">
            <span className="dot" style={{ background: "#10b981" }} />
            <span>Obligation</span>
          </div>
          <div className="legend-item">
            <span className="dot" style={{ background: "#f59e0b" }} />
            <span>Deadline</span>
          </div>
          <div className="legend-item">
            <span className="dot" style={{ background: "#dc2626" }} />
            <span>Penalty / Risk</span>
          </div>
        </div>
      </div>

      {/* Selected Node Evidence Drawer / Modal */}
      {selectedNode && (
        <div className="node-evidence-modal glass animate-fade-in">
          <div className="evidence-header">
            <div className="evidence-title-group">
              <span className="evidence-tag">{selectedNode.group}</span>
              <h4>{selectedNode.label}</h4>
            </div>
            <button
              type="button"
              className="btn-close-evidence"
              onClick={() => setSelectedNode(null)}
            >
              ✕
            </button>
          </div>

          <div className="evidence-body">
            <div className="evidence-meta-row">
              {selectedNode.page && (
                <span className="meta-pill">
                  <strong>Source:</strong> Page {selectedNode.page}
                </span>
              )}
              {selectedNode.clause_index && (
                <span className="meta-pill">
                  <strong>Clause:</strong> #{selectedNode.clause_index}
                </span>
              )}
              {selectedNode.severity && (
                <span className={`meta-pill pill-${selectedNode.severity.toLowerCase()}`}>
                  {selectedNode.severity}
                </span>
              )}
            </div>

            {selectedNode.details && (
              <p className="evidence-description">{selectedNode.details}</p>
            )}

            {selectedNode.evidence && (
              <div className="evidence-raw-quote">
                <span className="quote-badge">Original Document Evidence (Ground Truth):</span>
                <blockquote>"{selectedNode.evidence}"</blockquote>
              </div>
            )}
          </div>

          <div className="evidence-footer">
            {selectedNode.clause_index && onSelectClause && (
              <button
                type="button"
                className="btn-jump-clause"
                onClick={() => {
                  onSelectClause(selectedNode.clause_index);
                }}
              >
                Inspect Clause #{selectedNode.clause_index} in Explorer →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
