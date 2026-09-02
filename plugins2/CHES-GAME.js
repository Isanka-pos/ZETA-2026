const { cmd } = require('../command');
const config = require('../config');

function getChessHTML() {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Chess Game</title>
    <style>
        * { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; background: #0a0c12; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; touch-action: none; overflow: hidden; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
        .wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
        .card { background: linear-gradient(180deg, rgba(15,18,26,0.97), rgba(10,12,18,0.97)); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 2px solid #f59e0b; border-radius: 20px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.75), inset 0 0 40px rgba(245,158,11,0.06); padding: 14px; position: relative; }
        .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .title { font-size: 10px; letter-spacing: 1.5px; color: #f59e0b; font-weight: 800; text-transform: uppercase; display: flex; align-items: center; gap: 6px; }
        .title .dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; box-shadow: 0 0 8px #10b981; animation: pulse 1.4s infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        .score-badge { font-size: 16px; font-weight: 900; color: #f59e0b; text-shadow: 0 0 12px rgba(245,158,11,0.5); font-variant-numeric: tabular-nums; }
        .best-badge { font-size: 10px; color: #94a3b8; font-variant-numeric: tabular-nums; }
        .difficulty-row { display: flex; gap: 8px; margin-bottom: 10px; }
        .diff-btn { flex: 1; padding: 8px 0; border: 2px solid #1e293b; border-radius: 10px; background: transparent; color: #94a3b8; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; cursor: pointer; transition: all 0.2s; }
        .diff-btn.active { border-color: #f59e0b; color: #f59e0b; background: rgba(245,158,11,0.1); box-shadow: 0 0 20px rgba(245,158,11,0.1); }
        .diff-btn:active { transform: scale(0.95); }
        .turn-indicator { text-align: center; font-size: 12px; font-weight: 700; color: #94a3b8; margin-bottom: 8px; letter-spacing: 1px; }
        .turn-indicator span { color: #10b981; text-transform: uppercase; }
        #game-container { position: relative; width: 100%; max-width: 400px; margin: 0 auto; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; box-shadow: inset 0 0 30px rgba(0,0,0,0.6); }
        canvas { width: 100%; height: auto; display: block; aspect-ratio: 1/1; background: #1a2332; touch-action: none; }
        .controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
        .btn { padding: 14px; font-size: 14px; font-weight: 800; border: none; border-radius: 12px; cursor: pointer; color: #fff; text-align: center; letter-spacing: 0.5px; position: relative; overflow: hidden; }
        .btn-undo { background: linear-gradient(135deg, #8b5cf6, #7c3aed); box-shadow: 0 4px 16px rgba(139,92,246,0.45); }
        .btn-new { background: linear-gradient(135deg, #10b981, #059669); box-shadow: 0 4px 16px rgba(16,185,129,0.45); }
        .btn:active { transform: scale(0.95); filter: brightness(0.9); }
        .game-status { text-align: center; font-size: 14px; font-weight: 700; color: #fbbf24; margin-top: 8px; padding: 6px; border-radius: 8px; background: rgba(251,191,36,0.1); border: 1px solid rgba(251,191,36,0.2); }
        .credit-bar { margin-top: 10px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; color: #94a3b8; text-transform: uppercase; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
        .credit-bar span { color: #f59e0b; text-shadow: 0 0 10px rgba(245,158,11,0.5); }
        .captured { display: flex; gap: 4px; flex-wrap: wrap; min-height: 24px; padding: 4px; background: rgba(0,0,0,0.3); border-radius: 8px; margin: 4px 0; font-size: 14px; }
        .captured-label { font-size: 8px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
    </style>
</head>
<body>
<div class="wrapper">
    <div class="card">
        <div class="header">
            <div>
                <div class="title"><span class="dot"></span>${config.BOT_NAME || 'ZETA'}</div>
                <h2 style="font-size: 17px; font-weight: 900; color: #fff; margin-top:2px;">Chess ♟️</h2>
            </div>
            <div style="text-align: right;">
                <div class="score-badge" id="statusBadge">VS AI</div>
                <div class="best-badge" id="moveCount">Moves: 0</div>
            </div>
        </div>
        <div class="difficulty-row">
            <button class="diff-btn active" data-diff="easy">EASY</button>
            <button class="diff-btn" data-diff="med">MED</button>
            <button class="diff-btn" data-diff="hard">HARD</button>
        </div>
        <div class="turn-indicator" id="turnIndicator">Your move <span>(White)</span></div>
        <div id="game-container">
            <canvas id="c"></canvas>
        </div>
        <div class="captured" id="capturedWhite"><span class="captured-label">⚪ White captured:</span></div>
        <div class="captured" id="capturedBlack"><span class="captured-label">⚫ Black captured:</span></div>
        <div class="controls">
            <button class="btn btn-undo" id="undoBtn">↩️ UNDO</button>
            <button class="btn btn-new" id="newBtn">🔄 NEW GAME</button>
        </div>
        <div class="game-status" id="gameStatus">White's turn to move</div>
        <div class="credit-bar">Engineered by <span>${config.BOT_NAME || 'ZETA'}</span> ⚡</div>
    </div>
</div>
<script>
(function() {
    // ─── Chess Logic ───────────────────────────────────────────────
    var cvs = document.getElementById('c');
    var ctx = cvs.getContext('2d');
    var turnIndicator = document.getElementById('turnIndicator');
    var gameStatus = document.getElementById('gameStatus');
    var moveCountEl = document.getElementById('moveCount');
    var capturedWhiteEl = document.getElementById('capturedWhite');
    var capturedBlackEl = document.getElementById('capturedBlack');

    var SIZE = 8;
    var board = [];
    var turn = 'w'; // 'w' or 'b'
    var selected = null;
    var validMoves = [];
    var moveHistory = [];
    var moveCount = 0;
    var gameOver = false;
    var difficulty = 'med';
    var capturedWhite = [];
    var capturedBlack = [];
    var aiThinking = false;

    // Piece values for AI
    var PIECE_VALUES = {
        'p': 1, 'n': 3, 'b': 3, 'r': 5, 'q': 9, 'k': 100
    };

    function initBoard() {
        var layout = [
            ['r','n','b','q','k','b','n','r'],
            ['p','p','p','p','p','p','p','p'],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['','','','','','','',''],
            ['P','P','P','P','P','P','P','P'],
            ['R','N','B','Q','K','B','N','R']
        ];
        board = layout;
        turn = 'w';
        selected = null;
        validMoves = [];
        moveHistory = [];
        moveCount = 0;
        gameOver = false;
        capturedWhite = [];
        capturedBlack = [];
        aiThinking = false;
        updateUI();
    }

    function getPieceColor(piece) {
        if (!piece) return null;
        return piece === piece.toUpperCase() ? 'w' : 'b';
    }

    function isWhite(piece) { return piece && piece === piece.toUpperCase(); }
    function isBlack(piece) { return piece && piece === piece.toLowerCase(); }

    function cloneBoard(b) { return b.map(row => [...row]); }

    function findKing(b, color) {
        var king = color === 'w' ? 'K' : 'k';
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                if (b[r][c] === king) return {r: r, c: c};
            }
        }
        return null;
    }

    function inBounds(r, c) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }

    function getLegalMoves(b, r, c, checkKing) {
        var piece = b[r][c];
        if (!piece) return [];
        var color = getPieceColor(piece);
        var moves = [];
        var enemy = color === 'w' ? 'b' : 'w';

        var type = piece.toLowerCase();

        // Pawn
        if (type === 'p') {
            var dir = color === 'w' ? -1 : 1;
            var startRow = color === 'w' ? 6 : 1;
            // Forward
            if (inBounds(r + dir, c) && !b[r + dir][c]) {
                moves.push({r: r + dir, c: c});
                if (r === startRow && !b[r + 2*dir][c]) {
                    moves.push({r: r + 2*dir, c: c});
                }
            }
            // Capture
            for (var dc of [-1, 1]) {
                if (inBounds(r + dir, c + dc) && b[r + dir][c + dc] && getPieceColor(b[r + dir][c + dc]) === enemy) {
                    moves.push({r: r + dir, c: c + dc});
                }
            }
        }
        // Knight
        else if (type === 'n') {
            var knightMoves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
            for (var km of knightMoves) {
                var nr = r + km[0], nc = c + km[1];
                if (inBounds(nr, nc) && (!b[nr][nc] || getPieceColor(b[nr][nc]) === enemy)) {
                    moves.push({r: nr, c: nc});
                }
            }
        }
        // Bishop
        else if (type === 'b') {
            for (var d of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
                for (var i = 1; i < SIZE; i++) {
                    var nr = r + d[0]*i, nc = c + d[1]*i;
                    if (!inBounds(nr, nc)) break;
                    if (!b[nr][nc]) moves.push({r: nr, c: nc});
                    else {
                        if (getPieceColor(b[nr][nc]) === enemy) moves.push({r: nr, c: nc});
                        break;
                    }
                }
            }
        }
        // Rook
        else if (type === 'r') {
            for (var d of [[-1,0],[1,0],[0,-1],[0,1]]) {
                for (var i = 1; i < SIZE; i++) {
                    var nr = r + d[0]*i, nc = c + d[1]*i;
                    if (!inBounds(nr, nc)) break;
                    if (!b[nr][nc]) moves.push({r: nr, c: nc});
                    else {
                        if (getPieceColor(b[nr][nc]) === enemy) moves.push({r: nr, c: nc});
                        break;
                    }
                }
            }
        }
        // Queen
        else if (type === 'q') {
            for (var d of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
                for (var i = 1; i < SIZE; i++) {
                    var nr = r + d[0]*i, nc = c + d[1]*i;
                    if (!inBounds(nr, nc)) break;
                    if (!b[nr][nc]) moves.push({r: nr, c: nc});
                    else {
                        if (getPieceColor(b[nr][nc]) === enemy) moves.push({r: nr, c: nc});
                        break;
                    }
                }
            }
        }
        // King
        else if (type === 'k') {
            for (var d of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
                var nr = r + d[0], nc = c + d[1];
                if (inBounds(nr, nc) && (!b[nr][nc] || getPieceColor(b[nr][nc]) === enemy)) {
                    moves.push({r: nr, c: nc});
                }
            }
        }

        // Filter moves that leave king in check
        if (checkKing !== false) {
            var filtered = [];
            for (var m of moves) {
                var testBoard = cloneBoard(b);
                testBoard[m.r][m.c] = testBoard[r][c];
                testBoard[r][c] = '';
                if (!isInCheck(testBoard, color)) {
                    filtered.push(m);
                }
            }
            return filtered;
        }
        return moves;
    }

    function isInCheck(b, color) {
        var king = findKing(b, color);
        if (!king) return true;
        var enemy = color === 'w' ? 'b' : 'w';
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                var piece = b[r][c];
                if (piece && getPieceColor(piece) === enemy) {
                    var attacks = getLegalMoves(b, r, c, false);
                    for (var a of attacks) {
                        if (a.r === king.r && a.c === king.c) return true;
                    }
                }
            }
        }
        return false;
    }

    function getAllMoves(b, color) {
        var moves = [];
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                var piece = b[r][c];
                if (piece && getPieceColor(piece) === color) {
                    var legal = getLegalMoves(b, r, c);
                    for (var m of legal) {
                        moves.push({fromR: r, fromC: c, toR: m.r, toC: m.c});
                    }
                }
            }
        }
        return moves;
    }

    function makeMove(b, fromR, fromC, toR, toC) {
        var captured = b[toR][toC];
        b[toR][toC] = b[fromR][fromC];
        b[fromR][fromC] = '';
        return captured;
    }

    function undoMove(b, fromR, fromC, toR, toC, captured) {
        b[fromR][fromC] = b[toR][toC];
        b[toR][toC] = captured;
    }

    function evaluateBoard(b) {
        var score = 0;
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                var piece = b[r][c];
                if (!piece) continue;
                var val = PIECE_VALUES[piece.toLowerCase()] || 0;
                if (isWhite(piece)) score += val;
                else score -= val;
            }
        }
        return score;
    }

    // AI with minimax
    function minimax(b, depth, alpha, beta, isMaximizing, color) {
        if (depth === 0) return { score: evaluateBoard(b) };

        var moves = getAllMoves(b, color);
        if (moves.length === 0) {
            if (isInCheck(b, color)) return { score: isMaximizing ? -9999 + (10-depth) : 9999 - (10-depth) };
            return { score: 0 };
        }

        var bestMove = moves[0];
        if (isMaximizing) {
            var maxEval = -Infinity;
            for (var m of moves) {
                var testBoard = cloneBoard(b);
                var captured = makeMove(testBoard, m.fromR, m.fromC, m.toR, m.toC);
                var result = minimax(testBoard, depth-1, alpha, beta, false, color === 'w' ? 'b' : 'w');
                undoMove(testBoard, m.fromR, m.fromC, m.toR, m.toC, captured);
                if (result.score > maxEval) {
                    maxEval = result.score;
                    bestMove = m;
                }
                alpha = Math.max(alpha, maxEval);
                if (beta <= alpha) break;
            }
            return { score: maxEval, move: bestMove };
        } else {
            var minEval = Infinity;
            for (var m of moves) {
                var testBoard = cloneBoard(b);
                var captured = makeMove(testBoard, m.fromR, m.fromC, m.toR, m.toC);
                var result = minimax(testBoard, depth-1, alpha, beta, true, color === 'w' ? 'b' : 'w');
                undoMove(testBoard, m.fromR, m.fromC, m.toR, m.toC, captured);
                if (result.score < minEval) {
                    minEval = result.score;
                    bestMove = m;
                }
                beta = Math.min(beta, minEval);
                if (beta <= alpha) break;
            }
            return { score: minEval, move: bestMove };
        }
    }

    function getAIMove() {
        var depth = 2;
        if (difficulty === 'easy') depth = 1;
        else if (difficulty === 'med') depth = 2;
        else depth = 3;

        var result = minimax(board, depth, -Infinity, Infinity, false, 'b');
        return result.move;
    }

    // ─── Rendering ──────────────────────────────────────────────────
    function getCanvasSize() {
        var rect = cvs.getBoundingClientRect();
        return rect.width;
    }

    function drawBoard() {
        var size = getCanvasSize();
        cvs.width = size;
        cvs.height = size;
        var cellSize = size / SIZE;

        var colors = ['#f0d9b5', '#b58863'];
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                ctx.fillStyle = colors[(r + c) % 2];
                ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
            }
        }

        // Highlight selected
        if (selected) {
            ctx.fillStyle = 'rgba(255, 255, 0, 0.4)';
            ctx.fillRect(selected.c * cellSize, selected.r * cellSize, cellSize, cellSize);
        }

        // Highlight valid moves
        for (var m of validMoves) {
            ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
            ctx.beginPath();
            ctx.arc(m.c * cellSize + cellSize/2, m.r * cellSize + cellSize/2, cellSize/4, 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw pieces
        var pieceUnicode = {
            'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
            'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
        };
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var r = 0; r < SIZE; r++) {
            for (var c = 0; c < SIZE; c++) {
                var piece = board[r][c];
                if (!piece) continue;
                var color = getPieceColor(piece);
                ctx.fillStyle = color === 'w' ? '#fff' : '#000';
                ctx.shadowColor = 'rgba(0,0,0,0.5)';
                ctx.shadowBlur = 5;
                ctx.font = (cellSize * 0.8) + 'px serif';
                ctx.fillText(pieceUnicode[piece] || piece, c * cellSize + cellSize/2, r * cellSize + cellSize/2 + 2);
                ctx.shadowBlur = 0;
                ctx.strokeStyle = color === 'w' ? '#aaa' : '#333';
                ctx.lineWidth = 1;
                ctx.strokeText(pieceUnicode[piece] || piece, c * cellSize + cellSize/2, r * cellSize + cellSize/2 + 2);
            }
        }
    }

    // ─── Game Logic ────────────────────────────────────────────────
    function makePlayerMove(fromR, fromC, toR, toC) {
        var captured = makeMove(board, fromR, fromC, toR, toC);
        moveHistory.push({ fromR: fromR, fromC: fromC, toR: toR, toC: toC, captured: captured, piece: board[toR][toC] });
        moveCount++;
        moveCountEl.textContent = 'Moves: ' + moveCount;

        if (captured) {
            if (isWhite(captured)) capturedWhite.push(captured);
            else capturedBlack.push(captured);
            updateCaptured();
        }

        turn = 'b';
        selected = null;
        validMoves = [];
        updateUI();

        // Check win/lose
        var checkGameEnd = function() {
            var moves = getAllMoves(board, turn);
            if (moves.length === 0) {
                gameOver = true;
                if (isInCheck(board, turn)) {
                    gameStatus.textContent = '🏆 Checkmate! ' + (turn === 'w' ? 'Black' : 'White') + ' wins!';
                } else {
                    gameStatus.textContent = '🤝 Stalemate! Draw!';
                }
                turnIndicator.textContent = 'Game Over';
                drawBoard();
                return true;
            }
            return false;
        };

        if (checkGameEnd()) return;

        // AI turn
        aiThinking = true;
        turnIndicator.textContent = 'AI thinking 🤔';
        gameStatus.textContent = 'AI is thinking...';
        drawBoard();

        setTimeout(function() {
            var aiMove = getAIMove();
            if (aiMove) {
                var captured2 = makeMove(board, aiMove.fromR, aiMove.fromC, aiMove.toR, aiMove.toC);
                moveHistory.push({ fromR: aiMove.fromR, fromC: aiMove.fromC, toR: aiMove.toR, toC: aiMove.toC, captured: captured2, piece: board[aiMove.toR][aiMove.toC] });
                moveCount++;
                moveCountEl.textContent = 'Moves: ' + moveCount;

                if (captured2) {
                    if (isWhite(captured2)) capturedWhite.push(captured2);
                    else capturedBlack.push(captured2);
                    updateCaptured();
                }

                turn = 'w';
                aiThinking = false;

                var moves2 = getAllMoves(board, turn);
                if (moves2.length === 0) {
                    gameOver = true;
                    if (isInCheck(board, turn)) {
                        gameStatus.textContent = '🏆 Checkmate! ' + (turn === 'w' ? 'Black' : 'White') + ' wins!';
                    } else {
                        gameStatus.textContent = '🤝 Stalemate! Draw!';
                    }
                    turnIndicator.textContent = 'Game Over';
                } else {
                    gameStatus.textContent = "Your turn (White)";
                    turnIndicator.innerHTML = 'Your move <span>(White)</span>';
                }
                updateUI();
            } else {
                aiThinking = false;
                turn = 'w';
                gameStatus.textContent = "Your turn (White)";
                turnIndicator.innerHTML = 'Your move <span>(White)</span>';
                updateUI();
            }
        }, 300);
    }

    function handleCanvasClick(e) {
        if (aiThinking || gameOver) return;
        var rect = cvs.getBoundingClientRect();
        var clientX = e.clientX || (e.touches && e.touches[0].clientX);
        var clientY = e.clientY || (e.touches && e.touches[0].clientY);
        var x = (clientX - rect.left) * (cvs.width / rect.width);
        var y = (clientY - rect.top) * (cvs.height / rect.height);
        var cellSize = cvs.width / SIZE;
        var r = Math.floor(y / cellSize);
        var c = Math.floor(x / cellSize);
        if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;

        var piece = board[r][c];

        // If something is selected
        if (selected) {
            // Check if clicking on a valid move
            for (var m of validMoves) {
                if (m.r === r && m.c === c) {
                    makePlayerMove(selected.r, selected.c, r, c);
                    return;
                }
            }
            // Click on own piece to reselect
            if (piece && getPieceColor(piece) === 'w') {
                selected = {r: r, c: c};
                validMoves = getLegalMoves(board, r, c);
                updateUI();
                return;
            }
            selected = null;
            validMoves = [];
            updateUI();
            return;
        }

        // Select a piece
        if (piece && getPieceColor(piece) === 'w') {
            var moves = getLegalMoves(board, r, c);
            if (moves.length > 0) {
                selected = {r: r, c: c};
                validMoves = moves;
                updateUI();
            }
        }
    }

    function undoMove() {
        if (aiThinking || gameOver) return;
        if (moveHistory.length === 0) return;
        // Undo AI move + player move
        for (var i = 0; i < 2 && moveHistory.length > 0; i++) {
            var last = moveHistory.pop();
            board[last.fromR][last.fromC] = last.piece;
            board[last.toR][last.toC] = last.captured || '';
            moveCount--;
            if (last.captured) {
                if (isWhite(last.captured)) capturedWhite.pop();
                else capturedBlack.pop();
                updateCaptured();
            }
        }
        turn = 'w';
        selected = null;
        validMoves = [];
        gameOver = false;
        moveCountEl.textContent = 'Moves: ' + moveCount;
        gameStatus.textContent = "Your turn (White)";
        turnIndicator.innerHTML = 'Your move <span>(White)</span>';
        updateUI();
    }

    function newGame() {
        if (aiThinking) return;
        initBoard();
        gameOver = false;
        gameStatus.textContent = "Your turn (White)";
        turnIndicator.innerHTML = 'Your move <span>(White)</span>';
        moveCountEl.textContent = 'Moves: 0';
        capturedWhite = [];
        capturedBlack = [];
        updateCaptured();
        updateUI();
    }

    function updateUI() {
        drawBoard();
        // Update status on canvas click is done separately
    }

    function updateCaptured() {
        capturedWhiteEl.innerHTML = '<span class="captured-label">⚪ White captured:</span> ' + capturedWhite.map(p => '♟♞♝♜♛♚'['pnbrqk'.indexOf(p.toLowerCase())] || p).join(' ');
        capturedBlackEl.innerHTML = '<span class="captured-label">⚫ Black captured:</span> ' + capturedBlack.map(p => '♟♞♝♜♛♚'['pnbrqk'.indexOf(p.toLowerCase())] || p).join(' ');
    }

    // ─── Event Listeners ──────────────────────────────────────────
    cvs.addEventListener('pointerdown', handleCanvasClick);
    cvs.addEventListener('touchstart', function(e) { e.preventDefault(); handleCanvasClick(e); });

    document.getElementById('undoBtn').addEventListener('pointerdown', function(e) { e.preventDefault(); undoMove(); });
    document.getElementById('newBtn').addEventListener('pointerdown', function(e) { e.preventDefault(); newGame(); });

    // Difficulty buttons
    var diffBtns = document.querySelectorAll('.diff-btn');
    diffBtns.forEach(function(btn) {
        btn.addEventListener('pointerdown', function(e) {
            e.preventDefault();
            diffBtns.forEach(function(b) { b.classList.remove('active'); });
            this.classList.add('active');
            difficulty = this.getAttribute('data-diff');
            newGame();
        });
    });

    // ─── Start ────────────────────────────────────────────────────
    initBoard();
    gameStatus.textContent = "Your turn (White)";
    turnIndicator.innerHTML = 'Your move <span>(White)</span>';
    updateUI();

    // Handle resize
    window.addEventListener('resize', function() { drawBoard(); });
    setTimeout(function() { drawBoard(); }, 100);

})();
</script>
</body>
</html>`;
}

cmd({
    pattern: "ches",
    alias: ["", ""],
    desc: "♟️ Play Chess against AI with EASY/MED/HARD difficulty!",
    category: "game",
    react: "♟️",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const botName = config.BOT_NAME || 'ZETA';
        const richMessage = {
            messageType: 1,
            submessages: [
                { 
                    messageType: 2, 
                    messageText: `♟️ *Chess Game*\n> Play against AI with 3 difficulty levels!` 
                }
            ],
            unifiedResponse: {
                data: Buffer.from(JSON.stringify({
                    "sections": [{
                        "view_model": {
                            "primitive": {
                                "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                "payload": getChessHTML(),
                                "trusted_sources": ["thenuxofc.store", "nixel.dev", "zetabot.xyz"]
                            },
                            "__typename": "GenAISingleLayoutViewModel"
                        }
                    }]
                })).toString('base64')
            }
        };

        const message = {
            messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2,
                botMetadata: {
                    messageDisclaimerText: "",
                    botResponseId: "b2e40280-433c-45d8-9c1a-270bec558860",
                    verificationMetadata: {
                        proofs: [{
                            version: 1,
                            useCase: 1,
                            signature: "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LVZlcmlmaWNhdGlvblNpZ25hdHVyZS5NZXRhZGF0YeN55YRyad2+ZA==",
                            certificateChain: [
                                "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGEOvtJr968bbpKdZreOTwkk9aPN++XPE60RfuzNLkXXc7LE8BOkJOWRpo2oNXaRJ3uCNJ43HY3A+oetnvHSfcxWqmvvTSrBOI5V1NOD6RMsZ/st1XVPUx83AGps1l5jYBOYzqMNy6un2tToJ2Bt9bXRo29tWLZTu8m7TNY/hISwVpVc5tjSet5U7btPN+dMIx2UvykB1jcbWGsdklheeuz8RXSStNXzeaGvsf1lpZ/ugLE4b2BdmlRNKrY6zLE4qFtRYQoS7axOyQX+4QUyN2m9bfm7urQmn+QRSXJwMO7X5kAJJLbkVGJFt9Pm9VXPwQVrK2aaqiXlpusj+7DfDw00OULmYMmZDTqXM0nUVLxj13z0LhMQoQhhNG8utdUn4uKOFceliTZ/xiP+A54GnX9620641bqw3ctfh9NNXPsTEK8hAUD7FDqUhVntHmoEYYEHq8X1tHHZYP49/f2iezTiE8AUaoZo42/jIWQIKohOGNUib2hEqMkW8NsR8vPihvNuqPc0zKZcl6359YFQdjiiW8kCRD/rsDOr9v9eYLFZKYloFyzFqEgj+jcG/V47elOjShJ5CCPwatXwP6HIloVwtgygFsnOFmCg6Ojoivfoz8Nw1qxFwg5OU2cq/1WbWNELKnaFg4eUWCAIJ/3ZIJsEPkgemZxGhE+hdiNn9dkQYBJs1kx2BxdIkJmQ9vJSKkrMz6lTxZM3IJ9mhmKS6zYdU1ppeAao0/ayte997DQParb/AHLN79g0iW1ad0z8ir5jAl0q3a+UZPTSa4YiSqC2PZ/gfxG5wvL2mKmeKowG0RXjmEp5iNxrni+T/HRLZOoH7y0DQ24nMCPg",
                                "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGHsL0Ccm0ELINFZ2IaBhKaeWnVuh0o6nZLCioCn9xpSADzwIS5VCWO+1eVXT2atJOyf7FYlpB0/JA3Us+aQtekuIkHu/zBXijORZ4ClF4+sF3cSTNg6gY/+6iwLK/zs3bMg+GeJrcI65vXfs95Shxlb2Rd5GRT2/2yBmR6Zkf5QwMJuptUHWtM26WY7/xlkEKGFYDZVqOSylusiOzSALa815zC6dCiHoJNLBEKMlaZZQOk57/+OYoU5zzTaEgLhyvNFHSyAlyLQ3SGFtVHAaJZHSmmSPyJowCOB+92Gkk6SWVMsk6FbU8QJWFtlhzV/W/gZ7WzUlS/AKgN0th9/cq20ToFkW7X9c+rtYavufmuieqFhXgaMD8AGsoN9QC/HzNC9D1nydPfFYEUr9BHVy2nF5gM58Y59r2rT8p5LPARIkUp8g+5DLhyW0tdZFZ1305o4AHCayZnp5rjcU2Xi/c1Qf/djBGakmijlMs4aMzKJYD0c4Q8jdI7sNyd876K2wRD+L6KeD2QB3PtCS4P7BWAl5gh5CJ6ZBrwcaKXZqcSjEwm52MqVCgYZdapAaNYUy/QndttjLOG0wxxwuX1hIhMjPnIKZR1kwnqD5EqlHpilrnojRZvjVGN4zEKmilS8rNstt4HHs/D849W+Q6LRVWiWMs0cT2IugrX+Skxd8En7Gq52UEmuVBrSTpN+UpIu20NsVb9lsvuYh3XO441606tOEY2eKcZJdTtqrOTNqbbTk0zVn1yhbOCvmfctBNDhTwaC5QMi0P9wjU5XI9SBtkdQLizc5oqpoiHeqgb8+aJHVLcbgIJ/KLZKtRWFDfzRNM02Csx4etUUapVd2NA/L0oMs/O5T9sVj9FBJ7q99GWr3PVmxJb36mHZLXC4k1gGN9swE0LtzYsUdT5tUo9ri/hS3W/SM+F1p4Kh4QIgRcG3ciIHGN44bnDh3HDCz0fDnzKYw0bclMxZPctEyJ5gEOPF6OAkjD9dEaRGq/tEPf1k9Aub+v2dEjnfrYWAm4E5Zfhs2Xh0CT0k+SzhgKd0K/46ChJ20G5+blwpIvahvTVS68+aVIX6CwXs4tcVx6FnmVsMOOkIasfaqQLZYbNBkuLoZnQAq4j8yRekrQ=="
                            ]
                        }]
                    }
                }
            },
            botForwardedMessage: {
                message: {
                    richResponseMessage: richMessage,
                    contextInfo: {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363395674230271@newsletter',
                            newsletterName: `${botName} CHESS`,
                            serverMessageId: 143
                        },
                        forwardedAiBotMessageInfo: { botJid: "867051314767696@bot" },
                        forwardOrigin: 4
                    }
                }
            }
        };

        await conn.relayMessage(from, message, {});
    } catch (err) {
        console.error("❌ Chess Game error:", err);
        reply("❌ Error loading chess game: " + err.message);
    }
});