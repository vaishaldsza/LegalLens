import React, { useRef, useEffect, useState, useMemo } from "react";
import { fetchFaithfulness } from "../api";

export default function SemanticMap({ mapData, searchData, method, onMethodChange, risks, activeSet, setActiveSet }) {
  const canvasRef = useRef(null);
  const [overlay, setOverlay] = useState("none");
  const [hovered, setHovered] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [faithData, setFaithData] = useState(null);

  useEffect(() => {
    fetchFaithfulness().then(setFaithData).catch(() => {});
  }, []);

  const points = mapData?.points || [];
  const origSet = useMemo(() => new Set((searchData?.original || []).map((x) => x.id)), [searchData]);
  const steerSet = useMemo(() => new Set((searchData?.steered || []).map((x) => x.id)), [searchData]);

  const bounds = useMemo(() => {
    if (!points.length) return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    points.forEach((p) => {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    [searchData?.query_point_before, searchData?.query_point_after].forEach((pt) => {
      if (pt) {
        minX = Math.min(minX, pt[0]); maxX = Math.max(maxX, pt[0]);
        minY = Math.min(minY, pt[1]); maxY = Math.max(maxY, pt[1]);
      }
    });
    const px = (maxX - minX) * 0.08 || 1, py = (maxY - minY) * 0.08 || 1;
    return { minX: minX - px, maxX: maxX + px, minY: minY - py, maxY: maxY + py };
  }, [points, searchData]);

  const toCoords = (x, y, w, h) => [
    ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * (w - 40) + 20,
    h - (((y - bounds.minY) / (bounds.maxY - bounds.minY)) * (h - 40) + 20),
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);

    // Draw background points
    points.forEach((p) => {
      const [cx, cy] = toCoords(p.x, p.y, w, h);
      let color = "#94a3b8";
      if (overlay === "distortion" && p.distortion != null) {
        const d = Math.max(0, Math.min(1, p.distortion));
        color = `rgb(${Math.round(239 * d + 59 * (1 - d))}, ${Math.round(68 * d + 130 * (1 - d))}, ${Math.round(68 * d + 246 * (1 - d))})`;
      } else if (overlay !== "none" && p.labels?.[overlay] === 1) {
        const matchedRisk = risks.find((r) => r.id === overlay);
        color = matchedRisk?.color || "#dc2626";
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      const isOrig = origSet.has(p.id);
      const isSteer = steerSet.has(p.id);
      if (isOrig && (activeSet === "before" || !isSteer)) {
        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isSteer && (activeSet === "after" || !isOrig)) {
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Query arrow before -> after
    if (searchData?.query_point_before && searchData?.query_point_after) {
      const [qbx, qby] = toCoords(searchData.query_point_before[0], searchData.query_point_before[1], w, h);
      const [qax, qay] = toCoords(searchData.query_point_after[0], searchData.query_point_after[1], w, h);

      ctx.strokeStyle = "#7c3aed";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(qbx, qby);
      ctx.lineTo(qax, qay);
      ctx.stroke();

      const angle = Math.atan2(qay - qby, qax - qbx);
      ctx.fillStyle = "#7c3aed";
      ctx.beginPath();
      ctx.moveTo(qax, qay);
      ctx.lineTo(qax - 10 * Math.cos(angle - Math.PI / 6), qay - 10 * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(qax - 10 * Math.cos(angle + Math.PI / 6), qay - 10 * Math.sin(angle + Math.PI / 6));
      ctx.fill();

      ctx.fillStyle = "#2563eb";
      ctx.fillRect(qbx - 5, qby - 5, 10, 10);
      ctx.fillStyle = "#ea580c";
      ctx.fillRect(qax - 5, qay - 5, 10, 10);
    }
  }, [points, overlay, searchData, activeSet, bounds, risks]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !points.length) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let closest = null;
    let minD = 10;
    points.forEach((p) => {
      const [cx, cy] = toCoords(p.x, p.y, canvas.width, canvas.height);
      const d = Math.hypot(mx - cx, my - cy);
      if (d < minD) {
        minD = d;
        closest = p;
      }
    });
    setHovered(closest);
    setTooltipPos({ x: mx + 14, y: my - 14 });
  };

  const note = searchData?.method_note || mapData?.method_note;

  return (
    <div className="panel map-panel">
      <div className="map-toolbar">
        <div className="toolbar-group">
          <label>Projection:</label>
          <div className="btn-group">
            {["pca", "umap"].map((m) => (
              <button
                key={m}
                onClick={() => onMethodChange(m)}
                className={`btn toggle-btn ${method === m ? "active" : ""}`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-group">
          <label>Overlay:</label>
          <select value={overlay} onChange={(e) => setOverlay(e.target.value)} className="select-input">
            <option value="none">None</option>
            <option value="distortion">Distortion (1-Jaccard)</option>
            {risks.map((r) => (
              <option key={r.id} value={r.id}>{r.name} Risk</option>
            ))}
          </select>
        </div>

        {searchData && (
          <div className="toolbar-group">
            <label>Ring focus:</label>
            <div className="btn-group">
              <button
                onClick={() => setActiveSet("before")}
                className={`btn toggle-btn ${activeSet === "before" ? "active" : ""}`}
              >
                Before
              </button>
              <button
                onClick={() => setActiveSet("after")}
                className={`btn toggle-btn ${activeSet === "after" ? "active" : ""}`}
              >
                After
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={520}
          height={420}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHovered(null)}
        />
        {hovered && (
          <div className="map-tooltip" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
            <div className="tooltip-title">{hovered.contract}</div>
            <div className="tooltip-snippet">{hovered.snippet}</div>
            {hovered.distortion != null && (
              <div className="tooltip-distortion">Distortion: {hovered.distortion.toFixed(3)}</div>
            )}
          </div>
        )}
      </div>

      {overlay === "distortion" && (
        <div className="distortion-legend">
          <span>Low Distortion (0.0)</span>
          <div className="legend-bar" />
          <span>High Distortion (1.0)</span>
        </div>
      )}

      {note && (
        <div className="method-note">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <span>{note}</span>
        </div>
      )}

      {(() => {
        const activeMethod = mapData?.method_used || method;
        const methodMetrics = activeMethod === "umap"
          ? (faithData?.umap_unsteered || faithData?.metrics?.umap_unsteered)
          : (faithData?.pca_unsteered || faithData?.metrics?.pca_unsteered);
        const isObj = methodMetrics && typeof methodMetrics === "object";
        const km10 = isObj ? methodMetrics.k_metrics?.["10"] : null;
        const trust = km10?.trustworthiness;
        const jacc = km10?.mean_knn_jaccard;

        return (
          <div className="map-faithfulness-container" style={{ marginTop: 10 }}>
            {trust != null && jacc != null && (
              <div className="map-faith-badge">
                <strong>{activeMethod.toUpperCase()} Faithfulness (10-NN):</strong> Trustworthiness: {trust.toFixed(4)} | Jaccard: {jacc.toFixed(4)}
              </div>
            )}
            {jacc != null && jacc < 0.30 && (
              <div className="map-warning-note">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <span>Neighbours on this map differ from true neighbours; use it for overall structure, not exact neighbours.</span>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
