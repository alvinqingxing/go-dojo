(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  class CoachView {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.sourceBoard = null;
      this.report = null;
      this.currentMove = 0;
      this.activeTpIndex = -1;
      this.showTerritory = false;
      this.sandboxMode = false;
      this.sandboxBoard = null;

      // DOM refs
      this.loadingEl = document.getElementById('coach-loading');
      this.loadingDetailEl = document.getElementById('coach-loading-detail');
      this.progressBarEl = document.getElementById('coach-progress-bar');
      this.emptyEl = document.getElementById('coach-empty');
      this.reportRootEl = document.getElementById('coach-report-root');

      this.resultTitleEl = document.getElementById('coach-result-title');
      this.metaPillEl = document.getElementById('coach-meta-pill');
      this.scoreBreakdownEl = document.getElementById('coach-score-breakdown');

      this.replayLabelEl = document.getElementById('replay-move-label');
      this.sandboxBannerEl = document.getElementById('coach-sandbox-banner');
      this.momentumSvg = document.getElementById('coach-momentum-chart');

      this.planListEl = document.getElementById('coach-plan-list');
      this.turningPointsEl = document.getElementById('coach-turning-points');
      this.pillarsEl = document.getElementById('coach-pillars');

      this.historyCardEl = document.getElementById('coach-history-card');
      this.historyListEl = document.getElementById('coach-history-list');

      const self = this;
      this.boardView = new GoDojo.BoardView(document.getElementById('coach-board-host'), {
        onClick: function (idx) {
          self.handleSandboxClick(idx);
        }
      });

      this.bindEvents();
      this.renderHistory();
    }

    bindEvents() {
      const self = this;

      document.getElementById('btn-replay-start').addEventListener('click', function () {
        self.goToMove(0);
      });
      document.getElementById('btn-replay-prev').addEventListener('click', function () {
        self.goToMove(self.currentMove - 1);
      });
      document.getElementById('btn-replay-next').addEventListener('click', function () {
        self.goToMove(self.currentMove + 1);
      });
      document.getElementById('btn-replay-end').addEventListener('click', function () {
        if (self.sourceBoard) self.goToMove(self.sourceBoard.history.length);
      });

      document.getElementById('btn-try-alt').addEventListener('click', function () {
        self.enterSandbox();
      });
      document.getElementById('btn-exit-sandbox').addEventListener('click', function () {
        self.exitSandbox();
      });

      document.getElementById('btn-toggle-territory').addEventListener('click', function () {
        self.showTerritory = !self.showTerritory;
        if (self.showTerritory && self.sourceBoard) {
          self.goToMove(self.sourceBoard.history.length);
        } else {
          self.renderBoard();
        }
      });

      document.getElementById('btn-rematch-goals').addEventListener('click', function () {
        if (self.report && self.callbacks.onRematchWithGoals) {
          self.callbacks.onRematchWithGoals(self.report.nextGamePlan);
        }
      });

      document.getElementById('btn-clear-history').addEventListener('click', function () {
        GoDojo.Storage.clearHistory();
        self.renderHistory();
      });
    }

    analyzeAndShow(board, options) {
      const self = this;
      this.sourceBoard = board;
      this.emptyEl.hidden = true;
      this.reportRootEl.hidden = true;
      this.loadingEl.hidden = false;
      this.progressBarEl.style.width = '8%';

      GoDojo.Coach.analyzeGameAsync(board, options, function (pct, detail) {
        self.progressBarEl.style.width = pct + '%';
        self.loadingDetailEl.textContent = detail;
      }).then(function (report) {
        self.report = report;
        self.loadingEl.hidden = true;
        self.reportRootEl.hidden = false;
        self.showTerritory = false;
        self.sandboxMode = false;
        self.sandboxBannerEl.hidden = true;

        // Save compact summary to history
        const avgPillar = Math.round(
          (report.pillars.opening.score +
            report.pillars.tactics.score +
            report.pillars.safety.score +
            report.pillars.shape.score +
            report.pillars.endgame.score) /
            5
        );
        GoDojo.Storage.addHistory({
          date: report.summary.date,
          boardSize: report.summary.boardSize,
          difficulty: report.summary.difficulty,
          won: report.summary.winner === report.summary.playerColor,
          resigned: !!report.summary.resignedBy,
          margin: Number(report.summary.margin.toFixed(1)),
          totalMoves: report.summary.totalMoves,
          avgPillar: avgPillar,
          topFocus: report.nextGamePlan[0] ? report.nextGamePlan[0].title : 'Keep practicing'
        });

        self.renderReport();
        self.renderHistory();

        // Jump straight to first turning point (or end of game if none)
        if (report.turningPoints.length > 0) {
          self.selectTurningPoint(0);
        } else {
          self.goToMove(board.history.length);
        }
      });
    }

    renderReport() {
      const r = this.report;
      const sum = r.summary;
      const sc = sum.score;
      const playerWon = sum.winner === sum.playerColor;
      const winnerName = sum.winner === BLACK ? 'Black' : 'White';
      const diffLabel = (GoDojo.AI.DIFFICULTY_CONFIG[sum.difficulty] || { label: sum.difficulty }).label;

      if (sum.resignedBy) {
        this.resultTitleEl.textContent = playerWon
          ? 'You Won by Resignation!'
          : 'Game Reviewed (Resigned) — ' + winnerName + ' Ahead';
      } else {
        this.resultTitleEl.textContent =
          (playerWon ? 'Victory! ' : 'Good Fight! ') + winnerName + ' wins by ' + sum.margin.toFixed(1) + ' pts';
      }

      this.metaPillEl.textContent = sum.boardSize + '×' + sum.boardSize + ' • ' + diffLabel + ' • ' + sum.totalMoves + ' moves';

      this.scoreBreakdownEl.innerHTML =
        '<span><strong>Black:</strong> ' + sc.blackTotal + ' (' + sc.blackStones + ' stones + ' + sc.blackTerritory + ' territory)</span>' +
        '<span><strong>White:</strong> ' + sc.whiteTotal.toFixed(1) + ' (' + sc.whiteStones + ' stones + ' + sc.whiteTerritory + ' territory + ' + sc.komi + ' komi)</span>';

      this.renderPlan();
      this.renderTurningPoints();
      this.renderPillars();
      this.renderMomentumChart();
    }

    renderPlan() {
      const plan = this.report.nextGamePlan;
      const self = this;
      this.planListEl.innerHTML = '';

      for (let i = 0; i < plan.length; i++) {
        const item = plan[i];
        const card = document.createElement('div');
        card.className = 'plan-card';
        card.innerHTML =
          '<h4>' + item.priority + '. ' + item.title + '</h4>' +
          '<p><strong>Rule of thumb:</strong> ' + item.ruleOfThumb + '</p>' +
          '<p style="color: var(--text-muted); font-size: 0.79rem;">' + item.evidence + '</p>';

        if (item.recommendedLessonId) {
          const btnRow = document.createElement('div');
          btnRow.style.marginTop = '4px';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-sm';
          btn.textContent = 'Practice Related Lesson →';
          btn.addEventListener('click', function () {
            if (self.callbacks.onOpenLesson) {
              self.callbacks.onOpenLesson(item.recommendedLessonId);
            }
          });
          btnRow.appendChild(btn);
          card.appendChild(btnRow);
        }

        this.planListEl.appendChild(card);
      }
    }

    renderTurningPoints() {
      const tps = this.report.turningPoints;
      const self = this;
      this.turningPointsEl.innerHTML = '';

      if (tps.length === 0) {
        this.turningPointsEl.innerHTML =
          '<p style="margin: 0; font-size: 0.86rem; color: var(--text-secondary);">No major blunders detected! Use the replay controls to review the whole game move by move.</p>';
        return;
      }

      for (let i = 0; i < tps.length; i++) {
        const tp = tps[i];
        const pillClass =
          tp.severity === 'great-move'
            ? 'pill-good'
            : tp.severity === 'blunder'
              ? 'pill-danger'
              : tp.severity === 'missed-tactic'
                ? 'pill-warn'
                : 'pill-info';
        const pillText =
          tp.severity === 'great-move'
            ? 'Great Move'
            : tp.severity === 'blunder'
              ? 'Blunder'
              : tp.severity === 'missed-tactic'
                ? 'Missed Tactic'
                : 'Tip';

        const recText =
          tp.recommendedMove !== undefined && tp.recommendedMove >= 0
            ? ' Recommended: <strong>' + this.sourceBoard.toCoord(tp.recommendedMove) + '</strong>.'
            : '';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tp-card' + (i === this.activeTpIndex ? ' active' : '');
        btn.innerHTML =
          '<div class="tp-head">' +
          '<span class="tp-title">' + tp.title + '</span>' +
          '<span class="pill ' + pillClass + '">' + pillText + '</span>' +
          '</div>' +
          '<p class="tp-body">' + tp.explanation + recText + '</p>';

        btn.addEventListener('click', function () {
          self.selectTurningPoint(i);
        });
        this.turningPointsEl.appendChild(btn);
      }
    }

    renderPillars() {
      const pillars = this.report.pillars;
      const keys = ['opening', 'tactics', 'safety', 'shape', 'endgame'];
      this.pillarsEl.innerHTML = '';

      for (let i = 0; i < keys.length; i++) {
        const p = pillars[keys[i]];
        const color =
          p.score >= 80
            ? 'var(--accent-good)'
            : p.score >= 62
              ? 'var(--accent-primary)'
              : 'var(--accent-warn)';

        const row = document.createElement('div');
        row.className = 'pillar-row';
        row.innerHTML =
          '<div class="pillar-head"><span>' + p.name + '</span><span>' + p.score + '/100 · ' + p.status + '</span></div>' +
          '<div class="pillar-bar"><div class="pillar-fill" style="width:' + p.score + '%; background:' + color + ';"></div></div>' +
          '<div class="pillar-detail">' + p.detail + '</div>';
        this.pillarsEl.appendChild(row);
      }
    }

    renderMomentumChart() {
      const timeline = this.report.timeline;
      const svg = this.momentumSvg;
      svg.innerHTML = '';
      if (!timeline || timeline.length === 0) return;

      const W = 520;
      const H = 96;
      const padX = 8;
      const padY = 8;
      const innerW = W - padX * 2;
      const innerH = H - padY * 2;
      const maxM = Math.max(1, timeline.length - 1);

      function xOf(m) {
        return padX + (m / maxM) * innerW;
      }
      function yOf(prob) {
        return padY + (1 - prob) * innerH;
      }

      // 50% baseline
      const midLine = document.createElementNS(SVG_NS, 'line');
      midLine.setAttribute('x1', String(padX));
      midLine.setAttribute('x2', String(W - padX));
      midLine.setAttribute('y1', String(H / 2));
      midLine.setAttribute('y2', String(H / 2));
      midLine.setAttribute('stroke', 'var(--border-strong)');
      midLine.setAttribute('stroke-dasharray', '4 4');
      svg.appendChild(midLine);

      // Area & line path
      let lineD = '';
      for (let i = 0; i < timeline.length; i++) {
        const x = xOf(i).toFixed(1);
        const y = yOf(timeline[i].winProb).toFixed(1);
        lineD += (i === 0 ? 'M ' : ' L ') + x + ' ' + y;
      }

      const areaD = lineD + ' L ' + xOf(timeline.length - 1).toFixed(1) + ' ' + (H / 2) + ' L ' + xOf(0).toFixed(1) + ' ' + (H / 2) + ' Z';
      const area = document.createElementNS(SVG_NS, 'path');
      area.setAttribute('d', areaD);
      area.setAttribute('fill', 'var(--accent-primary-soft)');
      svg.appendChild(area);

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', lineD);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'var(--accent-primary)');
      path.setAttribute('stroke-width', '2.4');
      svg.appendChild(path);

      // Turning point dots
      const tps = this.report.turningPoints;
      for (let i = 0; i < tps.length; i++) {
        const tp = tps[i];
        const pt = timeline[tp.moveNumber];
        if (!pt) continue;
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', xOf(tp.moveNumber).toFixed(1));
        dot.setAttribute('cy', yOf(pt.winProb).toFixed(1));
        dot.setAttribute('r', '4.2');
        dot.setAttribute('fill', tp.severity === 'great-move' ? '#15803d' : '#dc2626');
        dot.setAttribute('stroke', '#ffffff');
        dot.setAttribute('stroke-width', '1.2');
        svg.appendChild(dot);
      }

      // Current move cursor
      const curPt = timeline[this.currentMove] || timeline[0];
      const cursor = document.createElementNS(SVG_NS, 'line');
      cursor.setAttribute('x1', xOf(this.currentMove).toFixed(1));
      cursor.setAttribute('x2', xOf(this.currentMove).toFixed(1));
      cursor.setAttribute('y1', '2');
      cursor.setAttribute('y2', String(H - 2));
      cursor.setAttribute('stroke', 'var(--text-primary)');
      cursor.setAttribute('stroke-width', '1.5');
      svg.appendChild(cursor);

      const curDot = document.createElementNS(SVG_NS, 'circle');
      curDot.setAttribute('cx', xOf(this.currentMove).toFixed(1));
      curDot.setAttribute('cy', yOf(curPt.winProb).toFixed(1));
      curDot.setAttribute('r', '4.5');
      curDot.setAttribute('fill', 'var(--text-primary)');
      svg.appendChild(curDot);

      const self = this;
      svg.onclick = function (ev) {
        const rect = svg.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const targetMove = Math.round(ratio * maxM);
        self.goToMove(targetMove);
      };
    }

    selectTurningPoint(tpIdx) {
      this.activeTpIndex = tpIdx;
      const tp = this.report.turningPoints[tpIdx];
      this.sandboxMode = false;
      this.sandboxBannerEl.hidden = true;
      this.showTerritory = false;
      this.currentMove = tp.moveNumber;
      this.renderTurningPoints();
      this.renderBoard();
      this.renderMomentumChart();
    }

    goToMove(moveNum) {
      if (!this.sourceBoard) return;
      this.sandboxMode = false;
      this.sandboxBannerEl.hidden = true;
      this.currentMove = Math.max(0, Math.min(moveNum, this.sourceBoard.history.length));

      // Check if moveNum matches a turning point
      const tps = this.report ? this.report.turningPoints : [];
      this.activeTpIndex = tps.findIndex(function (tp) {
        return tp.moveNumber === moveNum;
      });
      if (this.report) {
        this.renderTurningPoints();
        this.renderMomentumChart();
      }
      this.renderBoard();
    }

    enterSandbox() {
      if (!this.sourceBoard) return;
      // Start sandbox right BEFORE a turning point mistake if one is selected, otherwise at currentMove
      const tp = this.activeTpIndex >= 0 ? this.report.turningPoints[this.activeTpIndex] : null;
      const startMove = tp && tp.severity !== 'great-move' ? Math.max(0, tp.moveNumber - 1) : this.currentMove;
      this.sandboxBoard = this.sourceBoard.getBoardAtMove(startMove);
      this.sandboxMode = true;
      this.sandboxBannerEl.hidden = false;
      this.renderBoard();
    }

    exitSandbox() {
      this.sandboxMode = false;
      this.sandboxBoard = null;
      this.sandboxBannerEl.hidden = true;
      this.renderBoard();
    }

    handleSandboxClick(idx) {
      if (!this.sandboxMode || !this.sandboxBoard) return;
      const res = this.sandboxBoard.play(idx);
      if (res.ok) {
        if (res.captured.length > 0) GoDojo.Audio.playCapture();
        else GoDojo.Audio.playStone();
        this.renderBoard();
      } else {
        GoDojo.Audio.playAlert();
      }
    }

    renderBoard() {
      if (!this.sourceBoard) return;
      const state = GoDojo.Storage.load();

      if (this.sandboxMode && this.sandboxBoard) {
        this.replayLabelEl.textContent = 'Exploring Variation (' + (this.sandboxBoard.turn === BLACK ? 'Black' : 'White') + ' to play)';
        this.boardView.render(this.sandboxBoard, {
          interactive: true,
          showAids: true,
          showCoords: state.showCoords !== false
        });
        return;
      }

      const snap = this.sourceBoard.getBoardAtMove(this.currentMove);
      const total = this.sourceBoard.history.length;
      this.replayLabelEl.textContent = 'Move ' + this.currentMove + ' / ' + total;

      let coachOverlay = null;
      if (this.activeTpIndex >= 0 && this.report) {
        const tp = this.report.turningPoints[this.activeTpIndex];
        coachOverlay = {
          playedMove: tp.playedMove,
          recommendedMove: tp.recommendedMove,
          severity: tp.severity
        };
      }

      const deadSet = new Set(this.report ? this.report.deadStones : []);
      const showFinalOverlay = this.showTerritory && this.currentMove === total && this.report;

      this.boardView.render(snap, {
        interactive: false,
        showAids: !showFinalOverlay,
        showCoords: state.showCoords !== false,
        coachOverlay: coachOverlay,
        territoryMap: showFinalOverlay ? this.report.summary.score.territoryMap : null,
        deadStones: showFinalOverlay ? deadSet : null
      });
    }

    renderHistory() {
      const state = GoDojo.Storage.load();
      const hist = state.history || [];
      if (hist.length === 0) {
        this.historyCardEl.hidden = true;
        return;
      }
      this.historyCardEl.hidden = false;
      this.historyListEl.innerHTML = '';

      for (let i = 0; i < hist.length; i++) {
        const h = hist[i];
        const dateStr = new Date(h.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const row = document.createElement('div');
        row.className = 'history-row';
        row.innerHTML =
          '<div>' +
          '<strong>' + (h.won ? 'Win' : 'Loss') + (h.resigned ? ' (Resign)' : ' by ' + h.margin) + '</strong> ' +
          '<span style="color: var(--text-muted);">• ' + h.boardSize + '×' + h.boardSize + ' vs ' + h.difficulty + ' • ' + h.totalMoves + ' moves</span>' +
          '<div style="font-size: 0.78rem; color: var(--text-secondary); margin-top: 2px;">Next focus: ' + h.topFocus + '</div>' +
          '</div>' +
          '<div style="text-align: right;">' +
          '<span class="pill ' + (h.avgPillar >= 75 ? 'pill-good' : 'pill-info') + '">Avg Skill: ' + h.avgPillar + '</span>' +
          '<div style="font-size: 0.74rem; color: var(--text-muted); margin-top: 3px;">' + dateStr + '</div>' +
          '</div>';
        this.historyListEl.appendChild(row);
      }
    }
  }

  GoDojo.CoachView = CoachView;
})();
