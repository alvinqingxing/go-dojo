(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const EMPTY = GoDojo.EMPTY;
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;

  function getLineNumber(size, idx) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const dr = Math.min(r, size - 1 - r);
    const dc = Math.min(c, size - 1 - c);
    return Math.min(dr, dc) + 1; // 1 = edge, 3 = 3rd line, 4 = 4th line
  }

  function isCornerArea(size, idx) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const dr = Math.min(r, size - 1 - r) + 1;
    const dc = Math.min(c, size - 1 - c) + 1;
    return dr >= 3 && dr <= 4 && dc >= 3 && dc <= 4;
  }

  function isTrueEye(board, idx, color) {
    if (board.grid[idx] !== EMPTY) return false;
    const nbrs = board.neighbors[idx];
    for (let i = 0; i < nbrs.length; i++) {
      if (board.grid[nbrs[i]] !== color) return false;
    }
    const diags = board.diagonals[idx];
    let oppOrOff = 0;
    let friendlyDiag = 0;
    for (let i = 0; i < diags.length; i++) {
      const v = board.grid[diags[i]];
      if (v === color) friendlyDiag++;
      else if (v === -color) oppOrOff++;
    }
    if (diags.length < 4) {
      // Edge or corner: no enemy diagonals allowed
      return oppOrOff === 0 && friendlyDiag === diags.length;
    }
    // Interior: at least 3 of 4 diagonals friendly (and at most 1 non-friendly)
    return friendlyDiag >= 3;
  }

  function isOwnEyeFill(board, idx, color) {
    // Also detect filling a clear 1-point eye surrounded by one single friendly group
    if (!isTrueEye(board, idx, color)) return false;
    const nbrs = board.neighbors[idx];
    const firstGroup = board.getGroup(nbrs[0]);
    if (!firstGroup) return false;
    const stoneSet = new Set(firstGroup.stones);
    for (let i = 1; i < nbrs.length; i++) {
      if (!stoneSet.has(nbrs[i])) return false;
    }
    return true;
  }

  function findAtariGroups(board) {
    const groups = board.getAllGroups();
    const result = { 1: [], [-1]: [] };
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].liberties.length === 1) {
        result[groups[i].color].push(groups[i]);
      }
    }
    return result;
  }

  function wouldBeSelfAtari(board, idx, color) {
    const check = board.checkMove(idx, color);
    if (!check.legal) return false;
    if (check.captures.length > 0) return false;

    const sim = board.cloneFast();
    sim.turn = color;
    sim.play(idx, false);
    const g = sim.getGroup(idx);
    if (!g || g.liberties.length !== 1) return false;

    // Allow throw-in if it puts an adjacent enemy group of >= 2 stones into atari
    const nbrs = sim.neighbors[idx];
    for (let i = 0; i < nbrs.length; i++) {
      const n = nbrs[i];
      if (sim.grid[n] === -color) {
        const og = sim.getGroup(n);
        if (og && og.liberties.length === 1 && og.stones.length >= 2) {
          return false;
        }
      }
    }
    return true;
  }

  function isEmptyTriangle(board, idx, color) {
    const size = board.size;
    const r = Math.floor(idx / size);
    const c = idx % size;
    const grid = board.grid;
    const offsets = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1]
    ];
    for (let i = 0; i < offsets.length; i++) {
      const dr = offsets[i][0];
      const dc = offsets[i][1];
      const r2 = r + dr;
      const c2 = c + dc;
      if (r2 < 0 || r2 >= size || c2 < 0 || c2 >= size) continue;
      const adj1 = grid[r * size + c2];
      const adj2 = grid[r2 * size + c];
      const diag = grid[r2 * size + c2];
      // Any 2x2 block where 2 of the other 3 intersections are friendly and 1 is empty forms an empty triangle
      let friendly = 0;
      let empty = 0;
      if (adj1 === color) friendly++;
      else if (adj1 === EMPTY) empty++;
      if (adj2 === color) friendly++;
      else if (adj2 === EMPTY) empty++;
      if (diag === color) friendly++;
      else if (diag === EMPTY) empty++;
      if (friendly === 2 && empty === 1) {
        return true;
      }
    }
    return false;
  }

  function countLibertiesAfter(board, idx, color) {
    const sim = board.cloneFast();
    sim.turn = color;
    const res = sim.play(idx, false);
    if (!res.ok) return -1;
    const g = sim.getGroup(idx);
    return g ? g.liberties.length : 0;
  }

  /**
   * Computes a heuristic move prior and human-readable tactical/strategic tags.
   */
  function evaluateMovePrior(board, idx, color, moveCount) {
    const check = board.checkMove(idx, color);
    if (!check.legal) return { score: -999, tags: ['illegal'], reason: '' };

    const size = board.size;
    const opp = -color;
    const grid = board.grid;
    const nbrs = board.neighbors[idx];
    const diags = board.diagonals[idx];
    const mCount = moveCount !== undefined ? moveCount : board.history.length;
    const isOpening = mCount < (size === 9 ? 10 : 18);

    let score = 10;
    const tags = [];
    let primaryReason = '';

    // 1. Immediate capture
    if (check.captures.length > 0) {
      const capBonus = 55 + check.captures.length * 24;
      score += capBonus;
      tags.push('capture');
      primaryReason =
        check.captures.length === 1
          ? 'Capture the opponent stone at ' + board.toCoord(idx) + ' to gain territory and strengthen your surrounding stones.'
          : 'Capture ' + check.captures.length + ' opponent stones at ' + board.toCoord(idx) + ' for a major tactical gain.';
    }

    // 2. Saving own group in atari
    let savesAtariStones = 0;
    let connectsGroups = 0;
    const adjFriendlyGroups = [];
    const seenF = new Uint8Array(board.total);
    for (let i = 0; i < nbrs.length; i++) {
      const n = nbrs[i];
      if (grid[n] === color && !seenF[n]) {
        const fg = board.getGroup(n);
        for (let j = 0; j < fg.stones.length; j++) seenF[fg.stones[j]] = 1;
        adjFriendlyGroups.push(fg);
        if (fg.liberties.length === 1) {
          savesAtariStones += fg.stones.length;
        }
      }
    }

    const libsAfter = countLibertiesAfter(board, idx, color);

    if (savesAtariStones > 0) {
      if (libsAfter >= 2) {
        score += 48 + savesAtariStones * 20 + Math.min(libsAfter, 4) * 5;
        tags.push('save-atari');
        if (!primaryReason) {
          primaryReason =
            'Extend at ' + board.toCoord(idx) + ' to rescue your group from Atari and increase its breathing room to ' + libsAfter + ' liberties.';
        }
      } else {
        // Still only 1 liberty after extending — usually bad ladder/self-atari
        score -= 18;
        tags.push('failed-escape');
      }
    }

    // 3. Connecting separate friendly groups
    if (adjFriendlyGroups.length >= 2) {
      connectsGroups = adjFriendlyGroups.length;
      const weakAdj = adjFriendlyGroups.some(function (g) { return g.liberties.length <= 2; });
      score += weakAdj ? 26 : 12;
      tags.push('connect');
      if (!primaryReason) {
        primaryReason = 'Connect your nearby groups at ' + board.toCoord(idx) + ' so they share liberties and cannot be cut apart.';
      }
    }

    // 4. Putting opponent in atari / reducing opponent liberties
    const seenO = new Uint8Array(board.total);
    let atariThreatStones = 0;
    let adjOppGroups = 0;
    for (let i = 0; i < nbrs.length; i++) {
      const n = nbrs[i];
      if (grid[n] === opp && !seenO[n]) {
        const og = board.getGroup(n);
        for (let j = 0; j < og.stones.length; j++) seenO[og.stones[j]] = 1;
        adjOppGroups++;
        if (og.liberties.length === 2 && libsAfter >= 2) {
          atariThreatStones += og.stones.length;
        }
      }
    }
    if (atariThreatStones > 0) {
      score += 22 + atariThreatStones * 8;
      tags.push('atari-threat');
      if (!primaryReason) {
        primaryReason = 'Put your opponent in Atari at ' + board.toCoord(idx) + ', forcing them to respond while you keep the initiative.';
      }
    }
    if (adjOppGroups >= 2 && libsAfter >= 2) {
      score += 18;
      tags.push('cut');
      if (!primaryReason) {
        primaryReason = 'Cut between your opponent\'s stones at ' + board.toCoord(idx) + ' to divide their groups.';
      }
    }

    // 5. Never fill your own solid eye unless capturing
    if (check.captures.length === 0 && isOwnEyeFill(board, idx, color)) {
      score -= 85;
      tags.push('own-eye');
    }

    // 6. Self-atari penalty
    if (check.captures.length === 0 && libsAfter === 1) {
      score -= 48;
      tags.push('self-atari');
    }

    // 7. Empty triangle penalty (when not capturing or saving atari)
    if (check.captures.length === 0 && savesAtariStones === 0 && connectsGroups < 2 && isEmptyTriangle(board, idx, color)) {
      score -= 14;
      tags.push('empty-triangle');
    }

    // 8. Line & opening valuation
    const line = getLineNumber(size, idx);
    if (isOpening) {
      if (isCornerArea(size, idx)) {
        // Check if corner area is open
        let nearbyStones = 0;
        const r = Math.floor(idx / size);
        const c = idx % size;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr * size + nc] !== EMPTY) {
              nearbyStones++;
            }
          }
        }
        if (nearbyStones === 0) {
          score += 34;
          tags.push('opening-corner');
          if (!primaryReason) {
            primaryReason = 'Claim the open corner at ' + board.toCoord(idx) + ' on the 3rd–4th line — corners are the easiest territory to secure.';
          }
        } else {
          score += 14;
          tags.push('corner-approach');
          if (!primaryReason) {
            primaryReason = 'Approach or reinforce the corner at ' + board.toCoord(idx) + ' to contest territory early.';
          }
        }
      } else if (line === 3 || line === 4) {
        score += 16;
        tags.push('opening-side');
        if (!primaryReason) {
          primaryReason = 'Develop on the ' + line + (line === 3 ? 'rd' : 'th') + ' line at ' + board.toCoord(idx) + ' to balance territory and center influence.';
        }
      } else if (line === 1) {
        score -= 22;
        tags.push('edge-early');
      } else if (line === 2) {
        score -= 6;
      }
    } else {
      // Midgame/endgame positional scoring
      if (line === 3 || line === 4) score += 6;
      else if (line === 2) score += 3;
      else if (line === 1) score -= 5;
    }

    // 9. Local engagement / hane / knight's move / diagonal shape
    let diagFriendly = 0;
    let diagOpp = 0;
    let orthFriendly = 0;
    let orthOpp = 0;
    for (let i = 0; i < nbrs.length; i++) {
      if (grid[nbrs[i]] === color) orthFriendly++;
      else if (grid[nbrs[i]] === opp) orthOpp++;
    }
    for (let i = 0; i < diags.length; i++) {
      if (grid[diags[i]] === color) diagFriendly++;
      else if (grid[diags[i]] === opp) diagOpp++;
    }

    // Good bamboo / tiger's mouth / diagonal extension shapes
    if (orthFriendly === 0 && diagFriendly >= 1 && libsAfter >= 3) {
      score += 8;
      tags.push('good-shape');
    }
    if (orthOpp >= 1 && diagFriendly >= 1 && libsAfter >= 2) {
      // Hane (wrapping around opponent)
      score += 11;
      tags.push('hane');
      if (!primaryReason) {
        primaryReason = 'Play a flexible hane at ' + board.toCoord(idx) + ' to press your opponent while expanding your own boundary.';
      }
    }

    // Response near last move (local urgency)
    if (board.lastMove >= 0) {
      const lr = Math.floor(board.lastMove / size);
      const lc = board.lastMove % size;
      const r = Math.floor(idx / size);
      const c = idx % size;
      const dist = Math.abs(r - lr) + Math.abs(c - lc);
      if (dist <= 2 && libsAfter >= 2) score += 9;
      else if (dist === 3) score += 4;
    }

    // Overconcentration penalty: surrounded by 3+ friendly stones when not saving/capturing/cutting
    if (orthFriendly >= 3 && check.captures.length === 0 && savesAtariStones === 0 && orthOpp === 0) {
      score -= 18;
      tags.push('overconcentrated');
    }

    if (!primaryReason) {
      if (orthOpp > 0 || diagOpp > 0) {
        primaryReason = 'Expand your boundary and pressure nearby stones at ' + board.toCoord(idx) + '.';
      } else {
        primaryReason = 'Claim open space and build territory around ' + board.toCoord(idx) + '.';
      }
    }

    return { score: score, tags: tags, reason: primaryReason };
  }

  /**
   * Fast static evaluation returning estimated score advantage for Black (positive = Black ahead).
   */
  function staticEvaluate(board, komi) {
    const size = board.size;
    const total = board.total;
    const grid = board.grid;
    const influence = new Float32Array(total);

    // Seed influence from stones weighted by group health
    const groups = board.getAllGroups();
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const health = g.liberties.length === 1 ? 0.35 : g.liberties.length === 2 ? 0.75 : 1.0;
      const weight = g.color * health;
      for (let j = 0; j < g.stones.length; j++) {
        influence[g.stones[j]] = weight * 3.0;
      }
    }

    // 3 iterations of neighbor diffusion
    const next = new Float32Array(total);
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < total; i++) {
        if (grid[i] !== EMPTY) {
          next[i] = influence[i];
          continue;
        }
        const nbrs = board.neighbors[i];
        let sum = influence[i] * 0.4;
        for (let k = 0; k < nbrs.length; k++) {
          sum += influence[nbrs[k]] * 0.25;
        }
        next[i] = sum;
      }
      influence.set(next);
    }

    let score = -(komi || 5.5);
    for (let i = 0; i < total; i++) {
      if (grid[i] === BLACK) score += 1;
      else if (grid[i] === WHITE) score -= 1;
      else if (influence[i] > 0.35) score += Math.min(1, influence[i] * 0.65);
      else if (influence[i] < -0.35) score -= Math.min(1, -influence[i] * 0.65);
    }
    return score;
  }

  GoDojo.Heuristics = {
    getLineNumber,
    isCornerArea,
    isTrueEye,
    isOwnEyeFill,
    findAtariGroups,
    wouldBeSelfAtari,
    isEmptyTriangle,
    countLibertiesAfter,
    evaluateMovePrior,
    staticEvaluate
  };
})();
