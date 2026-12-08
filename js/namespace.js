(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  const STORAGE_KEY = 'go_dojo_state_v1';

  const DEFAULT_STATE = {
    theme: 'light',
    sound: true,
    showAids: true,
    showCoords: true,
    boardSize: 9,
    difficulty: 'novice',
    playerColor: 1,
    completedLessons: [],
    pinnedGoals: [],
    history: []
  };

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_STATE, parsed);
    } catch (_) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }

  function saveState(patch) {
    const current = loadState();
    const next = Object.assign({}, current, patch);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Ignore quota / privacy mode storage errors
    }
    return next;
  }

  GoDojo.Storage = {
    load: loadState,
    save: saveState,
    markLessonComplete(lessonId) {
      const state = loadState();
      if (!state.completedLessons.includes(lessonId)) {
        state.completedLessons = state.completedLessons.concat(lessonId);
        saveState({ completedLessons: state.completedLessons });
      }
      return state.completedLessons;
    },
    addHistory(entry) {
      const state = loadState();
      const updated = [entry].concat(state.history || []).slice(0, 15);
      saveState({ history: updated });
      return updated;
    },
    clearHistory() {
      saveState({ history: [] });
    }
  };
})();
