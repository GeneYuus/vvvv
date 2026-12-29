import type { ApothecaryState } from '../types.ts';

/**
 * Generates a complete, single-file standalone HTML application (v2.2)
 * enforcing the Geometric Liquid-Glass 'Vault' branding (still at rest),
 * clean search-first at-a-glance homepage (no top carousel or filter clutter),
 * subtle Experience Pulse companion stream, 3D empty-fractal glass lattices,
 * and persistent offline localStorage sync.
 */
export function generateStandaloneHtml(state: ApothecaryState): string {
  const safeStateJson = JSON.stringify(state)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\//g, '\\/');

  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Vault — Dispensary Stash &amp; Dosage Registry (v2.2)</title>
    <meta name="theme-color" content="#050706">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Vault">
    <style>
        *, *::before, *::after { box-sizing: border-box; }
        body {
            margin: 0;
            font-family: 'DM Sans Variable', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            font-optical-sizing: auto;
            font-weight: 400;
            letter-spacing: 0.001em;
            line-height: 1.52;
            background-color: #050706;
            color: #e6fff5;
        }
        button, input, select, textarea { font: inherit; color: inherit; }
        button { cursor: pointer; background: transparent; border: none; }
        h1, h2, h3 { margin: 0; font-weight: 500; letter-spacing: 0.000em; }
        p { margin: 0; }
        .antialiased { -webkit-font-smoothing: antialiased; }
        .min-h-screen { min-height: 100vh; }
        .pb-16 { padding-bottom: 4rem; }
        .relative { position: relative; }
        .fixed { position: fixed; }
        .sticky { position: sticky; }
        .inset-0 { inset: 0; }
        .top-0 { top: 0; }
        .bottom-6 { bottom: 1.5rem; }
        .left-1\/2 { left: 50%; }
        .-translate-x-1\/2 { transform: translateX(-50%); }
        .translate-y-24 { transform: translate(-50%, 6rem); }
        .opacity-0 { opacity: 0; }
        .z-10 { z-index: 10; }
        .z-30 { z-index: 30; }
        .z-50 { z-index: 50; }
        .hidden { display: none !important; }
        .block { display: block; }
        .flex { display: flex; }
        .grid { display: grid; }
        .flex-col { flex-direction: column; }
        .flex-wrap { flex-wrap: wrap; }
        .flex-1 { flex: 1 1 0%; }
        .shrink-0 { flex-shrink: 0; }
        .min-w-0 { min-width: 0; }
        .items-center { align-items: center; }
        .items-start { align-items: flex-start; }
        .justify-between { justify-content: space-between; }
        .justify-center { justify-content: center; }
        .justify-end { justify-content: flex-end; }
        .gap-1 { gap: 0.25rem; }
        .gap-1\.5 { gap: 0.375rem; }
        .gap-2 { gap: 0.5rem; }
        .gap-2\.5 { gap: 0.625rem; }
        .gap-3 { gap: 0.75rem; }
        .gap-3\.5 { gap: 0.875rem; }
        .gap-4 { gap: 1rem; }
        .gap-5 { gap: 1.25rem; }
        .space-y-2 > * + * { margin-top: 0.5rem; }
        .space-y-2\.5 > * + * { margin-top: 0.625rem; }
        .space-y-3 > * + * { margin-top: 0.75rem; }
        .space-y-4 > * + * { margin-top: 1rem; }
        .space-y-5 > * + * { margin-top: 1.25rem; }
        .divide-y > * + * { border-top: 1px solid rgba(255, 255, 255, 0.06); }
        .max-w-7xl { max-width: 80rem; }
        .max-w-lg { max-width: 32rem; }
        .max-w-md { max-width: 28rem; }
        .max-h-\[90vh\] { max-height: 90vh; }
        .mx-auto { margin-left: auto; margin-right: auto; }
        .w-full { width: 100%; }
        .w-9 { width: 2.25rem; }
        .h-9 { height: 2.25rem; }
        .w-7 { width: 1.75rem; }
        .h-7 { height: 1.75rem; }
        .p-3 { padding: 0.75rem; }
        .p-3\.5 { padding: 0.875rem; }
        .p-4 { padding: 1rem; }
        .p-6 { padding: 1.5rem; }
        .p-8 { padding: 2rem; }
        .px-1 { padding-left: 0.25rem; padding-right: 0.25rem; }
        .px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
        .px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
        .px-3\.5 { padding-left: 0.875rem; padding-right: 0.875rem; }
        .px-4 { padding-left: 1rem; padding-right: 1rem; }
        .px-5 { padding-left: 1.25rem; padding-right: 1.25rem; }
        .px-6 { padding-left: 1.5rem; padding-right: 1.5rem; }
        .py-0\.5 { padding-top: 0.125rem; padding-bottom: 0.125rem; }
        .py-1\.5 { padding-top: 0.375rem; padding-bottom: 0.375rem; }
        .py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
        .py-2\.5 { padding-top: 0.625rem; padding-bottom: 0.625rem; }
        .py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
        .py-4 { padding-top: 1rem; padding-bottom: 1rem; }
        .py-6 { padding-top: 1.5rem; padding-bottom: 1.5rem; }
        .pt-3 { padding-top: 0.75rem; }
        .mt-3 { margin-top: 0.75rem; }
        .mb-1 { margin-bottom: 0.25rem; }
        .mb-3 { margin-bottom: 0.75rem; }
        .mb-4 { margin-bottom: 1rem; }
        .rounded-md { border-radius: 0.375rem; }
        .rounded-xl { border-radius: 0.75rem; }
        .rounded-2xl { border-radius: 1rem; }
        .rounded-3xl { border-radius: 1.5rem; }
        .border { border: 1px solid rgba(255, 255, 255, 0.12); }
        .border-b { border-bottom: 1px solid rgba(169, 242, 213, 0.15); }
        .border-t { border-top: 1px solid rgba(255, 255, 255, 0.10); }
        .border-white\/10 { border-color: rgba(255, 255, 255, 0.10); }
        .border-white\/15 { border-color: rgba(255, 255, 255, 0.15); }
        .border-\[\#a9f2d5\]\/12 { border-color: rgba(169, 242, 213, 0.12); }
        .border-\[\#a9f2d5\]\/15 { border-color: rgba(169, 242, 213, 0.15); }
        .border-\[\#a9f2d5\]\/30 { border-color: rgba(169, 242, 213, 0.30); }
        .bg-\[\#070b09\]\/95 { background-color: rgba(7, 11, 9, 0.95); }
        .bg-\[\#040706\] { background-color: #040706; }
        .bg-black\/50 { background-color: rgba(0, 0, 0, 0.5); }
        .bg-black\/80 { background-color: rgba(0, 0, 0, 0.8); }
        .bg-white\/\[0\.04\] { background-color: rgba(255, 255, 255, 0.04); }
        .bg-white\/\[0\.05\] { background-color: rgba(255, 255, 255, 0.05); }
        .bg-\[\#a9f2d5\]\/15 { background-color: rgba(169, 242, 213, 0.15); }
        .bg-\[\#a9f2d5\] { background-color: #a9f2d5; }
        .text-white { color: #ffffff; }
        .text-\[\#e6fff5\] { color: #e6fff5; }
        .text-\[\#d8f8ea\] { color: #d8f8ea; }
        .text-\[\#d8f8ea\]\/85 { color: rgba(216, 248, 234, 0.85); }
        .text-\[\#d8f8ea\]\/80 { color: rgba(216, 248, 234, 0.80); }
        .text-\[\#d8f8ea\]\/75 { color: rgba(216, 248, 234, 0.75); }
        .text-\[\#d8f8ea\]\/70 { color: rgba(216, 248, 234, 0.70); }
        .text-\[\#d8f8ea\]\/65 { color: rgba(216, 248, 234, 0.65); }
        .text-\[\#cbd5e1\] { color: #cbd5e1; }
        .text-\[\#a9f2d5\] { color: #a9f2d5; }
        .text-\[\#032419\] { color: #032419; }
        .text-rose-300 { color: #fda4af; }
        .text-amber-300 { color: #fcd34d; }
        .text-\[9px\] { font-size: 9px; }
        .text-\[10px\] { font-size: 10px; }
        .text-\[11px\] { font-size: 11px; }
        .text-xs { font-size: 0.75rem; }
        .text-sm { font-size: 0.875rem; }
        .text-base { font-size: 1rem; }
        .text-lg { font-size: 1.125rem; }
        .font-medium { font-weight: 500; }
        .font-semibold { font-weight: 600; }
        .font-bold { font-weight: 700; }
        .font-mono { font-family: 'Azeret Mono Variable', 'Azeret Mono', ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
        .uppercase { text-transform: uppercase; }
        .italic { font-style: italic; }
        .tracking-wider { letter-spacing: 0.05em; }
        .tracking-\[0\.22em\] { letter-spacing: 0.22em; }
        .leading-none { line-height: 1; }
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .overflow-hidden { overflow: hidden; }
        .overflow-x-hidden { overflow-x: hidden; }
        .overflow-y-auto { overflow-y: auto; }
        .backdrop-blur-md { backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
        .backdrop-blur-xl { backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); }
        .cursor-pointer { cursor: pointer; }
        .select-none { user-select: none; }
        .line-clamp-1 { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        @media (min-width: 640px) {
            .sm\:flex-row { flex-direction: row; }
            .sm\:items-center { align-items: center; }
            .sm\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .sm\:col-span-2 { grid-column: span 2 / span 2; }
            .sm\:p-5 { padding: 1.25rem; }
            .sm\:text-base { font-size: 1rem; }
            .sm\:text-sm { font-size: 0.875rem; }
        }
        @media (min-width: 1024px) {
            .lg\:grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
            .lg\:col-span-8 { grid-column: span 8 / span 8; }
            .lg\:col-span-4 { grid-column: span 4 / span 4; }
        }

        .hide-scroll::-webkit-scrollbar { display: none; }
        .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }

        .liquid-glass-monolith {
            position: relative;
            background: radial-gradient(circle at 32% 18%, rgba(22, 46, 38, 0.92) 0%, rgba(7, 17, 14, 0.96) 58%, rgba(3, 8, 6, 0.99) 100%);
            border: 0.65px solid rgba(220, 238, 232, 0.24);
            box-shadow: 0 18px 42px rgba(0, 0, 0, 0.85);
        }

        .glass-card-3d {
            background: linear-gradient(155deg, rgba(11, 24, 19, 0.90) 0%, rgba(5, 11, 9, 0.95) 100%);
            border: 0.65px solid rgba(220, 238, 232, 0.22);
            border-top-color: rgba(236, 253, 245, 0.28);
            box-shadow: 0 16px 38px -10px rgba(0, 0, 0, 0.88);
            transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), border-color 180ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .glass-card-3d:hover {
            border-color: rgba(169, 242, 213, 0.42);
            transform: translate3d(0, -1.5px, 0);
        }

        @keyframes fadeIn {
            from { opacity: 0; transform: translate3d(0, 4px, 0); }
            to { opacity: 1; transform: translate3d(0, 0, 0); }
        }

        .animate-fadeIn {
            animation: fadeIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
    </style>
</head>
<body class="antialiased min-h-screen pb-16 relative overflow-x-hidden selection:bg-[#a9f2d5] selection:text-[#032419]">

    <!-- Top Navigation (Modernized Crystal Prism Emblem, Static at Rest) -->
    <header class="sticky top-0 z-30 bg-[#070b09]/95 backdrop-blur-xl border-b border-[#a9f2d5]/15 px-4 py-2.5">
        <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 cursor-pointer select-none" onclick="goHome()">
                <div class="liquid-glass-monolith w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 432 432" class="w-7 h-7" fill="none">
                        <path d="M 214 72 L 332 62 L 356 184 L 290 192 L 302 98 L 196 196 Z" fill="rgba(52, 211, 153, 0.42)"/>
                        <path d="M 196 196 L 302 98 L 290 192 Z" fill="rgba(169, 242, 213, 0.50)"/>
                        <path d="M 80 198 L 196 196 L 114 298 Z" fill="rgba(16, 185, 129, 0.40)"/>
                        <path d="M 196 196 L 290 192 L 284 278 Z" fill="rgba(16, 185, 129, 0.40)"/>
                        <path d="M 184 378 L 196 196 L 214 72 L 332 62 L 356 184 L 290 192 L 196 196 L 80 198 L 114 298 L 196 196 L 302 98 L 290 192 L 284 278 L 196 196 L 124 134" stroke="rgba(169, 242, 213, 0.36)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M 184 378 L 196 196 L 214 72 L 332 62 L 356 184 L 290 192 L 196 196 L 80 198 L 114 298 L 196 196 L 302 98 L 290 192 L 284 278 L 196 196 L 124 134" stroke="#E6FFF5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <span class="font-bold text-sm tracking-[0.22em] text-white uppercase leading-none">
                            Vault
                        </span>
                    </div>
                </div>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
                <button onclick="downloadSelfContainedHtml()" title="Save current changes into an updated standalone HTML file" class="bg-white/[0.05] hover:bg-white/[0.1] text-[#a9f2d5] border border-[#a9f2d5]/30 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition">
                    <span>Save Offline HTML</span>
                </button>
                <button onclick="toggleDataMenu()" class="bg-white/[0.04] hover:bg-white/[0.1] text-[#e6fff5] border border-white/10 text-xs font-medium px-3 py-1.5 rounded-xl flex items-center gap-1 transition">
                    <span>Data</span>
                </button>
                <button onclick="openProductModal()" class="bg-[#a9f2d5] text-[#032419] hover:brightness-105 text-xs font-bold px-3.5 py-1.5 rounded-xl flex items-center gap-1 shadow transition">
                    <span>+ Product</span>
                </button>
            </div>
        </div>
    </header>

    <!-- Data Menu Modal -->
    <div id="data-menu-modal" class="fixed inset-0 bg-black/80 hidden flex items-center justify-center z-50 p-4 backdrop-blur-md">
        <div class="glass-card-3d rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div class="flex justify-between items-center mb-3">
                <h3 class="text-base font-bold text-white">Vault Data &amp; Backups</h3>
                <button onclick="toggleDataMenu()" class="text-[#d8f8ea] hover:text-white text-lg font-bold">&times;</button>
            </div>
            <p class="text-xs text-[#d8f8ea] mb-4">
                Changes persist automatically in this browser. You can also save an updated single-file HTML bundle or export/import JSON backups.
            </p>
            <div class="space-y-2.5 text-xs">
                <button onclick="downloadSelfContainedHtml()" class="w-full text-left bg-black/50 hover:bg-white/[0.06] p-3 rounded-2xl border border-white/10 flex items-center justify-between transition">
                    <div>
                        <div class="font-bold text-[#a9f2d5]">Save Updated Single-File HTML</div>
                        <div class="text-[10px] text-[#d8f8ea]">Self-contained file with all products, prices, and logs.</div>
                    </div>
                    <span>&rarr;</span>
                </button>

                <button onclick="exportJsonFile()" class="w-full text-left bg-black/50 hover:bg-white/[0.06] p-3 rounded-2xl border border-white/10 flex items-center justify-between transition">
                    <div>
                        <div class="font-bold text-white">Export JSON Backup</div>
                        <div class="text-[10px] text-[#d8f8ea]">Portable JSON database file.</div>
                    </div>
                    <span>&rarr;</span>
                </button>

                <label class="w-full text-left bg-black/50 hover:bg-white/[0.06] p-3 rounded-2xl border border-white/10 flex items-center justify-between transition cursor-pointer">
                    <div>
                        <div class="font-bold text-white">Import JSON Backup</div>
                        <div class="text-[10px] text-[#d8f8ea]">Restore inventory and logs from a JSON file.</div>
                    </div>
                    <span>&uarr;</span>
                    <input type="file" id="json-file-input" accept=".json" class="hidden" onchange="handleJsonImport(event)">
                </label>
            </div>
        </div>
    </div>

    <!-- Main Container -->
    <main class="max-w-7xl mx-auto px-4 py-6 relative z-10" id="app-content"></main>

    <!-- Product Modal (Add & Edit) -->
    <div id="product-modal" class="fixed inset-0 bg-black/80 hidden flex items-center justify-center z-50 p-4 backdrop-blur-md animate-fadeIn">
        <div class="glass-card-3d rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div class="px-6 py-4 border-b border-white/10 flex justify-between items-center bg-black/50">
                <h2 class="text-base font-bold text-white" id="product-modal-title">Add New Product</h2>
                <button onclick="closeProductModal()" class="text-[#d8f8ea] hover:text-white text-lg font-bold">&times;</button>
            </div>
            <div class="p-6 overflow-y-auto space-y-4 text-xs">
                <input type="hidden" id="prod-id">
                <div>
                    <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Product / Strain Name *</label>
                    <input type="text" id="prod-name" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="e.g. Papaya 90u Live Rosin">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Category *</label>
                        <select id="prod-category" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]">
                            <option value="Cartridge">Cartridge</option>
                            <option value="Cold Cure">Cold Cure</option>
                            <option value="Flower">Flower</option>
                            <option value="Mushrooms">Mushrooms</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Unit of Measure</label>
                        <select id="prod-unit" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]">
                            <option value="g">grams (g)</option>
                            <option value="mg">milligrams (mg)</option>
                            <option value="ml">milliliters (ml)</option>
                            <option value="oz">ounces (oz)</option>
                        </select>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Current Stock *</label>
                        <input type="number" id="prod-stock" step="any" min="0" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="0.0">
                    </div>
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Low Stock Alert Level</label>
                        <input type="number" id="prod-threshold" step="any" min="0" value="5.0" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]">
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Price Purchased ($)</label>
                        <input type="number" id="prod-buy-price" step="any" min="0" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="0.00">
                    </div>
                    <div>
                        <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Price Sold ($)</label>
                        <input type="number" id="prod-sell-price" step="any" min="0" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="0.00">
                    </div>
                </div>
                <div>
                    <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Strain / Origin (Optional)</label>
                    <input type="text" id="prod-strain" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="e.g. Solventless Live Rosin">
                </div>
                <div>
                    <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Notes &amp; Terpene Profile</label>
                    <textarea id="prod-notes" rows="3" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="Aroma, cannabinoid ratios, effect profile..."></textarea>
                </div>
                <div>
                    <label class="block font-semibold uppercase tracking-wider text-[#d8f8ea] mb-1">Tags (comma separated)</label>
                    <input type="text" id="prod-tags" class="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-[#a9f2d5]" placeholder="e.g. Cold Cure, Live Rosin, 90u">
                </div>
            </div>
            <div class="px-6 py-4 bg-black/50 border-t border-white/10 flex justify-end gap-3">
                <button onclick="closeProductModal()" class="px-5 py-2 text-xs text-[#d8f8ea] hover:text-white rounded-xl font-medium transition">Cancel</button>
                <button onclick="saveProduct()" class="px-6 py-2 bg-[#a9f2d5] text-[#032419] hover:brightness-105 rounded-xl font-bold text-xs shadow transition">Save Product</button>
            </div>
        </div>
    </div>

    <!-- Toast Notification -->
    <div id="toast" class="fixed bottom-6 left-1/2 -translate-x-1/2 glass-card-3d text-white px-5 py-3 rounded-2xl shadow-2xl z-50 flex items-center gap-2.5 text-xs transition-all duration-300 translate-y-24 opacity-0">
        <span id="toast-icon" class="text-[#a9f2d5]">✓</span>
        <span id="toast-msg">Notification message</span>
    </div>

    <!-- Embedded Initial State and Search-First Logic -->
    <script>
        const STORAGE_KEY = 'apothecary_tracker_state_v1';

        function escapeHtml(val) {
            return String(val === null || val === undefined ? '' : val)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function safeJsonParse(raw) {
            return JSON.parse(raw, function (key, value) {
                if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
                    return undefined;
                }
                return value;
            });
        }

        let state = loadInitialState();
        let currentSearchQuery = '';

        function loadInitialState() {
            try {
                const stored = localStorage.getItem(STORAGE_KEY);
                if (stored) {
                    const parsed = safeJsonParse(stored);
                    if (parsed && Array.isArray(parsed.products)) {
                        return parsed;
                    }
                }
            } catch(e) {}
            return ${safeStateJson};
        }

        function persistState() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            } catch(e) {}
        }

        function createId() {
            return 'id_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now().toString(36);
        }

        function showToast(msg) {
            const toast = document.getElementById('toast');
            document.getElementById('toast-msg').innerText = msg;
            toast.classList.remove('translate-y-24', 'opacity-0');
            setTimeout(() => {
                toast.classList.add('translate-y-24', 'opacity-0');
            }, 3000);
        }

        function goHome() {
            currentSearchQuery = '';
            render();
        }

        function updateSearch(val) {
            currentSearchQuery = val || '';
            render();
            const input = document.getElementById('home-search-input');
            if (input) {
                input.focus();
                input.setSelectionRange(currentSearchQuery.length, currentSearchQuery.length);
            }
        }

        function toggleDataMenu() {
            const el = document.getElementById('data-menu-modal');
            el.classList.toggle('hidden');
        }

        function openProductModal(prodId = null) {
            const titleEl = document.getElementById('product-modal-title');
            const idEl = document.getElementById('prod-id');
            const nameEl = document.getElementById('prod-name');
            const catEl = document.getElementById('prod-category');
            const unitEl = document.getElementById('prod-unit');
            const stockEl = document.getElementById('prod-stock');
            const threshEl = document.getElementById('prod-threshold');
            const buyEl = document.getElementById('prod-buy-price');
            const sellEl = document.getElementById('prod-sell-price');
            const strainEl = document.getElementById('prod-strain');
            const notesEl = document.getElementById('prod-notes');
            const tagsEl = document.getElementById('prod-tags');

            if (prodId) {
                const p = state.products.find(x => x.id === prodId);
                if (!p) return;
                titleEl.innerText = 'Edit Product';
                idEl.value = p.id;
                nameEl.value = p.name;
                catEl.value = p.category || 'Flower';
                unitEl.value = p.unit || 'g';
                stockEl.value = p.stock;
                threshEl.value = p.lowStockThreshold ?? 5.0;
                buyEl.value = p.purchasePrice !== undefined ? p.purchasePrice : '';
                sellEl.value = p.sellingPrice !== undefined ? p.sellingPrice : '';
                strainEl.value = p.strainOrigin || '';
                notesEl.value = p.notes || '';
                tagsEl.value = (p.tags || []).join(', ');
            } else {
                titleEl.innerText = 'Add New Product';
                idEl.value = '';
                nameEl.value = '';
                catEl.value = 'Flower';
                unitEl.value = 'g';
                stockEl.value = '';
                threshEl.value = '5.0';
                buyEl.value = '';
                sellEl.value = '';
                strainEl.value = '';
                notesEl.value = '';
                tagsEl.value = '';
            }

            document.getElementById('product-modal').classList.remove('hidden');
        }

        function closeProductModal() {
            document.getElementById('product-modal').classList.add('hidden');
        }

        function saveProduct() {
            const id = document.getElementById('prod-id').value;
            const name = document.getElementById('prod-name').value.trim();
            if (!name) {
                showToast('Product name is required');
                return;
            }

            const stock = parseFloat(document.getElementById('prod-stock').value) || 0;
            const unit = document.getElementById('prod-unit').value;
            const category = document.getElementById('prod-category').value;
            const lowStockThreshold = parseFloat(document.getElementById('prod-threshold').value) || 5.0;
            const buyVal = document.getElementById('prod-buy-price').value;
            const sellVal = document.getElementById('prod-sell-price').value;
            const purchasePrice = buyVal !== '' ? parseFloat(buyVal) : undefined;
            const sellingPrice = sellVal !== '' ? parseFloat(sellVal) : undefined;
            const strainOrigin = document.getElementById('prod-strain').value.trim();
            const notes = document.getElementById('prod-notes').value.trim();
            const tags = document.getElementById('prod-tags').value.split(',').map(t => t.trim()).filter(Boolean);
            const now = new Date().toISOString();

            if (id) {
                const idx = state.products.findIndex(p => p.id === id);
                if (idx !== -1) {
                    state.products[idx] = {
                        ...state.products[idx],
                        name, stock, unit, category, lowStockThreshold,
                        purchasePrice, sellingPrice, strainOrigin, notes, tags,
                        updatedAt: now
                    };
                    showToast('Product updated!');
                }
            } else {
                state.products.unshift({
                    id: createId(),
                    name, stock, unit, category, lowStockThreshold,
                    purchasePrice, sellingPrice, strainOrigin, notes, tags,
                    createdAt: now, updatedAt: now
                });
                showToast('New product created!');
            }

            persistState();
            closeProductModal();
            render();
        }

        function render() {
            const container = document.getElementById('app-content');
            const q = currentSearchQuery.trim().toLowerCase();

            const filtered = state.products.filter(p => {
                if (!q) return true;
                const hay = [p.name, p.category, p.strainOrigin || '', p.notes || '', ...(p.tags || [])].join(' ').toLowerCase();
                return hay.includes(q);
            });

            const recentLogs = [...(state.logs || [])]
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .slice(0, 5);

            let html = \`
                <div class="space-y-5">
                    <!-- Clean Search-First Header (Zero Top Carousel, Zero Filter Clutter) -->
                    <div class="glass-card-3d rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div class="relative flex-1 min-w-0">
                            <input
                                id="home-search-input"
                                type="text"
                                value="\${escapeHtml(currentSearchQuery)}"
                                oninput="updateSearch(this.value)"
                                placeholder="Search products at a glance by name, category, strain, or note..."
                                class="w-full bg-black/50 border border-white/15 focus:border-[#a9f2d5] rounded-xl px-4 py-2 text-xs text-white placeholder-[#94a3b8] focus:outline-none"
                            />
                        </div>
                        <div class="flex items-center gap-2.5 text-[11px] font-mono text-[#d8f8ea]/85 px-1 shrink-0">
                            <span>Showing <strong class="text-white">\${filtered.length}</strong> of <strong class="text-[#a9f2d5]">\${state.products.length}</strong></span>
                        </div>
                    </div>

                    <!-- 8-Col Stash at a Glance + 4-Col Subtle Experience Pulse -->
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div class="lg:col-span-8 space-y-3">
                            <div class="flex items-center justify-between px-1">
                                <h2 class="text-sm sm:text-base font-bold text-white tracking-tight">
                                    \${q ? 'Matching Stash' : 'Stash at a Glance'}
                                </h2>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            \`;

            if (filtered.length === 0) {
                html += \`
                    <div class="sm:col-span-2 glass-card-3d rounded-2xl p-8 text-center space-y-2">
                        <div class="text-sm font-semibold text-white">No products matching "\${escapeHtml(currentSearchQuery)}"</div>
                    </div>
                \`;
            } else {
                filtered.forEach(p => {
                    const isLow = Number(p.stock) <= (p.lowStockThreshold || 5.0);
                    html += \`
                        <div class="glass-card-3d rounded-2xl p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden">
                            <div class="space-y-2">
                                <div class="flex items-center justify-between text-xs text-[#d8f8ea]">
                                    <span class="font-semibold text-[#a9f2d5]">\${escapeHtml(p.category || 'Flower')}</span>
                                    <span class="font-mono font-bold \${isLow ? 'text-rose-300' : 'text-[#a9f2d5]'}">\${Number(p.stock || 0).toFixed(1)}\${escapeHtml(p.unit || 'g')}</span>
                                </div>
                                <h3 class="text-base font-bold text-white">\${escapeHtml(p.name)}</h3>
                                \${p.strainOrigin ? \`<div class="text-xs text-[#d8f8ea]/80">\${escapeHtml(p.strainOrigin)}</div>\` : ''}
                                <p class="text-xs text-[#cbd5e1] line-clamp-2">\${escapeHtml(p.notes || 'Ready for experience logging.')}</p>
                            </div>
                            <div class="pt-3 mt-3 border-t border-white/10 flex justify-between items-center">
                                <button type="button" data-edit-prod-id="\${escapeHtml(p.id)}" class="text-xs font-semibold text-[#a9f2d5] hover:underline">Edit Item</button>
                            </div>
                        </div>
                    \`;
                });
            }

            html += \`
                            </div>
                        </div>

                        <!-- Right 4 Columns: Subtle & Concise Experience Pulse -->
                        <div class="lg:col-span-4 space-y-2.5">
                            <div class="flex items-center justify-between px-1">
                                <h2 class="text-xs sm:text-sm font-semibold text-[#e6fff5]">Experience Pulse</h2>
                                <span class="text-[11px] font-mono text-[#d8f8ea]/65">\${(state.logs || []).length} logs</span>
                            </div>
                            <div class="rounded-2xl border border-[#a9f2d5]/12 bg-[#040706] p-3.5 space-y-2">
            \`;

            if (recentLogs.length === 0) {
                html += \`<div class="py-4 text-center text-xs text-[#d8f8ea]/70">No sessions logged yet.</div>\`;
            } else {
                html += \`<div class="divide-y divide-white/[0.06]">\`;
                recentLogs.forEach(log => {
                    const prod = state.products.find(p => p.id === log.productId);
                    const safeAmount = Number.isFinite(Number(log.amount)) ? Number(log.amount) : 0;
                    const safeRating = Number.isFinite(Number(log.rating)) ? Number(log.rating) : 0;
                    html += \`
                        <div class="py-2.5 first:pt-0.5 last:pb-0.5 flex flex-col gap-1">
                            <div class="flex items-center justify-between gap-2 text-xs">
                                <span class="font-semibold text-white truncate">\${escapeHtml(prod ? prod.name : (log.productName || 'Unnamed Item'))} · <span class="font-mono text-[#a9f2d5]">\${safeAmount}\${escapeHtml(log.unit || 'g')}</span></span>
                                <span class="font-mono text-[10px] text-amber-300 font-bold">★ \${safeRating}/5</span>
                            </div>
                            \${log.notes ? \`<p class="text-[11px] text-[#d8f8ea]/75 line-clamp-1 italic">"\${escapeHtml(log.notes)}"</p>\` : ''}
                        </div>
                    \`;
                });
                html += \`</div>\`;
            }

            html += \`
                            </div>
                        </div>
                    </div>
                </div>
            \`;

            container.innerHTML = html;
        }

        function downloadSelfContainedHtml() {
            const html = \`<!DOCTYPE html>\\n\` + document.documentElement.outerHTML;
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Rescripting_House_Vault_' + new Date().toISOString().slice(0, 10) + '.html';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('Saved updated single-file HTML app (v2.2)!');
        }

        function exportJsonFile() {
            const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'rescripting_house_backup.json';
            a.click();
            URL.revokeObjectURL(url);
            showToast('Exported JSON backup!');
        }

        function handleJsonImport(e) {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (evt) => {
                try {
                    const parsed = safeJsonParse(evt.target.result);
                    if (parsed && Array.isArray(parsed.products)) {
                        state = parsed;
                        persistState();
                        render();
                        showToast('Backup restored successfully!');
                    }
                } catch(err) {
                    showToast('Failed to parse JSON backup');
                }
            };
            reader.readAsText(file);
        }

        document.getElementById('app-content').addEventListener('click', function (evt) {
            const btn = evt.target && evt.target.closest ? evt.target.closest('[data-edit-prod-id]') : null;
            if (btn) {
                openProductModal(btn.getAttribute('data-edit-prod-id'));
            }
        });

        render();
    </script>
</body>
</html>`;
}
