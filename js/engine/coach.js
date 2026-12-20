(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const EMPTY = GoDojo.EMPTY;
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;
  const PASS = GoDojo.PASS;

  function sigmoid(x) {
    return 1 / (1 + Math.exp(-x));
  }

  function clamp(val, lo, hi) {
    return Math.max(lo, Math.min(hi, val));
  }

  /**
   * Estimates Black win probability [0.05..0.95] and rough score diff at a board state.
   */
  function evaluatePosition(board, playouts) {
    const komi = GoDojo.Scoring.getDefaultKomi(board.size);
    const staticScore = GoDojo.Heuristics.staticEvaluate(board, komi);
    const n = playouts || (board.size === 9 ? 18 : 10);

    let blackWins = 0;
    let avgDiff = 0;
    for (let i = 0; i < n; i++) {
      const endB = GoDojo.Scoring.runFastPlayout(board, board.size === 9 ? 95 : 170);
      const sc = GoDojo.Scoring.scoreBoard(endB, null, komi);
      if (sc.winner === BLACK) blackWins++;
      avgDiff += sc.diff;
    }

    const playoutWR = blackWins / n;
    const staticWR = sigmoid(staticScore / (board.size === 9 ? 6.5 : 10));
    const winProb = clamp(playoutWR * 0.65 + staticWR * 0.35, 0.04, 0.96);

    return {
      winProb: winProb,
      scoreEst: (avgDiff / n) * 0.6 + staticScore * 0.4
    };
  }

  /**
   * Inspects a single player move for concrete Go mistakes or strengths.
   */
  function diagnoseHumanMove(boardBefore, boardAfter, moveRecord, moveNumber, prevEval, nextEval, playerColor) {
    const H = GoDojo.Heuristics;
    const move = moveRecord.move;
    const size = boardBefore.size;
    const opp = -playerColor;
    const openingLimit = size === 9 ? 10 : 18;
    const findings = [];

    // Winrate delta from the human player's perspective
    const prevPlayerWR = playerColor === BLACK ? prevEval.winProb : 1 - prevEval.winProb;
    const nextPlayerWR = playerColor === BLACK ? nextEval.winProb : 1 - nextEval.winProb;
    const wrDelta = nextPlayerWR - prevPlayerWR; // negative = mistake

    const atariBefore = H.findAtariGroups(boardBefore);
    const oppAtariBefore = atariBefore[opp];
    const ownAtariBefore = atariBefore[playerColor];

    // Check pass
    if (move === PASS) {
      const cands = GoDojo.AI.getRankedCandidates(boardBefore, playerColor, 5);
      const bigMove = cands.find(function (c) {
        return !c.tags.includes('self-atari') && !c.tags.includes('own-eye') && c.prior >= 38;
      });
      if (bigMove && moveNumber < size * size * 0.65) {
        findings.push({
          type: 'endgame-pass',
          severity: 'inefficiency',
          category: 'endgame',
          priority: 68,
          recommendedMove: bigMove.move,
          title: 'Passed While Big Points Remained (Move ' + moveNumber + ')',
          explanation:
            'Passing gave your opponent a free turn while ' +
            boardBefore.toCoord(bigMove.move) +
            ' was still available. ' +
            bigMove.reason,
          lessonId: 'territory'
        });
      }
      return { findings: findings, wrDelta: wrDelta };
    }

    const coord = boardBefore.toCoord(move);
    const capturedCount = moveRecord.captured.length;

    // 1. Check Self-Atari Blunder
    if (capturedCount === 0 && H.wouldBeSelfAtari(boardBefore, move, playerColor)) {
      findings.push({
        type: 'self-atari',
        severity: 'blunder',
        category: 'safety',
        priority: 92,
        title: 'Self-Atari Blunder at ' + coord + ' (Move ' + moveNumber + ')',
        explanation:
          'Playing at ' +
          coord +
          ' left your own group with only 1 liberty, letting your opponent capture it immediately on the next move. Before placing a stone, check that your group will have at least 2 liberties.',
        lessonId: 'escape'
      });
    }

    // 2. Check Own-Eye Fill
    if (capturedCount === 0 && H.isOwnEyeFill(boardBefore, move, playerColor)) {
      findings.push({
        type: 'own-eye',
        severity: 'blunder',
        category: 'safety',
        priority: 88,
        title: 'Filled Your Own Eye at ' + coord + ' (Move ' + moveNumber + ')',
        explanation:
          'Intersection ' +
          coord +
          ' was already surrounded by your stones as an eye. Filling it reduces your own territory by 1 point and can endanger your group\'s life.',
        lessonId: 'two-eyes'
      });
    }

    // 3. Check Ignored Atari on Own Group
    if (ownAtariBefore.length > 0 && capturedCount === 0) {
      let bestUnsaved = null;
      for (let i = 0; i < ownAtariBefore.length; i++) {
        const g = ownAtariBefore[i];
        const escapeIdx = g.liberties[0];
        if (escapeIdx === move) continue;
        // Check if extending actually gave >= 2 liberties
        if (boardBefore.isLegalMove(escapeIdx, playerColor)) {
          const libs = H.countLibertiesAfter(boardBefore, escapeIdx, playerColor);
          if (libs >= 2 && (!bestUnsaved || g.stones.length > bestUnsaved.stones.length)) {
            bestUnsaved = { group: g, escapeIdx: escapeIdx, libsAfter: libs };
          }
        }
      }
      if (bestUnsaved) {
        const stCount = bestUnsaved.group.stones.length;
        findings.push({
          type: 'ignored-atari',
          severity: stCount >= 2 ? 'blunder' : 'missed-tactic',
          category: 'tactics',
          priority: stCount >= 2 ? 95 : 76,
          recommendedMove: bestUnsaved.escapeIdx,
          title:
            'Left ' +
            (stCount === 1 ? 'a Stone' : stCount + ' Stones') +
            ' in Atari (Move ' +
            moveNumber +
            ')',
          explanation:
            'Instead of ' +
            coord +
            ', your group near ' +
            boardBefore.toCoord(bestUnsaved.group.stones[0]) +
            ' had only 1 liberty left! Extending at ' +
            boardBefore.toCoord(bestUnsaved.escapeIdx) +
            ' would have rescued it with ' +
            bestUnsaved.libsAfter +
            ' liberties.',
          lessonId: 'escape'
        });
      }
    }

    // 4. Check Missed Capture
    if (oppAtariBefore.length > 0 && capturedCount === 0) {
      let bestCap = null;
      for (let i = 0; i < oppAtariBefore.length; i++) {
        const og = oppAtariBefore[i];
        const capIdx = og.liberties[0];
        if (boardBefore.isLegalMove(capIdx, playerColor)) {
          if (!bestCap || og.stones.length > bestCap.stones.length) {
            bestCap = { group: og, capIdx: capIdx };
          }
        }
      }
      // Only flag if player wasn't saving an even bigger own group
      const savedOwnBig = ownAtariBefore.some(function (g) {
        return g.liberties[0] === move && g.stones.length >= (bestCap ? bestCap.group.stones.length : 1);
      });
      if (bestCap && !savedOwnBig) {
        const st = bestCap.group.stones.length;
        findings.push({
          type: 'missed-capture',
          severity: st >= 2 ? 'blunder' : 'missed-tactic',
          category: 'tactics',
          priority: st >= 2 ? 93 : 74,
          recommendedMove: bestCap.capIdx,
          title:
            'Missed ' +
            (st === 1 ? 'Capture' : st + '-Stone Capture') +
            ' at ' +
            boardBefore.toCoord(bestCap.capIdx) +
            ' (Move ' +
            moveNumber +
            ')',
          explanation:
            'Your opponent\'s group was in Atari (1 liberty). Playing at ' +
            boardBefore.toCoord(bestCap.capIdx) +
            ' instead of ' +
            coord +
            ' would have immediately captured ' +
            st +
            (st === 1 ? ' stone' : ' stones') +
            ' and secured surrounding territory.',
          lessonId: 'atari-capture'
        });
      }
    }

    // 5. Early 1st-Line Opening Move
    if (moveNumber <= openingLimit && capturedCount === 0 && ownAtariBefore.length === 0) {
      const line = H.getLineNumber(size, move);
      if (line === 1) {
        findings.push({
          type: 'opening-edge',
          severity: 'inefficiency',
          category: 'opening',
          priority: 72,
          title: 'Too Early on the 1st Line at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'First-line moves in the opening enclose very little territory (often called the "line of death"). Focus on the 3rd and 4th lines near the corners first — they build territory much faster.',
          lessonId: 'territory'
        });
      }
    }

    // 6. Clumsy Shape (Empty Triangle or Heavy Overconcentration)
    if (capturedCount === 0 && ownAtariBefore.length === 0) {
      const nbrs = boardBefore.neighbors[move];
      let orthFriendly = 0;
      let orthOpp = 0;
      for (let i = 0; i < nbrs.length; i++) {
        if (boardBefore.grid[nbrs[i]] === playerColor) orthFriendly++;
        else if (boardBefore.grid[nbrs[i]] === opp) orthOpp++;
      }

      if (orthFriendly >= 3 && orthOpp === 0 && !H.isOwnEyeFill(boardBefore, move, playerColor)) {
        findings.push({
          type: 'overconcentrated',
          severity: 'inefficiency',
          category: 'shape',
          priority: 62,
          title: 'Overconcentrated Stone at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'Playing at ' +
            coord +
            ' next to 3 of your own safe stones doesn\'t gain new territory. Spread your stones out into Corner Enclosures, Two-Space Bases, or One-Space Jumps.',
          lessonId: 'bases-territory'
        });
      } else if (H.isEmptyTriangle(boardBefore, move, playerColor) && wrDelta < -0.05) {
        findings.push({
          type: 'empty-triangle',
          severity: 'inefficiency',
          category: 'shape',
          priority: 58,
          title: 'Heavy Shape (Empty Triangle) at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'Three stones bent tightly around an empty corner form an "empty triangle" — it produces fewer liberties and less reach than a Tiger\'s Mouth, One-Space Jump, or diagonal extension.',
          lessonId: 'good-shapes'
        });
      }
    }

    // 7. Large Win-Probability Drop without specific tag
    if (findings.length === 0 && wrDelta <= -0.14) {
      findings.push({
        type: 'positional-drop',
        severity: wrDelta <= -0.22 ? 'blunder' : 'inefficiency',
        category: moveNumber <= openingLimit ? 'opening' : 'tactics',
        priority: Math.round(Math.abs(wrDelta) * 260),
        title: 'Momentum Shift at ' + coord + ' (Move ' + moveNumber + ')',
        explanation:
          'After ' +
          coord +
          ', your winning chances dropped noticeably. Look at the recommended green move on the board — it puts stronger pressure on the key area.',
        lessonId: moveNumber <= openingLimit ? 'territory' : 'atari-capture'
      });
    }

    // 8. Positive Reinforcement: Great Move!
    if (findings.length === 0) {
      if (capturedCount >= 2) {
        findings.push({
          type: 'great-capture',
          severity: 'great-move',
          category: 'tactics',
          priority: 70 + capturedCount * 5,
          title: 'Great Capture at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'Nice tactical awareness! Capturing ' +
            capturedCount +
            ' opponent stones at ' +
            coord +
            ' swung both territory and group safety in your favor.',
          lessonId: null
        });
      } else if (
        ownAtariBefore.some(function (g) {
          return g.liberties[0] === move && g.stones.length >= 2;
        }) &&
        H.countLibertiesAfter(boardBefore, move, playerColor) >= 2
      ) {
        findings.push({
          type: 'great-save',
          severity: 'great-move',
          category: 'safety',
          priority: 66,
          title: 'Sharp Escape at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'You spotted your group in Atari and saved it cleanly at ' +
            coord +
            ', preserving your connected stones.',
          lessonId: null
        });
      } else if (wrDelta >= 0.14) {
        findings.push({
          type: 'great-move',
          severity: 'great-move',
          category: moveNumber <= openingLimit ? 'opening' : 'shape',
          priority: 60,
          title: 'Strong Move at ' + coord + ' (Move ' + moveNumber + ')',
          explanation:
            'Playing at ' +
            coord +
            ' boosted your advantage cleanly — efficient stone placement that increased your territorial influence.',
          lessonId: null
        });
      }
    }

    return { findings: findings, wrDelta: wrDelta };
  }

  function computePillars(stats, totalHumanMoves) {
    const moves = Math.max(1, totalHumanMoves);

    // 1. Opening & Territory Balance
    let openingScore = 88 - stats.openingEdge * 18 - stats.openingDrops * 12 + Math.min(10, stats.goodOpening * 3);
    openingScore = clamp(Math.round(openingScore), 25, 98);

    // 2. Tactical Awareness
    let tacticsScore =
      86 -
      stats.missedCapture * 16 -
      stats.ignoredAtari * 20 -
      stats.midgameDrops * 8 +
      Math.min(12, stats.goodCaptures * 5);
    tacticsScore = clamp(Math.round(tacticsScore), 20, 98);

    // 3. Group Safety & Life/Death
    let safetyScore = 90 - stats.selfAtari * 22 - stats.ownEye * 18 - stats.ignoredAtari * 10 + Math.min(8, stats.goodSaves * 4);
    safetyScore = clamp(Math.round(safetyScore), 20, 98);

    // 4. Shape & Efficiency
    const shapeRatio = (stats.emptyTriangles + stats.overconcentrated) / moves;
    let shapeScore = 88 - stats.emptyTriangles * 11 - stats.overconcentrated * 14 - Math.round(shapeRatio * 40);
    shapeScore = clamp(Math.round(shapeScore), 25, 98);

    // 5. Endgame Discipline
    let endgameScore = 86 - stats.earlyPass * 22 - stats.ownEye * 10;
    if (stats.resignedEarly) endgameScore = Math.min(endgameScore, 68);
    endgameScore = clamp(Math.round(endgameScore), 25, 96);

    function labelFor(score) {
      if (score >= 82) return 'Strong';
      if (score >= 65) return 'Solid';
      if (score >= 48) return 'Developing';
      return 'Focus Area';
    }

    return {
      opening: {
        name: 'Opening & Territory Balance',
        score: openingScore,
        status: labelFor(openingScore),
        detail:
          stats.openingEdge > 0
            ? stats.openingEdge + ' early 1st-line move(s) slowed your territorial growth.'
            : 'Good discipline claiming corners and 3rd–4th line territory early.'
      },
      tactics: {
        name: 'Tactical Awareness (Atari & Captures)',
        score: tacticsScore,
        status: labelFor(tacticsScore),
        detail:
          stats.missedCapture + stats.ignoredAtari > 0
            ? 'Missed ' + stats.missedCapture + ' capture(s) and left ' + stats.ignoredAtari + ' group(s) in Atari.'
            : 'You stayed alert to Atari threats and tactical captures throughout the game.'
      },
      safety: {
        name: 'Group Safety & Life/Death',
        score: safetyScore,
        status: labelFor(safetyScore),
        detail:
          stats.selfAtari + stats.ownEye > 0
            ? stats.selfAtari + ' self-atari move(s) and ' + stats.ownEye + ' own-eye fill(s) cost avoidable points.'
            : 'Your groups kept healthy breathing room without gifting free captures.'
      },
      shape: {
        name: 'Shape & Stone Efficiency',
        score: shapeScore,
        status: labelFor(shapeScore),
        detail:
          stats.emptyTriangles + stats.overconcentrated > 0
            ? stats.emptyTriangles + ' heavy triangle(s) and ' + stats.overconcentrated + ' overconcentrated move(s).'
            : 'Clean, efficient stone spacing that made each move work hard.'
      },
      endgame: {
        name: 'Endgame & Border Discipline',
        score: endgameScore,
        status: labelFor(endgameScore),
        detail:
          stats.earlyPass > 0
            ? 'Passed early while valuable boundary points were still open.'
            : stats.resignedEarly
              ? 'Game ended by resignation — try playing through endgame scoring to build intuition!'
              : 'Closed out borders cleanly before passing to scoring.'
      }
    };
  }

  function buildNextGamePlan(pillars, stats, turningPoints, summary) {
    const plan = [];

    if (stats.ignoredAtari > 0 || stats.missedCapture > 0) {
      const movesRef = turningPoints
        .filter(function (tp) {
          return tp.type === 'ignored-atari' || tp.type === 'missed-capture';
        })
        .slice(0, 3)
        .map(function (tp) { return 'Move ' + tp.moveNumber; });
      plan.push({
        priority: 1,
        pillar: 'tactics',
        title: 'Run a 3-Second "Atari Scan" Before Every Move',
        ruleOfThumb:
          'Before clicking anywhere, ask two questions: (1) Are any of my groups down to 1 liberty? (2) Are any opponent groups down to 1 liberty?',
        evidence:
          movesRef.length > 0
            ? 'Spotted on ' + movesRef.join(', ') + ' — fixing these single-liberty moments is the fastest way to gain 10+ points per game.'
            : 'Scanning liberties every turn prevents sudden captures.',
        recommendedLessonId: stats.ignoredAtari >= stats.missedCapture ? 'escape' : 'atari-capture'
      });
    }

    if (stats.selfAtari > 0 || stats.ownEye > 0) {
      plan.push({
        priority: 2,
        pillar: 'safety',
        title: 'Protect Your Liberties & Never Fill Your Own Eyes',
        ruleOfThumb:
          'Only play a stone if its group keeps at least 2 liberties (unless it captures), and leave 1-point enclosed eyes empty.',
        evidence:
          'You had ' +
          stats.selfAtari +
          ' self-atari move(s) and ' +
          stats.ownEye +
          ' own-eye fill(s) in this game.',
        recommendedLessonId: stats.ownEye > 0 ? 'two-eyes' : 'escape'
      });
    }

    if (stats.openingEdge > 0 || pillars.opening.score < 75) {
      plan.push({
        priority: 3,
        pillar: 'opening',
        title: 'Follow "Corners → Sides → Center" on the 3rd & 4th Lines',
        ruleOfThumb:
          'Spend your first 4–6 moves claiming open corners and sides on the 3rd or 4th line. Save 1st-line edge plays for the endgame.',
        evidence:
          stats.openingEdge > 0
            ? 'Early edge moves (' + stats.openingEdge + ') let the opponent claim wider central and corner territory.'
            : 'Stronger corner-side balance in the first 10 moves will give you an easier middle game.',
        recommendedLessonId: 'territory'
      });
    }

    if (stats.emptyTriangles > 0 || stats.overconcentrated > 0 || pillars.shape.score < 74) {
      plan.push({
        priority: 4,
        pillar: 'shape',
        title: 'Build Strong Shapes — Avoid Clumping & Empty Triangles',
        ruleOfThumb:
          'Aim for Tiger\'s Mouths, Bamboo Joints, Two-Space Bases, and One-Space Jumps rather than stacking stones tightly together.',
        evidence:
          'Tight clumping happened ' +
          (stats.emptyTriangles + stats.overconcentrated) +
          ' time(s); looser, flexible shapes cover more territory per stone.',
        recommendedLessonId: stats.emptyTriangles >= stats.overconcentrated ? 'good-shapes' : 'bases-territory'
      });
    }

    // Always ensure at least 2 concrete actionable goals even after a great game!
    if (plan.length < 2) {
      const won = summary.winner === summary.playerColor;
      plan.push({
        priority: 5,
        pillar: 'opening',
        title: won ? 'Step Up the Challenge & Contest Initiative (Sente)' : 'Keep Initiative by Threatening Larger Areas',
        ruleOfThumb:
          'Ask whether your opponent\'s last move is truly urgent. If your local group is safe, switch to the biggest open area on the board (tenuki).',
        evidence: won
          ? 'Your fundamentals were strong this game! Consider trying the next AI difficulty level or a 13×13 board next.'
          : 'Playing active moves that both build your territory and shrink the opponent\'s turns close games into wins.',
        recommendedLessonId: 'territory'
      });
    }

    if (plan.length < 2) {
      plan.push({
        priority: 6,
        pillar: 'endgame',
        title: 'Seal Territory Borders Before Passing',
        ruleOfThumb:
          'Before clicking Pass, trace around the perimeter of every territory to ensure no open gaps allow an opponent invasion.',
        evidence: 'Clean endgame border closures reliably protect 4–8 points on a 9×9 board.',
        recommendedLessonId: 'two-eyes'
      });
    }

    return plan.slice(0, 3).map(function (item, idx) {
      return Object.assign({}, item, { priority: idx + 1 });
    });
  }

  function buildReportCore(board, options, timeline, allFindings, stats) {
    const playerColor = options.playerColor || BLACK;
    const komi = options.komi !== undefined ? options.komi : GoDojo.Scoring.getDefaultKomi(board.size);
    const deadStones = options.deadStones || new Set();
    const score = options.score || GoDojo.Scoring.scoreBoard(board, deadStones, komi);
    const resignedBy = board.resignedBy || 0;

    const winner = resignedBy ? -resignedBy : score.winner;
    const summary = {
      winner: winner,
      resignedBy: resignedBy,
      margin: score.margin,
      score: score,
      totalMoves: board.history.length,
      playerColor: playerColor,
      boardSize: board.size,
      difficulty: options.difficulty || 'novice',
      komi: komi,
      date: new Date().toISOString()
    };

    // Sort findings and keep top 4 mistakes + up to 2 great moves (max 5 turning points)
    const mistakes = allFindings.filter(function (f) { return f.severity !== 'great-move'; });
    const greats = allFindings.filter(function (f) { return f.severity === 'great-move'; });

    mistakes.sort(function (a, b) { return b.priority - a.priority; });
    greats.sort(function (a, b) { return b.priority - a.priority; });

    // Deduplicate by moveNumber keeping highest priority finding per move
    const pickedMoves = new Set();
    const turningPoints = [];
    for (let i = 0; i < mistakes.length && turningPoints.length < 4; i++) {
      if (!pickedMoves.has(mistakes[i].moveNumber)) {
        pickedMoves.add(mistakes[i].moveNumber);
        turningPoints.push(mistakes[i]);
      }
    }
    for (let i = 0; i < greats.length && turningPoints.length < 5; i++) {
      if (!pickedMoves.has(greats[i].moveNumber)) {
        pickedMoves.add(greats[i].moveNumber);
        turningPoints.push(greats[i]);
      }
    }

    // Populate recommendedMove for mistakes that don't already have an explicit tactical best move
    for (let i = 0; i < turningPoints.length; i++) {
      const tp = turningPoints[i];
      if (tp.severity !== 'great-move' && tp.recommendedMove === undefined) {
        const beforeBoard = board.getBoardAtMove(tp.moveNumber - 1);
        const hint = GoDojo.AI.getHint(beforeBoard, playerColor);
        if (hint && hint.move !== PASS && hint.move !== tp.playedMove) {
          tp.recommendedMove = hint.move;
          tp.recommendedReason = hint.reason;
        }
      }
    }

    turningPoints.sort(function (a, b) {
      return a.moveNumber - b.moveNumber;
    });

    const pillars = computePillars(stats, stats.humanMoves);
    const nextGamePlan = buildNextGamePlan(pillars, stats, turningPoints, summary);

    return {
      summary: summary,
      timeline: timeline,
      pillars: pillars,
      turningPoints: turningPoints,
      nextGamePlan: nextGamePlan,
      deadStones: Array.from(deadStones)
    };
  }

  function createEmptyStats(board) {
    return {
      humanMoves: 0,
      missedCapture: 0,
      ignoredAtari: 0,
      selfAtari: 0,
      ownEye: 0,
      openingEdge: 0,
      openingDrops: 0,
      midgameDrops: 0,
      emptyTriangles: 0,
      overconcentrated: 0,
      earlyPass: 0,
      goodOpening: 0,
      goodCaptures: 0,
      goodSaves: 0,
      resignedEarly: !!board.resignedBy && board.history.length < (board.size === 9 ? 20 : 35)
    };
  }

  function processMoveStep(simBoard, moveRecord, moveNumber, prevEval, playerColor, stats, allFindings, playoutsPerMove) {
    const H = GoDojo.Heuristics;
    const before = simBoard.cloneFast();
    before.history = simBoard.history.slice();

    simBoard.turn = moveRecord.color;
    if (moveRecord.move === PASS) {
      simBoard.pass(true);
    } else {
      simBoard.play(moveRecord.move, true);
    }

    const nextEval = evaluatePosition(simBoard, playoutsPerMove);

    if (moveRecord.color === playerColor) {
      stats.humanMoves++;
      const openingLimit = before.size === 9 ? 10 : 18;
      if (moveNumber <= openingLimit && moveRecord.move !== PASS) {
        const line = H.getLineNumber(before.size, moveRecord.move);
        if (line === 3 || line === 4) stats.goodOpening++;
      }

      const diag = diagnoseHumanMove(before, simBoard, moveRecord, moveNumber, prevEval, nextEval, playerColor);
      for (let k = 0; k < diag.findings.length; k++) {
        const f = diag.findings[k];
        f.moveNumber = moveNumber;
        f.playedMove = moveRecord.move;
        f.winProbSwing = Math.round(diag.wrDelta * 100);
        allFindings.push(f);

        if (f.type === 'missed-capture') stats.missedCapture++;
        else if (f.type === 'ignored-atari') stats.ignoredAtari++;
        else if (f.type === 'self-atari') stats.selfAtari++;
        else if (f.type === 'own-eye') stats.ownEye++;
        else if (f.type === 'opening-edge') stats.openingEdge++;
        else if (f.type === 'empty-triangle') stats.emptyTriangles++;
        else if (f.type === 'overconcentrated') stats.overconcentrated++;
        else if (f.type === 'endgame-pass') stats.earlyPass++;
        else if (f.type === 'great-capture') stats.goodCaptures++;
        else if (f.type === 'great-save') stats.goodSaves++;
        else if (f.type === 'positional-drop') {
          if (moveNumber <= openingLimit) stats.openingDrops++;
          else stats.midgameDrops++;
        }
      }
    }

    return nextEval;
  }

  function analyzeGameSync(board, options) {
    const opts = options || {};
    const playerColor = opts.playerColor || BLACK;
    const playouts = opts.playoutsPerMove || (board.size === 9 ? 14 : 8);
    const sim = new GoDojo.GoBoard(board.size);
    const stats = createEmptyStats(board);
    const allFindings = [];

    let prevEval = evaluatePosition(sim, playouts);
    const timeline = [{ moveNumber: 0, color: 0, move: PASS, winProb: prevEval.winProb, scoreEst: prevEval.scoreEst }];

    for (let i = 0; i < board.history.length; i++) {
      const rec = board.history[i];
      const nextEval = processMoveStep(sim, rec, i + 1, prevEval, playerColor, stats, allFindings, playouts);
      timeline.push({
        moveNumber: i + 1,
        color: rec.color,
        move: rec.move,
        coord: board.toCoord(rec.move),
        winProb: nextEval.winProb,
        scoreEst: nextEval.scoreEst
      });
      prevEval = nextEval;
    }

    return buildReportCore(board, opts, timeline, allFindings, stats);
  }

  function analyzeGameAsync(board, options, onProgress) {
    return new Promise(function (resolve) {
      const opts = options || {};
      const playerColor = opts.playerColor || BLACK;
      const totalMoves = board.history.length;
      const playouts = opts.playoutsPerMove || (board.size === 9 ? (totalMoves > 50 ? 12 : 18) : 9);
      const sim = new GoDojo.GoBoard(board.size);
      const stats = createEmptyStats(board);
      const allFindings = [];

      let prevEval = evaluatePosition(sim, playouts);
      const timeline = [{ moveNumber: 0, color: 0, move: PASS, winProb: prevEval.winProb, scoreEst: prevEval.scoreEst }];
      let idx = 0;

      function chunk() {
        const t0 = performance.now();
        while (idx < totalMoves && performance.now() - t0 < 16) {
          const rec = board.history[idx];
          const nextEval = processMoveStep(sim, rec, idx + 1, prevEval, playerColor, stats, allFindings, playouts);
          timeline.push({
            moveNumber: idx + 1,
            color: rec.color,
            move: rec.move,
            coord: board.toCoord(rec.move),
            winProb: nextEval.winProb,
            scoreEst: nextEval.scoreEst
          });
          prevEval = nextEval;
          idx++;
        }

        if (onProgress) {
          const pct = totalMoves === 0 ? 90 : Math.round((idx / totalMoves) * 85) + 5;
          onProgress(pct, 'Analyzing move ' + idx + ' of ' + totalMoves + '...');
        }

        if (idx < totalMoves) {
          setTimeout(chunk, 0);
        } else {
          if (onProgress) onProgress(95, 'Computing strategic scorecard and next-game plan...');
          setTimeout(function () {
            const report = buildReportCore(board, opts, timeline, allFindings, stats);
            if (onProgress) onProgress(100, 'Complete');
            resolve(report);
          }, 10);
        }
      }

      setTimeout(chunk, 10);
    });
  }

  GoDojo.Coach = {
    evaluatePosition,
    analyzeGameSync,
    analyzeGameAsync
  };
})();
