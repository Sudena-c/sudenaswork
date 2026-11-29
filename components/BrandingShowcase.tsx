import React, { useState, useEffect } from 'react';
import { DeliverableGroup, DeliverableItem } from '../types';

interface BrandingShowcaseProps {
  groups: DeliverableGroup[];
  onImageClick: (url: string, gallery?: string[]) => void;
}

interface StoredBrandingState {
  overrides: Record<string, Record<string, { image: string; title?: string; caption?: string }>>;
}

const STORAGE_KEY_PREFIX = 'custom_branding_v1_';

const BrandingShowcase: React.FC<BrandingShowcaseProps> = ({ groups, onImageClick }) => {
  const [overridesByGroup, setOverridesByGroup] = useState<StoredBrandingState['overrides']>({});

  useEffect(() => {
    const loaded: StoredBrandingState['overrides'] = {};
    groups.forEach((group) => {
      try {
        const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${group.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          loaded[group.id] = parsed.overrides || {};
        } else {
          loaded[group.id] = {};
        }
      } catch {
        loaded[group.id] = {};
      }
    });
    setOverridesByGroup(loaded);
    setActiveSlot(null);
    setShowUploader(false);
    setStorageError(null);
  }, [groups]);

  const [showUploader, setShowUploader] = useState(false);
  const [activeSlot, setActiveSlot] = useState<{ groupId: string; itemId: string } | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [captionInput, setCaptionInput] = useState('');
  const [storageError, setStorageError] = useState<string | null>(null);

  const saveGroupOverrides = (
    groupId: string,
    nextGroupOverrides: Record<string, { image: string; title?: string; caption?: string }>
  ) => {
    try {
      localStorage.setItem(
        `${STORAGE_KEY_PREFIX}${groupId}`,
        JSON.stringify({ overrides: nextGroupOverrides })
      );
      setOverridesByGroup((prev) => ({
        ...prev,
        [groupId]: nextGroupOverrides,
      }));
      setStorageError(null);
    } catch {
      setStorageError('Browser storage limit reached for large images. Paste an image URL or use a smaller file.');
    }
  };

  const getMergedItems = (group: DeliverableGroup): DeliverableItem[] => {
    const groupOverrides = overridesByGroup[group.id] || {};
    return group.items.map((item) => {
      const key = item.id || '';
      const override = key ? groupOverrides[key] : undefined;
      if (!override) return item;
      return {
        ...item,
        image: override.image,
        title: override.title || item.title,
        caption: override.caption || item.caption,
      };
    });
  };

  const openAttachForSlot = (groupId: string, item: DeliverableItem) => {
    if (!item.id) return;
    setActiveSlot({ groupId, itemId: item.id });
    setTitleInput(item.title || '');
    setCaptionInput(item.caption || '');
    setImageUrlInput(item.image || '');
    setShowUploader(true);
    setStorageError(null);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlot) return;
    const { groupId, itemId } = activeSlot;
    const cleanUrl = imageUrlInput.trim();
    const currentGroupOverrides = overridesByGroup[groupId] || {};
    const existing = currentGroupOverrides[itemId];

    saveGroupOverrides(groupId, {
      ...currentGroupOverrides,
      [itemId]: {
        image: cleanUrl || existing?.image || '',
        title: titleInput.trim() || undefined,
        caption: captionInput.trim() || undefined,
      },
    });

    setShowUploader(false);
    setActiveSlot(null);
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
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetSlot = (groupId: string, itemId?: string) => {
    if (!itemId) return;
    const currentGroupOverrides = { ...(overridesByGroup[groupId] || {}) };
    delete currentGroupOverrides[itemId];
    saveGroupOverrides(groupId, currentGroupOverrides);
  };

  const explorationsGroup = groups.find((g) => g.id === 'dg-kyamera-explorations');
  const finalLogoGroup = groups.find((g) => g.id === 'dg-kyamera-final-logo');
  const deliveredGroup = groups.find((g) => g.id === 'dg-kyamera-delivered');
  const demoGroup = groups.find((g) => g.id === 'dg-kyamera-demo');

  const allPopulatedGallery = groups.flatMap((g) =>
    getMergedItems(g)
      .map((i) => i.image)
      .filter((img): img is string => Boolean(img && img.trim().length > 0))
  );

  const renderSlot = (
    groupId: string,
    item: DeliverableItem,
    idx: number,
    options?: {
      aspectClass?: string;
      surfaceClass?: string;
      contain?: boolean;
      darkPlaceholder?: boolean;
      badgeText?: string;
      minimalLabel?: boolean;
    }
  ) => {
    const hasImage = Boolean(item.image && item.image.trim().length > 0);
    const groupOverrides = overridesByGroup[groupId] || {};
    const isCustomized = Boolean(item.id && groupOverrides[item.id]);
    const aspectClass = options?.aspectClass ?? 'aspect-square';
    const surfaceClass = options?.surfaceClass ?? 'bg-stone-100 dark:bg-stone-900';
    const fitClass = options?.contain ? 'object-contain p-5 sm:p-7' : 'object-cover';

    return (
      <div key={item.id || idx} className="space-y-2.5 group">
        {hasImage ? (
          <div
            onClick={() => onImageClick(item.image, allPopulatedGallery)}
            className={`relative cursor-zoom-in rounded-sm overflow-hidden border border-stone-200 dark:border-stone-800 shadow-sm group-hover:border-zinc-900 dark:group-hover:border-zinc-100 transition-all ${surfaceClass} ${aspectClass}`}
          >
            <img
              src={item.image}
              alt={item.title ?? `Visual ${idx + 1}`}
              className={`w-full h-full ${fitClass} group-hover:scale-102 transition-transform duration-500`}
            />
            <div className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-black/70 backdrop-blur-sm rounded text-[9px] font-mono text-white tracking-wider">
              {options?.badgeText || String(idx + 1).padStart(2, '0')}
            </div>
            {isCustomized && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleResetSlot(groupId, item.id);
                }}
                className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-black/75 rounded text-[9px] font-mono text-pink-200 hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAttachForSlot(groupId, item)}
            className={`w-full flex flex-col items-center justify-center p-5 text-center rounded-sm border border-dashed transition-all group/slot ${
              options?.darkPlaceholder
                ? 'border-zinc-700 bg-[#141416] hover:border-pink-400 text-zinc-200'
                : 'border-stone-300 dark:border-stone-700 bg-stone-50/90 dark:bg-stone-900/50 hover:border-pink-400 text-zinc-800 dark:text-zinc-200'
            } ${aspectClass}`}
          >
            <span className="font-mono text-[9px] uppercase tracking-widest opacity-55 mb-2">
              {options?.badgeText || `FRAME ${String(idx + 1).padStart(2, '0')}`}
            </span>
            <span className="w-8 h-8 rounded-full border border-current/25 flex items-center justify-center text-sm text-pink-400 mb-2 group-hover/slot:scale-110 transition-transform">
              +
            </span>
            <span className="font-serif font-semibold text-xs sm:text-sm mb-0.5">
              {item.title}
            </span>
            <span className="text-[11px] font-light opacity-60 max-w-[190px]">
              {item.placeholderHint || 'Attach visual'}
            </span>
          </button>
        )}

        {!options?.minimalLabel && (
          <div className="space-y-0.5 px-0.5">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-serif font-bold text-sm text-zinc-900 dark:text-zinc-100">
                {item.title}
              </h5>
              <button
                type="button"
                onClick={() => openAttachForSlot(groupId, item)}
                className="text-[10px] font-mono text-stone-400 hover:text-pink-400 shrink-0"
              >
                {hasImage ? 'Edit' : 'Attach'}
              </button>
            </div>
            {item.caption && (
              <p className="text-xs text-stone-500 dark:text-stone-400 font-light leading-snug">
                {item.caption}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Opening Minimal Story Beat (Sets the narrative without heavy text) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end border-y border-stone-200 dark:border-stone-800 py-6">
        <div className="md:col-span-7 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-pink-500 dark:text-pink-400 block">
            01 — The Visual Premise
          </span>
          <p className="font-serif text-xl sm:text-2xl text-zinc-900 dark:text-zinc-100 leading-snug">
            A monochrome identity built to feel at home on a lens, a slate, and a studio wall.
          </p>
        </div>
        <div className="md:col-span-5 grid grid-cols-3 gap-3 text-[11px] font-mono border-t md:border-t-0 md:border-l border-stone-200 dark:border-stone-800 pt-4 md:pt-0 md:pl-6">
          <div>
            <span className="text-stone-400 block text-[9px] uppercase">Focus</span>
            <span className="text-zinc-800 dark:text-zinc-200">Film Studio</span>
          </div>
          <div>
            <span className="text-stone-400 block text-[9px] uppercase">Palette</span>
            <span className="text-zinc-800 dark:text-zinc-200">Black & White</span>
          </div>
          <div>
            <span className="text-stone-400 block text-[9px] uppercase">Scope</span>
            <span className="text-zinc-800 dark:text-zinc-200">ID + Set Kit</span>
          </div>
        </div>
      </div>

      {/* Inline Attach / Edit Modal Bar (Sticky near top when active) */}
      {showUploader && activeSlot && (
        <form
          onSubmit={handleSaveSlot}
          className="p-5 sm:p-6 rounded-sm bg-stone-50 dark:bg-stone-900/90 border border-pink-300/70 dark:border-pink-800/70 shadow-lg space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-widest text-pink-600 dark:text-pink-300 font-semibold">
              Attach / Edit Visual — {titleInput || 'Branding Asset'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowUploader(false);
                setActiveSlot(null);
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
                className="w-full text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-mono file:bg-stone-200 dark:file:bg-stone-800 file:text-zinc-800 dark:file:text-zinc-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                Title
              </label>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-stone-500">
                One-Liner Note
              </label>
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-pink-400"
              />
            </div>
          </div>

          {storageError && <p className="text-xs font-mono text-red-500">{storageError}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded text-xs font-mono uppercase tracking-wider bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold"
            >
              Save Visual
            </button>
          </div>
        </form>
      )}

      {/* ACT 01: LOGO EXPLORATIONS (Contact Sheet Filmstrip Rhythm) */}
      {explorationsGroup && (
        <section id={`group-${explorationsGroup.id}`} className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400 block">
                Act 01 · Finding the Mark
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-zinc-900 dark:text-zinc-100">
                {explorationsGroup.category}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light max-w-md">
              {explorationsGroup.description}
            </p>
          </div>

          {/* Subtle Contact-Sheet Filmstrip Backdrop */}
          <div className="p-4 sm:p-6 rounded-sm bg-stone-100/80 dark:bg-zinc-900/70 border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.3em] text-stone-400">
              <span>CONTACT SHEET · EARLY FORMS</span>
              <span>FRAMES 01A — 05E</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {getMergedItems(explorationsGroup).map((item, idx) =>
                renderSlot(explorationsGroup.id, item, idx, {
                  aspectClass: 'aspect-square',
                  surfaceClass: 'bg-white dark:bg-zinc-950',
                  contain: true,
                  badgeText: `0${idx + 1}${String.fromCharCode(65 + idx)}`,
                })
              )}
            </div>
          </div>

          {/* Storytelling Pivot Line Connecting Explorations -> Final Logo */}
          <div className="flex flex-col items-center justify-center pt-2 text-center space-y-2">
            <div className="w-[1px] h-8 bg-gradient-to-b from-stone-300 dark:from-stone-700 to-pink-400" />
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-stone-500 dark:text-stone-400">
              Distilled into one final monochrome mark ↓
            </span>
          </div>
        </section>
      )}

      {/* ACT 02: FINAL LOGO (Seamless Edge-to-Edge Light / Dark Reveal) */}
      {finalLogoGroup && (
        <section id={`group-${finalLogoGroup.id}`} className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400 block">
                Act 02 · The Final Reveal
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-zinc-900 dark:text-zinc-100">
                {finalLogoGroup.category}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light max-w-md">
              {finalLogoGroup.description}
            </p>
          </div>

          {/* Seamless Split Stage */}
          <div className="rounded-sm overflow-hidden border border-stone-200 dark:border-stone-800 shadow-md grid grid-cols-1 md:grid-cols-2">
            {getMergedItems(finalLogoGroup).map((item, idx) => {
              const isWhite = idx === 1 || item.id?.includes('white');
              const hasImage = Boolean(item.image && item.image.trim().length > 0);
              const isCustomized = Boolean(item.id && (overridesByGroup[finalLogoGroup.id] || {})[item.id]);
              const gallery = getMergedItems(finalLogoGroup)
                .map((i) => i.image)
                .filter(Boolean);

              return (
                <div
                  key={item.id || idx}
                  className={`p-6 sm:p-10 flex flex-col justify-between space-y-5 ${
                    isWhite
                      ? 'bg-[#111113] text-zinc-100'
                      : 'bg-[#f8f7f4] text-zinc-900 border-b md:border-b-0 md:border-r border-stone-200 dark:border-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest opacity-60">
                    <span>{isWhite ? '02 · REVERSED WHITE' : '01 · POSITIVE BLACK'}</span>
                    <button
                      type="button"
                      onClick={() => openAttachForSlot(finalLogoGroup.id, item)}
                      className="hover:text-pink-400 transition-colors"
                    >
                      {hasImage ? 'Edit' : '+ Attach'}
                    </button>
                  </div>

                  {hasImage ? (
                    <div
                      onClick={() => onImageClick(item.image, gallery.length ? gallery : allPopulatedGallery)}
                      className="relative aspect-[4/3] w-full cursor-zoom-in flex items-center justify-center group"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-contain group-hover:scale-103 transition-transform duration-500"
                      />
                      {isCustomized && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetSlot(finalLogoGroup.id, item.id);
                          }}
                          className="absolute top-0 left-0 px-2 py-0.5 bg-black/75 rounded text-[9px] font-mono text-pink-200"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAttachForSlot(finalLogoGroup.id, item)}
                      className={`aspect-[4/3] w-full rounded-sm border border-dashed flex flex-col items-center justify-center p-6 text-center transition-all group/slot ${
                        isWhite
                          ? 'border-zinc-700 hover:border-pink-400 bg-zinc-900/50'
                          : 'border-stone-300 hover:border-pink-400 bg-white/60'
                      }`}
                    >
                      <span className="w-10 h-10 rounded-full border border-current/25 flex items-center justify-center text-lg text-pink-400 mb-3 group-hover/slot:scale-110 transition-transform">
                        +
                      </span>
                      <span className="font-serif font-bold text-base mb-1">{item.title}</span>
                      <span className="text-xs opacity-60 max-w-xs">{item.placeholderHint}</span>
                    </button>
                  )}

                  <div className="pt-2 border-t border-current/10 flex items-baseline justify-between gap-4">
                    <h5 className="font-serif font-bold text-base">{item.title}</h5>
                    {item.caption && (
                      <p className="text-xs opacity-70 font-light text-right">{item.caption}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ACT 03: WORK DELIVERED (Editorial Rhythm across Logo, T-Shirts, Letterhead) */}
      {deliveredGroup && (
        <section id={`group-${deliveredGroup.id}`} className="space-y-12">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400 block">
                Act 03 · Translating the System
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-zinc-900 dark:text-zinc-100">
                {deliveredGroup.category}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light max-w-md">
              {deliveredGroup.description}
            </p>
          </div>

          {(() => {
            const items = getMergedItems(deliveredGroup);
            const tshirtItems = items.slice(0, 2);
            const letterheadItems = items.slice(2, 4);

            return (
              <div className="space-y-14">
                {/* 01 · ON SET: T-Shirts Design + Looping 360° Motion Clip */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                  <div className="lg:col-span-4 space-y-2 lg:sticky lg:top-28 pt-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-pink-500 dark:text-pink-400 block">
                      01 · ON SET
                    </span>
                    <h4 className="font-serif text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                      T-Shirts Design
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light leading-relaxed">
                      Crew merchandise engineered for long shoot days — shown in black, white, and a 360° motion turnaround.
                    </p>
                  </div>

                  <div className="lg:col-span-8 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {tshirtItems.map((item, localIdx) =>
                        renderSlot(deliveredGroup.id, item, localIdx, {
                          aspectClass: 'aspect-[4/3]',
                          surfaceClass: 'bg-stone-100 dark:bg-stone-900',
                          contain: false,
                        })
                      )}
                    </div>

                    {/* Short Looping Apparel Animation Clip */}
                    <div className="space-y-2">
                      <div className="relative rounded-sm overflow-hidden aspect-[3/2] bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-md">
                        <video
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover scale-[1.03]"
                        >
                          <source
                            src="/assets/aistudio/Screen_Recording_2026-11-29_at_3.37.19_PM_ff44fd7a.mov"
                            type="video/mp4"
                          />
                          <source
                            src="/assets/aistudio/Screen_Recording_2026-11-29_at_3.37.19_PM_ff44fd7a.mov"
                            type="video/quicktime"
                          />
                        </video>
                        <div className="absolute top-3 right-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded text-[9px] font-mono uppercase tracking-widest text-white">
                          Motion Preview · 360° Tee
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-0.5">
                        <h5 className="font-serif font-bold text-sm text-zinc-900 dark:text-zinc-100">
                          T-Shirt 360° Motion Turnaround
                        </h5>
                        <span className="text-xs text-stone-500 dark:text-stone-400 font-light">
                          Front crest & back bold wordmark in motion.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 02 · STUDIO STATIONERY: Letterhead Design */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                  <div className="lg:col-span-4 space-y-2 lg:sticky lg:top-28 pt-1">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-pink-500 dark:text-pink-400 block">
                      02 · STUDIO STATIONERY
                    </span>
                    <h4 className="font-serif text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                      Letterhead Design
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light leading-relaxed">
                      Clean typographic hierarchy for official briefs & call sheets.
                    </p>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {letterheadItems.map((item, localIdx) =>
                      renderSlot(deliveredGroup.id, item, localIdx + 2, {
                        aspectClass: 'aspect-[3/4]',
                        surfaceClass: 'bg-stone-100 dark:bg-stone-900',
                        contain: false,
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* ACT 04: LOGO DEMONSTRATION (Widescreen Studio Stage + Cinema Frames) */}
      {demoGroup && (
        <section id={`group-${demoGroup.id}`} className="space-y-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-4">
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-amber-600 dark:text-amber-400 block">
                Act 04 · Live in Frame & Space
              </span>
              <h3 className="text-2xl sm:text-3xl font-serif font-bold text-zinc-900 dark:text-zinc-100">
                {demoGroup.category}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-light max-w-md">
              {demoGroup.description}
            </p>
          </div>

          {(() => {
            const demoItems = getMergedItems(demoGroup);
            const signageItem = demoItems[0];
            const screenItems = demoItems.slice(1, 3);

            return (
              <div className="space-y-8">
                {/* Featured Wide Stage: Studio Signage */}
                {signageItem && (
                  <div className="space-y-3">
                    {renderSlot(demoGroup.id, signageItem, 0, {
                      aspectClass: 'aspect-[16/9] md:aspect-[21/9]',
                      surfaceClass: 'bg-stone-900',
                      contain: false,
                      darkPlaceholder: true,
                      badgeText: '01 · STUDIO SIGNAGE',
                    })}
                  </div>
                )}

                {/* Dual Cinema Monitors: Video Intro & Watermark on Video */}
                {screenItems.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {screenItems.map((item, idx) =>
                      renderSlot(demoGroup.id, item, idx + 1, {
                        aspectClass: 'aspect-[16/9]',
                        surfaceClass: 'bg-black',
                        contain: false,
                        darkPlaceholder: true,
                        badgeText: idx === 0 ? '02 · VIDEO INTRO SLATE' : '03 · REC · WATERMARK',
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
};

export default BrandingShowcase;
