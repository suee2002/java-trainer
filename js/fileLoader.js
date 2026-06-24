/**
 * FileLoader — discovers and loads .java files from /code/
 *
 * GitHub Pages serves static files. We use a manifest (code/manifest.json)
 * as the primary source; if absent we fall back to a hard-coded discovery
 * list embedded in the page, or a set of common filenames.
 *
 * MANIFEST FORMAT (code/manifest.json):
 *   { "files": ["Main.java", "Nodo.java", "Lista.java", ...] }
 */

const FileLoader = (() => {

  const BASE_PATH = './code/';

  /* Fallback list — edit this if manifest.json is unavailable */
  const FALLBACK_FILES = [
    'Main.java',
    'Nodo.java',
    'Lista.java',
    'Persona.java',
  ];

  /** Cache: filename -> content */
  const cache = new Map();

  /* ── Discover available files ─────────────────────────────── */
  async function discoverFiles() {
    // 1. Try manifest.json
    try {
      const res = await fetch(BASE_PATH + 'manifest.json', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.files) && data.files.length > 0) {
          return data.files.filter(f => f.endsWith('.java'));
        }
      }
    } catch (_) { /* ignore */ }

    // 2. Try to load each FALLBACK_FILE and keep the ones that exist
    const existing = [];
    for (const filename of FALLBACK_FILES) {
      try {
        const res = await fetch(BASE_PATH + filename, { method: 'HEAD' });
        if (res.ok) existing.push(filename);
      } catch (_) { /* ignore */ }
    }

    if (existing.length > 0) return existing;

    // 3. If absolutely nothing found, return the fallback list anyway
    //    (we'll show a friendly error when the file actually fails to load)
    return FALLBACK_FILES;
  }

  /* ── Load a single file ───────────────────────────────────── */
  async function loadFile(filename) {
    if (cache.has(filename)) {
      return cache.get(filename);
    }

    const url = BASE_PATH + filename;
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`Cannot load ${filename} (HTTP ${res.status})`);
    }

    const text = await res.text();
    cache.set(filename, text);
    return text;
  }

  /* ── Pre-fetch all files in background ───────────────────── */
  async function prefetchAll(filenames) {
    const results = {};
    await Promise.allSettled(
      filenames.map(async (f) => {
        try {
          results[f] = await loadFile(f);
        } catch (e) {
          results[f] = null;
        }
      })
    );
    return results;
  }

  /* ── Utility: get file language icon ─────────────────────── */
  function getFileIcon(filename) {
    // Returns an SVG string for the file icon in the sidebar
    return `<svg class="file-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M9 1H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6L9 1z" fill="#f89820" fill-opacity="0.3" stroke="#f89820" stroke-width="1.2"/>
      <path d="M9 1v5h4" stroke="#f89820" stroke-width="1.2" stroke-linecap="round"/>
      <text x="4.5" y="12.5" font-family="monospace" font-size="5" font-weight="700" fill="#f89820">J</text>
    </svg>`;
  }

  /* ── Export ───────────────────────────────────────────────── */
  return { discoverFiles, loadFile, prefetchAll, getFileIcon, BASE_PATH };

})();

window.FileLoader = FileLoader;
