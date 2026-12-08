(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const EMPTY = GoDojo.EMPTY;
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;

  function getDefaultKomi(size) {
    return size === 9 ? 5.5 : 6.5;
  }

  /**
   * Exact Chinese Area Scoring:
   * Score(color) = living stones on board + empty intersections surrounded exclusively by color (+ komi for White).
   */
  function scoreBoard(board, deadStones, komi) {
    const k = komi !== undefined ? komi : getDefaultKomi(board.size);
    const total = board.total;
    const dead = deadStones || new Set();
    const grid = new Int8Array(board.grid);

    dead.forEach(function (idx) {
      if (idx >= 0 && idx < total) grid[idx] = EMPTY;
    });

    let blackStones = 0;
    let whiteStones = 0;
    let blackTerritory = 0;
    let whiteTerritory = 0;
    const territoryMap = new Int8Array(total); // 1 = black terr, -1 = white terr, 0 = stone or neutral

    for (let i = 0; i < total; i++) {
      if (grid[i] === BLACK) blackStones++;
      else if (grid[i] === WHITE) whiteStones++;
    }

    const visited = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      if (grid[i] !== EMPTY || visited[i]) continue;
      const region = [];
      const stack = [i];
      visited[i] = 1;
      let touchesBlack = false;
      let touchesWhite = false;

      while (stack.length > 0) {
        const cur = stack.pop();
        region.push(cur);
        const nbrs = board.neighbors[cur];
        for (let j = 0; j < nbrs.length; j++) {
          const n = nbrs[j];
          const v = grid[n];
          if (v === EMPTY) {
            if (!visited[n]) {
              visited[n] = 1;
              stack.push(n);
            }
          } else if (v === BLACK) {
            touchesBlack = true;
          } else if (v === WHITE) {
            touchesWhite = true;
          }
        }
      }

      if (touchesBlack && !touchesWhite) {
        blackTerritory += region.length;
        for (let j = 0; j < region.length; j++) territoryMap[region[j]] = BLACK;
      } else if (touchesWhite && !touchesBlack) {
        whiteTerritory += region.length;
        for (let j = 0; j < region.length; j++) territoryMap[region[j]] = WHITE;
      }
    }

    const blackTotal = blackStones + blackTerritory;
    const whiteTotal = whiteStones + whiteTerritory + k;
    const diff = blackTotal - whiteTotal;
    const winner = diff > 0 ? BLACK : WHITE;
    const margin = Math.abs(diff);

    return {
      blackStones: blackStones,
      blackTerritory: blackTerritory,
      blackTotal: blackTotal,
      whiteStones: whiteStones,
      whiteTerritory: whiteTerritory,
      komi: k,
      whiteTotal: whiteTotal,
      diff: diff,
      winner: winner,
      margin: margin,
      territoryMap: territoryMap
    };
  }

  /**
   * Fast randomized-heuristic playout to end of game (for MCTS & ownership estimation).
   */
  function runFastPlayout(startBoard, maxSteps) {
    const b = startBoard.cloneFast();
    const total = b.total;
    const limit = maxSteps || (b.size === 9 ? 115 : 220);
    const H = GoDojo.Heuristics;
    const candidates = new Int32Array(total);

    for (let step = 0; step < limit && !b.gameOver; step++) {
      const color = b.turn;
      let count = 0;
      for (let i = 0; i < total; i++) {
        if (b.grid[i] === EMPTY && i !== b.koPoint) {
          candidates[count++] = i;
        }
      }

      if (count === 0) {
        b.pass(false);
        continue;
      }

      // Tactical heavy-playout check: respond to Atari adjacent to lastMove
      let chosen = -1;
      if (b.lastMove >= 0 && Math.random() < 0.85) {
        const lastNbrs = b.neighbors[b.lastMove];
        for (let k = 0; k < lastNbrs.length; k++) {
          const ln = lastNbrs[k];
          if (b.grid[ln] !== EMPTY) {
            const g = b.getGroup(ln);
            if (g && g.liberties.length === 1) {
              const lib = g.liberties[0];
              if (!H.isTrueEye(b, lib, color) && b.isLegalMove(lib, color)) {
                chosen = lib;
                break;
              }
            }
          }
        }
      }

      if (chosen === -1) {
        // Shuffle partial sample to pick a sensible fast move
        const tries = Math.min(count, 24);
        for (let t = 0; t < tries; t++) {
          const pick = t + Math.floor(Math.random() * (count - t));
          const idx = candidates[pick];
          candidates[pick] = candidates[t];
          candidates[t] = idx;

          if (H.isTrueEye(b, idx, color)) continue;
          const chk = b.checkMove(idx, color);
          if (!chk.legal) continue;

          if (chk.captures.length > 0) {
            chosen = idx;
            break;
          }
          chosen = idx;
          if (b.lastMove >= 0) {
            const r = Math.floor(idx / b.size), c = idx % b.size;
            const lr = Math.floor(b.lastMove / b.size), lc = b.lastMove % b.size;
            if (Math.abs(r - lr) + Math.abs(c - lc) <= 2) break;
          } else {
            break;
          }
        }
      }

      if (chosen === -1) {
        b.pass(false);
      } else {
        b.play(chosen, false);
      }
    }

    return b;
  }

  /**
   * Estimates ownership probability per intersection in [-1..+1] (Black = +1, White = -1).
   */
  function estimateOwnership(board, playouts) {
    const n = playouts || (board.size === 9 ? 70 : 45);
    const total = board.total;
    const ownerSum = new Float32Array(total);
    let blackWins = 0;
    const komi = getDefaultKomi(board.size);

    for (let p = 0; p < n; p++) {
      const endBoard = runFastPlayout(board);
      const res = scoreBoard(endBoard, null, komi);
      if (res.winner === BLACK) blackWins++;
      for (let i = 0; i < total; i++) {
        if (endBoard.grid[i] === BLACK || res.territoryMap[i] === BLACK) ownerSum[i] += 1;
        else if (endBoard.grid[i] === WHITE || res.territoryMap[i] === WHITE) ownerSum[i] -= 1;
      }
    }

    for (let i = 0; i < total; i++) {
      ownerSum[i] /= n;
    }

    return {
      ownership: ownerSum,
      blackWinRate: blackWins / n
    };
  }

  /**
   * Automatically flags stone groups that are clearly dead in playout ownership estimation.
   */
  function detectDeadStones(board, playouts) {
    const dead = new Set();
    const groups = board.getAllGroups();
    if (groups.length === 0) return dead;

    const est = estimateOwnership(board, playouts || (board.size === 9 ? 80 : 50));
    const ownership = est.ownership;

    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      let sum = 0;
      for (let j = 0; j < g.stones.length; j++) {
        sum += ownership[g.stones[j]];
      }
      const avg = sum / g.stones.length;
      // If average ownership strongly favors the opponent, mark group as dead
      if (g.color === BLACK && avg < -0.55) {
        for (let j = 0; j < g.stones.length; j++) dead.add(g.stones[j]);
      } else if (g.color === WHITE && avg > 0.55) {
        for (let j = 0; j < g.stones.length; j++) dead.add(g.stones[j]);
      }
    }
    return dead;
  }

  GoDojo.Scoring = {
    getDefaultKomi,
    scoreBoard,
    runFastPlayout,
    estimateOwnership,
    detectDeadStones
  };
})();
