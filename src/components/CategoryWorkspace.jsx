import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Check, Info, Plus, Trash2, Upload, X } from 'lucide-react';
import CategoryLogo from './CategoryLogo';
import ImageToolEditor from './ImageToolEditor';
import PdfToolEditor from './PdfToolEditor';
import UniversalToolEditor from './UniversalToolEditor';

export default function CategoryWorkspace({
  category,
  safeFiles,
  onAddFile,
  onRemoveFile,
  onClose,
}) {
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const innerModalRef = useRef(null);
  const fileInputRef = useRef(null);
  const isClosingRef = useRef(false);
  const isClosingToolRef = useRef(false);

  const [selectedIds, setSelectedIds] = useState(() =>
    safeFiles[0] ? [safeFiles[0].id] : []
  );
  const [selectedTool, setSelectedTool] = useState(null);
  const selectedToolRef = useRef(null);
  selectedToolRef.current = selectedTool;
  const [showAddInput, setShowAddInput] = useState(safeFiles.length === 0);

  const selectedItems = safeFiles.filter((item) => selectedIds.includes(item.id));
  const primaryItem = selectedItems[0] || null;

  const handleCloseTool = () => {
    if (isClosingToolRef.current || !innerModalRef.current) {
      setSelectedTool(null);
      return;
    }
    isClosingToolRef.current = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.to(innerModalRef.current, {
      scale: 0.45,
      opacity: 0,
      borderRadius: '2.5rem',
      duration: reduced ? 0.1 : 0.28,
      ease: 'power3.in',
      onComplete: () => {
        isClosingToolRef.current = false;
        setSelectedTool(null);
      },
    });
  };

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduced ? 0.12 : 0.4;

    const ctx = gsap.context(() => {
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: dur, ease: 'power2.out' });
      gsap.fromTo(
        panelRef.current,
        { scale: 0.4, opacity: 0, borderRadius: '2.5rem' },
        { scale: 1, opacity: 1, borderRadius: '1.5rem', duration: dur, ease: 'power3.out' }
      );
    });

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        if (selectedToolRef.current) handleCloseTool();
        else handleClose();
      }
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('keydown', handleEscape);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedTool || !innerModalRef.current) return;
    isClosingToolRef.current = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.fromTo(
      innerModalRef.current,
      { scale: 0.45, opacity: 0, borderRadius: '2.5rem' },
      { scale: 1, opacity: 1, borderRadius: '1.5rem', duration: reduced ? 0.1 : 0.34, ease: 'power3.out' }
    );
  }, [selectedTool]);

  useEffect(() => {
    const handlePaste = (e) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) {
            const addedId = onAddFile(file);
            setSelectedIds((prev) => [...prev, addedId]);
            setShowAddInput(false);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onAddFile]);

  const handleClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduced ? 0.1 : 0.3;

    gsap.to(backdropRef.current, { opacity: 0, duration: dur, ease: 'power2.in' });
    gsap.to(panelRef.current, {
      scale: 0.4,
      opacity: 0,
      borderRadius: '2.5rem',
      duration: dur,
      ease: 'power3.in',
      onComplete: onClose,
    });
  };

  const handleFilesSelected = (fileList) => {
    if (!fileList?.length) return;
    const newIds = Array.from(fileList).map((file) => onAddFile(file));
    if (newIds.length) {
      setSelectedIds((prev) => [...prev, ...newIds]);
      setShowAddInput(false);
    }
  };

  const toggleFileSelection = (id) => {
    setShowAddInput(false);
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 md:p-5">
      {/* Lightly blurred backdrop leaving a slim border of the grouped background */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="absolute inset-0 bg-black/15 backdrop-blur-[5px]"
      />

      {/* Outer Zoomed-In Category Popup */}
      <section
        ref={panelRef}
        aria-label={`${category.title} workspace`}
        className="relative z-10 flex h-full w-full flex-col border border-white/20 bg-black/30 text-white shadow-2xl backdrop-blur-md will-change-transform"
        style={{
          boxShadow: '0 28px 80px -15px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.14)',
        }}
      >
        {/* Bare X Close Button at the very top-right edge */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close category workspace"
          className="absolute right-4 top-4 z-30 p-1 text-white/75 transition-colors hover:text-white focus:outline-none"
        >
          <X className="h-6 w-6" />
        </button>

        {/* Top Bar */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-3.5 pr-14 md:px-7">
          <div className="scale-75 origin-left">
            <CategoryLogo color={category.color} />
          </div>
          <h2 className="text-xl font-bold tracking-tight md:text-2xl">
            {category.title}
          </h2>
        </div>

        {/* Safe Space Strip (Larger, clearly visible & multi-select enabled) */}
        {safeFiles.length > 0 && (
          <div className="flex items-center gap-4 overflow-x-auto border-b border-white/10 bg-black/25 px-5 py-4 md:px-7">
            <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-white/60">
              Safe Space
            </span>
            {safeFiles.map((item) => {
              const isSelected = selectedIds.includes(item.id) && !showAddInput;
              return (
                <div key={item.id} className="group/safe relative shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFileSelection(item.id)}
                    className={`relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border transition-all ${
                      isSelected
                        ? 'scale-105 border-white ring-2 ring-white/50'
                        : 'border-white/20 opacity-70 hover:opacity-100'
                    }`}
                    title={item.file.name}
                  >
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                    ) : (
                      <span className="truncate px-1.5 text-xs text-white/85">{item.file.name}</span>
                    )}
                    {isSelected && (
                      <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black shadow">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(item.id);
                      setSelectedIds((prev) => {
                        const next = prev.filter((id) => id !== item.id);
                        const remaining = safeFiles.filter((f) => f.id !== item.id);
                        if (next.length === 0 && remaining[0]) return [remaining[0].id];
                        if (remaining.length === 0) setShowAddInput(true);
                        return next;
                      });
                    }}
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute -right-1.5 -top-1.5 hidden h-6 w-6 items-center justify-center rounded-full bg-black/85 text-white/85 hover:text-white group-hover/safe:flex"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}

            {/* + Add More Button */}
            <button
              type="button"
              onClick={() => setShowAddInput(true)}
              aria-label="Add more files"
              className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed transition-colors ${
                showAddInput
                  ? 'border-white bg-white/15 text-white'
                  : 'border-white/30 bg-white/5 text-white/70 hover:border-white/60 hover:text-white'
              }`}
            >
              <Plus className="h-6 w-6" />
            </button>

            {safeFiles.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setShowAddInput(false);
                  setSelectedIds(
                    selectedIds.length === safeFiles.length
                      ? [safeFiles[0].id]
                      : safeFiles.map((f) => f.id)
                  );
                }}
                className="ml-auto shrink-0 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white/85 hover:bg-white/20 hover:text-white"
              >
                {selectedIds.length === safeFiles.length ? 'Deselect All' : 'Select All'}
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-visible p-5 md:p-7">
          {showAddInput || !primaryItem ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/25 bg-white/5 p-12 text-center transition-colors hover:border-white/50 hover:bg-white/10"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={category.id === 'images' ? 'image/*' : undefined}
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  className="hidden"
                />
                <Upload className="mb-3 h-10 w-10 text-white/80" />
                <p className="text-base font-semibold text-white">
                  Upload, Drag &amp; Drop, or Paste (Ctrl+V)
                </p>
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center overflow-y-auto py-2">
              <div className="grid w-full max-w-7xl grid-cols-2 place-items-center gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5 lg:gap-6">
                {category.tools.map((tool) => (
                  <div
                    key={tool.id}
                    onClick={() => setSelectedTool(tool)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedTool(tool);
                    }}
                    className="group relative flex aspect-square w-full max-w-[165px] cursor-pointer items-center justify-center rounded-3xl border border-white/20 bg-white/10 p-4 text-center transition-all duration-200 hover:-translate-y-1 hover:border-white/40 hover:bg-white/15 sm:max-w-[210px] md:p-6 lg:max-w-[260px]"
                  >
                    {/* Top-Right Hover Info Icon */}
                    <div
                      className="group/info absolute right-3 top-3 z-20"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`About ${tool.name}`}
                        className="p-0.5 text-white/45 transition-colors hover:text-white focus:outline-none"
                      >
                        <Info className="h-4 w-4 sm:h-5 sm:w-5" />
                      </button>
                      <div className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-white/20 bg-neutral-900/95 p-3 text-left text-xs leading-relaxed text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/info:opacity-100 group-focus-within/info:opacity-100">
                        <p className="mb-1 font-semibold text-white">{tool.name}</p>
                        <p className="text-white/75">{tool.description}</p>
                      </div>
                    </div>

                    <h3 className="text-base font-semibold tracking-tight text-white sm:text-lg md:text-xl lg:text-2xl">
                      {tool.shortName}
                    </h3>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Second Nested Popup — exact same inset step from 1st popup as 1st popup has from screen edges, zero extra background dimming */}
      {selectedTool && primaryItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-8 md:p-10">
          <div
            onClick={handleCloseTool}
            className="absolute inset-0 bg-transparent"
          />
          <section
            ref={innerModalRef}
            aria-label={`${selectedTool.shortName} editor`}
            className="relative z-10 flex h-full w-full flex-col border border-white/20 bg-black/30 p-5 text-white shadow-2xl backdrop-blur-md md:p-7 will-change-transform"
            style={{
              boxShadow: '0 28px 80px -15px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.14)',
            }}
          >
            <button
              type="button"
              onClick={handleCloseTool}
              aria-label="Close tool editor"
              className="absolute right-4 top-4 z-30 p-1 text-white/75 transition-colors hover:text-white focus:outline-none"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="mb-4 pr-10 text-lg font-bold tracking-tight md:text-xl">
              {selectedTool.shortName}
            </h3>

            <div className="flex-1 overflow-hidden">
              {category.id === 'images' ? (
                <ImageToolEditor
                  tool={selectedTool}
                  files={selectedItems.map((i) => i.file)}
                  onResetFile={() => {
                    setSelectedTool(null);
                    setShowAddInput(true);
                  }}
                />
              ) : category.id === 'pdfs' ? (
                <PdfToolEditor
                  tool={selectedTool}
                  files={selectedItems.map((i) => i.file)}
                  onResetFile={() => {
                    setSelectedTool(null);
                    setShowAddInput(true);
                  }}
                />
              ) : (
                <UniversalToolEditor
                  category={category}
                  tool={selectedTool}
                  files={selectedItems.map((i) => i.file)}
                  onResetFile={() => {
                    setSelectedTool(null);
                    setShowAddInput(true);
                  }}
                />
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
