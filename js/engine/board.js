(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = -1;
  const PASS = -1;
  const COLUMNS = 'ABCDEFGHJKLMNOPQRST'; // Standard Go omits 'I'

  const neighborCache = new Map();
  const diagCache = new Map();

  function getNeighborsTable(size) {
    if (neighborCache.has(size)) return neighborCache.get(size);
    const total = size * size;
    const table = new Array(total);
    const dTable = new Array(total);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const n = [];
        if (r > 0) n.push(idx - size);
        if (r < size - 1) n.push(idx + size);
        if (c > 0) n.push(idx - 1);
        if (c < size - 1) n.push(idx + 1);
        table[idx] = n;

        const d = [];
        if (r > 0 && c > 0) d.push(idx - size - 1);
        if (r > 0 && c < size - 1) d.push(idx - size + 1);
        if (r < size - 1 && c > 0) d.push(idx + size - 1);
        if (r < size - 1 && c < size - 1) d.push(idx + size + 1);
        dTable[idx] = d;
      }
    }
    neighborCache.set(size, table);
    diagCache.set(size, dTable);
    return table;
  }

  function getDiagonalsTable(size) {
    if (!diagCache.has(size)) getNeighborsTable(size);
    return diagCache.get(size);
  }

  function getStarPoints(size) {
    if (size === 9) {
      return [
        2 * 9 + 2, 2 * 9 + 6,
        4 * 9 + 4,
        6 * 9 + 2, 6 * 9 + 6
      ];
    }
    if (size === 13) {
      return [
        3 * 13 + 3, 3 * 13 + 9,
        6 * 13 + 6,
        9 * 13 + 3, 9 * 13 + 9
      ];
    }
    if (size === 19) {
      const pts = [];
      const coords = [3, 9, 15];
      for (let i = 0; i < coords.length; i++) {
        for (let j = 0; j < coords.length; j++) {
          pts.push(coords[i] * 19 + coords[j]);
        }
      }
      return pts;
    }
    return [];
  }

  function toCoord(size, idx) {
    if (idx === PASS || idx < 0 || idx >= size * size) return 'Pass';
    const r = Math.floor(idx / size);
    const c = idx % size;
    const colChar = COLUMNS[c] || '?';
    const rowNum = size - r;
    return colChar + rowNum;
  }

  function fromCoord(size, coord) {
    if (!coord || typeof coord !== 'string') return PASS;
    const trimmed = coord.trim().toUpperCase();
    if (trimmed === 'PASS') return PASS;
    const colChar = trimmed[0];
    const c = COLUMNS.indexOf(colChar);
    const rowNum = parseInt(trimmed.slice(1), 10);
    if (c < 0 || c >= size || isNaN(rowNum) || rowNum < 1 || rowNum > size) {
      throw new Error('Invalid Go coordinate: ' + coord + ' for size ' + size);
    }
    const r = size - rowNum;
    return r * size + c;
  }

  class GoBoard {
    constructor(size) {
      this.size = size || 9;
      this.total = this.size * this.size;
      this.grid = new Int8Array(this.total);
      this.neighbors = getNeighborsTable(this.size);
      this.diagonals = getDiagonalsTable(this.size);
      this.turn = BLACK;
      this.koPoint = -1;
      this.consecutivePasses = 0;
      this.gameOver = false;
      this.resignedBy = 0;
      this.captures = { 1: 0, [-1]: 0 };
      this.lastMove = -1;
      this.history = [];
    }

    cloneFast() {
      const b = new GoBoard(this.size);
      b.grid.set(this.grid);
      b.turn = this.turn;
      b.koPoint = this.koPoint;
      b.consecutivePasses = this.consecutivePasses;
      b.gameOver = this.gameOver;
      b.resignedBy = this.resignedBy;
      b.captures[BLACK] = this.captures[BLACK];
      b.captures[WHITE] = this.captures[WHITE];
      b.lastMove = this.lastMove;
      return b;
    }

    clone() {
      const b = this.cloneFast();
      b.history = this.history.map(function (h) {
        return {
          move: h.move,
          color: h.color,
          captured: h.captured.slice(),
          koPointBefore: h.koPointBefore,
          passesBefore: h.passesBefore,
          lastMoveBefore: h.lastMoveBefore,
          boardAfter: new Int8Array(h.boardAfter)
        };
      });
      return b;
    }

    index(r, c) {
      return r * this.size + c;
    }

    toCoord(idx) {
      return toCoord(this.size, idx);
    }

    fromCoord(coord) {
      return fromCoord(this.size, coord);
    }

    getGroup(startIdx) {
      const color = this.grid[startIdx];
      if (color === EMPTY) return null;

      const stones = [];
      const liberties = [];
      const visited = new Uint8Array(this.total);
      const libSeen = new Uint8Array(this.total);
      const stack = [startIdx];
      visited[startIdx] = 1;

      while (stack.length > 0) {
        const cur = stack.pop();
        stones.push(cur);
        const nbrs = this.neighbors[cur];
        for (let i = 0; i < nbrs.length; i++) {
          const n = nbrs[i];
          const val = this.grid[n];
          if (val === EMPTY) {
            if (!libSeen[n]) {
              libSeen[n] = 1;
              liberties.push(n);
            }
          } else if (val === color && !visited[n]) {
            visited[n] = 1;
            stack.push(n);
          }
        }
      }

      return {
        color: color,
        stones: stones,
        liberties: liberties
      };
    }

    getAllGroups() {
      const visited = new Uint8Array(this.total);
      const groups = [];
      for (let i = 0; i < this.total; i++) {
        if (this.grid[i] !== EMPTY && !visited[i]) {
          const g = this.getGroup(i);
          for (let j = 0; j < g.stones.length; j++) {
            visited[g.stones[j]] = 1;
          }
          groups.push(g);
        }
      }
      return groups;
    }

    checkMove(idx, color) {
      const c = color === undefined ? this.turn : color;
      if (idx < 0 || idx >= this.total) {
        return { legal: false, reason: 'bounds', captures: [] };
      }
      if (this.grid[idx] !== EMPTY) {
        return { legal: false, reason: 'occupied', captures: [] };
      }
      if (idx === this.koPoint) {
        return { legal: false, reason: 'ko', captures: [] };
      }

      const opp = -c;
      const grid = this.grid;
      grid[idx] = c;

      // Check adjacent enemy groups for capture
      const captured = [];
      const seenOpp = new Uint8Array(this.total);
      const nbrs = this.neighbors[idx];
      for (let i = 0; i < nbrs.length; i++) {
        const n = nbrs[i];
        if (grid[n] === opp && !seenOpp[n]) {
          const g = this.getGroup(n);
          for (let j = 0; j < g.stones.length; j++) seenOpp[g.stones[j]] = 1;
          if (g.liberties.length === 0) {
            for (let j = 0; j < g.stones.length; j++) captured.push(g.stones[j]);
          }
        }
      }

      let legal = true;
      let reason = 'ok';
      if (captured.length === 0) {
        // Check suicide
        const selfGroup = this.getGroup(idx);
        if (selfGroup.liberties.length === 0) {
          legal = false;
          reason = 'suicide';
        }
      }

      grid[idx] = EMPTY;
      return { legal: legal, reason: reason, captures: captured };
    }

    isLegalMove(idx, color) {
      return this.checkMove(idx, color).legal;
    }

    getLegalMoves(color) {
      const c = color === undefined ? this.turn : color;
      const moves = [];
      for (let i = 0; i < this.total; i++) {
        if (this.grid[i] === EMPTY && this.isLegalMove(i, c)) {
          moves.push(i);
        }
      }
      return moves;
    }

    play(idx, recordHistory) {
      const shouldRecord = recordHistory !== false;
      const color = this.turn;
      const check = this.checkMove(idx, color);
      if (!check.legal) {
        return { ok: false, reason: check.reason, captured: [] };
      }

      const koBefore = this.koPoint;
      const passesBefore = this.consecutivePasses;
      const lastMoveBefore = this.lastMove;

      this.grid[idx] = color;
      const captured = check.captures;
      for (let i = 0; i < captured.length; i++) {
        this.grid[captured[i]] = EMPTY;
      }
      this.captures[color] += captured.length;

      // Determine Ko point:
      // Single stone captured AND capturing stone forms a 1-stone group with exactly 1 liberty (the captured spot)
      let nextKo = -1;
      if (captured.length === 1) {
        const selfGroup = this.getGroup(idx);
        if (selfGroup.stones.length === 1 && selfGroup.liberties.length === 1) {
          nextKo = captured[0];
        }
      }
      this.koPoint = nextKo;
      this.consecutivePasses = 0;
      this.lastMove = idx;
      this.turn = -color;

      if (shouldRecord) {
        this.history.push({
          move: idx,
          color: color,
          captured: captured,
          koPointBefore: koBefore,
          passesBefore: passesBefore,
          lastMoveBefore: lastMoveBefore,
          boardAfter: new Int8Array(this.grid)
        });
      }

      return { ok: true, reason: 'ok', captured: captured, color: color };
    }

    pass(recordHistory) {
      const shouldRecord = recordHistory !== false;
      const color = this.turn;
      const koBefore = this.koPoint;
      const passesBefore = this.consecutivePasses;
      const lastMoveBefore = this.lastMove;

      this.koPoint = -1;
      this.consecutivePasses += 1;
      this.lastMove = PASS;
      this.turn = -color;
      if (this.consecutivePasses >= 2) {
        this.gameOver = true;
      }

      if (shouldRecord) {
        this.history.push({
          move: PASS,
          color: color,
          captured: [],
          koPointBefore: koBefore,
          passesBefore: passesBefore,
          lastMoveBefore: lastMoveBefore,
          boardAfter: new Int8Array(this.grid)
        });
      }
      return { ok: true, gameOver: this.gameOver };
    }

    resign(color) {
      this.resignedBy = color || this.turn;
      this.gameOver = true;
    }

    undo() {
      if (this.history.length === 0) return false;
      const rec = this.history.pop();
      this.turn = rec.color;
      this.koPoint = rec.koPointBefore;
      this.consecutivePasses = rec.passesBefore;
      this.lastMove = rec.lastMoveBefore;
      this.gameOver = false;
      this.resignedBy = 0;

      if (rec.move !== PASS) {
        this.grid[rec.move] = EMPTY;
        const opp = -rec.color;
        for (let i = 0; i < rec.captured.length; i++) {
          this.grid[rec.captured[i]] = opp;
        }
        this.captures[rec.color] -= rec.captured.length;
      }
      return true;
    }

    /** Reconstructs a clean GoBoard snapshot at a given move count (0..history.length) */
    getBoardAtMove(moveNumber) {
      const b = new GoBoard(this.size);
      const limit = Math.max(0, Math.min(moveNumber, this.history.length));
      for (let i = 0; i < limit; i++) {
        const h = this.history[i];
        b.turn = h.color;
        if (h.move === PASS) {
          b.pass(true);
        } else {
          b.play(h.move, true);
        }
      }
      return b;
    }

    static fromSetup(size, setup) {
      const b = new GoBoard(size);
      const blacks = (setup && setup.black) || [];
      const whites = (setup && setup.white) || [];
      for (let i = 0; i < blacks.length; i++) {
        const idx = typeof blacks[i] === 'string' ? fromCoord(size, blacks[i]) : blacks[i];
        b.grid[idx] = BLACK;
      }
      for (let i = 0; i < whites.length; i++) {
        const idx = typeof whites[i] === 'string' ? fromCoord(size, whites[i]) : whites[i];
        b.grid[idx] = WHITE;
      }
      if (setup && setup.turn !== undefined) b.turn = setup.turn;
      if (setup && setup.koPoint !== undefined) {
        b.koPoint = typeof setup.koPoint === 'string' ? fromCoord(size, setup.koPoint) : setup.koPoint;
      }
      return b;
    }
  }

  GoDojo.EMPTY = EMPTY;
  GoDojo.BLACK = BLACK;
  GoDojo.WHITE = WHITE;
  GoDojo.PASS = PASS;
  GoDojo.COLUMNS = COLUMNS;
  GoDojo.getStarPoints = getStarPoints;
  GoDojo.toCoord = toCoord;
  GoDojo.fromCoord = fromCoord;
  GoDojo.GoBoard = GoBoard;
})();
