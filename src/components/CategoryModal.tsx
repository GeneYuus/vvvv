import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { CategoryDefinition, Product } from '../types.ts';
import { useAnimatedModalLifecycle } from '../utils/fluentSizing.ts';
import { useRegisterWorkspaceModal } from '../utils/modalCoordinator.ts';
import { X, Plus, Edit2, Trash2, Check, Layers, ArrowRight } from 'lucide-react';

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryDefinition[];
  products?: Product[];
  onAddCategory: (data: { name: string; icon: string; color: string }) => void;
  onUpdateCategory: (id: string, data: { name: string; icon: string; color: string }) => void;
  onDeleteCategory: (id: string) => void;
}

const ICON_OPTIONS = [
  '🌿',
  '🧪',
  '🔋',
  '🍄',
  '🍯',
  '🍬',
  '💧',
  '💎',
  '🔥',
  '🌱',
  '⚡',
  '✨',
  '🧬',
  '❄️',
];

const COLOR_OPTIONS = [
  { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-500', text: 'text-emerald-300' },
  { id: 'cyan', label: 'Cyan', bg: 'bg-cyan-400', text: 'text-cyan-300' },
  { id: 'amber', label: 'Amber', bg: 'bg-amber-400', text: 'text-amber-300' },
  { id: 'purple', label: 'Purple', bg: 'bg-purple-400', text: 'text-purple-300' },
  { id: 'rose', label: 'Rose', bg: 'bg-rose-400', text: 'text-rose-300' },
  { id: 'blue', label: 'Blue', bg: 'bg-blue-400', text: 'text-blue-300' },
];

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  categories,
  products = [],
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🌿');
  const [color, setColor] = useState('emerald');
  const [error, setError] = useState<string | null>(null);

  useRegisterWorkspaceModal(isOpen);

  const { shouldRender, isClosing, requestClose } = useAnimatedModalLifecycle(
    isOpen,
    onClose,
    180
  );

  if (!shouldRender) return null;

  const startEditing = (cat: CategoryDefinition) => {
    setEditingId(cat.id);
    setName(cat.name);
    setIcon(cat.icon || '🌿');
    setColor(cat.color || 'emerald');
    setError(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setIcon('🌿');
    setColor('emerald');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Category name is required.');
      return;
    }

    if (editingId) {
      const duplicate = categories.some(
        (c) =>
          c.id !== editingId &&
          c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        setError('Another category with that name already exists.');
        return;
      }
      onUpdateCategory(editingId, { name: cleanName, icon, color });
      resetForm();
    } else {
      if (categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
        setError('A category with that name already exists.');
        return;
      }
      onAddCategory({ name: cleanName, icon, color });
      resetForm();
    }
  };

  return createPortal(
    <div
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Categories"
      className={`fixed inset-0 bg-[#030806] qvault-frosted-modal-backdrop z-50 flex items-center justify-center p-3 sm:p-4 ${
        isClosing ? 'animate-fluentBackdropExit' : 'animate-fadeIn'
      }`}
    >
      <div
        data-modal-flex-shell="true"
        className={`bg-[#030806] fluent-dialog-surface faceted-modal-surface rounded-3xl border border-[#a9f2d5]/38 w-full max-w-lg overflow-hidden flex flex-col max-h-[90dvh] ${
          isClosing ? 'animate-fluentDialogExit' : 'animate-tgModal'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#a9f2d5]/25 flex justify-between items-center bg-[#061510]/90 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Layers size={18} className="text-[#a9f2d5] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#e6fff5] truncate">
              Categories
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close dialog"
            className="w-8 h-8 p-0 inline-flex items-center justify-center leading-none text-[#a9f2d5]/80 hover:text-[#e6fff5] rounded-full hover:bg-[#a9f2d5]/15 cursor-pointer transition"
          >
            <X size={18} className="block m-auto" />
          </button>
        </div>

        <div
          data-modal-scroll-body="true"
          className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y space-y-5"
        >
          {/* Add / Edit Category Form — Unboxed on 0.65px Cool-Silver Hairline */}
          <form
            onSubmit={handleSubmit}
            data-unboxed-section="true"
            className="pb-5 border-b-[0.65px] border-[#dceee8]/18 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#a9f2d5]">
                {editingId ? 'Edit Category' : 'New Category'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-[#a9f2d5]/80 hover:text-[#e6fff5] underline cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            {error && (
              <div className="text-xs text-[#ffb4ab] bg-[#410002] border border-[#93000a] px-3 py-2 rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="category-name-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1"
              >
                Name *
              </label>
              <input
                id="category-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Edibles, Tinctures, Rosin..."
                className="w-full bg-[#030806] border border-[#a9f2d5]/30 rounded-xl px-3.5 py-2.5 text-xs text-[#e6fff5] placeholder-[#a9f2d5]/40 focus:outline-none focus:border-[#a9f2d5]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
                Icon
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ICON_OPTIONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm border cursor-pointer transition ${
                      icon === ic
                        ? 'bg-[#a9f2d5]/20 border-[#a9f2d5] scale-105'
                        : 'bg-[#030806] border-[#a9f2d5]/20 hover:border-[#a9f2d5]/45'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1.5">
                Accent
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition ${
                      color === c.id
                        ? 'bg-[#a9f2d5]/18 border-[#a9f2d5] text-[#e6fff5]'
                        : 'bg-[#030806] border-[#a9f2d5]/20 text-[#d8f8ea]/80'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${c.bg}`} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full qvault-emerald-liquid-cta-btn text-xs"
            >
              {editingId ? <Check size={15} /> : <Plus size={15} />}
              <span>{editingId ? 'Save' : 'Create'}</span>
            </button>
          </form>

          {/* Existing Categories List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#d8f8ea]">
                Active ({categories.length})
              </span>
              <span className="text-[10px] text-[#a9f2d5]/70">
                Items move on delete
              </span>
            </div>

            <div className="divide-y divide-[#dceee8]/16">
              {categories.map((cat) => {
                const assignedCount = products.filter(
                  (p) => p.category.toLowerCase() === cat.name.toLowerCase()
                ).length;
                const fallbackCat = categories.find((c) => c.id !== cat.id);

                return (
                  <div
                    key={cat.id}
                    data-unboxed-section="true"
                    className="flex items-center justify-between gap-2 py-3 first:pt-1 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#030806] border border-[#a9f2d5]/25 flex items-center justify-center text-base shrink-0">
                        {cat.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#e6fff5] truncate">
                          {cat.name}
                        </div>
                        <div className="text-[10px] text-[#d8f8ea]/75 flex items-center gap-1.5 flex-wrap">
                          <span className="capitalize">{cat.color}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums text-[#a9f2d5]">
                            {assignedCount} {assignedCount === 1 ? 'item' : 'items'}
                          </span>
                          {assignedCount > 0 && fallbackCat && categories.length > 1 && (
                            <span className="text-[#a9f2d5]/60 inline-flex items-center gap-0.5">
                              (<ArrowRight size={9} /> {fallbackCat.name})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(cat)}
                        aria-label={`Edit category ${cat.name}`}
                        className="px-2.5 py-1.5 rounded-lg bg-[#030806] hover:bg-[#a9f2d5]/15 text-[#d8f8ea] hover:text-[#e6fff5] border border-[#a9f2d5]/28 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                      >
                        <Edit2 size={12} />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      {categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteCategory(cat.id)}
                          aria-label={`Delete category ${cat.name}`}
                          className="p-1.5 rounded-lg bg-[#030806] hover:bg-[#410002] text-[#ffb4ab] border border-[#93000a]/60 cursor-pointer transition"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div
          data-modal-footer-bar="true"
          className="shrink-0 qvault-geometric-action-bar flex justify-end"
        >
          <button
            type="button"
            onClick={requestClose}
            className="qvault-emerald-liquid-cta-btn text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
