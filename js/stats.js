/**
 * StatsTracker — tracks typing statistics in real time.
 *
 * Tracked metrics:
 *  - elapsed time
 *  - characters typed (total user input length)
 *  - characters correct (match against original)
 *  - characters incorrect
 *  - completion percentage
 *  - accuracy percentage
 *  - WPM (words per minute based on correct chars)
 */

const StatsTracker = (() => {

  let state = {
    startTime:    null,
    elapsedMs:    0,
    timerHandle:  null,
    totalChars:   0,   // original file length (target)
    typedChars:   0,   // how many chars user has entered
    correctChars: 0,
    incorrectChars: 0,
    onUpdate:     null, // callback(stats)
  };

  /* ── Timer ────────────────────────────────────────────────── */
  function _tick() {
    if (state.startTime !== null) {
      state.elapsedMs = Date.now() - state.startTime;
      _emit();
    }
  }

  function start() {
    if (state.startTime !== null) return; // already running
    state.startTime = Date.now() - state.elapsedMs; // resume if paused
    if (state.timerHandle) clearInterval(state.timerHandle);
    state.timerHandle = setInterval(_tick, 500);
  }

  function pause() {
    if (state.startTime === null) return;
    state.elapsedMs = Date.now() - state.startTime;
    state.startTime = null;
    clearInterval(state.timerHandle);
  }

  function reset(totalChars) {
    clearInterval(state.timerHandle);
    state = {
      startTime:    null,
      elapsedMs:    0,
      timerHandle:  null,
      totalChars:   totalChars || 0,
      typedChars:   0,
      correctChars: 0,
      incorrectChars: 0,
      onUpdate:     state.onUpdate,
    };
    _emit();
  }

  /* ── Update from comparison result ───────────────────────── */
  /**
   * @param {number} typedChars    - length of user's current input
   * @param {number} correctChars  - chars matching original
   * @param {number} incorrectChars
   */
  function update(typedChars, correctChars, incorrectChars) {
    state.typedChars    = typedChars;
    state.correctChars  = correctChars;
    state.incorrectChars = incorrectChars;

    // Auto-start timer on first keystroke
    if (typedChars > 0 && state.startTime === null) {
      start();
    }

    _emit();
  }

  /* ── Computed getters ─────────────────────────────────────── */
  function getStats() {
    const elapsed = state.elapsedMs;
    const minutes = elapsed / 60000;

    const completion = state.totalChars > 0
      ? Math.min(100, Math.round((state.typedChars / state.totalChars) * 100))
      : 0;

    const accuracy = state.typedChars > 0
      ? Math.round((state.correctChars / state.typedChars) * 100)
      : 100;

    // WPM = correct chars / 5 / minutes
    const wpm = minutes > 0
      ? Math.round((state.correctChars / 5) / minutes)
      : 0;

    return {
      completion,
      accuracy,
      wpm,
      typedChars:    state.typedChars,
      correctChars:  state.correctChars,
      incorrectChars: state.incorrectChars,
      totalChars:    state.totalChars,
      elapsedMs:     state.elapsedMs,
      elapsedStr:    _formatTime(elapsed),
      isComplete:    state.typedChars >= state.totalChars && state.totalChars > 0,
    };
  }

  function _formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function _emit() {
    if (typeof state.onUpdate === 'function') {
      state.onUpdate(getStats());
    }
  }

  function onUpdate(fn) {
    state.onUpdate = fn;
  }

  /* ── Export ───────────────────────────────────────────────── */
  return { start, pause, reset, update, getStats, onUpdate };

})();

window.StatsTracker = StatsTracker;
