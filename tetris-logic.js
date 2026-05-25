/**
 * Grok-ris Core Game Logic - Pure, testable, no DOM dependencies
 * All functions are deterministic where possible for smoke testing.
 */

const COLS = 10;
const ROWS = 20;
const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// Tetromino definitions: 4 rotation states each, 0 = empty, 1 = filled
// Using standard orientations
const SHAPES = {
  I: [
    [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
    [[0,1,0,0], [0,1,0,0], [0,1,0,0], [0,1,0,0]],
    [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
    [[0,1,0,0], [0,1,0,0], [0,1,0,0], [0,1,0,0]]
  ],
  O: [
    [[1,1], [1,1]],
    [[1,1], [1,1]],
    [[1,1], [1,1]],
    [[1,1], [1,1]]
  ],
  T: [
    [[0,1,0], [1,1,1], [0,0,0]],
    [[0,1,0], [0,1,1], [0,1,0]],
    [[0,0,0], [1,1,1], [0,1,0]],
    [[0,1,0], [1,1,0], [0,1,0]]
  ],
  S: [
    [[0,1,1], [1,1,0], [0,0,0]],
    [[0,1,0], [0,1,1], [0,0,1]],
    [[0,0,0], [0,1,1], [1,1,0]],
    [[1,0,0], [1,1,0], [0,1,0]]
  ],
  Z: [
    [[1,1,0], [0,1,1], [0,0,0]],
    [[0,0,1], [0,1,1], [0,1,0]],
    [[0,0,0], [1,1,0], [0,1,1]],
    [[0,1,0], [1,1,0], [1,0,0]]
  ],
  J: [
    [[1,0,0], [1,1,1], [0,0,0]],
    [[0,1,1], [0,1,0], [0,1,0]],
    [[0,0,0], [1,1,1], [0,0,1]],
    [[0,1,0], [0,1,0], [1,1,0]]
  ],
  L: [
    [[0,0,1], [1,1,1], [0,0,0]],
    [[0,1,0], [0,1,0], [0,1,1]],
    [[0,0,0], [1,1,1], [1,0,0]],
    [[1,1,0], [0,1,0], [0,1,0]]
  ]
};

// Colors for rendering (used by HTML too)
const COLORS = {
  I: '#00f0f0',
  O: '#f0f000',
  T: '#a000f0',
  S: '#00f000',
  Z: '#f00000',
  J: '#0000f0',
  L: '#f0a000',
  ghost: '#555555',
  bg: '#111111',
  grid: '#222222'
};

// Create empty board
function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

// 7-bag randomizer - guarantees no droughts
function createBag() {
  const bag = [...TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function getNextPiece(bag, queue) {
  if (queue.length === 0) {
    queue.push(...createBag());
  }
  return queue.shift();
}

// Create a player piece
function createPlayerPiece(type) {
  const firstRot = SHAPES[type][0];
  const matrix = firstRot.map(r => [...r]); // deep copy first rotation only
  return {
    type,
    matrix,
    x: Math.floor(COLS / 2) - Math.floor(matrix[0].length / 2),
    y: 0,
    rotation: 0
  };
}

// Rotate matrix 90 deg clockwise
function rotateMatrix(matrix) {
  const N = matrix.length;
  const M = matrix[0].length;
  const rotated = Array.from({ length: M }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < M; x++) {
      rotated[x][N - 1 - y] = matrix[y][x];
    }
  }
  return rotated;
}

// Get rotated matrix for a piece (does not mutate)
function getRotatedMatrix(piece, dir = 1) {
  let m = piece.matrix;
  const steps = ((dir % 4) + 4) % 4;
  for (let i = 0; i < steps; i++) {
    m = rotateMatrix(m);
  }
  return m;
}

// Check collision
function collides(board, piece, offsetX = 0, offsetY = 0, testMatrix = null) {
  const matrix = testMatrix || piece.matrix;
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (matrix[y][x] === 0) continue;
      const newX = piece.x + x + offsetX;
      const newY = piece.y + y + offsetY;
      if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
      if (newY < 0) continue; // allow spawn above
      if (board[newY] && board[newY][newX] !== 0) return true;
    }
  }
  return false;
}

// Try to rotate with simple wall kicks (basic, not full SRS but good enough)
function tryRotate(board, piece, dir) {
  const newMatrix = getRotatedMatrix(piece, dir);
  const kicks = [
    { x: 0, y: 0 },
    { x: -1, y: 0 }, { x: 1, y: 0 },
    { x: -2, y: 0 }, { x: 2, y: 0 },
    { x: 0, y: -1 },
    { x: -1, y: -1 }, { x: 1, y: -1 }
  ];
  for (const kick of kicks) {
    if (!collides(board, piece, kick.x, kick.y, newMatrix)) {
      return {
        success: true,
        matrix: newMatrix,
        x: piece.x + kick.x,
        y: piece.y + kick.y,
        rotation: (piece.rotation + dir + 4) % 4
      };
    }
  }
  return { success: false };
}

// Merge piece into board (returns new board)
function mergePiece(board, piece) {
  const newBoard = board.map(row => [...row]);
  const m = piece.matrix;
  for (let y = 0; y < m.length; y++) {
    for (let x = 0; x < m[y].length; x++) {
      if (m[y][x] !== 0) {
        const bx = piece.x + x;
        const by = piece.y + y;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
          newBoard[by][bx] = piece.type;
        }
      }
    }
  }
  return newBoard;
}

// Clear completed lines. Returns {newBoard, linesCleared}
function clearLines(board) {
  const newBoard = [];
  let cleared = 0;
  for (let y = 0; y < ROWS; y++) {
    if (board[y].every(cell => cell !== 0)) {
      cleared++;
    } else {
      newBoard.push([...board[y]]);
    }
  }
  while (newBoard.length < ROWS) {
    newBoard.unshift(Array(COLS).fill(0));
  }
  return { newBoard, linesCleared: cleared };
}

// Calculate score for lines cleared (classic formula)
function calculateScore(lines, level) {
  const points = [0, 40, 100, 300, 1200];
  return (points[lines] || 0) * level;
}

// Hard drop distance
function getHardDropY(board, piece) {
  let y = piece.y;
  while (!collides(board, piece, 0, y - piece.y + 1)) {
    y++;
  }
  return y;
}

// Check if game over (piece collides immediately on spawn)
function isGameOver(board, piece) {
  return collides(board, piece);
}

// Get ghost piece position
function getGhostPiece(board, piece) {
  const ghostY = getHardDropY(board, piece);
  return { ...piece, y: ghostY };
}

// Simple lock: piece is locked when it would collide moving down
function canMoveDown(board, piece) {
  return !collides(board, piece, 0, 1);
}

// Clone piece (for immutability in tests)
function clonePiece(p) {
  return {
    type: p.type,
    matrix: p.matrix.map(r => [...r]),
    x: p.x,
    y: p.y,
    rotation: p.rotation
  };
}

// === SMOKE TEST RUNNER ===

function runSmokeTests() {
  const assert = require('assert');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`✅ ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ ${name}`);
      console.error(`   ${e.message}`);
      failed++;
    }
  }

  console.log('\n=== GROK-RIS CORE LOGIC SMOKE TESTS ===\n');

  // 1. Bag tests
  test('Bag creates 7 unique pieces', () => {
    const bag = createBag();
    assert.strictEqual(bag.length, 7);
    const uniq = new Set(bag);
    assert.strictEqual(uniq.size, 7);
  });

  test('Bag randomizer fairness over 100 draws (no type > 20% more than avg)', () => {
    const counts = Object.fromEntries(TYPES.map(t => [t, 0]));
    let queue = [];
    for (let i = 0; i < 700; i++) { // 100 full bags
      if (queue.length === 0) queue = createBag();
      const p = queue.shift();
      counts[p]++;
    }
    const avg = 100;
    for (const t of TYPES) {
      const diff = Math.abs(counts[t] - avg);
      assert(diff <= 25, `${t} count ${counts[t]} deviates too much`);
    }
  });

  // 2. Piece creation + rotation
  test('All 7 pieces create with correct spawn x', () => {
    for (const type of TYPES) {
      const p = createPlayerPiece(type);
      assert(p.type === type);
      assert(p.rotation === 0);
      assert(p.y === 0);
      const expectedX = Math.floor(COLS / 2) - Math.floor(SHAPES[type][0][0].length / 2);
      assert(p.x === expectedX, `bad spawn x for ${type}`);
    }
  });

  test('O piece rotation is identical in all states', () => {
    const p = createPlayerPiece('O');
    const r1 = getRotatedMatrix(p, 1);
    const r2 = getRotatedMatrix(p, 2);
    const r3 = getRotatedMatrix(p, 3);
    const orig = SHAPES.O[0];
    assert.deepStrictEqual(r1, orig);
    assert.deepStrictEqual(r2, orig);
    assert.deepStrictEqual(r3, orig);
    // 4th rotate back
    const r4 = getRotatedMatrix(p, 4);
    assert.deepStrictEqual(r4, orig);
  });

  test('I piece 4 rotations cycle correctly', () => {
    const p = createPlayerPiece('I');
    const orig = JSON.stringify(p.matrix);
    let m = p.matrix;
    const blockCounts = [];
    for (let i = 0; i < 4; i++) {
      const flat = m.flat().filter(v => v === 1).length;
      blockCounts.push(flat);
      m = rotateMatrix(m);
    }
    assert.deepStrictEqual(blockCounts, [4,4,4,4]); // always 4 blocks
    // 4th rotate should match original (cycle)
    const back = rotateMatrix(rotateMatrix(rotateMatrix(rotateMatrix(p.matrix))));
    assert.deepStrictEqual(back, p.matrix);
  });

  test('T piece rotations produce 4 distinct orientations', () => {
    const p = createPlayerPiece('T');
    const rots = new Set();
    let m = p.matrix;
    for (let i = 0; i < 4; i++) {
      rots.add(JSON.stringify(m));
      m = rotateMatrix(m);
    }
    assert.strictEqual(rots.size, 4);
  });

  // 3. Collision
  test('Empty board: piece at spawn does not collide', () => {
    const board = createBoard();
    const p = createPlayerPiece('T');
    assert.strictEqual(collides(board, p), false);
  });

  test('Wall collisions work (left/right/floor)', () => {
    const board = createBoard();
    const p = createPlayerPiece('I');
    p.x = -1;
    assert(collides(board, p), 'should hit left wall');
    p.x = 8;
    assert(collides(board, p), 'I at x=8 should clip right');
    p.x = 3; p.y = 18;
    assert(collides(board, p, 0, 2), 'should hit floor');
  });

  test('Stack collision detects existing blocks', () => {
    const board = createBoard();
    board[19][4] = 'Z';
    const p = createPlayerPiece('T');
    p.x = 3; p.y = 17;
    assert(collides(board, p, 0, 1), 'T should collide with Z on stack');
  });

  // 4. Rotation kicks
  test('Basic kick: I horizontal near right wall can rotate', () => {
    const board = createBoard();
    const p = createPlayerPiece('I');
    p.matrix = SHAPES.I[0]; // flat
    p.x = 7; p.y = 5;
    const res = tryRotate(board, p, 1);
    assert(res.success, 'I should kick left to rotate');
    assert(res.x <= 7);
  });

  // 5. Merge and clear
  test('Merge places blocks correctly', () => {
    const board = createBoard();
    const p = createPlayerPiece('O');
    p.x = 4; p.y = 18;
    const merged = mergePiece(board, p);
    assert.strictEqual(merged[18][4], 'O');
    assert.strictEqual(merged[18][5], 'O');
    assert.strictEqual(merged[19][4], 'O');
    assert.strictEqual(merged[19][5], 'O');
  });

  test('clearLines removes full rows and adds empty on top', () => {
    const board = createBoard();
    // fill row 19 completely
    board[19] = Array(COLS).fill('T');
    board[18][0] = 'Z'; // partial
    const { newBoard, linesCleared } = clearLines(board);
    assert.strictEqual(linesCleared, 1);
    // After clearing bottom, the old row18 (with Z) shifts to bottom, new empty at top
    assert.strictEqual(newBoard[19][0], 'Z', 'partial row shifted to bottom');
    assert(newBoard[0].every(c => c === 0), 'new empty row added at top');
    assert.strictEqual(newBoard[18].every(c => c === 0), true, 'row above shifted row now empty');
  });

  test('clearLines handles tetris (4 lines)', () => {
    const board = createBoard();
    for (let i = 16; i < 20; i++) board[i] = Array(COLS).fill('I');
    const { linesCleared } = clearLines(board);
    assert.strictEqual(linesCleared, 4);
  });

  // 6. Scoring
  test('Scoring formula classic Nintendo', () => {
    assert.strictEqual(calculateScore(1, 1), 40);
    assert.strictEqual(calculateScore(2, 1), 100);
    assert.strictEqual(calculateScore(3, 1), 300);
    assert.strictEqual(calculateScore(4, 1), 1200);
    assert.strictEqual(calculateScore(4, 5), 6000);
  });

  // 7. Hard drop + ghost
  test('Hard drop lands on floor or stack', () => {
    const board = createBoard();
    const p = createPlayerPiece('T');
    p.x = 4; p.y = 0;
    const dropY = getHardDropY(board, p);
    assert.strictEqual(dropY, 18); // T height 2, 20-2=18
  });

  test('Ghost piece has same x/rot but lower y', () => {
    const board = createBoard();
    board[19][3] = 'Z'; // obstacle
    const p = createPlayerPiece('I');
    p.x = 3; p.y = 5;
    const ghost = getGhostPiece(board, p);
    assert(ghost.y < 19);
    assert(ghost.y > p.y);
    assert.strictEqual(ghost.x, p.x);
  });

  // 8. Game over
  test('Game over when spawn position blocked', () => {
    const board = createBoard();
    // fill top two rows (I spawns with blocks on row 1, O/T on row 0-1)
    for (let x = 0; x < COLS; x++) {
      board[0][x] = 'T';
      board[1][x] = 'T';
    }
    const p = createPlayerPiece('I');
    assert(isGameOver(board, p));
    // also for O which touches row 0 immediately
    const o = createPlayerPiece('O');
    assert(isGameOver(board, o));
  });

  // 9. Hold / queue integration smoke
  test('Queue and hold flow: get 14 pieces from two bags without repeat drought', () => {
    let queue = [];
    const seenInWindow = [];
    for (let i = 0; i < 14; i++) {
      if (queue.length === 0) queue.push(...createBag());
      seenInWindow.push(queue.shift());
    }
    // In any 14 consecutive with bag, should have exactly 2 of each
    const counts = {};
    seenInWindow.forEach(t => counts[t] = (counts[t] || 0) + 1);
    for (const t of TYPES) {
      assert.strictEqual(counts[t], 2, `expected 2 ${t} in first 14, got ${counts[t]}`);
    }
  });

  // 10. Stress: many random games don't crash
  test('Stress: 50 simulated short games complete without exceptions', () => {
    for (let g = 0; g < 50; g++) {
      let board = createBoard();
      let queue = [];
      let piece = createPlayerPiece(getNextPiece([], queue)); // will create bag
      let lines = 0;
      for (let step = 0; step < 200; step++) { // ~200 moves max per game
        // random actions
        const action = Math.floor(Math.random() * 6);
        if (action === 0 && !collides(board, piece, -1, 0)) piece.x--;
        if (action === 1 && !collides(board, piece, 1, 0)) piece.x++;
        if (action === 2) {
          const res = tryRotate(board, piece, 1);
          if (res.success) {
            piece.matrix = res.matrix; piece.x = res.x; piece.y = res.y; piece.rotation = res.rotation;
          }
        }
        if (!canMoveDown(board, piece)) {
          board = mergePiece(board, piece);
          const cleared = clearLines(board);
          board = cleared.newBoard;
          lines += cleared.linesCleared;
          piece = createPlayerPiece(getNextPiece([], queue));
          if (isGameOver(board, piece)) break;
        } else {
          piece.y++;
        }
      }
      assert(lines >= 0 && lines < 500);
    }
  });

  console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) {
    console.error('SMOKE TESTS FAILED');
    process.exit(1);
  }
  console.log('ALL SMOKE TESTS PASSED - Core logic is solid.\n');
  return { passed, failed };
}

// Run tests if executed directly
if (require.main === module) {
  runSmokeTests();
}

// Export for use in HTML or other tests
module.exports = {
  COLS, ROWS, TYPES, SHAPES, COLORS,
  createBoard, createBag, getNextPiece, createPlayerPiece,
  rotateMatrix, getRotatedMatrix, collides, tryRotate,
  mergePiece, clearLines, calculateScore,
  getHardDropY, isGameOver, getGhostPiece, canMoveDown,
  clonePiece, runSmokeTests
};
