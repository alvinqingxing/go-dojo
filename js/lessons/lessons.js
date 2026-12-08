(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});
  const BLACK = GoDojo.BLACK;
  const WHITE = GoDojo.WHITE;

  const LESSONS = [
    {
      id: 'liberties',
      number: 1,
      title: 'Liberties & Connections',
      subtitle: 'How stones breathe and stay strong together',
      duration: '~2 min',
      takeaway:
        'Stones only connect vertically and horizontally — never diagonally. Connected stones pool their liberties into one stronger group.',
      steps: [
        {
          title: 'Connect Two Stones',
          size: 9,
          setup: { black: ['E5'], white: [], turn: BLACK },
          body:
            'Every stone on the board breathes through adjacent empty intersections along the grid lines, called liberties. Your stone at E5 currently has 4 liberties.',
          goal: 'Place a Black stone directly adjacent (up, down, left, or right) to E5 to connect them into one group with 6 liberties.',
          hintCoords: ['E6', 'E4', 'D5', 'F5'],
          validate: function (boardBefore, idx, boardAfter) {
            const coord = boardBefore.toCoord(idx);
            const valid = ['E6', 'E4', 'D5', 'F5'];
            if (valid.includes(coord)) {
              const g = boardAfter.getGroup(idx);
              return {
                ok: true,
                message:
                  'Great! ' +
                  coord +
                  ' connects orthogonally to E5 — your 2-stone group now shares ' +
                  g.liberties.length +
                  ' liberties.'
              };
            }
            const diags = ['D6', 'F6', 'D4', 'F4'];
            if (diags.includes(coord)) {
              return {
                ok: false,
                message:
                  coord +
                  ' is diagonal to E5! In Go, diagonal stones are NOT connected — try playing directly up, down, left, or right of E5.'
              };
            }
            return {
              ok: false,
              message:
                'That stone is separated from E5. Play directly on one of the 4 intersections touching E5 along a line (E6, E4, D5, or F5).'
            };
          }
        },
        {
          title: 'Stop a Cut & Unify',
          size: 9,
          setup: { black: ['D5', 'F5'], white: ['E6'], turn: BLACK },
          body:
            'White at E6 is threatening to wedge between your two stones at D5 and F5. Keeping your groups connected prevents your opponent from attacking them one by one.',
          goal: 'Play at E5 to solidly connect D5 and F5 into a single resilient group.',
          hintCoords: ['E5'],
          validate: function (boardBefore, idx) {
            const coord = boardBefore.toCoord(idx);
            if (coord === 'E5') {
              return {
                ok: true,
                message:
                  'Solid connection! Your three stones now act as one unified wall with 7 liberties.'
              };
            }
            return {
              ok: false,
              message:
                'White could still push into E5 and split you apart. Play right at E5 to bridge D5 and F5!'
            };
          }
        }
      ]
    },

    {
      id: 'atari-capture',
      number: 2,
      title: 'Atari & Capturing',
      subtitle: 'Removing opponent stones by taking their last liberty',
      duration: '~2 min',
      takeaway:
        'When a group drops to 1 liberty it is in Atari. Filling its last liberty immediately captures the entire connected group.',
      steps: [
        {
          title: 'Capture a Stone in Atari',
          size: 9,
          setup: { black: ['E6', 'E4', 'D5'], white: ['E5'], turn: BLACK },
          body:
            'White\'s stone at E5 has only 1 liberty remaining (F5). It is in Atari — shown by the pulsing red ring.',
          goal: 'Play on White\'s last liberty at F5 to capture the stone.',
          hintCoords: ['F5'],
          validate: function (boardBefore, idx, boardAfter, playRes) {
            if (playRes.captured.length >= 1) {
              return {
                ok: true,
                message:
                  'Captured! Filling White\'s last liberty at F5 removes the stone from the board and secures the space inside.'
              };
            }
            return {
              ok: false,
              message:
                'White\'s stone at E5 still has its liberty at F5 open! Click F5 to surround and capture it.'
            };
          }
        },
        {
          title: 'Capture a Whole Group',
          size: 9,
          setup: {
            black: ['D6', 'E6', 'C5', 'D4', 'E4'],
            white: ['D5', 'E5'],
            turn: BLACK
          },
          body:
            'Connected stones live and die together. These two White stones (D5 and E5) share only one last liberty at F5.',
          goal: 'Capture both White stones in a single move by playing at F5.',
          hintCoords: ['F5'],
          validate: function (boardBefore, idx, boardAfter, playRes) {
            if (playRes.captured.length === 2) {
              return {
                ok: true,
                message:
                  'Clean multi-stone capture! Taking the last shared liberty at F5 removed both White stones at once.'
              };
            }
            return {
              ok: false,
              message:
                'Look for the single remaining empty intersection touching the White pair — that\'s F5!'
            };
          }
        }
      ]
    },

    {
      id: 'escape',
      number: 3,
      title: 'Escape & Counter-Capture',
      subtitle: 'Two ways to save your stones from Atari',
      duration: '~2 min',
      takeaway:
        'When your stones are in Atari, you have two ways out: extend into open space to gain liberties, or capture one of the attacking stones!',
      steps: [
        {
          title: 'Extend to Breathe',
          size: 9,
          setup: { black: ['E5'], white: ['E6', 'E4', 'D5'], turn: BLACK },
          body:
            'Now the tables have turned — your Black stone at E5 is in Atari with only 1 liberty left at F5. If you ignore it, White will capture it on the next turn.',
          goal: 'Extend into F5 to rescue your stone and jump from 1 liberty up to 3 liberties.',
          hintCoords: ['F5'],
          validate: function (boardBefore, idx, boardAfter) {
            const coord = boardBefore.toCoord(idx);
            if (coord === 'F5') {
              const g = boardAfter.getGroup(idx);
              return {
                ok: true,
                message:
                  'Saved! Extending to F5 grew your group from 1 liberty to ' +
                  g.liberties.length +
                  ' liberties.'
              };
            }
            return {
              ok: false,
              message:
                'Your stone at E5 is still in Atari! Play at its only open liberty (F5) to escape.'
            };
          }
        },
        {
          title: 'Save by Counter-Capturing',
          size: 9,
          setup: {
            black: ['D5', 'C6', 'E6'],
            white: ['D6', 'C5', 'E5', 'C4', 'E4', 'D3'],
            turn: BLACK
          },
          body:
            'Your stone at D5 is in Atari, and extending down to D4 is blocked (it would be suicide!). Look closely at the White stones surrounding D5 — one of them is ALSO in Atari!',
          goal: 'Capture the attacking White stone at D6 by playing at D7 to immediately free D5.',
          hintCoords: ['D7'],
          validate: function (boardBefore, idx, boardAfter, playRes) {
            if (playRes.captured.length >= 1 && boardBefore.toCoord(idx) === 'D7') {
              return {
                ok: true,
                message:
                  'Brilliant counter-capture! Capturing White\'s stone at D6 instantly gave D5 fresh liberties and connected your position.'
              };
            }
            return {
              ok: false,
              message:
                'Look at White\'s stone at D6 — it only has 1 liberty left at D7. Capture it there to rescue D5!'
            };
          }
        }
      ]
    },

    {
      id: 'two-eyes',
      number: 4,
      title: 'Two Eyes & Living Groups',
      subtitle: 'Making a group permanently uncapturable',
      duration: '~2 min',
      takeaway:
        'A group with two separate eyes can never be captured because the opponent would have to fill both eyes simultaneously, which is illegal.',
      steps: [
        {
          title: 'Split Space Into Two Eyes',
          size: 9,
          setup: {
            black: ['C9', 'C8', 'D8', 'E8', 'F8', 'G8', 'G9'],
            white: ['B9', 'B8', 'C7', 'D7', 'E7', 'F7', 'G7', 'H8', 'H9'],
            turn: BLACK
          },
          body:
            'Your Black group along the top edge is completely surrounded by White, with 3 open intersections inside (D9, E9, F9). If White plays the middle point E9 first, you won\'t be able to make two eyes!',
          goal: 'Play the vital center point E9 to split the space into two separate eyes (D9 and F9).',
          hintCoords: ['E9'],
          validate: function (boardBefore, idx) {
            const coord = boardBefore.toCoord(idx);
            if (coord === 'E9') {
              return {
                ok: true,
                message:
                  'Immortal group! With separate eyes at D9 and F9, White can never capture this Black group.'
              };
            }
            if (coord === 'D9' || coord === 'F9') {
              return {
                ok: false,
                message:
                  'Playing on the side (' +
                  coord +
                  ') leaves only one combined space — White could play in the middle and kill your group. Aim for the center point E9!'
              };
            }
            return {
              ok: false,
              message:
                'Look inside your surrounded top group (D9, E9, F9). Which single stone divides it into two separate eyes?'
            };
          }
        },
        {
          title: 'Connect to Complete the Second Eye',
          size: 9,
          setup: {
            black: ['A8', 'B8', 'B9', 'D9', 'D8'],
            white: ['A7', 'B7', 'C7', 'D7', 'E8', 'E9'],
            turn: BLACK
          },
          body:
            'You already have one solid eye in the corner at A9. Your stones at D9–D8 are almost forming a second eye at C9, but there\'s an open cut at C8.',
          goal: 'Connect solidly at C8 to lock in two true eyes (A9 and C9).',
          hintCoords: ['C8'],
          validate: function (boardBefore, idx) {
            const coord = boardBefore.toCoord(idx);
            if (coord === 'C8') {
              return {
                ok: true,
                message:
                  'Alive forever! C8 connects your two halves and turns A9 and C9 into two true eyes.'
              };
            }
            return {
              ok: false,
              message:
                'If you leave C8 open, White can push into C8 and destroy your second eye. Play at C8!'
            };
          }
        }
      ]
    },

    {
      id: 'ko-suicide',
      number: 5,
      title: 'Suicide & the Ko Rule',
      subtitle: 'The two special legality rules in Go',
      duration: '~2 min',
      takeaway:
        'Suicide is illegal UNLESS your move immediately captures enemy stones. And after a single-stone Ko capture, the opponent cannot recapture on the very next turn.',
      steps: [
        {
          title: 'Capture Overrides Suicide',
          size: 9,
          setup: {
            black: ['G9', 'H8', 'J7'],
            white: ['A8', 'B9', 'H9', 'J8'],
            turn: BLACK
          },
          body:
            'Look at the two top corners. Playing A9 (top-left) is illegal suicide because your stone would have 0 liberties and captures nothing. Playing J9 (top-right) ALSO looks surrounded — try it to see the difference!',
          goal: 'Play at J9 to capture both White stones (H9 and J8). Notice why A9 is blocked if you click it!',
          hintCoords: ['J9'],
          validate: function (boardBefore, idx, boardAfter, playRes) {
            if (boardBefore.toCoord(idx) === 'J9' && playRes.captured.length === 2) {
              return {
                ok: true,
                message:
                  'Exactly right! Even though J9 had no empty neighbors, capturing H9 and J8 opened 2 liberties immediately, making it completely legal.'
              };
            }
            return {
              ok: false,
              message:
                'Try playing in the top-right corner at J9, where White\'s two stones have only 1 liberty left!'
            };
          }
        },
        {
          title: 'Trigger a Ko Position',
          size: 9,
          setup: {
            black: ['D5', 'E6', 'E4'],
            white: ['E5', 'F6', 'F4', 'G5'],
            turn: BLACK
          },
          body:
            'This symmetrical shape is called a Ko ("eternity"). White\'s stone at E5 is in Atari at F5. When you capture it, your capturing stone will itself be in Atari at E5!',
          goal: 'Capture White\'s stone by playing at F5 and watch the Ko marker appear at E5.',
          hintCoords: ['F5'],
          validate: function (boardBefore, idx, boardAfter, playRes) {
            if (boardBefore.toCoord(idx) === 'F5' && playRes.captured.length === 1) {
              return {
                ok: true,
                message:
                  'Ko triggered! See the red square at E5? The Ko rule forbids White from immediately recapturing E5 on the next turn — White must play a "Ko threat" elsewhere first.'
              };
            }
            return {
              ok: false,
              message:
                'Play at F5 to capture White\'s single stone at E5 and see the Ko rule in action.'
            };
          }
        }
      ]
    },

    {
      id: 'territory',
      number: 6,
      title: 'Opening & Territory (9×9)',
      subtitle: 'Where to play first and how games are won',
      duration: '~2 min',
      takeaway:
        'Start in the corners and sides on the 3rd or 4th line (Corners → Sides → Center). Before passing at the end, close any gaps along your territory border.',
      steps: [
        {
          title: 'Play a Strong Opening Move',
          size: 9,
          setup: { black: [], white: [], turn: BLACK },
          body:
            'In Go, corners are the easiest territory to surround because two edges of the board act as free walls. The 3rd line builds solid territory; the 4th line balances territory and center influence.',
          goal: 'Claim a corner or center-corner point on the 3rd or 4th line (like C3, G7, D4, F6, or E5).',
          hintCoords: ['C3', 'G7', 'D4', 'F6', 'E5'],
          validate: function (boardBefore, idx) {
            const H = GoDojo.Heuristics;
            const coord = boardBefore.toCoord(idx);
            const line = H.getLineNumber(9, idx);
            if (line >= 3) {
              return {
                ok: true,
                message:
                  'Strong opening at ' +
                  coord +
                  '! Playing on the ' +
                  (line === 3 ? '3rd' : line === 4 ? '4th' : 'center') +
                  ' line gives you efficient territory and room to expand.'
              };
            }
            if (line === 1) {
              return {
                ok: false,
                message:
                  coord +
                  ' is on the 1st line ("line of death") — it builds almost no territory in the opening. Try the 3rd or 4th line like C3, D4, or G7!'
              };
            }
            return {
              ok: false,
              message:
                coord +
                ' is on the 2nd line, which is too low and cramped for move 1. Aim one step higher on the 3rd or 4th line (e.g., C3, D4, F6, or G7).'
            };
          }
        },
        {
          title: 'Seal Your Territory Border',
          size: 9,
          setup: {
            black: ['D9', 'D8', 'D7', 'D6', 'D4', 'D3', 'D2', 'D1'],
            white: ['F9', 'F8', 'F7', 'F6', 'F5', 'F4', 'F3', 'F2', 'F1'],
            turn: BLACK
          },
          body:
            'Under Chinese Area Scoring, your score is your stones plus every completely enclosed empty intersection. Right now your left-side wall has one leak at D5 — if you passed, White could walk right in!',
          goal: 'Close the border at D5 to lock in 27 points of clean Black territory.',
          hintCoords: ['D5'],
          validate: function (boardBefore, idx) {
            const coord = boardBefore.toCoord(idx);
            if (coord === 'D5') {
              return {
                ok: true,
                message:
                  'Border sealed! Every empty intersection on the left side (A1–C9) now counts safely as Black territory. You\'re ready to play a full game!'
              };
            }
            return {
              ok: false,
              message:
                'There is still a hole in your wall at D5! Play at D5 to completely enclose the left side.'
            };
          }
        }
      ]
    }
  ];

  GoDojo.Lessons = LESSONS;
})();
