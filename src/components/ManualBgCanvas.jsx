import React, { useEffect, useRef, useState } from 'react';

export default function ManualBgCanvas({ img, mode, brushSize, zoom, tolerance, undoSignal, onChangeBlob }) {
  const canvasRef = useRef(null);
  const origCanvasRef = useRef(null);
  const historyRef = useRef([]);
  const drawingRef = useRef(false);
  const [dims, setDims] = useState({ w: 0, h: 0 });

  // Initialize working canvas & original pixel reference
  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    setDims({ w, h });

    const orig = document.createElement('canvas');
    orig.width = w;
    orig.height = h;
    orig.getContext('2d').drawImage(img, 0, 0);
    origCanvasRef.current = orig;

    const canvas = canvasRef.current;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    // Apply initial auto background removal based on corner color
    const imageData = ctx.getImageData(0, 0, w, h);
    const { data } = imageData;
    const [r0, g0, b0] = [data[0], data[1], data[2]];
    for (let i = 0; i < data.length; i += 4) {
      if (Math.hypot(data[i] - r0, data[i + 1] - g0, data[i + 2] - b0) <= tolerance) {
        data[i + 3] = 0;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    historyRef.current = [ctx.getImageData(0, 0, w, h)];

    canvas.toBlob((blob) => {
      if (blob) onChangeBlob(blob, w, h);
    }, 'image/png');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, tolerance]);

  // Handle Undo
  useEffect(() => {
    if (!undoSignal || !canvasRef.current || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    const canvas = canvasRef.current;
    canvas.getContext('2d').putImageData(prev, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onChangeBlob(blob, canvas.width, canvas.height);
    }, 'image/png');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoSignal]);

  const paintAt = (e) => {
    const canvas = canvasRef.current;
    const orig = origCanvasRef.current;
    if (!canvas || !orig) return;

    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const r = Math.max(4, (brushSize / 100) * Math.min(canvas.width, canvas.height) * 0.25);

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    if (mode === 'erase') {
      ctx.clearRect(cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.drawImage(orig, cx - r, cy - r, r * 2, r * 2, cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  };

  const commitStroke = () => {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const snap = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    historyRef.current = [...historyRef.current.slice(-14), snap];
    canvas.toBlob((blob) => {
      if (blob) onChangeBlob(blob, canvas.width, canvas.height);
    }, 'image/png');
  };

  return (
    <div
      className="relative flex max-h-52 max-w-[44vw] items-center justify-center overflow-auto rounded-xl border border-white/25 bg-[linear-gradient(45deg,#222_25%,transparent_25%),linear-gradient(-45deg,#222_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222_75%),linear-gradient(-45deg,transparent_75%,#222_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] sm:max-w-[300px]"
      title={dims.w ? `${dims.w}×${dims.h}` : ''}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          drawingRef.current = true;
          paintAt(e);
        }}
        onPointerMove={(e) => {
          if (drawingRef.current) paintAt(e);
        }}
        onPointerUp={commitStroke}
        onPointerLeave={commitStroke}
        className="max-h-52 cursor-crosshair object-contain transition-transform duration-150"
        style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
      />
    </div>
  );
}
