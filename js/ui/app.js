(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  document.addEventListener('DOMContentLoaded', function () {
    const state = GoDojo.Storage.load();

    // Apply saved theme & audio settings
    const btnTheme = document.getElementById('btn-theme');
    const btnSound = document.getElementById('btn-sound');
    const btnInstall = document.getElementById('btn-install');
    const metaThemeColor = document.getElementById('meta-theme-color');

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      btnTheme.textContent = theme === 'dark' ? 'Light' : 'Dark';
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', theme === 'dark' ? '#1d1c1a' : '#fbf8f3');
      }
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
    let currentView = 'play';

    function switchView(viewName, skipHistory) {
      if (!panels[viewName]) viewName = 'play';
      currentView = viewName;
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
      if (!skipHistory && window.history && window.history.pushState) {
        const targetHash = '#' + viewName;
        if (window.location.hash !== targetHash) {
          try {
            window.history.pushState({ view: viewName }, '', targetHash);
          } catch (_) {}
        }
      }
    }

    // Support PWA shortcuts (#learn / #play) and Android Back button navigation
    window.addEventListener('popstate', function () {
      if (rulesDialog.open && rulesDialog.close) {
        rulesDialog.close();
        return;
      }
      const hashView = (window.location.hash || '').replace('#', '');
      if (panels[hashView] && hashView !== currentView) {
        switchView(hashView, true);
      }
    });

    const initialHash = (window.location.hash || '').replace('#', '');
    if (panels[initialHash]) {
      switchView(initialHash, true);
    }

    // PWA: Install App prompt & Service Worker registration (http/https only)
    let deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      deferredInstallPrompt = ev;
      if (btnInstall) btnInstall.hidden = false;
    });

    if (btnInstall) {
      btnInstall.addEventListener('click', function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function () {
          deferredInstallPrompt = null;
          btnInstall.hidden = true;
        });
      });
    }

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      if (btnInstall) btnInstall.hidden = true;
    });

    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.protocol === 'http:')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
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
