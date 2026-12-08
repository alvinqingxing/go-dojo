(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  class LessonView {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.lessons = GoDojo.Lessons;
      this.currentLessonIdx = 0;
      this.currentStepIdx = 0;
      this.stepSolved = false;
      this.showHint = false;
      this.board = null;

      this.listEl = document.getElementById('lesson-list');
      this.progressPillEl = document.getElementById('lessons-progress-pill');
      this.navBadgeEl = document.getElementById('nav-lessons-badge');
      this.titleEl = document.getElementById('lesson-title');
      this.subtitleEl = document.getElementById('lesson-subtitle');
      this.timePillEl = document.getElementById('lesson-time-pill');
      this.bodyEl = document.getElementById('lesson-body');
      this.goalEl = document.getElementById('lesson-goal-text');
      this.takeawayEl = document.getElementById('lesson-takeaway');
      this.feedbackEl = document.getElementById('lesson-feedback');
      this.stepCounterEl = document.getElementById('lesson-step-counter');
      this.stepDotsEl = document.getElementById('lesson-step-dots');
      this.boardLabelEl = document.getElementById('lesson-board-label');

      this.btnHint = document.getElementById('btn-lesson-hint');
      this.btnReset = document.getElementById('btn-lesson-reset');
      this.btnNext = document.getElementById('btn-lesson-next');

      const self = this;
      this.boardView = new GoDojo.BoardView(document.getElementById('lesson-board-host'), {
        onClick: function (idx) {
          self.handleBoardClick(idx);
        }
      });

      this.btnHint.addEventListener('click', function () {
        self.showHint = true;
        self.renderBoard();
      });

      this.btnReset.addEventListener('click', function () {
        self.loadStep(self.currentLessonIdx, self.currentStepIdx);
      });

      this.btnNext.addEventListener('click', function () {
        self.advance();
      });

      this.renderRail();
      this.loadStep(0, 0);
    }

    openLessonById(lessonId) {
      const idx = this.lessons.findIndex(function (l) { return l.id === lessonId; });
      if (idx >= 0) {
        this.loadStep(idx, 0);
      }
    }

    renderRail() {
      const state = GoDojo.Storage.load();
      const completed = state.completedLessons || [];
      const self = this;

      this.listEl.innerHTML = '';
      for (let i = 0; i < this.lessons.length; i++) {
        const l = this.lessons[i];
        const isDone = completed.includes(l.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lesson-item' + (i === this.currentLessonIdx ? ' active' : '') + (isDone ? ' completed' : '');
        btn.innerHTML =
          '<span class="lesson-num">' + (isDone ? '✓' : l.number) + '</span>' +
          '<div><div class="lesson-item-title">' + l.title + '</div>' +
          '<div class="lesson-item-meta">' + l.steps.length + ' drills • ' + l.duration + '</div></div>';
        btn.addEventListener('click', function () {
          self.loadStep(i, 0);
        });
        this.listEl.appendChild(btn);
      }

      const countText = completed.length + ' / ' + this.lessons.length;
      this.progressPillEl.textContent = countText;
      this.navBadgeEl.textContent = completed.length + '/' + this.lessons.length;
    }

    loadStep(lessonIdx, stepIdx) {
      this.currentLessonIdx = lessonIdx;
      this.currentStepIdx = stepIdx;
      this.stepSolved = false;
      this.showHint = false;

      const lesson = this.lessons[lessonIdx];
      const step = lesson.steps[stepIdx];
      this.board = GoDojo.GoBoard.fromSetup(step.size || 9, step.setup);

      this.titleEl.textContent = lesson.number + '. ' + lesson.title;
      this.subtitleEl.textContent = step.title + ' — ' + lesson.subtitle;
      this.timePillEl.textContent = lesson.duration;
      this.bodyEl.textContent = step.body;
      this.goalEl.textContent = step.goal;
      this.takeawayEl.textContent = lesson.takeaway;
      this.boardLabelEl.textContent = step.title;
      this.stepCounterEl.textContent = 'Step ' + (stepIdx + 1) + ' of ' + lesson.steps.length;

      // Render step dots
      this.stepDotsEl.innerHTML = '';
      for (let i = 0; i < lesson.steps.length; i++) {
        const dot = document.createElement('span');
        dot.className = 'step-dot' + (i < stepIdx ? ' done' : i === stepIdx ? ' current' : '');
        this.stepDotsEl.appendChild(dot);
      }

      this.feedbackEl.hidden = true;
      this.btnNext.hidden = true;
      this.renderRail();
      this.renderBoard();
    }

    renderBoard() {
      const lesson = this.lessons[this.currentLessonIdx];
      const step = lesson.steps[this.currentStepIdx];
      const state = GoDojo.Storage.load();
      let targetIndices = [];
      if (this.showHint && !this.stepSolved && step.hintCoords) {
        const self = this;
        targetIndices = step.hintCoords.map(function (c) {
          return self.board.fromCoord(c);
        });
      }

      this.boardView.render(this.board, {
        interactive: !this.stepSolved,
        showAids: true,
        showCoords: state.showCoords !== false,
        targetIndices: targetIndices
      });
    }

    handleBoardClick(idx) {
      if (this.stepSolved) return;
      const lesson = this.lessons[this.currentLessonIdx];
      const step = lesson.steps[this.currentStepIdx];

      const before = this.board.clone();
      const check = this.board.checkMove(idx, this.board.turn);
      if (!check.legal) {
        GoDojo.Audio.playAlert();
        const reasonMsg =
          check.reason === 'suicide'
            ? 'Illegal move (Suicide)! A stone at ' + this.board.toCoord(idx) + ' has 0 liberties and captures nothing.'
            : check.reason === 'ko'
              ? 'Illegal move (Ko)! You cannot immediately recapture this intersection.'
              : 'That intersection cannot be played.';
        this.showFeedback(false, reasonMsg);
        return;
      }

      const playRes = this.board.play(idx);
      const verdict = step.validate(before, idx, this.board, playRes);

      if (verdict.ok) {
        this.stepSolved = true;
        if (playRes.captured.length > 0) GoDojo.Audio.playCapture();
        else GoDojo.Audio.playStone();
        setTimeout(function () {
          GoDojo.Audio.playSuccess();
        }, 90);

        this.showFeedback(true, verdict.message);
        const isLastStep = this.currentStepIdx >= lesson.steps.length - 1;
        if (isLastStep) {
          GoDojo.Storage.markLessonComplete(lesson.id);
          this.renderRail();
          const hasNextLesson = this.currentLessonIdx < this.lessons.length - 1;
          this.btnNext.textContent = hasNextLesson ? 'Next Lesson →' : 'Play Your First Game →';
        } else {
          this.btnNext.textContent = 'Next Step →';
        }
        this.btnNext.hidden = false;
        this.renderBoard();
      } else {
        // Revert the unsuccessful move after showing helpful feedback
        this.board.undo();
        GoDojo.Audio.playAlert();
        this.showFeedback(false, verdict.message);
        this.renderBoard();
      }
    }

    showFeedback(ok, text) {
      this.feedbackEl.hidden = false;
      this.feedbackEl.className = 'banner ' + (ok ? 'banner-good' : 'banner-warn');
      this.feedbackEl.textContent = text;
    }

    advance() {
      const lesson = this.lessons[this.currentLessonIdx];
      if (this.currentStepIdx < lesson.steps.length - 1) {
        this.loadStep(this.currentLessonIdx, this.currentStepIdx + 1);
      } else if (this.currentLessonIdx < this.lessons.length - 1) {
        this.loadStep(this.currentLessonIdx + 1, 0);
      } else if (this.callbacks.onFinishAllLessons) {
        this.callbacks.onFinishAllLessons();
      }
    }
  }

  GoDojo.LessonView = LessonView;
})();
