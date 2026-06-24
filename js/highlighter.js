/**
 * JavaHighlighter — tokenises Java source code and returns HTML.
 *
 * Strategy: single-pass regex tokeniser with ordered priority.
 * Each token class carries its CSS class; text is HTML-escaped before
 * insertion so we never accidentally break the DOM.
 */

const JavaHighlighter = (() => {

  /* ── Token definitions in priority order ──────────────────── */
  const TOKENS = [

    // Block comments  /* … */
    { cls: 'tok-comment',    re: /\/\*[\s\S]*?\*\//g },

    // Javadoc comments  /** … */
    { cls: 'tok-comment',    re: /\/\*\*[\s\S]*?\*\//g },

    // Line comments  // …
    { cls: 'tok-comment',    re: /\/\/.*/g },

    // String literals  "…"  (no multiline)
    { cls: 'tok-string',     re: /"(?:[^"\\]|\\.)*"/g },

    // Char literals  '.'
    { cls: 'tok-string',     re: /'(?:[^'\\]|\\.)*'/g },

    // Annotations  @Word
    { cls: 'tok-annotation', re: /@[A-Za-z_]\w*/g },

    // Keywords
    {
      cls: 'tok-keyword',
      re: /\b(?:abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|var|void|volatile|while)\b/g
    },

    // Boolean / null literals
    { cls: 'tok-keyword',    re: /\b(?:true|false|null)\b/g },

    // Primitive types (after keywords to avoid double-match)
    {
      cls: 'tok-type',
      re: /\b(?:String|Integer|Double|Float|Long|Short|Byte|Boolean|Character|Object|Number|Math|System|StringBuilder|StringBuffer|ArrayList|LinkedList|HashMap|HashSet|List|Map|Set|Queue|Stack|Arrays|Collections|Scanner|Iterator|Comparable|Serializable|Runnable|Thread|Exception|RuntimeException|Error|Throwable|Class|Enum|Record)\b/g
    },

    // Numbers (hex, float, int, long)
    { cls: 'tok-number',     re: /\b0x[\da-fA-F]+[lL]?\b|\b\d+\.?\d*(?:[eE][+-]?\d+)?[fFdDlL]?\b/g },

    // Class names: any PascalCase token (upper first letter)
    { cls: 'tok-class-name', re: /\b[A-Z][A-Za-z0-9_$]*\b/g },

    // Method calls: word followed by (
    { cls: 'tok-method',     re: /\b([a-z_$][A-Za-z0-9_$]*)(?=\s*\()/g },
  ];

  /* ── HTML escape ──────────────────────────────────────────── */
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ── Core highlight function ──────────────────────────────── */
  /**
   * @param {string} code  Raw Java source
   * @returns {string}     HTML string with <span class="tok-*"> tokens
   */
  function highlight(code) {
    const len = code.length;

    // Segment array: each element is { start, end, cls }
    // We resolve overlaps by "first match wins" (priority order above).
    const segments = [];
    const taken = new Uint8Array(len);  // 1 = already claimed

    for (const { cls, re } of TOKENS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(code)) !== null) {
        const s = m.index;
        const e = s + m[0].length;
        // Check if any byte in [s,e) is already taken
        let conflict = false;
        for (let i = s; i < e; i++) {
          if (taken[i]) { conflict = true; break; }
        }
        if (!conflict) {
          segments.push({ start: s, end: e, cls });
          for (let i = s; i < e; i++) taken[i] = 1;
        }
      }
    }

    // Sort segments by position
    segments.sort((a, b) => a.start - b.start);

    // Build output
    let html = '';
    let pos = 0;

    for (const seg of segments) {
      if (pos < seg.start) {
        html += escapeHtml(code.slice(pos, seg.start));
      }
      html += `<span class="${seg.cls}">${escapeHtml(code.slice(seg.start, seg.end))}</span>`;
      pos = seg.end;
    }

    if (pos < len) {
      html += escapeHtml(code.slice(pos));
    }

    return html;
  }

  /* ── Token-aware character comparison ───────────────────────
   *
   * For the user-typing layer we need to know, for each character position,
   * which CSS class that character belongs to AND whether the user typed it
   * correctly.  We produce an array of {char, cls} objects.
   */

  /**
   * @param {string} code
   * @returns {Array<{char:string, cls:string}>}
   */
  function tokeniseChars(code) {
    const len = code.length;
    const clsMap = new Array(len).fill('tok-default');

    for (const { cls, re } of TOKENS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(code)) !== null) {
        const s = m.index;
        const e = s + m[0].length;
        // Only assign if not already assigned (priority order)
        for (let i = s; i < e; i++) {
          if (clsMap[i] === 'tok-default') clsMap[i] = cls;
        }
      }
    }

    return Array.from(code).map((char, i) => ({ char, cls: clsMap[i] }));
  }

  /* ── Export ───────────────────────────────────────────────── */
  return { highlight, tokeniseChars, escapeHtml };

})();

// Make available globally
window.JavaHighlighter = JavaHighlighter;
