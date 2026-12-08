(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  document.addEventListener('DOMContentLoaded', function () {
    const state = GoDojo.Storage.load();

    // Apply saved theme & audio settings
    const btnTheme = document.getElementById('btn-theme');
    const btnSound = document.getElementById('btn-sound');

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      btnTheme.textContent = theme === 'dark' ? 'Light' : 'Dark';
      GoDojo.Storage.save({ theme: theme });
    }

    function applySound(on) {
      GoDojo.Audio.setEnabled(on);
      btnSound.setAttribute('aria-pressed', String(on));
      btnSound.textContent = on ? 'Sound: On' : 'Sound: Off';
      GoDojo.Storage.save({ sound: on });
    }

    applyTheme(state.theme || 'light');
    applySound(state.sound !== false);

    btnTheme.addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    btnSound.addEventListener('click', function () {
      applySound(!GoDojo.Audio.isEnabled());
    });

    // Quick Rules Dialog with light-dismiss on backdrop click
    const rulesDialog = document.getElementById('rules-dialog');
    document.getElementById('btn-rules').addEventListener('click', function () {
      if (rulesDialog.showModal) rulesDialog.showModal();
      else rulesDialog.setAttribute('open', '');
    });
    document.getElementById('btn-close-rules').addEventListener('click', function () {
      if (rulesDialog.close) rulesDialog.close();
      else rulesDialog.removeAttribute('open');
    });
    rulesDialog.addEventListener('click', function (ev) {
      if (ev.target === rulesDialog && rulesDialog.close) rulesDialog.close();
    });

    // Navigation Tabs
    const tabs = document.querySelectorAll('.nav-tab');
    const panels = {
      learn: document.getElementById('view-learn'),
      play: document.getElementById('view-play'),
      coach: document.getElementById('view-coach')
    };
    const coachBadge = document.getElementById('nav-coach-badge');

    function switchView(viewName) {
      for (let i = 0; i < tabs.length; i++) {
        const active = tabs[i].getAttribute('data-view') === viewName;
        tabs[i].setAttribute('aria-selected', String(active));
      }
      for (const k in panels) {
        panels[k].classList.toggle('active', k === viewName);
      }
      if (viewName === 'coach') {
        coachBadge.hidden = true;
      }
    }

    for (let i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        switchView(this.getAttribute('data-view'));
      });
    }

    document.getElementById('brand-home').addEventListener('click', function (ev) {
      ev.preventDefault();
      switchView('play');
    });

    // Instantiate Views
    const lessonView = new GoDojo.LessonView({
      onFinishAllLessons: function () {
        switchView('play');
      }
    });

    const coachView = new GoDojo.CoachView({
      onOpenLesson: function (lessonId) {
        lessonView.openLessonById(lessonId);
        switchView('learn');
      },
      onRematchWithGoals: function (plan) {
        gameView.startNewGame(plan);
        switchView('play');
      }
    });

    const gameView = new GoDojo.GameView({
      onGameComplete: function (finishedBoard, opts) {
        coachBadge.hidden = false;
        switchView('coach');
        coachView.analyzeAndShow(finishedBoard, opts);
      }
    });

    // Cross-view CTA buttons
    document.getElementById('btn-open-learn-cta').addEventListener('click', function () {
      switchView('learn');
    });
    document.getElementById('btn-coach-go-play').addEventListener('click', function () {
      switchView('play');
    });
    document.getElementById('btn-coach-go-learn').addEventListener('click', function () {
      switchView('learn');
    });

    // Expose controller references for debugging/testing
    GoDojo.app = {
      switchView,
      lessonView,
      gameView,
      coachView
    };
  });
})();
