import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, Upload, X } from 'lucide-react';
import CategoryLogo from './CategoryLogo';

export default function CategoryWorkspace({ category, onClose }) {
  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const toolViewRef = useRef(null);
  const fileInputRef = useRef(null);
  const isClosingRef = useRef(false);

  const [selectedTool, setSelectedTool] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduced ? 0.12 : 0.45;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: dur, ease: 'power2.out' }
      );
      gsap.fromTo(
        panelRef.current,
        { scale: 0.32, opacity: 0, borderRadius: '2.5rem' },
        { scale: 1, opacity: 1, borderRadius: '1.75rem', duration: dur, ease: 'power3.out' }
      );
    });

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        handleClose();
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
    if (!selectedTool || !toolViewRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.fromTo(
      toolViewRef.current,
      { scale: 0.9, opacity: 0 },
      { scale: 1, opacity: 1, duration: reduced ? 0.1 : 0.35, ease: 'power3.out' }
    );
  }, [selectedTool]);

  useEffect(() => {
    if (!selectedTool) return;
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) {
            setUploadedFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [selectedTool]);

  const handleClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduced ? 0.1 : 0.35;

    gsap.to(backdropRef.current, { opacity: 0, duration: dur, ease: 'power2.in' });
    gsap.to(panelRef.current, {
      scale: 0.32,
      opacity: 0,
      borderRadius: '2.5rem',
      duration: dur,
      ease: 'power3.in',
      onComplete: onClose,
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setUploadedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) setUploadedFile(file);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 md:p-8">
      {/* Blurred backdrop keeping the grouped background & sun/moon visible underneath */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-2xl"
      />

      {/* Zoomed-in Category Box */}
      <section
        ref={panelRef}
        aria-label={`${category.title} workspace`}
        className="relative z-10 flex h-full w-full flex-col overflow-hidden border border-white/20 bg-black/45 text-white shadow-2xl backdrop-blur-xl will-change-transform"
        style={{
          boxShadow: `0 30px 90px -15px rgba(0,0,0,0.7), inset 0 1px 1px rgba(255,255,255,0.14)`,
        }}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 md:px-8 md:py-5">
          <div className="flex items-center gap-3 md:gap-4">
            {selectedTool && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTool(null);
                  setUploadedFile(null);
                }}
                aria-label="Back to tools"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="scale-75 origin-left">
              <CategoryLogo color={category.color} />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight md:text-2xl">
                {selectedTool ? selectedTool.name : category.title}
              </h2>
              <p className="text-xs text-white/65 md:text-sm">
                {selectedTool ? selectedTool.description : category.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close category workspace"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-all hover:scale-105 hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 md:p-8">
          {!selectedTool ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {category.tools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setSelectedTool(tool)}
                  className="group flex flex-col items-start justify-between rounded-2xl border border-white/15 bg-white/5 p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
                >
                  <div>
                    <span
                      className="mb-3 inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <h3 className="mb-1.5 text-base font-semibold text-white group-hover:text-white">
                      {tool.name}
                    </h3>
                    <p className="text-xs leading-relaxed text-white/65">
                      {tool.description}
                    </p>
                  </div>
                  <span className="mt-4 text-xs font-medium text-white/50 transition-colors group-hover:text-white/90">
                    Open tool →
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div ref={toolViewRef} className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/25 bg-white/5 p-10 text-center transition-colors hover:border-white/45 hover:bg-white/10"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="mb-4 h-10 w-10 text-white/70" />
                {uploadedFile ? (
                  <>
                    <p className="text-lg font-semibold text-white">{uploadedFile.name}</p>
                    <p className="mt-1 text-sm text-white/65">
                      {(uploadedFile.size / 1024).toFixed(1)} KB — ready for {selectedTool.name}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-lg font-semibold text-white">
                      Upload, drop, or paste (Ctrl+V) a file
                    </p>
                    <p className="mt-1 text-sm text-white/60">
                      {selectedTool.name} controls will be wired here next.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
