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
    },

    {
      id: 'ladders',
      number: 7,
      title: 'Tactics: The Ladder (Shicho)',
      subtitle: 'Chasing stones in a zig-zag into the edge',
      duration: '~3 min',
      takeaway:
        'A ladder traps a stone by alternating Ataris toward the edge of the board. Always scan the diagonal path first — a single enemy "ladder breaker" ruins the whole chase!',
      steps: [
        {
          title: 'Chase White Into the Corner',
          size: 9,
          setup: {
            black: ['F7', 'G6', 'H6'],
            white: ['G7'],
            turn: BLACK
          },
          body:
            'White\'s stone at G7 has only 2 liberties (G8 and H7). Start a Ladder (Shicho) by driving White sideways toward the right edge, then zig-zag every turn until White runs out of room!',
          goal: 'Put White in Atari from above at G8 to start the ladder, then follow White into the corner and capture!',
          turns: [
            {
              hintCoords: ['G8'],
              autoReply: 'H7',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'G8') {
                  return {
                    ok: true,
                    message: 'Nice start! White tries to run out at H7 — now block the right edge with another Atari!'
                  };
                }
                if (coord === 'H7') {
                  return {
                    ok: false,
                    message: 'Atari from H7 lets White push upward to G8 with 3 open liberties! Start from above at G8 to drive White toward the edge.'
                  };
                }
                return {
                  ok: false,
                  message: 'Put White\'s stone at G7 in Atari from above (G8) to force it toward the right edge.'
                };
              }
            },
            {
              hintCoords: ['J7'],
              autoReply: 'H8',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'J7') {
                  return {
                    ok: true,
                    message: 'Great zig-zag! Blocking at J7 forced White up to H8. One more Atari pushes White straight into the corner!'
                  };
                }
                return {
                  ok: false,
                  message: 'Block White\'s escape along the right edge by playing J7!'
                };
              }
            },
            {
              hintCoords: ['H9'],
              autoReply: 'J8',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'H9') {
                  return {
                    ok: true,
                    message: 'Cornered! White tried J8 and ran straight into the corner wall with only 1 liberty left. Finish the capture!'
                  };
                }
                return {
                  ok: false,
                  message: 'Keep White away from the top side by playing H9 — that drives White straight into the dead-end corner!'
                };
              }
            },
            {
              hintCoords: ['J9'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'J9' && playRes.captured.length === 4) {
                  return {
                    ok: true,
                    message: 'Textbook Ladder! You chased White all the way into the corner and captured all 4 stones.'
                  };
                }
                return {
                  ok: false,
                  message: 'White\'s 4-stone chain has only 1 liberty left in the corner at J9 — capture it!'
                };
              }
            }
          ]
        },
        {
          title: 'Beware the Ladder Breaker!',
          size: 9,
          setup: {
            black: ['D5', 'E4', 'F4', 'D6', 'E7'],
            white: ['E5', 'G7'],
            turn: BLACK
          },
          body:
            'Look at the diagonal ahead of White E5: there is a White "ladder breaker" waiting at G7! If you play E6 to start a ladder toward the right, White will connect to G7 and escape. Drive White toward YOUR strength instead!',
          goal: 'Choose the winning Atari direction that pushes White E5 into your own stones (D6 & E7), then finish the capture.',
          turns: [
            {
              hintCoords: ['F5'],
              autoReply: 'E6',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'F5') {
                  return {
                    ok: true,
                    message: 'Smart reading! Playing F5 pushed White straight into your D6–E7 wall — now White only has 1 liberty left!'
                  };
                }
                if (coord === 'E6') {
                  return {
                    ok: false,
                    message: 'Trap! If you play E6, White runs to F5 and ladders right into the friendly White stone at G7. Try driving White from F5 instead!'
                  };
                }
                return {
                  ok: false,
                  message: 'White E5 has two liberties (E6 and F5). Which side pushes White into your own wall instead of toward G7?'
                };
              }
            },
            {
              hintCoords: ['F6'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'F6' && playRes.captured.length === 2) {
                  return {
                    ok: true,
                    message: 'Clean capture! Always read the diagonal before starting a ladder — pushing enemies into your own wall works every time.'
                  };
                }
                return {
                  ok: false,
                  message: 'White\'s pair (E5–E6) is in Atari at F6 — finish the capture!'
                };
              }
            }
          ]
        }
      ]
    },

    {
      id: 'snapback',
      number: 8,
      title: 'Tactics: Snapback (Uttegaeshi)',
      subtitle: 'Sacrifice one stone to immediately capture a whole group',
      duration: '~3 min',
      takeaway:
        'In a Snapback, you offer a single stone so the opponent\'s capturing group drops to 1 liberty. Because more than 1 stone is recaptured, the Ko rule does NOT apply!',
      steps: [
        {
          title: 'The Classic Center Snapback',
          size: 9,
          setup: {
            black: ['C7', 'D7', 'E7', 'B6', 'B5', 'F6', 'F5', 'E4', 'C4'],
            white: ['C6', 'D6', 'E6', 'C5', 'D4', 'D3', 'C3', 'E3'],
            turn: BLACK
          },
          body:
            'White\'s 4-stone group (C6–D6–E6–C5) has 2 liberties (D5 and E5). If you play E5 directly, White connects at D5 to D4 and escapes! Instead, sacrifice a stone at the cutting point to trigger a Snapback.',
          goal: 'Play the bold throw-in sacrifice at D5 — let White capture it, then immediately snap back at D5!',
          turns: [
            {
              hintCoords: ['D5'],
              autoReply: 'E5',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'D5') {
                  return {
                    ok: true,
                    message: 'Brilliant throw-in! White captured your stone at E5, but now White\'s entire 5-stone group has ONLY 1 liberty at D5 — snap back!'
                  };
                }
                if (coord === 'E5') {
                  return {
                    ok: false,
                    message: 'If you play E5 first, White connects at D5 down to D4 and escapes! Cut the connection with a sacrifice at D5 instead.'
                  };
                }
                return {
                  ok: false,
                  message: 'Look at the connection between White\'s top 4 stones and D4 below — throw a stone in at D5!'
                };
              }
            },
            {
              hintCoords: ['D5'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'D5' && playRes.captured.length === 5) {
                  return {
                    ok: true,
                    message: 'SNAPBACK! You sacrificed 1 stone to capture 5 White stones — and because 5 stones are captured, Ko does not stop you!'
                  };
                }
                return {
                  ok: false,
                  message: 'Notice there is NO Ko marker on D5! Play D5 immediately to capture all 5 White stones.'
                };
              }
            }
          ]
        },
        {
          title: 'Side-Wall Snapback',
          size: 9,
          setup: {
            black: ['G7', 'H7', 'J6', 'J5', 'J4', 'H3', 'G3', 'F4', 'F6'],
            white: ['G6', 'H6', 'H5', 'H4', 'F5', 'E5', 'E6', 'E4'],
            turn: BLACK
          },
          body:
            'Same tactical motif rotated onto the right side! White\'s 4-stone wall (G6–H6–H5–H4) is trying to connect back to F5 on the left.',
          goal: 'Cut White\'s connection with a Snapback throw-in, let White capture, then sweep all 5 stones!',
          turns: [
            {
              hintCoords: ['G5'],
              autoReply: 'G4',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'G5') {
                  return {
                    ok: true,
                    message: 'White took the bait at G4! Now all 5 White stones share a single liberty at G5 — snap back!'
                  };
                }
                if (coord === 'G4') {
                  return {
                    ok: false,
                    message: 'Playing G4 lets White connect at G5 to F5 and escape safely. Throw in at G5 first!'
                  };
                }
                return {
                  ok: false,
                  message: 'Find the single intersection separating White\'s right-side group from F5 — that\'s G5!'
                };
              }
            },
            {
              hintCoords: ['G5'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'G5' && playRes.captured.length === 5) {
                  return {
                    ok: true,
                    message: 'Clean Snapback! Spotting throw-ins like this turns lost fights into huge captures.'
                  };
                }
                return {
                  ok: false,
                  message: 'Play right back into G5 to capture all 5 White stones!'
                };
              }
            }
          ]
        }
      ]
    },

    {
      id: 'net',
      number: 9,
      title: 'Tactics: The Net (Geta)',
      subtitle: 'Trapping stones loosely without even touching them',
      duration: '~3 min',
      takeaway:
        'A Net (Geta) surrounds an enemy stone diagonally from a step away. Even when direct Atari fails, a loose Net blocks every escape route at once.',
      steps: [
        {
          title: 'Cast a Center Net (Geta)',
          size: 9,
          setup: {
            black: ['D5', 'E6', 'D4', 'F6'],
            white: ['E5'],
            turn: BLACK
          },
          body:
            'White\'s stone at E5 has 2 liberties (E4 and F5). Try reading both direct Ataris: if you play F5, White runs out at E4; if you play E4, White runs out at F5! Instead, cast a loose Net diagonally across from E5.',
          goal: 'Play the loose Net at F4 without touching E5, then seal whichever side White tries to escape through!',
          turns: [
            {
              hintCoords: ['F4'],
              autoReply: 'E4',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'F4') {
                  return {
                    ok: true,
                    message: 'Beautiful Net! White tries to break out downward at E4 — seal the bottom escape at E3!'
                  };
                }
                if (coord === 'E4' || coord === 'F5') {
                  return {
                    ok: false,
                    message: 'Direct Atari at ' + coord + ' lets White run out the other side into open space! Instead, step back diagonally to F4 to cover BOTH exits.'
                  };
                }
                return {
                  ok: false,
                  message: 'Look diagonally across from White E5 — playing F4 completes a loose diamond net around it!'
                };
              }
            },
            {
              hintCoords: ['E3'],
              autoReply: 'F5',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'E3') {
                  return {
                    ok: true,
                    message: 'Blocked! White desperately tried the other exit at F5, leaving the whole group with 1 liberty at G5!'
                  };
                }
                return {
                  ok: false,
                  message: 'Block White\'s downward escape directly below E4 by playing E3!'
                };
              }
            },
            {
              hintCoords: ['G5'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'G5' && playRes.captured.length === 3) {
                  return {
                    ok: true,
                    message: 'Caught in the Net! Not touching the enemy stone on Move 1 was the secret to trapping all 3 stones.'
                  };
                }
                return {
                  ok: false,
                  message: 'Finish the capture by taking White\'s last liberty at G5!'
                };
              }
            }
          ]
        },
        {
          title: 'Trap an Invader on the Side',
          size: 9,
          setup: {
            black: ['C6', 'D5', 'B6', 'D4'],
            white: ['C5'],
            turn: BLACK
          },
          body:
            'White invaded your left side at C5. Direct Atari at B5 or C4 lets White slip away along the 2nd or 3rd line. Use the Net technique to catch C5 cleanly!',
          goal: 'Cast the loose Net diagonally across from C5, then block both escape attempts to capture.',
          turns: [
            {
              hintCoords: ['B4'],
              autoReply: 'C4',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'B4') {
                  return {
                    ok: true,
                    message: 'Spot on! White tries to squeeze out downward at C4 — block directly below at C3!'
                  };
                }
                if (coord === 'B5' || coord === 'C4') {
                  return {
                    ok: false,
                    message: 'Direct Atari at ' + coord + ' lets White escape out the opposite side! Cast a loose diagonal Net at B4 instead.'
                  };
                }
                return {
                  ok: false,
                  message: 'Find the diagonal point across from White C5 that closes the box — that\'s B4!'
                };
              }
            },
            {
              hintCoords: ['C3'],
              autoReply: 'B5',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'C3') {
                  return {
                    ok: true,
                    message: 'Sealed! White tried B5 toward the edge, putting all 3 stones in Atari at A5.'
                  };
                }
                return {
                  ok: false,
                  message: 'Stop White from running down the 3rd line by blocking at C3!'
                };
              }
            },
            {
              hintCoords: ['A5'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'A5' && playRes.captured.length === 3) {
                  return {
                    ok: true,
                    message: 'Invader captured! Nets are often even better than Ladders because no distant ladder breaker can ruin them.'
                  };
                }
                return {
                  ok: false,
                  message: 'Take White\'s last liberty on the edge at A5 to capture all 3 stones!'
                };
              }
            }
          ]
        }
      ]
    },

    {
      id: 'double-atari',
      number: 10,
      title: 'Tactics: Double Atari & Squeeze',
      subtitle: 'Threatening two groups at once & exploiting crowded liberties',
      duration: '~3 min',
      takeaway:
        'A Double Atari forces the opponent to lose one of two groups. And when an enemy group is choked by Shortage of Liberties (Damezumari), connecting can become illegal suicide!',
      steps: [
        {
          title: 'Fork Two Stones (Double Atari)',
          size: 9,
          setup: {
            black: ['D6', 'C5', 'E7'],
            white: ['D5', 'E6'],
            turn: BLACK
          },
          body:
            'White\'s two stones (D5 and E6) are diagonal — NOT connected! Each has only 2 liberties, and they SHARE one vital liberty at E5. If you play D4 or F6, White connects at E5 and escapes.',
          goal: 'Play the Double Atari at E5 to attack both White stones at once, then capture whichever one White cannot save!',
          turns: [
            {
              hintCoords: ['E5'],
              autoReply: 'F6',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'E5') {
                  return {
                    ok: true,
                    message: 'Double Atari! White saved E6 by extending to F6, leaving D5 helpless in Atari at D4 — capture it!'
                  };
                }
                if (coord === 'D4' || coord === 'F6') {
                  return {
                    ok: false,
                    message: 'Attacking just one stone lets White connect cleanly at E5! Wedge between both stones at E5 for a Double Atari.'
                  };
                }
                return {
                  ok: false,
                  message: 'Find the single intersection touching BOTH White D5 and White E6 — that\'s E5!'
                };
              }
            },
            {
              hintCoords: ['D4'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'D4' && playRes.captured.length === 1) {
                  return {
                    ok: true,
                    message: 'Captured! Double Atari is one of the most decisive forks in Go — always watch for shared liberties between diagonal stones.'
                  };
                }
                return {
                  ok: false,
                  message: 'White\'s stone at D5 is in Atari with only 1 liberty left at D4 — capture it!'
                };
              }
            }
          ]
        },
        {
          title: 'Shortage of Liberties (Damezumari)',
          size: 9,
          setup: {
            black: ['C7', 'D7', 'E7', 'B6', 'B5', 'C4', 'D4', 'D5', 'F6', 'F5', 'F4'],
            white: ['C6', 'D6', 'E6', 'E5', 'D3', 'E3', 'F3'],
            turn: BLACK
          },
          body:
            'White\'s 4 stones (C6–D6–E6–E5) have 2 liberties: C5 and E4. White\'s wall below (D3–E3–F3) wants to rescue them through E4! Notice that if you cut at E4, White CANNOT even play C5 because C5 would have 0 liberties (suicide)!',
          goal: 'Cut off the rescue at E4 to choke White\'s liberties, then capture the helpless 4-stone group at C5!',
          turns: [
            {
              hintCoords: ['E4'],
              autoReply: 'G3',
              validate: function (boardBefore, idx) {
                const coord = boardBefore.toCoord(idx);
                if (coord === 'E4') {
                  return {
                    ok: true,
                    message: 'Choked! White cannot legally play C5 (it\'s suicide!) and had to play elsewhere (G3). Now capture all 4 stones at C5!'
                  };
                }
                if (coord === 'C5') {
                  return {
                    ok: false,
                    message: 'If you play C5 first, White connects at E4 down to E3 and escapes! Cut at E4 first so C5 becomes illegal suicide for White.'
                  };
                }
                return {
                  ok: false,
                  message: 'Cut White off from E3 by playing at E4 — then White will have no legal way to extend at C5!'
                };
              }
            },
            {
              hintCoords: ['C5'],
              validate: function (boardBefore, idx, boardAfter, playRes) {
                if (boardBefore.toCoord(idx) === 'C5' && playRes.captured.length === 4) {
                  return {
                    ok: true,
                    message: 'Masterful! You used Shortage of Liberties (Damezumari) to leave White completely unable to defend.'
                  };
                }
                return {
                  ok: false,
                  message: 'Finish the capture by taking White\'s last liberty at C5!'
                };
              }
            }
          ]
        }
      ]
    }
  ];

  GoDojo.Lessons = LESSONS;
})();
