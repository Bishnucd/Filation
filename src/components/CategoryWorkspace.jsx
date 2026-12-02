import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, Info, Link2, Plus, Trash2, Upload, X } from 'lucide-react';
import CategoryLogo from './CategoryLogo';
import ImageToolEditor from './ImageToolEditor';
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
  const fileInputRef = useRef(null);
  const isClosingRef = useRef(false);

  const [selectedFileId, setSelectedFileId] = useState(
    () => safeFiles[0]?.id ?? null
  );
  const [selectedTool, setSelectedTool] = useState(null);
  const [showAddInput, setShowAddInput] = useState(safeFiles.length === 0);
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');

  const activeFileItem = safeFiles.find((item) => item.id === selectedFileId) || null;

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
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('keydown', handleEscape);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            setSelectedFileId(addedId);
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
    let lastId = null;
    Array.from(fileList).forEach((file) => {
      lastId = onAddFile(file);
    });
    if (lastId) {
      setSelectedFileId(lastId);
      setShowAddInput(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleUrlImport = async (e) => {
    e.preventDefault();
    setUrlError('');
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const res = await fetch(trimmed);
      if (!res.ok) throw new Error('Fetch failed');
      const blob = await res.blob();
      const name = trimmed.split('/').pop()?.split('?')[0] || 'imported-image.png';
      const file = new File([blob], name, { type: blob.type || 'image/png' });
      const addedId = onAddFile(file);
      setSelectedFileId(addedId);
      setUrlInput('');
      setShowAddInput(false);
    } catch {
      setUrlError('Unable to fetch URL (CORS or invalid link).');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 md:p-5">
      {/* Lightly blurred backdrop leaving a slim border of the grouped background */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="absolute inset-0 bg-black/15 backdrop-blur-[5px]"
      />

      {/* Zoomed-in Category Box */}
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
          {selectedTool && (
            <button
              type="button"
              onClick={() => setSelectedTool(null)}
              aria-label="Back to tools"
              className="p-1 text-white/75 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="scale-75 origin-left">
            <CategoryLogo color={category.color} />
          </div>
          <h2 className="text-xl font-bold tracking-tight md:text-2xl">
            {selectedTool ? selectedTool.shortName : category.title}
          </h2>
        </div>

        {/* Safe Space Strip (shown whenever files exist and not inside an active editor) */}
        {safeFiles.length > 0 && !selectedTool && (
          <div className="flex items-center gap-3 overflow-x-auto border-b border-white/10 bg-black/20 px-5 py-3 md:px-7">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-white/50">
              Safe Space
            </span>
            {safeFiles.map((item) => {
              const isSelected = item.id === selectedFileId && !showAddInput;
              return (
                <div key={item.id} className="group/safe relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFileId(item.id);
                      setShowAddInput(false);
                    }}
                    className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border transition-all ${
                      isSelected
                        ? 'scale-105 border-white ring-2 ring-white/40'
                        : 'border-white/20 opacity-75 hover:opacity-100'
                    }`}
                    title={item.file.name}
                  >
                    {item.previewUrl ? (
                      <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                    ) : (
                      <span className="truncate px-1 text-[10px] text-white/80">{item.file.name}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(item.id);
                      if (selectedFileId === item.id) {
                        const remaining = safeFiles.filter((f) => f.id !== item.id);
                        setSelectedFileId(remaining[0]?.id ?? null);
                        if (remaining.length === 0) setShowAddInput(true);
                      }
                    }}
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white/80 hover:text-white group-hover/safe:flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

            {/* + Add More Button */}
            <button
              type="button"
              onClick={() => setShowAddInput(true)}
              aria-label="Add more files"
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-dashed transition-colors ${
                showAddInput
                  ? 'border-white bg-white/15 text-white'
                  : 'border-white/30 bg-white/5 text-white/70 hover:border-white/60 hover:text-white'
              }`}
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-visible p-5 md:p-7">
          {/* View 1: Upload / Drop / Paste / URL Input */}
          {(showAddInput || !activeFileItem) && !selectedTool ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center gap-5">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/25 bg-white/5 p-10 text-center transition-colors hover:border-white/50 hover:bg-white/10"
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

              <form onSubmit={handleUrlImport} className="flex w-full gap-2">
                <div className="flex flex-1 items-center rounded-xl border border-white/20 bg-white/5 px-3.5 py-2">
                  <Link2 className="mr-2.5 h-4 w-4 shrink-0 text-white/50" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Or paste a direct file URL..."
                    className="w-full bg-transparent text-xs text-white placeholder-white/40 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                >
                  Load
                </button>
              </form>
              {urlError && <p className="text-xs text-red-300">{urlError}</p>}
            </div>
          ) : !selectedTool ? (
            /* View 2: 10 Heading-Only Tool Cards for the selected Safe Space file */
            <div className="grid h-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {category.tools.map((tool) => (
                <div
                  key={tool.id}
                  onClick={() => setSelectedTool(tool)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedTool(tool);
                  }}
                  className="group relative flex cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-white/5 p-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/15"
                >
                  {/* Top-Right Hover Info Icon */}
                  <div
                    className="group/info absolute right-2.5 top-2.5 z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`About ${tool.name}`}
                      className="p-0.5 text-white/45 transition-colors hover:text-white focus:outline-none"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                    <div className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-white/20 bg-neutral-900/95 p-3 text-left text-xs leading-relaxed text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/info:opacity-100 group-focus-within/info:opacity-100">
                      <p className="mb-1 font-semibold text-white">{tool.name}</p>
                      <p className="text-white/75">{tool.description}</p>
                    </div>
                  </div>

                  {/* Heading Only */}
                  <h3 className="text-base font-semibold tracking-tight text-white md:text-lg">
                    {tool.shortName}
                  </h3>
                </div>
              ))}
            </div>
          ) : (
            /* View 3: Active Tool Editor */
            <div className="mx-auto flex h-full max-w-4xl flex-col">
              {category.id === 'images' && activeFileItem ? (
                <ImageToolEditor
                  tool={selectedTool}
                  file={activeFileItem.file}
                  onResetFile={() => {
                    setSelectedTool(null);
                    setShowAddInput(true);
                  }}
                />
              ) : (
                <UniversalToolEditor
                  category={category}
                  tool={selectedTool}
                  file={activeFileItem.file}
                  onResetFile={() => {
                    setSelectedTool(null);
                    setShowAddInput(true);
                  }}
                />
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
