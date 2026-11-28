import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { fetchFaithfulness } from "../api";

/**
 * Calculates robust bounding metrics (1st and 99th percentiles)
 * to prevent solitary outliers from squashing the entire point cloud.
 */
function getRobustBounds(vals) {
  if (!vals.length) return { min: -1, max: 1, center: 0, span: 1 };
  const sorted = [...vals].sort((a, b) => a - b);
  const n = sorted.length;
  // 1.5th and 98.5th percentiles
  const lowIdx = Math.max(0, Math.floor(n * 0.015));
  const highIdx = Math.min(n - 1, Math.ceil(n * 0.985));
  const pLow = sorted[lowIdx];
  const pHigh = sorted[highIdx];
  const span = Math.max(0.08, (pHigh - pLow) / 2);
  const center = (pLow + pHigh) / 2;
  return { min: pLow, max: pHigh, center, span };
}

export default function SemanticMap({
  mapData, searchData, method, onMethodChange, risks, activeSet, setActiveSet,
  corpusSource = "dataset", onCorpusSourceChange, uploadedInfo,
}) {
  const canvasRef = useRef(null);
  const wrapperRef = useRef(null);

  const [viewDim, setViewDim] = useState("3d"); // "3d" | "2d"
  const [overlay, setOverlay] = useState("none");
  const [hovered, setHovered] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [faithData, setFaithData] = useState(null);

  // Dynamic canvas sizing to match container
  const [canvasSize, setCanvasSize] = useState({ width: 720, height: 480 });

  // De-congestion & Spread multiplier (default 1.9 for spacious point distribution)
  const [spread, setSpread] = useState(1.9);

  // 3D Camera / Orbit state
  const [rotX, setRotX] = useState(0.35); // pitch
  const [rotY, setRotY] = useState(-0.62); // yaw
  const [zoom, setZoom] = useState(1.05);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState("rotate"); // "rotate" | "pan"
  const [lastMouse, setLastMouse] = useState({ x: 0, y: 0 });
  const [autoRotate, setAutoRotate] = useState(false);

  // Animation frame ref for smooth auto-rotation
  const animFrameRef = useRef(null);
  // Store projected 3D & 2D coordinates for fast, accurate hit-testing
  const projectedPointsRef = useRef([]);
  const projectedPoints2DRef = useRef([]);

  useEffect(() => {
    fetchFaithfulness().then(setFaithData).catch(() => {});
  }, []);

  // Responsive Canvas Sizing via ResizeObserver
  useEffect(() => {
    const updateSize = () => {
      if (!wrapperRef.current) return;
      const rect = wrapperRef.current.getBoundingClientRect();
      const w = Math.max(480, Math.floor(rect.width));
      const h = Math.min(560, Math.max(420, Math.floor(w * 0.62)));
      setCanvasSize((prev) => {
        if (Math.abs(prev.width - w) > 2 || Math.abs(prev.height - h) > 2) {
          return { width: w, height: h };
        }
        return prev;
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (wrapperRef.current) ro.observe(wrapperRef.current);
    window.addEventListener("resize", updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  const points = mapData?.points || [];
  const origSet = useMemo(() => new Set((searchData?.original || []).map((x) => x.id)), [searchData]);
  const steerSet = useMemo(() => new Set((searchData?.steered || []).map((x) => x.id)), [searchData]);

  // ─── Robust 2D Bounds (De-congested) ─────────────────────────────
  const bounds2D = useMemo(() => {
    if (!points.length) return { cx: 0, cy: 0, spanX: 1, spanY: 1 };
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const bX = getRobustBounds(xs);
    const bY = getRobustBounds(ys);
    return {
      cx: bX.center,
      cy: bY.center,
      spanX: bX.span,
      spanY: bY.span,
    };
  }, [points]);

  const toCoords2D = useCallback((x, y, w, h) => {
    const { cx, cy, spanX, spanY } = bounds2D;
    let nx = (x - cx) / spanX;
    let ny = (y - cy) / spanY;

    // Gentle non-linear core expansion: unpacks congested dense center
    const r = Math.hypot(nx, ny);
    if (r > 0.0001) {
      const expR = Math.pow(r, 0.76);
      const factor = (expR / r) * (spread * 0.72);
      nx *= factor;
      ny *= factor;
    }

    const availW = (w - 60) / 2;
    const availH = (h - 60) / 2;
    const sx = w / 2 + nx * availW * zoom + pan.x;
    const sy = h / 2 - ny * availH * zoom + pan.y;
    return [sx, sy];
  }, [bounds2D, spread, zoom, pan]);

  // ─── Robust 3D Bounds (De-congested) ─────────────────────────────
  const bounds3D = useMemo(() => {
    if (!points.length) return { cx: 0, cy: 0, cz: 0, maxSpan: 1 };
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const zs = points.map((p) => p.z ?? (Math.sin(p.x * 2.5) * Math.cos(p.y * 2.5) * 0.5));

    const bX = getRobustBounds(xs);
    const bY = getRobustBounds(ys);
    const bZ = getRobustBounds(zs);

    const cx = bX.center;
    const cy = bY.center;
    const cz = bZ.center;
    const maxSpan = Math.max(bX.span, bY.span, bZ.span, 0.001);
    return { cx, cy, cz, maxSpan };
  }, [points]);

  // 3D perspective projection with core de-clustering and spread factor
  const project3D = useCallback((x, y, z, w, h) => {
    const { cx, cy, cz, maxSpan } = bounds3D;
    let nx = (x - cx) / maxSpan;
    let ny = (y - cy) / maxSpan;
    let nz = (z - cz) / maxSpan;

    // Non-linear radial de-congestion:
    // Expands dense congested clusters while preserving angular direction and manifold topology
    const r = Math.hypot(nx, ny, nz);
    if (r > 0.0001) {
      const expR = Math.pow(r, 0.76);
      const factor = (expR / r) * spread;
      nx *= factor;
      ny *= factor;
      nz *= factor;
    }

    // Rotate around Y (yaw)
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const x1 = nx * cosY + nz * sinY;
    const z1 = -nx * sinY + nz * cosY;
    const y1 = ny;

    // Rotate around X (pitch)
    const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    const y2 = y1 * cosX - z1 * sinX;
    const z2 = y1 * sinX + z1 * cosX;
    const x2 = x1;

    // Perspective projection with camera distance
    const cameraDist = 3.2;
    const fov = 3.4;
    const depth = cameraDist + z2;
    const safeDepth = Math.max(0.2, depth);
    const perspective = (fov / safeDepth) * zoom;

    const baseDim = Math.min(w, h);
    // Generous base dimension scaling across the full visualizer canvas
    const sx = w / 2 + x2 * perspective * (baseDim * 0.48) + pan.x;
    const sy = h / 2 - y2 * perspective * (baseDim * 0.48) + pan.y;

    return { sx, sy, zDepth: z2, perspective, visible: depth > 0.05 };
  }, [bounds3D, rotX, rotY, zoom, pan, spread]);

  // ─── Auto-rotation Loop ──────────────────────────────────────────
  useEffect(() => {
    if (!autoRotate || viewDim !== "3d") {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      return;
    }

    const step = () => {
      setRotY((prev) => (prev + 0.004) % (Math.PI * 2));
      animFrameRef.current = requestAnimationFrame(step);
    };

    animFrameRef.current = requestAnimationFrame(step);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [autoRotate, viewDim]);

  // ─── Canvas Renderer ────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);

    if (viewDim === "2d") {
      // ════════════════════════════════════════════════════════════
      // 2D VIEW RENDERING (De-congested with Airy Spacing)
      // ════════════════════════════════════════════════════════════

      // Subtle background grid
      ctx.strokeStyle = "rgba(241, 245, 249, 0.9)";
      ctx.lineWidth = 1;
      const stepGrid = 60;
      for (let gx = 0; gx <= w; gx += stepGrid) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= h; gy += stepGrid) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Draw background points with airy radius and soft opacity
      const proj2DList = [];
      points.forEach((p) => {
        const [cx, cy] = toCoords2D(p.x, p.y, w, h);
        proj2DList.push({ point: p, sx: cx, sy: cy });

        let color = "#94a3b8";
        if (overlay === "distortion" && p.distortion != null) {
          const d = Math.max(0, Math.min(1, p.distortion));
          color = `rgb(${Math.round(239 * d + 59 * (1 - d))}, ${Math.round(68 * d + 130 * (1 - d))}, ${Math.round(68 * d + 246 * (1 - d))})`;
        } else if (overlay !== "none" && p.labels?.[overlay] === 1) {
          const matchedRisk = risks.find((r) => r.id === overlay);
          color = matchedRisk?.color || "#dc2626";
        }

        const isOrig = origSet.has(p.id);
        const isSteer = steerSet.has(p.id);

        ctx.save();
        ctx.globalAlpha = isOrig || isSteer ? 1.0 : 0.42;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, isOrig || isSteer ? 3.8 : 2.2, 0, Math.PI * 2);
        ctx.fill();

        if (isOrig && (activeSet === "before" || !isSteer)) {
          ctx.strokeStyle = "#2563eb";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 7, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (isSteer && (activeSet === "after" || !isOrig)) {
          ctx.strokeStyle = "#ea580c";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Highlight Hovered Point in 2D with High-Contrast Halo
      if (hovered) {
        const hItem = proj2DList.find((item) => item.point.id === hovered.id);
        if (hItem) {
          ctx.save();
          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 3;
          ctx.shadowColor = "rgba(2, 132, 199, 0.75)";
          ctx.shadowBlur = 9;
          ctx.beginPath();
          ctx.arc(hItem.sx, hItem.sy, 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(hItem.sx, hItem.sy, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      projectedPoints2DRef.current = proj2DList;

      // 2D Query vector
      if (searchData?.query_point_before && searchData?.query_point_after) {
        const [qbx, qby] = toCoords2D(searchData.query_point_before[0], searchData.query_point_before[1], w, h);
        const [qax, qay] = toCoords2D(searchData.query_point_after[0], searchData.query_point_after[1], w, h);

        ctx.strokeStyle = "#7c3aed";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(qbx, qby);
        ctx.lineTo(qax, qay);
        ctx.stroke();

        const angle = Math.atan2(qay - qby, qax - qbx);
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath();
        ctx.moveTo(qax, qay);
        ctx.lineTo(qax - 12 * Math.cos(angle - Math.PI / 6), qay - 12 * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(qax - 12 * Math.cos(angle + Math.PI / 6), qay - 12 * Math.sin(angle + Math.PI / 6));
        ctx.fill();

        ctx.fillStyle = "#2563eb";
        ctx.fillRect(qbx - 6, qby - 6, 12, 12);
        ctx.fillStyle = "#ea580c";
        ctx.fillRect(qax - 6, qay - 6, 12, 12);
      }
    } else {
      // ════════════════════════════════════════════════════════════
      // 3D VIEW RENDERING (Spacious Volumetric Projection)
      // ════════════════════════════════════════════════════════════

      // 1. Draw 3D Floor Grid Plane (comfortably positioned below spread cloud)
      const floorY = bounds3D.cy - bounds3D.maxSpan * 1.35 * spread;
      const gridSize = 4;
      const gridSpan = bounds3D.maxSpan * 1.35 * spread;
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(226, 232, 240, 0.7)";

      for (let i = -gridSize; i <= gridSize; i++) {
        const frac = i / gridSize;
        const xVal = bounds3D.cx + gridSpan * frac;
        const zMin = bounds3D.cz - gridSpan;
        const zMax = bounds3D.cz + gridSpan;

        const pStart = project3D(xVal, floorY, zMin, w, h);
        const pEnd = project3D(xVal, floorY, zMax, w, h);
        if (pStart.visible && pEnd.visible) {
          ctx.beginPath();
          ctx.moveTo(pStart.sx, pStart.sy);
          ctx.lineTo(pEnd.sx, pEnd.sy);
          ctx.stroke();
        }

        const zVal = bounds3D.cz + gridSpan * frac;
        const xMin = bounds3D.cx - gridSpan;
        const xMax = bounds3D.cx + gridSpan;
        const pStart2 = project3D(xMin, floorY, zVal, w, h);
        const pEnd2 = project3D(xMax, floorY, zVal, w, h);
        if (pStart2.visible && pEnd2.visible) {
          ctx.beginPath();
          ctx.moveTo(pStart2.sx, pStart2.sy);
          ctx.lineTo(pEnd2.sx, pEnd2.sy);
          ctx.stroke();
        }
      }

      // 2. Draw 3D Coordinate Axes at Floor Origin
      const origin = project3D(bounds3D.cx, floorY, bounds3D.cz, w, h);
      const axisLen = bounds3D.maxSpan * 1.1 * spread;
      const xAxis = project3D(bounds3D.cx + axisLen, floorY, bounds3D.cz, w, h);
      const yAxis = project3D(bounds3D.cx, floorY + axisLen * 1.3, bounds3D.cz, w, h);
      const zAxis = project3D(bounds3D.cx, floorY, bounds3D.cz + axisLen, w, h);

      if (origin.visible) {
        // X-axis (Red)
        ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(origin.sx, origin.sy);
        ctx.lineTo(xAxis.sx, xAxis.sy);
        ctx.stroke();
        ctx.fillStyle = "rgba(239, 68, 68, 0.9)";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText("+X", xAxis.sx + 4, xAxis.sy);

        // Y-axis (Green)
        ctx.strokeStyle = "rgba(34, 197, 94, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(origin.sx, origin.sy);
        ctx.lineTo(yAxis.sx, yAxis.sy);
        ctx.stroke();
        ctx.fillStyle = "rgba(34, 197, 94, 0.9)";
        ctx.fillText("+Y", yAxis.sx, yAxis.sy - 4);

        // Z-axis (Blue)
        ctx.strokeStyle = "rgba(59, 130, 246, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(origin.sx, origin.sy);
        ctx.lineTo(zAxis.sx, zAxis.sy);
        ctx.stroke();
        ctx.fillStyle = "rgba(59, 130, 246, 0.9)";
        ctx.fillText("+Z", zAxis.sx + 4, zAxis.sy);
      }

      // 3. Project and Sort all 3D Data Points by Depth
      const projectedList = [];
      points.forEach((p) => {
        const z = p.z ?? (Math.sin(p.x * 2.5) * Math.cos(p.y * 2.5) * 0.5);
        const proj = project3D(p.x, p.y, z, w, h);
        if (proj.visible) {
          projectedList.push({
            point: p,
            sx: proj.sx,
            sy: proj.sy,
            zDepth: proj.zDepth,
            perspective: proj.perspective,
          });
        }
      });

      // Depth sort: farthest first
      projectedList.sort((a, b) => a.zDepth - b.zDepth);
      projectedPointsRef.current = projectedList;

      // 4. Draw 3D Points with delicate radius and soft alpha
      projectedList.forEach(({ point: p, sx, sy, perspective }) => {
        let color = "#94a3b8";
        if (overlay === "distortion" && p.distortion != null) {
          const d = Math.max(0, Math.min(1, p.distortion));
          color = `rgb(${Math.round(239 * d + 59 * (1 - d))}, ${Math.round(68 * d + 130 * (1 - d))}, ${Math.round(68 * d + 246 * (1 - d))})`;
        } else if (overlay !== "none" && p.labels?.[overlay] === 1) {
          const matchedRisk = risks.find((r) => r.id === overlay);
          color = matchedRisk?.color || "#dc2626";
        }

        const isOrig = origSet.has(p.id);
        const isSteer = steerSet.has(p.id);
        const isSpecial = isOrig || isSteer;

        // Airy point radius & soft transparency prevents congested solid blobs
        const baseR = isSpecial ? 3.8 : 2.0;
        const radius = Math.max(1.4, baseR * perspective * 0.78);
        const alpha = isSpecial ? 1.0 : Math.min(0.75, Math.max(0.28, 0.35 * perspective));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();

        // 3D Ring Focus for Retrieved / Steered items
        if (isOrig && (activeSet === "before" || !isSteer)) {
          ctx.strokeStyle = "#2563eb";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 2.4, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (isSteer && (activeSet === "after" || !isOrig)) {
          ctx.strokeStyle = "#ea580c";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 2.8, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Highlight Hovered Point in 3D with High-Contrast Halo
      if (hovered) {
        const hItem = projectedList.find((item) => item.point.id === hovered.id);
        if (hItem) {
          const baseR = (origSet.has(hItem.point.id) || steerSet.has(hItem.point.id)) ? 3.8 : 2.0;
          const radius = Math.max(1.4, baseR * hItem.perspective * 0.78);

          ctx.save();
          ctx.strokeStyle = "#0284c7";
          ctx.lineWidth = 3;
          ctx.shadowColor = "rgba(2, 132, 199, 0.75)";
          ctx.shadowBlur = 9;
          ctx.beginPath();
          ctx.arc(hItem.sx, hItem.sy, Math.max(8, radius * 2.5), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(hItem.sx, hItem.sy, Math.max(4, radius * 1.2), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. Draw 3D Query Vector (Before -> After)
      if (searchData?.query_point_before && searchData?.query_point_after) {
        const qb = searchData.query_point_before;
        const qa = searchData.query_point_after;
        const pQb = project3D(qb[0], qb[1], qb[2] ?? 0, w, h);
        const pQa = project3D(qa[0], qa[1], qa[2] ?? 0, w, h);

        if (pQb.visible && pQa.visible) {
          // Drop lines to floor plane
          const pQbFloor = project3D(qb[0], floorY, qb[2] ?? 0, w, h);
          const pQaFloor = project3D(qa[0], floorY, qa[2] ?? 0, w, h);

          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "rgba(124, 58, 237, 0.4)";
          ctx.beginPath();
          ctx.moveTo(pQb.sx, pQb.sy);
          ctx.lineTo(pQbFloor.sx, pQbFloor.sy);
          ctx.moveTo(pQa.sx, pQa.sy);
          ctx.lineTo(pQaFloor.sx, pQaFloor.sy);
          ctx.stroke();
          ctx.restore();

          // 3D Vector trajectory
          ctx.save();
          ctx.strokeStyle = "#8b5cf6";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(pQb.sx, pQb.sy);
          ctx.lineTo(pQa.sx, pQa.sy);
          ctx.stroke();

          // 3D Arrowhead
          const angle = Math.atan2(pQa.sy - pQb.sy, pQa.sx - pQb.sx);
          ctx.fillStyle = "#8b5cf6";
          ctx.beginPath();
          ctx.moveTo(pQa.sx, pQa.sy);
          ctx.lineTo(pQa.sx - 13 * Math.cos(angle - Math.PI / 6), pQa.sy - 13 * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(pQa.sx - 13 * Math.cos(angle + Math.PI / 6), pQa.sy - 13 * Math.sin(angle + Math.PI / 6));
          ctx.fill();

          // Query Nodes
          ctx.fillStyle = "#2563eb";
          ctx.shadowColor = "rgba(37, 99, 235, 0.5)";
          ctx.shadowBlur = 8;
          ctx.fillRect(pQb.sx - 6, pQb.sy - 6, 12, 12);

          ctx.fillStyle = "#ea580c";
          ctx.shadowColor = "rgba(234, 88, 12, 0.5)";
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(pQa.sx, pQa.sy - 7);
          ctx.lineTo(pQa.sx + 7, pQa.sy);
          ctx.lineTo(pQa.sx, pQa.sy + 7);
          ctx.lineTo(pQa.sx - 7, pQa.sy);
          ctx.fill();

          // Labels
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#1e293b";
          ctx.font = "bold 11px sans-serif";
          ctx.fillText("Q (Unsteered)", pQb.sx + 8, pQb.sy - 2);
          ctx.fillText("Q (Steered)", pQa.sx + 8, pQa.sy - 2);
          ctx.restore();
        }
      }
    }
  }, [points, overlay, searchData, activeSet, bounds2D, bounds3D, risks, viewDim, rotX, rotY, zoom, pan, spread, project3D, toCoords2D, hovered, canvasSize]);

  // ─── Mouse Handlers (Orbit, Pan, Zoom, Accurate Hit-Testing) ────────────────
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragMode(e.button === 2 || e.shiftKey ? "pan" : "rotate");
    setLastMouse({ x: e.clientX, y: e.clientY });
    setHovered(null);
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !points.length) return;

    const canvasRect = canvas.getBoundingClientRect();
    if (!canvasRect.width || !canvasRect.height) return;

    // Scaling ratio between canvas internal resolution (buffer) and CSS display pixels
    const scaleX = canvas.width / canvasRect.width;
    const scaleY = canvas.height / canvasRect.height;

    // Mouse position in CSS display pixels relative to canvas
    const mouseCssX = e.clientX - canvasRect.left;
    const mouseCssY = e.clientY - canvasRect.top;

    if (isDragging) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      setLastMouse({ x: e.clientX, y: e.clientY });

      if (viewDim === "3d") {
        if (dragMode === "pan") {
          setPan((prev) => ({ x: prev.x + dx * scaleX, y: prev.y + dy * scaleY }));
        } else {
          setRotY((prev) => (prev + dx * 0.007) % (Math.PI * 2));
          setRotX((prev) => Math.max(-1.3, Math.min(1.3, prev + dy * 0.007)));
        }
      } else {
        // 2D Pan
        setPan((prev) => ({ x: prev.x + dx * scaleX, y: prev.y + dy * scaleY }));
      }
      return;
    }

    // Hit-testing / Raycasting in display pixel space
    // Strict proximity threshold: 10 display pixels around point center.
    // Finds the strictly closest contract point under the cursor; blank space (>10px) is ignored.
    const hitThresholdCss = 10;
    let closest = null;
    let minD = hitThresholdCss;

    if (viewDim === "2d") {
      const list2D = projectedPoints2DRef.current || [];
      for (let i = 0; i < list2D.length; i++) {
        const item = list2D[i];
        const pScreenX = item.sx / scaleX;
        const pScreenY = item.sy / scaleY;
        const d = Math.hypot(mouseCssX - pScreenX, mouseCssY - pScreenY);
        if (d < minD) {
          minD = d;
          closest = item.point;
        }
      }
    } else {
      const list3D = projectedPointsRef.current || [];
      for (let i = 0; i < list3D.length; i++) {
        const item = list3D[i];
        const pScreenX = item.sx / scaleX;
        const pScreenY = item.sy / scaleY;
        const d = Math.hypot(mouseCssX - pScreenX, mouseCssY - pScreenY);
        if (d < minD) {
          minD = d;
          closest = item.point;
        }
      }
    }

    setHovered(closest);

    // Compute tooltip position relative to wrapper container
    const wrapperRect = wrapper ? wrapper.getBoundingClientRect() : canvasRect;
    const wrapperMouseX = e.clientX - wrapperRect.left;
    const wrapperMouseY = e.clientY - wrapperRect.top;

    let tx = wrapperMouseX + 16;
    let ty = wrapperMouseY - 14;

    // Viewport-aware boundary clamping so tooltip never overflows or clips
    if (tx + 290 > wrapperRect.width) {
      tx = Math.max(10, wrapperMouseX - 296);
    }
    if (ty < 12) {
      ty = wrapperMouseY + 20;
    }
    if (ty + 180 > wrapperRect.height) {
      ty = Math.max(12, wrapperRect.height - 190);
    }

    setTooltipPos({ x: tx, y: ty });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const zoomDelta = -e.deltaY * 0.0012;
    setZoom((prev) => Math.min(3.8, Math.max(0.4, prev + zoomDelta)));
  };

  const resetCamera = () => {
    setRotX(0.35);
    setRotY(-0.62);
    setZoom(1.05);
    setPan({ x: 0, y: 0 });
    setSpread(1.9);
    setAutoRotate(false);
  };

  const note = searchData?.method_note || mapData?.method_note;

  return (
    <div className="panel map-panel">
      {/* ── Toolbar ── */}
      <div className="map-toolbar">
        {/* Corpus Source (Dataset vs Uploaded Contract) */}
        <div className="toolbar-group">
          <label>Corpus:</label>
          <div className="btn-group">
            <button
              onClick={() => onCorpusSourceChange && onCorpusSourceChange("dataset")}
              className={`btn toggle-btn ${corpusSource === "dataset" ? "active" : ""}`}
              title="CUAD Benchmark Dataset (2,000 clauses)"
            >
              CUAD Dataset
            </button>
            <button
              onClick={() => uploadedInfo?.loaded && onCorpusSourceChange && onCorpusSourceChange("uploaded")}
              className={`btn toggle-btn ${corpusSource === "uploaded" ? "active" : ""}`}
              disabled={!uploadedInfo?.loaded}
              title={uploadedInfo?.loaded ? `Uploaded Contract: ${uploadedInfo.filename}` : "Upload a contract on Dashboard first"}
              style={{
                borderColor: corpusSource === "uploaded" ? "#16a34a" : undefined,
                backgroundColor: corpusSource === "uploaded" ? "#16a34a" : undefined,
                color: corpusSource === "uploaded" ? "#ffffff" : undefined,
                opacity: uploadedInfo?.loaded ? 1 : 0.5,
              }}
            >
              {uploadedInfo?.loaded ? `Uploaded (${uploadedInfo.clauses_count})` : "Uploaded (None)"}
            </button>
          </div>
        </div>

        {/* 2D vs 3D Dimension Switcher */}
        <div className="toolbar-group">
          <label>View:</label>
          <div className="btn-group">
            <button
              onClick={() => setViewDim("3d")}
              className={`btn toggle-btn ${viewDim === "3d" ? "active" : ""}`}
              style={{ fontWeight: 600 }}
              title="Interactive 3D Semantic Projection"
            >
              3D Space
            </button>
            <button
              onClick={() => setViewDim("2d")}
              className={`btn toggle-btn ${viewDim === "2d" ? "active" : ""}`}
              style={{ fontWeight: 600 }}
              title="Classic 2D Map Projection"
            >
              2D Map
            </button>
          </div>
        </div>

        {/* Algorithm: PCA / UMAP */}
        <div className="toolbar-group">
          <label>Algorithm:</label>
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

        {/* Spread / De-congestion Selector */}
        <div className="toolbar-group">
          <label>Spacing:</label>
          <div className="btn-group">
            {[
              { label: "Normal", val: 1.1 },
              { label: "Expanded", val: 1.9 },
              { label: "Wide", val: 2.7 },
            ].map((opt) => (
              <button
                key={opt.val}
                onClick={() => setSpread(opt.val)}
                className={`btn toggle-btn ${spread === opt.val ? "active" : ""}`}
                title={`Spread factor ${opt.val}x to de-congest point clusters`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="toolbar-group">
          <label>Zoom:</label>
          <div className="btn-group">
            <button
              onClick={() => setZoom((prev) => Math.max(0.4, prev - 0.2))}
              className="btn toggle-btn"
              title="Zoom out"
            >
              −
            </button>
            <button
              onClick={() => setZoom(1.05)}
              className="btn toggle-btn"
              title="Reset Zoom to 100%"
              style={{ fontSize: "0.74rem" }}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              onClick={() => setZoom((prev) => Math.min(3.8, prev + 0.2))}
              className="btn toggle-btn"
              title="Zoom in"
            >
              +
            </button>
          </div>
        </div>

        {/* Overlay Selector */}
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

        {/* Ring Focus */}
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

        {/* 3D Orbit Controls */}
        {viewDim === "3d" && (
          <div className="toolbar-group" style={{ marginLeft: "auto" }}>
            <button
              onClick={() => setAutoRotate((prev) => !prev)}
              className={`btn toggle-btn ${autoRotate ? "active" : ""}`}
              title="Toggle continuous 3D rotation"
              style={{ display: "flex", alignItems: "center", gap: 4 }}
            >
              <span>{autoRotate ? "⏸" : "▶"}</span>
              <span>{autoRotate ? "Pause" : "Rotate"}</span>
            </button>
            <button
              onClick={resetCamera}
              className="btn toggle-btn"
              title="Reset 3D camera orientation and spread"
            >
              ↺ Reset
            </button>
          </div>
        )}
      </div>

      {/* ── Canvas Visualizer ── */}
      <div className="canvas-wrapper" ref={wrapperRef} style={{ position: "relative" }}>
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onWheel={handleWheel}
          onContextMenu={(e) => e.preventDefault()}
          onMouseLeave={() => {
            setIsDragging(false);
            setHovered(null);
          }}
          style={{
            width: "100%",
            height: `${canvasSize.height}px`,
            display: "block",
            cursor: isDragging ? "grabbing" : "crosshair",
          }}
        />

        {/* Controls HUD Badge */}
        <div
          style={{
            position: "absolute",
            bottom: 8,
            left: 10,
            pointerEvents: "none",
            fontSize: "0.72rem",
            color: "#64748b",
            background: "rgba(255, 255, 255, 0.92)",
            padding: "3px 9px",
            borderRadius: "6px",
            border: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            gap: 8,
            backdropFilter: "blur(4px)",
            zIndex: 5,
          }}
        >
          <span>
            {viewDim === "3d"
              ? "🌐 3D Space: Drag to rotate • Wheel to zoom • Shift+Drag to pan"
              : "🗺️ 2D Map: Drag to pan • Wheel to zoom"}
          </span>
          <span style={{ color: "#cbd5e1" }}>|</span>
          <span style={{ fontWeight: 600, color: "#475569" }}>
            Spacing: {spread === 1.1 ? "Normal" : spread === 1.9 ? "Expanded" : "Wide"} ({spread}x)
          </span>
        </div>

        {/* Interactive Tooltip */}
        {hovered && (
          <div className="map-tooltip" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
            <div className="tooltip-title" style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <span>{hovered.contract}</span>
              {hovered.page != null && (
                <span style={{ fontSize: "0.7rem", background: "#f1f5f9", padding: "1px 6px", borderRadius: "4px", color: "#64748b" }}>
                  Page {hovered.page}
                </span>
              )}
            </div>
            <div className="tooltip-snippet">{hovered.snippet}</div>
            <div style={{ marginTop: 4, display: "flex", gap: 8, fontSize: "0.72rem", color: "#94a3b8" }}>
              <span>X: {hovered.x?.toFixed(2)}</span>
              <span>Y: {hovered.y?.toFixed(2)}</span>
              {hovered.z != null && <span>Z: {hovered.z?.toFixed(2)}</span>}
            </div>
            {hovered.distortion != null && (
              <div className="tooltip-distortion" style={{ marginTop: 2 }}>
                Distortion: {hovered.distortion.toFixed(3)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Distortion Legend ── */}
      {overlay === "distortion" && (
        <div className="distortion-legend">
          <span>Low Distortion (0.0)</span>
          <div className="legend-bar" />
          <span>High Distortion (1.0)</span>
        </div>
      )}

      {/* ── Method Note ── */}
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

      {/* ── Faithfulness Indicator ── */}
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
