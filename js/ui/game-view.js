(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;
  const PASS = GoDojo.PASS;

  class GameView {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      const saved = GoDojo.Storage.load();

      this.boardSize = saved.boardSize || 9;
      this.difficulty = saved.difficulty || 'novice';
      this.playerColor = saved.playerColor || BLACK;
      this.showAids = saved.showAids !== false;
      this.showCoords = saved.showCoords !== false;

      this.board = null;
      this.aiThinking = false;
      this.cancelToken = null;
      this.hintMove = -1;
      this.scoringPhase = false;
      this.deadStones = new Set();

      // DOM refs
      this.hudBlackEl = document.getElementById('hud-black');
      this.hudWhiteEl = document.getElementById('hud-white');
      this.hudBlackName = document.getElementById('hud-black-name');
      this.hudWhiteName = document.getElementById('hud-white-name');
      this.hudBlackCaps = document.getElementById('hud-black-caps');
      this.hudWhiteCaps = document.getElementById('hud-white-caps');
      this.hudTurnStatus = document.getElementById('hud-turn-status');
      this.hudKomiLabel = document.getElementById('hud-komi-label');
      this.messageBar = document.getElementById('game-message-bar');
      this.moveCounterPill = document.getElementById('move-counter-pill');
      this.moveLogEl = document.getElementById('game-move-log');

      this.scoringCard = document.getElementById('scoring-card');
      this.liveScorePreview = document.getElementById('live-score-preview');
      this.btnAcceptScore = document.getElementById('btn-accept-score');
      this.btnResumePlay = document.getElementById('btn-resume-play');

      this.pinnedGoalsCard = document.getElementById('pinned-goals-card');
      this.pinnedGoalsList = document.getElementById('pinned-goals-list');
      this.btnClearGoals = document.getElementById('btn-clear-goals');

      this.selectSize = document.getElementById('select-size');
      this.selectDiff = document.getElementById('select-difficulty');
      this.selectColor = document.getElementById('select-color');
      this.toggleAids = document.getElementById('toggle-aids');
      this.toggleCoords = document.getElementById('toggle-coords');

      this.btnHint = document.getElementById('btn-hint');
      this.btnUndo = document.getElementById('btn-undo');
      this.btnPass = document.getElementById('btn-pass');
      this.btnResign = document.getElementById('btn-resign');
      this.btnNewGame = document.getElementById('btn-new-game');

      // Initialize control values from storage
      this.selectSize.value = String(this.boardSize);
      this.selectDiff.value = this.difficulty;
      this.selectColor.value = String(this.playerColor);
      this.toggleAids.checked = this.showAids;
      this.toggleCoords.checked = this.showCoords;

      const self = this;
      this.boardView = new GoDojo.BoardView(document.getElementById('game-board-host'), {
        onClick: function (idx) {
          self.handleBoardClick(idx);
        }
      });

      this.bindEvents();
      this.renderPinnedGoals();
      this.startNewGame();
    }

    bindEvents() {
      const self = this;

      this.btnNewGame.addEventListener('click', function () {
        self.boardSize = parseInt(self.selectSize.value, 10) || 9;
        self.difficulty = self.selectDiff.value || 'novice';
        self.playerColor = parseInt(self.selectColor.value, 10) || BLACK;
        GoDojo.Storage.save({
          boardSize: self.boardSize,
          difficulty: self.difficulty,
          playerColor: self.playerColor
        });
        self.startNewGame();
      });

      this.selectSize.addEventListener('change', function () {
        self.btnNewGame.click();
      });
      this.selectDiff.addEventListener('change', function () {
        self.difficulty = self.selectDiff.value;
        GoDojo.Storage.save({ difficulty: self.difficulty });
        self.updateHud();
        self.setMessage('info', 'AI strength switched to ' + GoDojo.AI.DIFFICULTY_CONFIG[self.difficulty].label + '.');
      });
      this.selectColor.addEventListener('change', function () {
        self.btnNewGame.click();
      });

      this.toggleAids.addEventListener('change', function () {
        self.showAids = self.toggleAids.checked;
        GoDojo.Storage.save({ showAids: self.showAids });
        self.renderBoard();
      });

      this.toggleCoords.addEventListener('change', function () {
        self.showCoords = self.toggleCoords.checked;
        GoDojo.Storage.save({ showCoords: self.showCoords });
        self.renderBoard();
      });

      this.btnHint.addEventListener('click', function () {
        self.showHintForPlayer();
      });

      this.btnUndo.addEventListener('click', function () {
        self.undoLastTurn();
      });

      this.btnPass.addEventListener('click', function () {
        self.handlePlayerPass();
      });

      this.btnResign.addEventListener('click', function () {
        self.handlePlayerResign();
      });

      this.btnAcceptScore.addEventListener('click', function () {
        self.finishToCoach();
      });

      this.btnResumePlay.addEventListener('click', function () {
        self.scoringPhase = false;
        self.board.gameOver = false;
        self.board.consecutivePasses = 0;
        self.deadStones = new Set();
        self.scoringCard.hidden = true;
        self.setMessage('info', 'Play resumed! Continue placing stones or Pass when ready to score.');
        self.renderAll();
        if (self.board.turn !== self.playerColor) {
          self.triggerAiMove();
        }
      });

      this.btnClearGoals.addEventListener('click', function () {
        GoDojo.Storage.save({ pinnedGoals: [] });
        self.renderPinnedGoals();
      });
    }

    renderPinnedGoals() {
      const state = GoDojo.Storage.load();
      const goals = state.pinnedGoals || [];
      if (goals.length === 0) {
        this.pinnedGoalsCard.hidden = true;
        return;
      }
      this.pinnedGoalsCard.hidden = false;
      this.pinnedGoalsList.innerHTML = '';
      for (let i = 0; i < goals.length; i++) {
        const li = document.createElement('li');
        li.innerHTML = '<strong>' + goals[i].title + ':</strong> ' + goals[i].ruleOfThumb;
        this.pinnedGoalsList.appendChild(li);
      }
    }

    startNewGame(pinnedGoals) {
      if (this.cancelToken) this.cancelToken.cancelled = true;
      this.aiThinking = false;
      this.hintMove = -1;
      this.scoringPhase = false;
      this.deadStones = new Set();
      this.scoringCard.hidden = true;

      if (pinnedGoals) {
        GoDojo.Storage.save({ pinnedGoals: pinnedGoals });
      }
      this.renderPinnedGoals();

      this.board = new GoDojo.GoBoard(this.boardSize);
      const startTip =
        this.boardSize === 9
          ? 'Place your first stone near a corner on the 3rd or 4th line (like C3, G7, D4, or E5).'
          : '13×13 Club board ready! Start by claiming open corners on the 3rd or 4th line (like D4, K10, or D10).';

      this.setMessage('info', this.playerColor === BLACK ? startTip : 'You are White (2nd with Komi). AI is playing the opening Black stone...');
      this.renderAll();

      if (this.playerColor === WHITE) {
        this.triggerAiMove();
      }
    }

    setMessage(kind, text) {
      this.messageBar.className = 'banner banner-' + kind;
      this.messageBar.textContent = text;
    }

    handleBoardClick(idx) {
      if (this.scoringPhase) {
        this.toggleDeadGroup(idx);
        return;
      }
      if (this.aiThinking || this.board.gameOver) return;
      if (this.board.turn !== this.playerColor) return;

      const check = this.board.checkMove(idx, this.playerColor);
      if (!check.legal) {
        GoDojo.Audio.playAlert();
        const msg =
          check.reason === 'ko'
            ? 'Illegal move (Ko rule): Play one move elsewhere before recapturing here.'
            : check.reason === 'suicide'
              ? 'Illegal move (Suicide): Placing there leaves 0 liberties and captures no opponent stones.'
              : 'That intersection is already occupied.';
        this.setMessage('warn', msg);
        return;
      }

      this.hintMove = -1;
      const res = this.board.play(idx);
      if (res.captured.length > 0) {
        GoDojo.Audio.playCapture();
        this.setMessage('good', 'Nice capture! You captured ' + res.captured.length + ' stone(s) at ' + this.board.toCoord(idx) + '.');
      } else {
        GoDojo.Audio.playStone();
        this.setMessage('info', 'You played ' + this.board.toCoord(idx) + '. AI is thinking...');
      }

      this.renderAll();
      this.triggerAiMove();
    }

    handlePlayerPass() {
      if (this.aiThinking || this.scoringPhase || this.board.gameOver) return;
      if (this.board.turn !== this.playerColor) return;

      this.hintMove = -1;
      const res = this.board.pass();
      GoDojo.Audio.playStone(-50);

      if (res.gameOver) {
        this.enterScoringPhase();
      } else {
        this.setMessage('info', 'You passed. Waiting to see if the AI also passes...');
        this.renderAll();
        this.triggerAiMove();
      }
    }

    handlePlayerResign() {
      if (this.scoringPhase) {
        this.finishToCoach();
        return;
      }
      if (this.cancelToken) this.cancelToken.cancelled = true;
      this.aiThinking = false;
      this.board.resign(this.playerColor);
      this.deadStones = GoDojo.Scoring.detectDeadStones(this.board, 45);
      this.finishToCoach();
    }

    undoLastTurn() {
      if (this.scoringPhase) return;
      if (this.cancelToken) this.cancelToken.cancelled = true;
      this.aiThinking = false;
      this.hintMove = -1;

      if (this.board.history.length === 0) return;

      // Undo back to player's turn (usually 2 plies: AI move + Player move)
      this.board.undo();
      if (this.board.history.length > 0 && this.board.turn !== this.playerColor) {
        this.board.undo();
      }
      this.setMessage('info', 'Move undone. Try another intersection!');
      this.renderAll();
    }

    showHintForPlayer() {
      if (this.aiThinking || this.scoringPhase || this.board.gameOver) return;
      if (this.board.turn !== this.playerColor) return;

      const hint = GoDojo.AI.getHint(this.board, this.playerColor);
      if (hint.move === PASS) {
        this.hintMove = -1;
        this.setMessage('good', 'Coach Hint: ' + hint.reason);
      } else {
        this.hintMove = hint.move;
        this.setMessage('good', 'Coach Hint (' + hint.coord + '): ' + hint.reason);
      }
      this.renderBoard();
    }

    triggerAiMove() {
      if (this.board.gameOver || this.scoringPhase) return;
      const self = this;
      this.aiThinking = true;
      this.cancelToken = { cancelled: false };
      const token = this.cancelToken;
      this.updateHud();
      this.renderBoard();

      GoDojo.AI.chooseMoveAsync(this.board, this.difficulty, token).then(function (choice) {
        if (!choice || token.cancelled) return;
        self.aiThinking = false;

        if (choice.move === PASS) {
          const res = self.board.pass();
          if (res.gameOver) {
            self.enterScoringPhase();
            return;
          }
          self.setMessage('primary', 'AI passed! If you agree the borders are settled, click Pass to score and view your Coaching Report.');
        } else {
          const res = self.board.play(choice.move);
          if (res.captured.length > 0) {
            GoDojo.Audio.playCapture();
            self.setMessage('warn', 'AI played ' + choice.coord + ' and captured ' + res.captured.length + ' of your stone(s).');
          } else {
            GoDojo.Audio.playStone(-25);
            // Warn player if any of their groups is now in Atari
            const ataris = GoDojo.Heuristics.findAtariGroups(self.board)[self.playerColor];
            if (ataris.length > 0 && self.showAids) {
              self.setMessage('warn', 'AI played ' + choice.coord + '. Heads up — one of your groups is now in Atari (pulsing red ring)!');
            } else {
              self.setMessage('info', 'AI played ' + choice.coord + '. Your turn!');
            }
          }
        }
        self.renderAll();
      });
    }

    enterScoringPhase() {
      this.scoringPhase = true;
      this.aiThinking = false;
      this.hintMove = -1;
      this.deadStones = GoDojo.Scoring.detectDeadStones(this.board, this.boardSize === 9 ? 75 : 45);
      this.scoringCard.hidden = false;
      this.setMessage('primary', 'Both players passed! Confirm any dead stone groups (click a stone to toggle) and accept the score for your Strategy Coach report.');
      this.updateLiveScore();
      this.renderAll();
    }

    toggleDeadGroup(idx) {
      if (this.board.grid[idx] === EMPTY) return;
      const group = this.board.getGroup(idx);
      if (!group) return;
      const currentlyDead = this.deadStones.has(idx);
      for (let i = 0; i < group.stones.length; i++) {
        if (currentlyDead) this.deadStones.delete(group.stones[i]);
        else this.deadStones.add(group.stones[i]);
      }
      this.updateLiveScore();
      this.renderBoard();
    }

    updateLiveScore() {
      const komi = GoDojo.Scoring.getDefaultKomi(this.boardSize);
      const sc = GoDojo.Scoring.scoreBoard(this.board, this.deadStones, komi);
      const winnerLabel = sc.winner === BLACK ? 'Black' : 'White';
      this.liveScorePreview.innerHTML =
        '<strong>Estimated Result: ' + winnerLabel + ' wins by ' + sc.margin.toFixed(1) + ' pts</strong><br/>' +
        'Black: ' + sc.blackTotal + ' (' + sc.blackStones + ' stones + ' + sc.blackTerritory + ' territory) &nbsp;•&nbsp; ' +
        'White: ' + sc.whiteTotal.toFixed(1) + ' (' + sc.whiteStones + ' stones + ' + sc.whiteTerritory + ' territory + ' + sc.komi + ' komi)';
    }

    finishToCoach() {
      const komi = GoDojo.Scoring.getDefaultKomi(this.boardSize);
      const sc = GoDojo.Scoring.scoreBoard(this.board, this.deadStones, komi);
      this.scoringPhase = false;
      this.scoringCard.hidden = true;

      if (this.callbacks.onGameComplete) {
        this.callbacks.onGameComplete(this.board.clone(), {
          playerColor: this.playerColor,
          difficulty: this.difficulty,
          komi: komi,
          deadStones: new Set(this.deadStones),
          score: sc
        });
      }
    }

    updateHud() {
      const komi = GoDojo.Scoring.getDefaultKomi(this.boardSize);
      const diffLabel = GoDojo.AI.DIFFICULTY_CONFIG[this.difficulty].label;
      this.hudBlackName.textContent = this.playerColor === BLACK ? 'You (Black)' : 'AI · ' + diffLabel;
      this.hudWhiteName.textContent = this.playerColor === WHITE ? 'You (White)' : 'AI · ' + diffLabel;
      this.hudBlackCaps.textContent = String(this.board.captures[BLACK]);
      this.hudWhiteCaps.textContent = String(this.board.captures[WHITE]);
      this.hudKomiLabel.textContent = this.boardSize + '×' + this.boardSize + ' • Komi ' + komi;
      this.moveCounterPill.textContent = 'Move ' + this.board.history.length;

      this.hudBlackEl.classList.toggle('active-turn', !this.scoringPhase && this.board.turn === BLACK);
      this.hudWhiteEl.classList.toggle('active-turn', !this.scoringPhase && this.board.turn === WHITE);

      if (this.scoringPhase) {
        this.hudTurnStatus.textContent = 'Confirm Dead Stones';
      } else if (this.aiThinking) {
        this.hudTurnStatus.textContent = 'AI is thinking…';
      } else {
        this.hudTurnStatus.textContent = (this.board.turn === BLACK ? 'Black' : 'White') + ' to play';
      }

      const canAct = !this.aiThinking && !this.scoringPhase && !this.board.gameOver && this.board.turn === this.playerColor;
      this.btnHint.disabled = !canAct;
      this.btnPass.disabled = !canAct;
      this.btnUndo.disabled = this.scoringPhase || this.board.history.length === 0;
    }

    renderMoveLog() {
      const hist = this.board.history;
      if (hist.length === 0) {
        this.moveLogEl.innerHTML = '<span style="font-size: 0.82rem; color: var(--text-muted);">No moves played yet.</span>';
        return;
      }
      const frag = document.createDocumentFragment();
      for (let i = 0; i < hist.length; i++) {
        const h = hist[i];
        const chip = document.createElement('span');
        chip.className = 'move-chip ' + (h.color === BLACK ? 'move-chip--b' : 'move-chip--w');
        chip.textContent = (i + 1) + '. ' + this.board.toCoord(h.move);
        frag.appendChild(chip);
      }
      this.moveLogEl.innerHTML = '';
      this.moveLogEl.appendChild(frag);
      this.moveLogEl.scrollTop = this.moveLogEl.scrollHeight;
    }

    renderBoard() {
      let territoryMap = null;
      if (this.scoringPhase) {
        const komi = GoDojo.Scoring.getDefaultKomi(this.boardSize);
        territoryMap = GoDojo.Scoring.scoreBoard(this.board, this.deadStones, komi).territoryMap;
      }

      this.boardView.render(this.board, {
        interactive: this.scoringPhase || (!this.aiThinking && !this.board.gameOver && this.board.turn === this.playerColor),
        allowStoneClick: this.scoringPhase,
        ghostColor: this.playerColor,
        showAids: this.showAids && !this.scoringPhase,
        showCoords: this.showCoords,
        hintMove: this.hintMove,
        territoryMap: territoryMap,
        deadStones: this.deadStones
      });
    }

    renderAll() {
      this.updateHud();
      this.renderMoveLog();
      this.renderBoard();
    }
  }

  GoDojo.GameView = GameView;
})();
