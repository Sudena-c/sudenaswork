import React, { useState, useRef, useEffect } from 'react';
import { DeliverableGroup, DeliverableItem } from '../types';

interface PosterShelfProps {
  group: DeliverableGroup;
  onImageClick: (url: string, gallery?: string[]) => void;
}

interface StoredCustomState {
  overrides: Record<string, { image: string; title?: string; caption?: string }>;
  extras: DeliverableItem[];
}

const STORAGE_KEY_PREFIX = 'custom_posters_v1_';

const PosterShelf: React.FC<PosterShelfProps> = ({ group, onImageClick }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<'horizontal' | 'pairs'>(
    group.displayMode === 'pairs' ? 'pairs' : 'horizontal'
  );

  const [customState, setCustomState] = useState<StoredCustomState>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${group.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          overrides: parsed.overrides || {},
          extras: Array.isArray(parsed.extras) ? parsed.extras : [],
        };
      }
    } catch {
      // Ignore invalid stored payload
    }
    return { overrides: {}, extras: [] };
  });

  // Sync state when group changes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${group.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setCustomState({
          overrides: parsed.overrides || {},
          extras: Array.isArray(parsed.extras) ? parsed.extras : [],
        });
      } else {
        setCustomState({ overrides: {}, extras: [] });
      }
    } catch {
      setCustomState({ overrides: {}, extras: [] });
    }
    setActiveSlotId(null);
    setShowUploader(false);
    setStorageError(null);
  }, [group.id]);

  // Attach / Add form state
  const [showUploader, setShowUploader] = useState(false);
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [aspectInput, setAspectInput] = useState<'portrait' | 'square'>('portrait');
  const [storageError, setStorageError] = useState<string | null>(null);

  const saveState = (next: StoredCustomState) => {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${group.id}`, JSON.stringify(next));
      setCustomState(next);
      setStorageError(null);
    } catch {
      setStorageError('Browser storage limit reached for large images. Use an image URL or smaller image file.');
    }
  };

  // Merge base group items with any custom overrides + extra appended items
  const mergedItems: DeliverableItem[] = [
    ...group.items.map((item) => {
      const override = customState.overrides[item.id];
      if (!override) return item;
      return {
        ...item,
        image: override.image,
        title: override.title || item.title,
        caption: override.caption || item.caption,
      };
    }),
    ...customState.extras,
  ];

  const populatedGallery = mergedItems
    .map((item) => item.image)
    .filter((img): img is string => Boolean(img && img.trim().length > 0));

  const openAttachForSlot = (item: DeliverableItem) => {
    setActiveSlotId(item.id);
    setTitleInput(item.title || '');
    setCaptionInput(item.caption || '');
    setImageUrlInput(item.image || '');
    setAspectInput(item.aspect === 'square' ? 'square' : 'portrait');
    setShowUploader(true);
    setStorageError(null);
  };

  const openAddNewSlot = () => {
    setActiveSlotId(null);
    setTitleInput('');
    setCaptionInput('');
    setImageUrlInput('');
    setAspectInput(group.items[0]?.aspect === 'square' ? 'square' : 'portrait');
    setShowUploader((prev) => (activeSlotId ? true : !prev));
    setStorageError(null);
  };

  const handleSavePoster = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = imageUrlInput.trim();
    if (!cleanUrl && !activeSlotId) return;

    if (activeSlotId) {
      const isExtra = customState.extras.some((ex) => ex.id === activeSlotId);
      if (isExtra) {
        const nextExtras = customState.extras.map((ex) =>
          ex.id === activeSlotId
            ? {
                ...ex,
                image: cleanUrl || ex.image,
                title: titleInput.trim() || ex.title,
                caption: captionInput.trim() || ex.caption,
                aspect: aspectInput,
              }
            : ex
        );
        saveState({ ...customState, extras: nextExtras });
      } else {
        const existingOverride = customState.overrides[activeSlotId];
        saveState({
          ...customState,
          overrides: {
            ...customState.overrides,
            [activeSlotId]: {
              image: cleanUrl || existingOverride?.image || '',
              title: titleInput.trim() || undefined,
              caption: captionInput.trim() || undefined,
            },
          },
        });
      }
    } else {
      const newExtra: DeliverableItem = {
        id: `custom-${Date.now()}`,
        title: titleInput.trim() || `Poster ${String(mergedItems.length + 1).padStart(2, '0')}`,
        caption: captionInput.trim() || 'One-liner describing this poster or event.',
        image: cleanUrl,
        aspect: aspectInput,
      };
      saveState({
        ...customState,
        extras: [...customState.extras, newExtra],
      });
    }

    setShowUploader(false);
    setActiveSlotId(null);
    setImageUrlInput('');
    setTitleInput('');
    setCaptionInput('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrlInput(reader.result);
        if (!titleInput.trim()) {
          setTitleInput(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetSlot = (itemId: string) => {
    const isExtra = customState.extras.some((ex) => ex.id === itemId);
    if (isExtra) {
      saveState({
        ...customState,
        extras: customState.extras.filter((ex) => ex.id !== itemId),
      });
    } else {
      const nextOverrides = { ...customState.overrides };
      delete nextOverrides[itemId];
      saveState({ ...customState, overrides: nextOverrides });
    }
  };

  const handleScroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const delta = Math.max(320, scrollRef.current.clientWidth * 0.7);
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -delta : delta,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div
      id={`group-${group.id}`}
      className="space-y-6 bg-[#fcfbfa] dark:bg-[#151518] p-6 sm:p-8 rounded-sm border border-stone-200 dark:border-stone-800 shadow-sm"
    >
      {/* Shelf Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-400 block mb-1">
            Poster & Creative Shelf · {populatedGallery.length}/{mergedItems.length} Uploaded
          </span>
          <h4 className="text-xl sm:text-2xl font-serif font-bold text-zinc-900 dark:text-zinc-100">
            {group.category}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('horizontal')}
            className={`px-3 py-1 rounded text-xs font-mono uppercase tracking-wider transition-colors ${
              viewMode === 'horizontal'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-500'
            }`}
          >
            ⇄ Horizontal Swipe
          </button>
          <button
            type="button"
            onClick={() => setViewMode('pairs')}
            className={`px-3 py-1 rounded text-xs font-mono uppercase tracking-wider transition-colors ${
              viewMode === 'pairs'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-500'
            }`}
          >
            ⊞ Pairs View
          </button>
          <button
            type="button"
            onClick={openAddNewSlot}
            className="px-3 py-1 rounded text-xs font-mono uppercase tracking-wider border border-dashed border-pink-400/70 text-pink-600 dark:text-pink-300 hover:bg-pink-50 dark:hover:bg-pink-950/40 transition-colors"
          >
            + Add Poster
          </button>
        </div>
      </div>

      {group.description && (
        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 font-light leading-relaxed">
          {group.description}
        </p>
      )}

      {/* Attach / Add Poster Inline Panel */}
      {showUploader && (
        <form
          onSubmit={handleSavePoster}
          className="p-5 rounded-sm bg-stone-50 dark:bg-stone-900/80 border border-pink-300/60 dark:border-pink-800/60 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-widest text-pink-600 dark:text-pink-300 font-semibold">
              {activeSlotId ? 'Attach / Update Poster Slot' : 'Add Another Poster to This Carousel'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowUploader(false);
                setActiveSlotId(null);
              }}
              className="text-xs font-mono text-stone-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              ✕ Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Paste Image URL
              </label>
              <input
                type="text"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://... or upload an image file →"
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Or Upload Image File
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="w-full text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-mono file:bg-stone-200 dark:file:bg-stone-800 file:text-zinc-800 dark:file:text-zinc-200 hover:file:bg-stone-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Poster Title
              </label>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g. Live Indie Night — Ahmedabad"
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                One-Liner Description (Poster / Event)
              </label>
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                placeholder="One-liner describing this poster or event..."
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Frame Format
              </label>
              <select
                value={aspectInput}
                onChange={(e) => setAspectInput(e.target.value as 'portrait' | 'square')}
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              >
                <option value="portrait">Portrait Poster (3:4)</option>
                <option value="square">Square Creative (1:1)</option>
              </select>
            </div>
          </div>

          {storageError && (
            <p className="text-xs font-mono text-red-500">{storageError}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={!imageUrlInput.trim() && !activeSlotId}
              className="px-4 py-2 rounded text-xs font-mono uppercase tracking-wider bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 disabled:opacity-40 font-semibold"
            >
              Save Poster & One-Liner
            </button>
          </div>
        </form>
      )}

      {/* Horizontal Carousel View OR Pairs Grid View */}
      {viewMode === 'horizontal' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-stone-500">
            <span>Swipe horizontally through {mergedItems.length} posters & creatives in this row</span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                className="w-8 h-8 rounded border border-stone-300 dark:border-stone-700 flex items-center justify-center hover:bg-stone-200 dark:hover:bg-stone-800 transition-colors"
                aria-label={`Scroll ${group.category} left`}
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                className="w-8 h-8 rounded border border-stone-300 dark:border-stone-700 flex items-center justify-center hover:bg-stone-200 dark:hover:bg-stone-800 transition-colors"
                aria-label={`Scroll ${group.category} right`}
              >
                →
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex gap-5 overflow-x-auto pb-5 pt-1 snap-x snap-mandatory scroll-smooth no-scrollbar"
          >
            {mergedItems.map((item, idx) => {
              const hasImage = Boolean(item.image && item.image.trim().length > 0);
              const isCustomized =
                Boolean(customState.overrides[item.id]) ||
                customState.extras.some((ex) => ex.id === item.id);

              return (
                <div
                  key={item.id || idx}
                  className="flex-shrink-0 w-[260px] sm:w-[300px] snap-center space-y-3 group"
                >
                  {hasImage ? (
                    <div
                      onClick={() => onImageClick(item.image, populatedGallery)}
                      className={`relative cursor-zoom-in rounded overflow-hidden bg-stone-200 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-md group-hover:border-zinc-900 dark:group-hover:border-zinc-100 transition-all ${
                        item.aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.title ?? `Poster ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                      />
                      <div className="absolute top-2 right-2 px-2 py-0.5 bg-black/65 backdrop-blur-sm rounded text-[9px] font-mono text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </div>

                      {isCustomized && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetSlot(item.id);
                          }}
                          className="absolute top-2 left-2 px-2 py-0.5 bg-black/75 rounded text-[9px] font-mono text-pink-200 hover:text-white"
                          title="Remove custom poster"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAttachForSlot(item)}
                      className={`w-full flex flex-col items-center justify-center p-6 text-center rounded border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-pink-400 dark:hover:border-pink-400 bg-stone-100/70 dark:bg-stone-900/60 transition-all group/slot ${
                        item.aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]'
                      }`}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest text-stone-400 mb-2">
                        Slot {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="w-10 h-10 rounded-full border border-stone-300 dark:border-stone-600 flex items-center justify-center text-lg text-pink-400 mb-3 group-hover/slot:scale-110 transition-transform">
                        +
                      </span>
                      <span className="font-serif font-semibold text-sm text-zinc-800 dark:text-zinc-200 mb-1">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-light text-stone-500 dark:text-stone-400 max-w-[190px]">
                        {item.placeholderHint || 'Click to attach poster URL or upload image'}
                      </span>
                    </button>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="font-serif font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                        {item.title}
                      </h5>
                      <button
                        type="button"
                        onClick={() => openAttachForSlot(item)}
                        className="text-[10px] font-mono text-stone-400 hover:text-pink-400 shrink-0"
                      >
                        {hasImage ? 'Edit' : 'Attach'}
                      </button>
                    </div>
                    {item.caption && (
                      <p className="text-xs text-stone-600 dark:text-stone-400 font-light leading-snug">
                        {item.caption}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="text-xs font-mono text-stone-500 flex items-center space-x-2">
            <span>✦ Pairs View: side-by-side layout across {mergedItems.length} items</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {mergedItems.map((item, idx) => {
              const hasImage = Boolean(item.image && item.image.trim().length > 0);

              return (
                <div key={item.id || idx} className="space-y-4 group">
                  {hasImage ? (
                    <div
                      onClick={() => onImageClick(item.image, populatedGallery)}
                      className={`relative cursor-zoom-in rounded overflow-hidden bg-stone-200 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-md group-hover:border-zinc-900 dark:group-hover:border-zinc-100 transition-all ${
                        item.aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.title ?? `Poster ${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-stone-900/10 group-hover:bg-transparent transition-colors" />
                      <div className="absolute top-3 right-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded text-[9px] font-mono text-white">
                        Pair {Math.floor(idx / 2) + 1} · Item {idx + 1}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAttachForSlot(item)}
                      className={`w-full flex flex-col items-center justify-center p-6 text-center rounded border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-pink-400 bg-stone-100/70 dark:bg-stone-900/60 transition-all ${
                        item.aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]'
                      }`}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-widest text-stone-400 mb-2">
                        Slot {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-2xl text-pink-400 mb-2">+</span>
                      <span className="font-serif font-semibold text-base text-zinc-800 dark:text-zinc-200">
                        {item.title}
                      </span>
                      <span className="text-xs font-light text-stone-500 dark:text-stone-400 mt-1 max-w-xs">
                        {item.placeholderHint || 'Click to attach poster URL or upload image'}
                      </span>
                    </button>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400">
                      <span>
                        CREATIVE {String(idx + 1).padStart(2, '0')} ·{' '}
                        {item.aspect === 'square' ? 'Social Creative' : 'Campaign Poster'}
                      </span>
                      {hasImage && (
                        <button
                          type="button"
                          onClick={() => openAttachForSlot(item)}
                          className="text-stone-400 hover:text-pink-400"
                        >
                          Replace
                        </button>
                      )}
                    </div>
                    <h5 className="font-serif font-bold text-base text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h5>
                    {item.caption && (
                      <p className="text-xs text-stone-500 font-light leading-relaxed">
                        {item.caption}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PosterShelf;
