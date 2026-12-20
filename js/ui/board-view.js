(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const EMPTY = GoDojo.EMPTY;
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  class BoardView {
    constructor(hostEl, options) {
      this.hostEl = hostEl;
      this.onIntersectionClick = (options && options.onClick) || null;
      this.hoveredGroupIdx = -1;
      this.lastRenderState = null;
      this.uid = 'bd_' + Math.random().toString(36).slice(2, 8);
    }

    render(board, opts) {
      const options = opts || {};
      this.lastRenderState = { board: board, options: options };

      const size = board.size;
      const viewSize = 600;
      const showCoords = options.showCoords !== false;
      const pad = showCoords ? 46 : 30;
      const span = viewSize - pad * 2;
      const step = span / (size - 1);
      const stoneR = step * 0.455;

      const svg = el('svg', {
        class: 'go-board-svg',
        viewBox: '0 0 ' + viewSize + ' ' + viewSize,
        role: 'application',
        'aria-label': size + ' by ' + size + ' Go board'
      });

      // Defs: wood gradient, slate stone, clamshell stone, stone shadow
      const defs = el('defs');

      const woodGrad = el('linearGradient', { id: this.uid + '_wood', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
      woodGrad.appendChild(el('stop', { offset: '0%', 'stop-color': 'var(--board-wood-light)' }));
      woodGrad.appendChild(el('stop', { offset: '55%', 'stop-color': 'var(--board-wood-mid)' }));
      woodGrad.appendChild(el('stop', { offset: '100%', 'stop-color': 'var(--board-wood-dark)' }));
      defs.appendChild(woodGrad);

      const blackGrad = el('radialGradient', { id: this.uid + '_b', cx: '34%', cy: '28%', r: '68%' });
      blackGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#52525b' }));
      blackGrad.appendChild(el('stop', { offset: '42%', 'stop-color': '#1f1f23' }));
      blackGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#09090b' }));
      defs.appendChild(blackGrad);

      const whiteGrad = el('radialGradient', { id: this.uid + '_w', cx: '34%', cy: '28%', r: '68%' });
      whiteGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#ffffff' }));
      whiteGrad.appendChild(el('stop', { offset: '65%', 'stop-color': '#f1ede4' }));
      whiteGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#cfc8ba' }));
      defs.appendChild(whiteGrad);

      const shadowFilter = el('filter', { id: this.uid + '_sh', x: '-20%', y: '-20%', width: '150%', height: '150%' });
      shadowFilter.appendChild(el('feDropShadow', { dx: '1.2', dy: '2.2', stdDeviation: '1.8', 'flood-color': '#231606', 'flood-opacity': '0.38' }));
      defs.appendChild(shadowFilter);

      svg.appendChild(defs);

      // Wood background + subtle grain lines
      svg.appendChild(el('rect', { x: 0, y: 0, width: viewSize, height: viewSize, rx: 8, fill: 'url(#' + this.uid + '_wood)' }));
      const grainGroup = el('g', { opacity: '0.075' });
      for (let gy = 14; gy < viewSize; gy += 19) {
        grainGroup.appendChild(
          el('path', {
            d: 'M 0 ' + gy + ' Q 180 ' + (gy + ((gy % 38 === 0) ? 4 : -4)) + ' 360 ' + gy + ' T 600 ' + (gy + 2),
            stroke: '#5b3910',
            'stroke-width': (gy % 57 === 0 ? '2.2' : '1.1'),
            fill: 'none'
          })
        );
      }
      svg.appendChild(grainGroup);

      // Grid lines
      const gridGroup = el('g', { stroke: 'var(--board-line)', 'stroke-linecap': 'square' });
      for (let i = 0; i < size; i++) {
        const pos = pad + i * step;
        const isEdge = i === 0 || i === size - 1;
        const w = isEdge ? 1.8 : 1.15;
        gridGroup.appendChild(el('line', { x1: pad, y1: pos, x2: pad + span, y2: pos, 'stroke-width': w }));
        gridGroup.appendChild(el('line', { x1: pos, y1: pad, x2: pos, y2: pad + span, 'stroke-width': w }));
      }
      svg.appendChild(gridGroup);

      // Star points (hoshi)
      const stars = GoDojo.getStarPoints(size);
      const starR = size === 9 ? 4.4 : 3.6;
      for (let i = 0; i < stars.length; i++) {
        const r = Math.floor(stars[i] / size);
        const c = stars[i] % size;
        svg.appendChild(el('circle', { cx: pad + c * step, cy: pad + r * step, r: starR, fill: 'var(--board-line)' }));
      }

      // Coordinates
      if (showCoords) {
        const fontSize = size === 9 ? 13 : 11;
        const coordG = el('g', { 'font-size': fontSize, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        for (let i = 0; i < size; i++) {
          const colChar = GoDojo.COLUMNS[i];
          const rowLabel = String(size - i);
          const x = pad + i * step;
          const y = pad + i * step;
          coordG.appendChild(el('text', { x: x, y: 18, class: 'board-coord-label' }, colChar));
          coordG.appendChild(el('text', { x: x, y: viewSize - 18, class: 'board-coord-label' }, colChar));
          coordG.appendChild(el('text', { x: 18, y: y, class: 'board-coord-label' }, rowLabel));
          coordG.appendChild(el('text', { x: viewSize - 18, y: y, class: 'board-coord-label' }, rowLabel));
        }
        svg.appendChild(coordG);
      }

      // Territory overlay (under stones / on empty spots)
      if (options.territoryMap) {
        const tGroup = el('g');
        const sqSize = step * 0.34;
        for (let i = 0; i < board.total; i++) {
          const tv = options.territoryMap[i];
          if (tv === EMPTY) continue;
          const r = Math.floor(i / size);
          const c = i % size;
          const cx = pad + c * step;
          const cy = pad + r * step;
          tGroup.appendChild(
            el('rect', {
              x: cx - sqSize / 2,
              y: cy - sqSize / 2,
              width: sqSize,
              height: sqSize,
              rx: 3,
              class: 'territory-marker',
              fill: tv === BLACK ? 'rgba(18, 18, 22, 0.72)' : 'rgba(255, 253, 248, 0.88)',
              stroke: tv === BLACK ? 'rgba(255,255,255,0.45)' : 'rgba(28,25,23,0.42)',
              'stroke-width': 1.2
            })
          );
        }
        svg.appendChild(tGroup);
      }

      // Precompute group health if showAids is on
      const atariIndices = new Set();
      const twoLibIndices = new Set();
      if (options.showAids) {
        const groups = board.getAllGroups();
        for (let i = 0; i < groups.length; i++) {
          const g = groups[i];
          if (g.liberties.length === 1) {
            for (let j = 0; j < g.stones.length; j++) atariIndices.add(g.stones[j]);
          } else if (g.liberties.length === 2) {
            for (let j = 0; j < g.stones.length; j++) twoLibIndices.add(g.stones[j]);
          }
        }
      }

      // Stones layer
      const deadSet = options.deadStones || new Set();
      const stonesLayer = el('g', { class: 'stone-group' });
      for (let i = 0; i < board.total; i++) {
        const val = board.grid[i];
        if (val === EMPTY) continue;
        const r = Math.floor(i / size);
        const c = i % size;
        const cx = pad + c * step;
        const cy = pad + r * step;
        const isDead = deadSet.has(i);
        const isLast = i === board.lastMove && options.showLastMove !== false;

        const sg = el('g', { class: (isDead ? 'dead-stone-overlay ' : '') + (isLast ? 'stone-enter' : '') });
        sg.appendChild(
          el('circle', {
            cx: cx,
            cy: cy,
            r: stoneR,
            fill: val === BLACK ? 'url(#' + this.uid + '_b)' : 'url(#' + this.uid + '_w)',
            stroke: val === WHITE ? 'rgba(40,34,25,0.28)' : 'rgba(0,0,0,0.4)',
            'stroke-width': 0.9,
            filter: 'url(#' + this.uid + '_sh)'
          })
        );

        // Last move indicator
        if (isLast && !isDead) {
          sg.appendChild(
            el('circle', {
              cx: cx,
              cy: cy,
              r: stoneR * 0.36,
              fill: 'none',
              stroke: val === BLACK ? '#fafaf9' : '#1c1917',
              'stroke-width': 2.3
            })
          );
        }

        // Atari / Low liberty aids
        if (options.showAids && !isDead) {
          if (atariIndices.has(i)) {
            sg.appendChild(el('circle', { cx: cx, cy: cy, r: stoneR + 2.8, class: 'atari-ring' }));
          } else if (twoLibIndices.has(i)) {
            sg.appendChild(el('circle', { cx: cx, cy: cy, r: stoneR + 1.8, class: 'low-lib-ring' }));
          }
        }

        // Dead stone X mark
        if (isDead) {
          const d = stoneR * 0.45;
          sg.appendChild(el('line', { x1: cx - d, y1: cy - d, x2: cx + d, y2: cy + d, class: 'dead-mark' }));
          sg.appendChild(el('line', { x1: cx + d, y1: cy - d, x2: cx - d, y2: cy + d, class: 'dead-mark' }));
        }

        stonesLayer.appendChild(sg);
      }
      svg.appendChild(stonesLayer);

      // Ko point indicator
      if (board.koPoint >= 0 && board.grid[board.koPoint] === EMPTY) {
        const kr = Math.floor(board.koPoint / size);
        const kc = board.koPoint % size;
        const kcx = pad + kc * step;
        const kcy = pad + kr * step;
        const ks = stoneR * 0.65;
        svg.appendChild(
          el('rect', {
            x: kcx - ks / 2,
            y: kcy - ks / 2,
            width: ks,
            height: ks,
            rx: 2,
            class: 'ko-marker'
          })
        );
      }

      // Overlays layer: Lesson markers, Lesson targets, Hint, Coach comparisons
      const overlayLayer = el('g');

      if (options.markers && options.markers.length > 0) {
        for (let i = 0; i < options.markers.length; i++) {
          const m = options.markers[i];
          if (!m || m.idx < 0 || m.idx >= board.total) continue;
          const mr = Math.floor(m.idx / size);
          const mc = m.idx % size;
          const mx = pad + mc * step;
          const my = pad + mr * step;
          const type = m.type || 'label';

          if (type === 'eye') {
            overlayLayer.appendChild(
              el('circle', { cx: mx, cy: my, r: stoneR * 0.66, class: 'lesson-marker-eye' })
            );
            if (m.text) {
              overlayLayer.appendChild(
                el('circle', { cx: mx, cy: my, r: stoneR * 0.44, class: 'lesson-marker-badge lesson-marker-badge--eye' })
              );
              overlayLayer.appendChild(
                el(
                  'text',
                  {
                    x: mx,
                    y: my + 0.5,
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    'font-size': stoneR * 0.54,
                    fill: '#14532d',
                    class: 'lesson-marker-text'
                  },
                  m.text
                )
              );
            }
          } else if (type === 'warn') {
            overlayLayer.appendChild(
              el('circle', { cx: mx, cy: my, r: stoneR * 0.68, class: 'lesson-marker-warn' })
            );
            if (m.text) {
              overlayLayer.appendChild(
                el('circle', { cx: mx, cy: my, r: stoneR * 0.44, class: 'lesson-marker-badge lesson-marker-badge--warn' })
              );
              overlayLayer.appendChild(
                el(
                  'text',
                  {
                    x: mx,
                    y: my + 0.5,
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    'font-size': stoneR * 0.54,
                    fill: '#9a3412',
                    class: 'lesson-marker-text'
                  },
                  m.text
                )
              );
            }
          } else {
            overlayLayer.appendChild(
              el('circle', { cx: mx, cy: my, r: stoneR * 0.48, class: 'lesson-marker-badge' })
            );
            if (m.text) {
              overlayLayer.appendChild(
                el(
                  'text',
                  {
                    x: mx,
                    y: my + 0.5,
                    'text-anchor': 'middle',
                    'dominant-baseline': 'central',
                    'font-size': stoneR * 0.56,
                    fill: '#1c1917',
                    class: 'lesson-marker-text'
                  },
                  m.text
                )
              );
            }
          }
        }
      }

      if (options.targetIndices && options.targetIndices.length > 0) {
        for (let i = 0; i < options.targetIndices.length; i++) {
          const idx = options.targetIndices[i];
          if (idx < 0 || idx >= board.total) continue;
          const r = Math.floor(idx / size);
          const c = idx % size;
          overlayLayer.appendChild(
            el('circle', { cx: pad + c * step, cy: pad + r * step, r: stoneR * 0.72, class: 'target-ring' })
          );
        }
      }

      if (options.hintMove !== undefined && options.hintMove >= 0) {
        const hr = Math.floor(options.hintMove / size);
        const hc = options.hintMove % size;
        const hx = pad + hc * step;
        const hy = pad + hr * step;
        overlayLayer.appendChild(el('circle', { cx: hx, cy: hy, r: stoneR * 0.82, class: 'hint-ring' }));
        overlayLayer.appendChild(
          el(
            'text',
            {
              x: hx,
              y: hy + 0.5,
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
              'font-size': stoneR * 0.68,
              fill: '#14532d',
              class: 'move-badge-text'
            },
            '★'
          )
        );
      }

      if (options.coachOverlay) {
        const co = options.coachOverlay;
        if (co.playedMove !== undefined && co.playedMove >= 0) {
          const pr = Math.floor(co.playedMove / size);
          const pc = co.playedMove % size;
          const px = pad + pc * step;
          const py = pad + pr * step;
          const isGreat = co.severity === 'great-move';
          overlayLayer.appendChild(
            el('circle', {
              cx: px,
              cy: py,
              r: stoneR + 3.5,
              class: isGreat ? 'coach-best-ring' : 'coach-played-ring'
            })
          );
          const badge = isGreat ? '★' : co.severity === 'blunder' ? '??' : '?';
          overlayLayer.appendChild(
            el('circle', {
              cx: px + stoneR * 0.7,
              cy: py - stoneR * 0.7,
              r: stoneR * 0.42,
              fill: isGreat ? '#15803d' : '#dc2626'
            })
          );
          overlayLayer.appendChild(
            el(
              'text',
              {
                x: px + stoneR * 0.7,
                y: py - stoneR * 0.68,
                'text-anchor': 'middle',
                'dominant-baseline': 'central',
                'font-size': stoneR * 0.46,
                fill: '#ffffff',
                class: 'move-badge-text'
              },
              badge
            )
          );
        }

        if (co.recommendedMove !== undefined && co.recommendedMove >= 0) {
          const rr = Math.floor(co.recommendedMove / size);
          const rc = co.recommendedMove % size;
          const rx = pad + rc * step;
          const ry = pad + rr * step;
          overlayLayer.appendChild(
            el('circle', {
              cx: rx,
              cy: ry,
              r: stoneR * 0.85,
              class: 'coach-best-ring'
            })
          );
          overlayLayer.appendChild(
            el(
              'text',
              {
                x: rx,
                y: ry + 0.5,
                'text-anchor': 'middle',
                'dominant-baseline': 'central',
                'font-size': stoneR * 0.56,
                fill: '#14532d',
                class: 'move-badge-text'
              },
              'BEST'
            )
          );
        }
      }

      svg.appendChild(overlayLayer);

      // Dynamic liberty dots layer (updated on stone hover when showAids is enabled)
      const libertyLayer = el('g', { class: 'liberty-layer' });
      svg.appendChild(libertyLayer);

      function showGroupLiberties(idx) {
        libertyLayer.innerHTML = '';
        if (!options.showAids || idx < 0 || board.grid[idx] === EMPTY) return;
        const g = board.getGroup(idx);
        if (!g) return;
        const dotColor = g.liberties.length === 1 ? '#dc2626' : g.liberties.length === 2 ? '#d97706' : '#0284c7';
        for (let k = 0; k < g.liberties.length; k++) {
          const lIdx = g.liberties[k];
          const lr = Math.floor(lIdx / size);
          const lc = lIdx % size;
          libertyLayer.appendChild(
            el('circle', {
              cx: pad + lc * step,
              cy: pad + lr * step,
              r: stoneR * 0.28,
              fill: dotColor,
              stroke: '#ffffff',
              'stroke-width': 1.4,
              class: 'liberty-dot'
            })
          );
        }
      }

      // Interactive hit targets layer
      const interactive = options.interactive !== false;
      const allowStoneClick = !!options.allowStoneClick;
      const ghostColor = options.ghostColor || board.turn;
      const hitLayer = el('g');

      const self = this;
      for (let i = 0; i < board.total; i++) {
        const r = Math.floor(i / size);
        const c = i % size;
        const cx = pad + c * step;
        const cy = pad + r * step;
        const occupied = board.grid[i] !== EMPTY;
        const clickable = interactive && (allowStoneClick ? occupied : !occupied);

        const hitG = el('g', {
          class: 'board-hit' + (clickable ? '' : ' disabled'),
          'data-idx': i,
          'data-coord': board.toCoord(i),
          role: clickable ? 'button' : undefined,
          tabindex: clickable ? '0' : undefined,
          'aria-label': board.toCoord(i) + (occupied ? (board.grid[i] === BLACK ? ' Black stone' : ' White stone') : ' empty')
        });

        hitG.appendChild(
          el('rect', {
            x: cx - step / 2,
            y: cy - step / 2,
            width: step,
            height: step,
            fill: 'transparent'
          })
        );

        if (clickable && !occupied && !allowStoneClick) {
          hitG.appendChild(
            el('circle', {
              cx: cx,
              cy: cy,
              r: stoneR * 0.94,
              fill: ghostColor === BLACK ? '#18181b' : '#fafaf9',
              stroke: ghostColor === WHITE ? '#57534e' : 'none',
              'stroke-width': 1,
              class: 'ghost-stone'
            })
          );
        }

        if (occupied && options.showAids) {
          hitG.addEventListener('mouseenter', function () {
            showGroupLiberties(i);
          });
          hitG.addEventListener('mouseleave', function () {
            libertyLayer.innerHTML = '';
          });
        }

        if (clickable) {
          hitG.addEventListener('click', function () {
            if (self.onIntersectionClick) self.onIntersectionClick(i);
          });
          hitG.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              if (self.onIntersectionClick) self.onIntersectionClick(i);
            }
          });
        }

        hitLayer.appendChild(hitG);
      }

      svg.appendChild(hitLayer);

      this.hostEl.innerHTML = '';
      this.hostEl.appendChild(svg);
    }
  }

  GoDojo.BoardView = BoardView;
})();
