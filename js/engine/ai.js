(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const EMPTY = GoDojo.EMPTY;
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;
  const PASS = GoDojo.PASS;

  const DIFFICULTY_CONFIG = {
    novice: {
      label: 'Novice (25k)',
      playouts9: 45,
      playouts13: 32,
      maxCandidates: 14,
      noise: 0.24,
      priorWeight: 1.4
    },
    beginner: {
      label: 'Club (15k)',
      playouts9: 220,
      playouts13: 130,
      maxCandidates: 16,
      noise: 0.05,
      priorWeight: 2.0
    },
    tactician: {
      label: 'Tactician (10k)',
      playouts9: 520,
      playouts13: 280,
      maxCandidates: 20,
      noise: 0.0,
      priorWeight: 2.4
    }
  };

  function getOpeningMove(board) {
    const size = board.size;
    const movesPlayed = board.history.length;
    if (movesPlayed > 1) return null;

    const preferred9 = ['E5', 'C3', 'G7', 'C7', 'G3', 'D4', 'F6', 'D6', 'F4'];
    const preferred13 = ['D4', 'K10', 'D10', 'K4', 'D7', 'K7', 'G4', 'G10'];
    const list = size === 9 ? preferred9 : preferred13;
    const legal = list
      .map(function (c) { return board.fromCoord(c); })
      .filter(function (idx) { return board.isLegalMove(idx, board.turn); });

    if (legal.length === 0) return null;
    return legal[Math.floor(Math.random() * legal.length)];
  }

  /**
   * Generates ranked candidate moves filtering out own-eye fills and hopeless moves.
   */
  function getRankedCandidates(board, color, maxCandidates) {
    const H = GoDojo.Heuristics;
    const candidates = [];
    const total = board.total;
    const moveCount = board.history.length;

    for (let i = 0; i < total; i++) {
      if (board.grid[i] !== EMPTY) continue;
      if (!board.isLegalMove(i, color)) continue;
      if (H.isOwnEyeFill(board, i, color)) continue;

      const evalRes = H.evaluateMovePrior(board, i, color, moveCount);
      candidates.push({
        move: i,
        prior: evalRes.score,
        tags: evalRes.tags,
        reason: evalRes.reason
      });
    }

    candidates.sort(function (a, b) {
      return b.prior - a.prior;
    });

    if (maxCandidates && candidates.length > maxCandidates) {
      return candidates.slice(0, maxCandidates);
    }
    return candidates;
  }

  function shouldPass(board, candidates, color) {
    if (candidates.length === 0) return true;

    // Filter out clearly harmful moves (self-atari, own-eye)
    const useful = candidates.filter(function (c) {
      return !c.tags.includes('self-atari') && !c.tags.includes('own-eye') && c.prior > 0;
    });
    if (useful.length === 0) return true;

    const komi = GoDojo.Scoring.getDefaultKomi(board.size);
    const minEndgameMoves = board.size === 9 ? 28 : 55;

    // If opponent just passed and no urgent capture/save/big move exists, consider passing
    if (board.consecutivePasses === 1 && board.history.length >= Math.floor(minEndgameMoves * 0.5)) {
      const top = useful[0];
      const urgent = top.tags.includes('capture') || top.tags.includes('save-atari') || top.prior >= 32;
      if (!urgent) {
        const score = GoDojo.Scoring.scoreBoard(board, null, komi);
        const aiAhead = (color === BLACK && score.diff > 0) || (color === WHITE && score.diff < 0);
        if (aiAhead || board.history.length >= minEndgameMoves) {
          return true;
        }
      }
    }

    // Late endgame where only tiny 1-point interior moves remain
    if (board.history.length > board.total * 1.15 && useful[0].prior < 14) {
      return true;
    }

    return false;
  }

  /**
   * Builds root MCTS candidate stats and executes `count` playouts synchronously.
   */
  function createSearchState(board, difficulty, colorOverride) {
    const cfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.beginner;
    const color = colorOverride !== undefined ? colorOverride : board.turn;
    const candidates = getRankedCandidates(board, color, cfg.maxCandidates);
    const komi = GoDojo.Scoring.getDefaultKomi(board.size);
    const totalPlayouts = board.size === 9 ? cfg.playouts9 : cfg.playouts13;

    // Normalize heuristic prior into [0.15 .. 0.9]
    let minP = Infinity;
    let maxP = -Infinity;
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i].prior < minP) minP = candidates[i].prior;
      if (candidates[i].prior > maxP) maxP = candidates[i].prior;
    }
    const span = Math.max(1, maxP - minP);

    const nodes = candidates.map(function (c) {
      const normPrior = 0.2 + 0.7 * ((c.prior - minP) / span);
      return {
        move: c.move,
        prior: c.prior,
        normPrior: normPrior,
        tags: c.tags,
        reason: c.reason,
        visits: 0,
        wins: 0
      };
    });

    return {
      board: board.cloneFast(),
      color: color,
      cfg: cfg,
      komi: komi,
      nodes: nodes,
      totalPlayouts: totalPlayouts,
      donePlayouts: 0
    };
  }

  function stepSearch(state, batchSize) {
    const nodes = state.nodes;
    if (nodes.length === 0) {
      state.donePlayouts = state.totalPlayouts;
      return;
    }

    const Scoring = GoDojo.Scoring;
    const C = 1.25;
    const priorW = state.cfg.priorWeight;
    const limit = Math.min(state.totalPlayouts, state.donePlayouts + batchSize);

    while (state.donePlayouts < limit) {
      const totalV = state.donePlayouts + 1;
      const logN = Math.log(totalV);

      // UCT selection with heuristic prior bias
      let bestNode = nodes[0];
      let bestScore = -Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const avg = n.visits > 0 ? n.wins / n.visits : n.normPrior;
        const explore = C * Math.sqrt(logN / (n.visits + 1));
        const priorBonus = (priorW * n.normPrior) / (n.visits + 2);
        const uct = avg + explore + priorBonus;
        if (uct > bestScore) {
          bestScore = uct;
          bestNode = n;
        }
      }

      // Simulate move + fast playout
      const sim = state.board.cloneFast();
      sim.turn = state.color;
      sim.play(bestNode.move, false);
      const endBoard = Scoring.runFastPlayout(sim);
      const res = Scoring.scoreBoard(endBoard, null, state.komi);
      const won = res.winner === state.color ? 1 : 0;

      bestNode.visits += 1;
      bestNode.wins += won;
      state.donePlayouts += 1;
    }
  }

  function pickFinalFromState(state) {
    const nodes = state.nodes;
    if (nodes.length === 0) {
      return {
        move: PASS,
        coord: 'Pass',
        winRate: 0.5,
        tags: ['pass'],
        reason: 'No productive moves remain — passing moves the game to scoring.'
      };
    }

    const noise = state.cfg.noise;
    let best = nodes[0];
    let bestVal = -Infinity;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const wr = n.visits > 0 ? n.wins / n.visits : n.normPrior;
      const visitFactor = n.visits / Math.max(1, state.donePlayouts);
      const tacticalBoost = (n.tags.includes('capture') || n.tags.includes('save-atari')) ? 0.16 : 0;
      // Combine winrate, visit share, prior, and tactical urgency
      let score = wr * 0.52 + visitFactor * 0.34 + n.normPrior * 0.14 + tacticalBoost;
      if (noise > 0) {
        score += (Math.random() - 0.5) * noise;
      }
      if (score > bestVal) {
        bestVal = score;
        best = n;
      }
    }

    return {
      move: best.move,
      coord: state.board.toCoord(best.move),
      winRate: best.visits > 0 ? best.wins / best.visits : best.normPrior,
      tags: best.tags,
      reason: best.reason
    };
  }

  function chooseMoveSync(board, difficulty, colorOverride) {
    const color = colorOverride !== undefined ? colorOverride : board.turn;
    const opening = getOpeningMove(board);
    if (opening !== null && difficulty !== 'tactician_no_book') {
      const prior = GoDojo.Heuristics.evaluateMovePrior(board, opening, color);
      return {
        move: opening,
        coord: board.toCoord(opening),
        winRate: 0.52,
        tags: prior.tags,
        reason: prior.reason
      };
    }

    const state = createSearchState(board, difficulty || 'beginner', color);
    if (shouldPass(board, state.nodes, color)) {
      return {
        move: PASS,
        coord: 'Pass',
        winRate: 0.5,
        tags: ['pass'],
        reason: 'All major territories are settled — passing is best here.'
      };
    }

    stepSearch(state, state.totalPlayouts);
    return pickFinalFromState(state);
  }

  function chooseMoveAsync(board, difficulty, cancelToken) {
    return new Promise(function (resolve) {
      const color = board.turn;
      const opening = getOpeningMove(board);
      if (opening !== null) {
        setTimeout(function () {
          if (cancelToken && cancelToken.cancelled) return resolve(null);
          const prior = GoDojo.Heuristics.evaluateMovePrior(board, opening, color);
          resolve({
            move: opening,
            coord: board.toCoord(opening),
            winRate: 0.52,
            tags: prior.tags,
            reason: prior.reason
          });
        }, 160);
        return;
      }

      const state = createSearchState(board, difficulty || 'beginner', color);
      if (shouldPass(board, state.nodes, color)) {
        setTimeout(function () {
          if (cancelToken && cancelToken.cancelled) return resolve(null);
          resolve({
            move: PASS,
            coord: 'Pass',
            winRate: 0.5,
            tags: ['pass'],
            reason: 'The board is settled — passing to proceed to scoring.'
          });
        }, 140);
        return;
      }

      function tick() {
        if (cancelToken && cancelToken.cancelled) {
          resolve(null);
          return;
        }
        const t0 = performance.now();
        while (state.donePlayouts < state.totalPlayouts && performance.now() - t0 < 12) {
          stepSearch(state, 10);
        }
        if (state.donePlayouts < state.totalPlayouts) {
          setTimeout(tick, 0);
        } else {
          resolve(pickFinalFromState(state));
        }
      }

      setTimeout(tick, 20);
    });
  }

  /**
   * Generates a strong move suggestion + beginner-friendly tactical/strategic explanation.
   */
  function getHint(board, colorOverride) {
    const color = colorOverride !== undefined ? colorOverride : board.turn;
    const state = createSearchState(board, 'beginner', color);
    // Boost tactical prior & playouts for sharper coaching hints
    state.totalPlayouts = board.size === 9 ? 220 : 120;
    state.cfg = Object.assign({}, state.cfg, { noise: 0, priorWeight: 3.4 });

    if (shouldPass(board, state.nodes, color)) {
      return {
        move: PASS,
        coord: 'Pass',
        reason: 'The borders look settled and no big territory points remain. Consider clicking Pass to score the game!'
      };
    }

    stepSearch(state, state.totalPlayouts);
    const pick = pickFinalFromState(state);
    return {
      move: pick.move,
      coord: pick.coord,
      tags: pick.tags,
      reason: pick.reason
    };
  }

  GoDojo.AI = {
    DIFFICULTY_CONFIG,
    getRankedCandidates,
    chooseMoveSync,
    chooseMoveAsync,
    getHint
  };
})();
