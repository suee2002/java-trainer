/**
 * app.js — Java Code Trainer main application
 *
 * Orchestrates: file loading, rendering, user input, comparison, stats.
 *
 * Architecture:
 *  - The guide layer  (.code-guide)  shows the original code, dimmed.
 *  - The render layer (.code-render) shows the user's text with syntax
 *    highlighting + correct/incorrect highlighting.
 *  - A hidden textarea captures raw input and syncs its scroll to the layers.
 *
 * The key insight: textarea is transparent, render-layer sits on top of it
 * (z-index-wise it goes: guide → render → textarea).
 * The caret comes from the textarea; the coloured text from the render layer.
 */

/* ═══════════════════════════════════════════════════════════
   DOM references
═══════════════════════════════════════════════════════════ */
const DOM = {
  fileTree:        document.getElementById('file-tree'),
  titlebarFile:    document.getElementById('titlebar-file'),
  editorTabs:      document.getElementById('editor-tabs'),
  toolbar:         document.getElementById('editor-toolbar'),
  editorArea:      document.getElementById('editor-area'),
  codeContainer:   document.getElementById('code-container'),
  lineNumbers:     document.getElementById('line-numbers'),
  codeInner:       document.getElementById('code-inner'),
  codeGuide:       document.getElementById('code-guide'),
  codeTextarea:    document.getElementById('code-textarea'),
  codeRender:      document.getElementById('code-render'),
  welcomeScreen:   document.getElementById('welcome-screen'),

  // Stats
  statCompletion:  document.getElementById('stat-completion'),
  statTyped:       document.getElementById('stat-typed'),
  statCorrect:     document.getElementById('stat-correct'),
  statIncorrect:   document.getElementById('stat-incorrect'),
  statAccuracy:    document.getElementById('stat-accuracy'),
  statTime:        document.getElementById('stat-time'),
  statWpm:         document.getElementById('stat-wpm'),
  progressFill:    document.getElementById('progress-fill'),
  progressLabel:   document.getElementById('progress-label'),
  ringFill:        document.getElementById('ring-fill'),
  ringLabel:       document.getElementById('ring-label'),

  // Controls
  btnToggleGuide:  document.getElementById('btn-toggle-guide'),
  btnReset:        document.getElementById('btn-reset'),
  btnPrev:         document.getElementById('btn-prev'),
  btnNext:         document.getElementById('btn-next'),

  // Status bar
  sbFile:          document.getElementById('sb-file'),
  sbLines:         document.getElementById('sb-lines'),
  sbChars:         document.getElementById('sb-chars'),
  sbEncoding:      document.getElementById('sb-encoding'),

  // Toast
  toastContainer:  document.getElementById('toast-container'),

  // Completion banner
  completionBanner: document.getElementById('completion-banner'),
  bannerNext:      document.getElementById('banner-next'),
  bannerReset:     document.getElementById('banner-reset'),
};

/* ═══════════════════════════════════════════════════════════
   App State
═══════════════════════════════════════════════════════════ */
const State = {
  files:          [],   // ['Main.java', 'Nodo.java', ...]
  currentIndex:   -1,
  currentContent: '',   // raw Java source of active file
  tokenisedChars: [],   // [{char, cls}, ...] from highlighter
  guideVisible:   true,
  completionShown: false,

  // Per-file user progress  { filename: userText }
  progress:       {},
};

/* ═══════════════════════════════════════════════════════════
   Initialisation
═══════════════════════════════════════════════════════════ */
async function init() {
  showLoading(true);

  try {
    State.files = await FileLoader.discoverFiles();
  } catch (e) {
    showToast('Error al cargar la lista de archivos: ' + e.message, 'error');
    State.files = [];
  }

  renderFileTree();
  bindControls();
  StatsTracker.onUpdate(renderStats);

  if (State.files.length > 0) {
    await openFile(0);
  } else {
    showWelcome();
  }

  showLoading(false);
}

/* ═══════════════════════════════════════════════════════════
   File Tree
═══════════════════════════════════════════════════════════ */
function renderFileTree() {
  DOM.fileTree.innerHTML = '';
  State.files.forEach((filename, idx) => {
    const item = document.createElement('div');
    item.className = 'file-item';
    item.dataset.index = idx;

    const savedText = State.progress[filename] || '';
    if (savedText.length > 0) {
      item.classList.add('has-progress');
    }

    item.innerHTML = `
      ${FileLoader.getFileIcon(filename)}
      <span class="file-name">${filename}</span>
      <span class="file-dot"></span>
    `;

    item.addEventListener('click', () => openFile(idx));
    DOM.fileTree.appendChild(item);
  });
}

function updateFileTreeSelection() {
  const items = DOM.fileTree.querySelectorAll('.file-item');
  items.forEach((item, idx) => {
    item.classList.toggle('active', idx === State.currentIndex);
  });
}

/* ═══════════════════════════════════════════════════════════
   Open / Switch File
═══════════════════════════════════════════════════════════ */
async function openFile(index) {
  if (index < 0 || index >= State.files.length) return;

  // Save current progress
  if (State.currentIndex >= 0) {
    const prevFile = State.files[State.currentIndex];
    State.progress[prevFile] = DOM.codeTextarea.value;
  }

  State.currentIndex = index;
  const filename = State.files[index];

  showLoading(true);

  try {
    State.currentContent = await FileLoader.loadFile(filename);
  } catch (e) {
    showToast(`No se pudo cargar ${filename}`, 'error');
    showLoading(false);
    return;
  }

  State.tokenisedChars = JavaHighlighter.tokeniseChars(State.currentContent);
  State.completionShown = false;

  // Restore saved progress or start fresh
  const savedText = State.progress[filename] || '';

  // Render guide
  DOM.codeGuide.innerHTML = JavaHighlighter.highlight(State.currentContent);
  DOM.codeGuide.className = 'code-guide ' + (State.guideVisible ? 'guide-visible' : 'guide-hidden');

  // Set textarea value
  DOM.codeTextarea.value = savedText;

  // Render initial state
  renderUserCode(savedText);
  renderLineNumbers(State.currentContent);
  updateComparisonRender(savedText);

  // Reset stats with new file length (count non-whitespace? No — count ALL chars)
  StatsTracker.reset(State.currentContent.length);

  // Update UI chrome
  DOM.titlebarFile.innerHTML = `<span>${filename}</span>`;
  DOM.sbFile.textContent = filename;
  DOM.sbLines.textContent = (State.currentContent.match(/\n/g) || []).length + 1 + ' líneas';
  DOM.sbChars.textContent = State.currentContent.length + ' chars';

  updateEditorTabs(filename);
  updateFileTreeSelection();
  updateNavButtons();

  // Focus
  DOM.welcomeScreen.style.display = 'none';
  DOM.codeInner.style.display = 'block';
  hideBanner();
  DOM.codeTextarea.focus();

  // Resize the inner container to fit content
  if (window._sizeEditorInner) {
    setTimeout(window._sizeEditorInner, 30);
  }

  // Re-run stats if we had saved progress
  if (savedText.length > 0) {
    const { correct, incorrect } = compareTexts(savedText, State.currentContent);
    StatsTracker.update(savedText.length, correct, incorrect);
  }

  showLoading(false);
}

/* ═══════════════════════════════════════════════════════════
   Line Numbers
═══════════════════════════════════════════════════════════ */
function renderLineNumbers(code) {
  const lines = code.split('\n');
  DOM.lineNumbers.innerHTML = lines
    .map((_, i) => `<span class="line-number" id="ln-${i+1}">${i + 1}</span>`)
    .join('');
}

/* ═══════════════════════════════════════════════════════════
   Editor Tabs
═══════════════════════════════════════════════════════════ */
function updateEditorTabs(filename) {
  DOM.editorTabs.innerHTML = `
    <div class="editor-tab active">
      <svg class="tab-icon" viewBox="0 0 16 16" fill="none">
        <path d="M9 1H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V6L9 1z"
              fill="#f89820" fill-opacity="0.25" stroke="#f89820" stroke-width="1"/>
        <text x="4" y="12.5" font-family="monospace" font-size="5" font-weight="700" fill="#f89820">J</text>
      </svg>
      ${filename}
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════════
   Render User Code with Syntax Highlight + Comparison
═══════════════════════════════════════════════════════════ */
function renderUserCode(userText) {
  // The render layer shows highlighted user text
  DOM.codeRender.innerHTML = JavaHighlighter.highlight(userText);
}

/* ─── Character-by-character comparison render ─────────────
 *
 * For each character in the user's text:
 *   - If it matches the original → use syntax colour (class from tokenised)
 *   - If it doesn't match        → mark as incorrect (red underline)
 *
 * Characters in the original not yet typed are shown dimly (handled by guide).
 */
function updateComparisonRender(userText) {
  const original = State.currentContent;
  const tokens   = State.tokenisedChars;
  const segments = buildAlignment(userText, original);

  let html = '';
  let correct = 0;
  let incorrect = 0;

  for (const seg of segments) {
    if (seg.type === 'ws') {
      html += seg.text === '\n' ? '\n' : JavaHighlighter.escapeHtml(seg.text);
      correct++;
    } else if (seg.type === 'match') {
      const cls = tokens[seg.origIndex] ? tokens[seg.origIndex].cls : 'tok-default';
      html += `<span class="${cls}">${JavaHighlighter.escapeHtml(seg.char)}</span>`;
      correct++;
    } else {
      // 'mismatch' or 'extra' — a genuine Java token error
      html += `<span class="char-incorrect">${JavaHighlighter.escapeHtml(seg.char)}</span>`;
      incorrect++;
    }
  }

  DOM.codeRender.innerHTML = html;
  StatsTracker.update(userText.length, correct, incorrect);

  // Completion: every real (non-whitespace) character of the original
  // has been matched, and there are no mismatches/extras left over.
  const significantOriginalLen = original.replace(/\s/g, '').length;
  const matchedCount = segments.filter(s => s.type === 'match').length;
  if (
    matchedCount >= significantOriginalLen &&
    incorrect === 0 &&
    !State.completionShown
  ) {
    State.completionShown = true;
    showCompletionBanner();
  }
}

/**
 * Comparison strategy
 * ────────────────────
 * We do NOT compare userText[i] === original[i] by raw character index,
 * because that makes any difference in *amount* of whitespace (e.g. user
 * presses Enter+4-spaces where the auto-indent already inserted them, or
 * types 2 spaces where the original has 4) cascade into every following
 * character being flagged wrong — a false positive, not a real Java error.
 *
 * Instead we build an alignment between "significant" characters only
 * (anything that is NOT a run of whitespace), and treat all whitespace
 * stretches as elastic: they always render with syntax/guide styling and
 * never count as incorrect, regardless of exact spacing. Indentation,
 * trailing spaces and blank lines can never trigger a false error.
 *
 * `buildAlignment` walks userText and original in lock-step, skipping
 * whitespace in both before each comparison, and returns a list of
 * { type: 'ws' | 'match' | 'mismatch' | 'extra', ... } segments that
 * together cover all of userText, in order — this is what gets rendered
 * and what stats are derived from.
 */
/**
 * Splits text into a flat list of pieces, each one either:
 *   { kind: 'ws',   text }   — a run of whitespace (rendered as-is, never an error)
 *   { kind: 'word', text }   — a run of identifier characters [A-Za-z0-9_$]
 *   { kind: 'sym',  text }   — a single punctuation/operator character
 * This lets us diff at the token level instead of the raw character level,
 * so a single mistyped letter inside an identifier doesn't desynchronise
 * everything that follows.
 */
function splitPieces(text) {
  const pieces = [];
  const isWs = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';
  const isWord = (c) => /[A-Za-z0-9_$]/.test(c);
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (isWs(c)) {
      let j = i + 1;
      while (j < text.length && isWs(text[j])) j++;
      pieces.push({ kind: 'ws', text: text.slice(i, j) });
      i = j;
    } else if (isWord(c)) {
      let j = i + 1;
      while (j < text.length && isWord(text[j])) j++;
      pieces.push({ kind: 'word', text: text.slice(i, j) });
      i = j;
    } else {
      pieces.push({ kind: 'sym', text: c });
      i++;
    }
  }
  return pieces;
}

/**
 * Token-level diff between the user's pieces and the original's pieces.
 *
 * Performance note: a full LCS over the whole file on every keystroke is
 * O(n·m) and becomes noticeably slow (and eventually janky) on files of
 * a few hundred lines. In practice the user types sequentially, so the
 * overwhelming majority of the text is an EXACT prefix match with the
 * original — we don't need the expensive algorithm for that part at all.
 *
 * Strategy:
 *   1. Walk both texts forward and find the longest common prefix, but
 *      only up to the end of the last fully-matched LINE (so we never
 *      cut a token in half) — this is O(n), just a linear scan.
 *   2. Run the (small, bounded) LCS-based token diff only on whatever
 *      remains after that shared prefix — typically just the current
 *      line or two — which keeps every keystroke fast regardless of how
 *      large the overall file is.
 */
function findSharedLinePrefixLength(userText, original) {
  const minLen = Math.min(userText.length, original.length);
  let i = 0;
  while (i < minLen && userText[i] === original[i]) i++;
  // Back off to the start of the current line so we never split a token.
  const lastNewline = userText.lastIndexOf('\n', i - 1);
  return lastNewline === -1 ? 0 : lastNewline + 1;
}

function buildAlignment(userText, original) {
  const prefixLen = findSharedLinePrefixLength(userText, original);

  const sharedSegments = [];
  for (let i = 0; i < prefixLen; i++) {
    const ch = userText[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      // Coalesce consecutive whitespace into one 'ws' segment for the
      // renderer (cheap — this prefix region rarely changes after it's
      // first computed correctly).
      let j = i;
      while (j < prefixLen && (userText[j] === ' ' || userText[j] === '\t' || userText[j] === '\n' || userText[j] === '\r')) j++;
      sharedSegments.push({ type: 'ws', text: userText.slice(i, j) });
      i = j - 1;
    } else {
      sharedSegments.push({ type: 'match', char: ch, origIndex: i });
    }
  }

  const userTail = userText.slice(prefixLen);
  const origTail = original.slice(prefixLen);
  const tailSegments = diffTail(userTail, origTail, prefixLen);

  return sharedSegments.concat(tailSegments);
}

/**
 * The actual token-level LCS diff, applied only to the (small) tail of
 * text after the shared prefix. `origOffset` lets us recover absolute
 * indices into the full original string for syntax-highlight lookups.
 */
function diffTail(userText, original, origOffset) {
  const userPieces = splitPieces(userText);
  const origPieces = splitPieces(original).filter(p => p.kind !== 'ws');

  const a = userPieces.filter(p => p.kind !== 'ws');
  const b = origPieces;

  const n = a.length, m = b.length;
  const dp = new Array(n + 1);
  for (let i = 0; i <= n; i++) dp[i] = new Uint16Array(m + 1);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = (a[i].text === b[j].text)
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const origPieceStarts = [];
  {
    let oi = origOffset;
    for (const p of splitPieces(original)) {
      if (p.kind !== 'ws') origPieceStarts.push(oi);
      oi += p.text.length;
    }
  }

  const tokenLabels = new Array(n);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i].text === b[j].text) {
      tokenLabels[i] = { type: 'match', origStart: origPieceStarts[j] };
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokenLabels[i] = { type: 'mismatch' };
      i++;
    } else {
      j++;
    }
  }
  while (i < n) { tokenLabels[i] = { type: 'mismatch' }; i++; }

  const segments = [];
  let tokenIdx = 0;
  for (const piece of userPieces) {
    if (piece.kind === 'ws') {
      segments.push({ type: 'ws', text: piece.text });
      continue;
    }
    const label = tokenLabels[tokenIdx++];
    if (label.type === 'match') {
      for (let k = 0; k < piece.text.length; k++) {
        segments.push({ type: 'match', char: piece.text[k], origIndex: label.origStart + k });
      }
    } else {
      for (let k = 0; k < piece.text.length; k++) {
        segments.push({ type: 'mismatch', char: piece.text[k] });
      }
    }
  }
  return segments;
}

function compareTexts(userText, original) {
  const segments = buildAlignment(userText, original);
  let correct = 0, incorrect = 0;
  for (const seg of segments) {
    if (seg.type === 'ws' || seg.type === 'match') correct++;
    else incorrect++; // 'mismatch' or 'extra'
  }
  return { correct, incorrect };
}

/* ═══════════════════════════════════════════════════════════
   Textarea Input Handler
═══════════════════════════════════════════════════════════ */
function onTextareaInput() {
  const val = DOM.codeTextarea.value;
  updateComparisonRender(val);
  syncLineNumberHighlight();
}

/* Scroll is driven entirely by the textarea (see inline patch script in
   index.html), which keeps the guide/render layers and line numbers in
   perfect pixel sync via scrollTop/scrollLeft mirroring — no transforms
   needed, so there is no drift between the visible text and the caret. */

function syncLineNumberHighlight() {
  const ta = DOM.codeTextarea;
  const text = ta.value;
  const lineNo = text.slice(0, ta.selectionStart).split('\n').length;

  document.querySelectorAll('.line-number').forEach((el, i) => {
    el.classList.toggle('active-line', i + 1 === lineNo);
  });
}

/* ═══════════════════════════════════════════════════════════
   Stats Rendering
═══════════════════════════════════════════════════════════ */
function renderStats(stats) {
  DOM.statCompletion.textContent  = stats.completion + '%';
  DOM.statTyped.textContent       = stats.typedChars;
  DOM.statCorrect.textContent     = stats.correctChars;
  DOM.statIncorrect.textContent   = stats.incorrectChars;
  DOM.statAccuracy.textContent    = stats.accuracy + '%';
  DOM.statTime.textContent        = stats.elapsedStr;
  DOM.statWpm.textContent         = stats.wpm;

  // Progress bar
  DOM.progressFill.style.width    = stats.completion + '%';
  DOM.progressLabel.textContent   = stats.completion + '%';

  // Accuracy ring
  const circumference = 138.23;
  const offset = circumference * (1 - stats.accuracy / 100);
  DOM.ringFill.style.strokeDashoffset = offset;
  DOM.ringLabel.textContent = stats.accuracy + '%';

  // Color ring by accuracy
  if (stats.accuracy >= 95) {
    DOM.ringFill.style.stroke = 'var(--color-correct)';
  } else if (stats.accuracy >= 80) {
    DOM.ringFill.style.stroke = 'var(--color-warning)';
  } else {
    DOM.ringFill.style.stroke = 'var(--color-incorrect)';
  }

  // Color stats
  DOM.statCorrect.className   = 'stat-card-value stat-correct';
  DOM.statIncorrect.className = stats.incorrectChars > 0
    ? 'stat-card-value stat-incorrect'
    : 'stat-card-value';
  DOM.statAccuracy.className  = stats.accuracy >= 95
    ? 'stat-card-value stat-correct'
    : stats.accuracy >= 80
    ? 'stat-card-value stat-warning'
    : 'stat-card-value stat-incorrect';
}

/* ═══════════════════════════════════════════════════════════
   Controls
═══════════════════════════════════════════════════════════ */
function bindControls() {
  // Toggle guide
  DOM.btnToggleGuide.addEventListener('click', toggleGuide);

  // Reset
  DOM.btnReset.addEventListener('click', resetCurrent);

  // Prev / Next
  DOM.btnPrev.addEventListener('click', () => openFile(State.currentIndex - 1));
  DOM.btnNext.addEventListener('click', () => openFile(State.currentIndex + 1));

  // Textarea events
  DOM.codeTextarea.addEventListener('input', onTextareaInput);
  DOM.codeTextarea.addEventListener('keydown', onTextareaKeydown);

  // Completion banner buttons
  DOM.bannerNext.addEventListener('click', () => {
    hideBanner();
    openFile(State.currentIndex + 1);
  });
  DOM.bannerReset.addEventListener('click', () => {
    hideBanner();
    resetCurrent();
  });

  // Keyboard shortcut: Ctrl+R = reset, Ctrl+G = toggle guide
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'r') { e.preventDefault(); resetCurrent(); }
    if (e.ctrlKey && e.key === 'g') { e.preventDefault(); toggleGuide(); }
    if (e.ctrlKey && e.key === 'ArrowRight') { e.preventDefault(); openFile(State.currentIndex + 1); }
    if (e.ctrlKey && e.key === 'ArrowLeft')  { e.preventDefault(); openFile(State.currentIndex - 1); }
  });
}

function toggleGuide() {
  State.guideVisible = !State.guideVisible;
  DOM.codeGuide.className = 'code-guide ' + (State.guideVisible ? 'guide-visible' : 'guide-hidden');
  DOM.btnToggleGuide.classList.toggle('active', State.guideVisible);
  DOM.btnToggleGuide.innerHTML = State.guideVisible
    ? `${eyeIcon()} Ocultar guía`
    : `${eyeOffIcon()} Mostrar guía`;
}

function resetCurrent() {
  if (State.currentIndex < 0) return;
  const filename = State.files[State.currentIndex];
  State.progress[filename] = '';
  DOM.codeTextarea.value = '';
  DOM.codeRender.innerHTML = '';
  StatsTracker.reset(State.currentContent.length);
  State.completionShown = false;
  hideBanner();
  DOM.codeTextarea.focus();
  showToast('Ejercicio reiniciado', 'info');
}

function updateNavButtons() {
  DOM.btnPrev.disabled = State.currentIndex <= 0;
  DOM.btnNext.disabled = State.currentIndex >= State.files.length - 1;
}

/* ═══════════════════════════════════════════════════════════
   Auto-indent helpers (Eclipse/IDEA-style)
═══════════════════════════════════════════════════════════ */

/** Returns the leading whitespace (indent) of the line containing `pos`. */
function getLineIndent(text, pos) {
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  const line = text.slice(lineStart, pos);
  const m = line.match(/^[ \t]*/);
  return m ? m[0] : '';
}

/** Single indent unit. The original files use 4 spaces, so we match that. */
const INDENT_UNIT = '    ';

/**
 * Decide the indent for a new line started right after the caret at `pos`.
 * Mirrors how Eclipse/IDEA behave:
 *   - after a line ending in `{`, `(` or `[` → indent one level deeper
 *   - otherwise → same indent as the current line
 */
function computeNewLineIndent(text, pos) {
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  const lineSoFar = text.slice(lineStart, pos);
  const trimmedEnd = lineSoFar.replace(/[ \t]+$/, '');
  const lastChar = trimmedEnd.slice(-1);
  const baseIndent = getLineIndent(text, pos);

  if (lastChar === '{' || lastChar === '(' || lastChar === '[') {
    return baseIndent + INDENT_UNIT;
  }
  return baseIndent;
}

/**
 * Handle Enter between a just-typed opening brace and an upcoming closing
 * brace, e.g. caret in `public class Node {|}` — produces:
 *   public class Node {
 *       |
 *   }
 * (caret placed on the indented blank line). Returns null if this special
 * case doesn't apply.
 */
function computeBraceSplit(text, pos) {
  const before = text.slice(0, pos);
  const after  = text.slice(pos);
  const prevChar = before.slice(-1);
  const nextNonSpace = after.match(/^[ \t]*(\S)/);

  if (prevChar === '{' && nextNonSpace && nextNonSpace[1] === '}') {
    const outerIndent = getLineIndent(text, pos);
    const innerIndent = outerIndent + INDENT_UNIT;
    const insertion = '\n' + innerIndent + '\n' + outerIndent;
    return { insertion, caretOffset: 1 + innerIndent.length };
  }
  return null;
}

/* Handle Tab key in textarea */
function onTextareaKeydown(e) {
  const ta = DOM.codeTextarea;

  if (e.key === 'Tab') {
    e.preventDefault();
    const start = ta.selectionStart;
    const end   = ta.selectionEnd;
    ta.value = ta.value.slice(0, start) + INDENT_UNIT + ta.value.slice(end);
    ta.selectionStart = ta.selectionEnd = start + INDENT_UNIT.length;
    onTextareaInput();
    return;
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    const start = ta.selectionStart;
    const end   = ta.selectionEnd;
    const text  = ta.value;

    // Selection gets collapsed (replaced) before computing indent context
    const collapsed = text.slice(0, start) + text.slice(end);

    const braceSplit = computeBraceSplit(text, start === end ? start : start);
    if (braceSplit && start === end) {
      ta.value = text.slice(0, start) + braceSplit.insertion + text.slice(end);
      ta.selectionStart = ta.selectionEnd = start + braceSplit.caretOffset;
    } else {
      const indent = computeNewLineIndent(collapsed, start);
      const insertion = '\n' + indent;
      ta.value = collapsed.slice(0, start) + insertion + collapsed.slice(start);
      ta.selectionStart = ta.selectionEnd = start + insertion.length;
    }
    onTextareaInput();
    return;
  }

  // Auto-close: typing `}` when the caret sits on a line that is ONLY
  // whitespace and the auto-indent already placed extra indentation —
  // outdent to match the matching `{`'s level (Eclipse does this too).
  if (e.key === '}') {
    const start = ta.selectionStart;
    const end   = ta.selectionEnd;
    if (start === end) {
      const text = ta.value;
      const lineStart = text.lastIndexOf('\n', start - 1) + 1;
      const beforeCaretOnLine = text.slice(lineStart, start);
      if (/^[ \t]*$/.test(beforeCaretOnLine)) {
        // Find the matching indent level by scanning backwards for the
        // unmatched '{' that this '}' will close.
        let depth = 0;
        let i = start - 1;
        let matchIndent = null;
        while (i >= 0) {
          const c = text[i];
          if (c === '}') depth++;
          else if (c === '{') {
            if (depth === 0) { matchIndent = getLineIndent(text, text.lastIndexOf('\n', i) + 1); break; }
            depth--;
          }
          i--;
        }
        if (matchIndent !== null && beforeCaretOnLine !== matchIndent) {
          e.preventDefault();
          ta.value = text.slice(0, lineStart) + matchIndent + '}' + text.slice(start);
          ta.selectionStart = ta.selectionEnd = lineStart + matchIndent.length + 1;
          onTextareaInput();
        }
      }
    }
  }
}

/* ═══════════════════════════════════════════════════════════
   Completion Banner
═══════════════════════════════════════════════════════════ */
function showCompletionBanner() {
  const stats = StatsTracker.getStats();
  document.getElementById('banner-accuracy').textContent = stats.accuracy + '%';
  document.getElementById('banner-time').textContent     = stats.elapsedStr;
  document.getElementById('banner-wpm').textContent      = stats.wpm;

  DOM.completionBanner.style.display = 'block';

  // Hide next button if on last file
  DOM.bannerNext.style.display = State.currentIndex >= State.files.length - 1 ? 'none' : '';

  // Mark file as completed in sidebar
  const items = DOM.fileTree.querySelectorAll('.file-item');
  if (items[State.currentIndex]) {
    items[State.currentIndex].classList.add('completed');
  }
}

function hideBanner() {
  DOM.completionBanner.style.display = 'none';
}

/* ═══════════════════════════════════════════════════════════
   UI Utilities
═══════════════════════════════════════════════════════════ */
function showLoading(visible) {
  document.getElementById('loading-overlay').style.display = visible ? 'flex' : 'none';
}

function showWelcome() {
  DOM.welcomeScreen.style.display = 'flex';
  DOM.codeInner.style.display     = 'none';
}

let toastTimer;
function showToast(message, type = 'info') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;

  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  t.innerHTML = `<span>${icon}</span> ${message}`;

  DOM.toastContainer.appendChild(t);

  setTimeout(() => {
    t.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => t.remove(), 300);
  }, 2800);
}

/* ─── SVG Icons ─────────────────────────────────────────── */
function eyeIcon() {
  return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M1 8s3-5 7-5 7 5 7 5-3 5-7 5-7-5-7-5z"/>
    <circle cx="8" cy="8" r="2"/>
  </svg>`;
}

function eyeOffIcon() {
  return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M2 2l12 12M6.9 6.9A2 2 0 0 0 9.1 9.1M10.5 10.5C9.7 11.1 8.9 11.4 8 11.4c-4 0-7-3.4-7-3.4s1.1-1.4 2.8-2.6"/>
    <path d="M4.5 4.5C5.6 3.6 6.8 3 8 3c4 0 7 5 7 5s-.8 1.2-2.1 2.4"/>
  </svg>`;
}

/* ═══════════════════════════════════════════════════════════
   Bootstrap
═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', init);