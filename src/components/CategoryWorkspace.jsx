import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, Info, Upload, X } from 'lucide-react';
import CategoryLogo from './CategoryLogo';
import ImageToolEditor from './ImageToolEditor';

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
    const dur = reduced ? 0.12 : 0.42;

    const ctx = gsap.context(() => {
      gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: dur, ease: 'power2.out' });
      gsap.fromTo(
        panelRef.current,
        { scale: 0.35, opacity: 0, borderRadius: '2.5rem' },
        { scale: 1, opacity: 1, borderRadius: '1.75rem', duration: dur, ease: 'power3.out' }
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
    if (!selectedTool || !toolViewRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.fromTo(
      toolViewRef.current,
      { scale: 0.92, opacity: 0 },
      { scale: 1, opacity: 1, duration: reduced ? 0.1 : 0.3, ease: 'power3.out' }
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
    const dur = reduced ? 0.1 : 0.32;

    gsap.to(backdropRef.current, { opacity: 0, duration: dur, ease: 'power2.in' });
    gsap.to(panelRef.current, {
      scale: 0.35,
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
    <div className="fixed inset-0 z-40 flex items-center justify-center p-6 sm:p-10 md:p-14">
      {/* Lightly blurred backdrop so the grouped background & sun/moon remain recognizable */}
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
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-4 pr-14 md:px-8">
          {selectedTool && (
            <button
              type="button"
              onClick={() => {
                setSelectedTool(null);
                setUploadedFile(null);
              }}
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

        {/* Body */}
        <div className="flex-1 overflow-visible p-6 md:p-8">
          {!selectedTool ? (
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
            <div ref={toolViewRef} className="mx-auto flex h-full max-w-3xl flex-col">
              {!uploadedFile ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                  className="m-auto flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-white/25 bg-white/5 p-12 text-center transition-colors hover:border-white/45 hover:bg-white/10"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={category.id === 'images' ? 'image/*' : undefined}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Upload className="mb-4 h-10 w-10 text-white/75" />
                  <p className="text-base font-semibold text-white">
                    Upload, drop, or paste (Ctrl+V)
                  </p>
                </div>
              ) : category.id === 'images' ? (
                <ImageToolEditor
                  tool={selectedTool}
                  file={uploadedFile}
                  onResetFile={() => setUploadedFile(null)}
                />
              ) : (
                <div className="m-auto text-center text-sm text-white/75">
                  <p className="font-semibold text-white">{uploadedFile.name}</p>
                  <p className="mt-1">{(uploadedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
