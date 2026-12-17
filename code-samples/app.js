/**
 * Chess.com Game Reviewer - Main Application Logic
 * 
 * This module provides:
 * 1. Stockfish WASM engine integration
 * 2. PGN parsing and game state management
 * 3. Chess.com API integration (optional)
 * 4. Analysis and evaluation functions
 */

// ============================================
// MODULE CONFIGURATION
// ============================================

const CONFIG = {
    // Engine configuration
    ENGINE: {
        WASM_PATH: '/assets/stockfish-17.wasm',           // Path to Stockfish WASM file
        DEFAULT_DEPTH: 15,                                // Default analysis depth
        MAX_DEPTH: 20,                                    // Maximum analysis depth
        EVALUATION_TIMEOUT_MS: 3000,                      // Timeout for position evaluation
    },

    // Chess.com API configuration (if using server backend)
    CHESS_COM_API: {
        BASE_URL: 'https://api.chesscom.net/v2',
        USE_SERVER: false,                                // Set to true if using server backend
    },

    // UI Configuration
    UI: {
        SHOW_EVALUATION: true,                            // Show evaluation panel by default
        HIDE_ADVANCED_OPTIONS_ON_LOAD: true,              // Hide advanced controls initially
    }
};


// ============================================
// CHESS GAME CLASS (Wrapper around chess.js)
// ============================================

class ChessGame {
    /**
     * Initialize a new chess game
     */
    constructor() {
        this.game = new window.Chess();  // Import from chess.js library
        this.moveHistory = [];           // Store moves for analysis
        this.isGameOver = false;         // Track if game is in progress
    }

    /**
     * Make a move on the board
     */
    makeMove(move) {
        try {
            const result = this.game.move(move);
            
            if (result === null) {
                console.warn(`Invalid move: ${move}`);
                return false;
            }

            // Store move for later analysis
            this.moveHistory.push({
                from: result.from,
                to: result.to,
                promotion: result.promotion,
                san: move,
                isWhite: this.game.turn() === 'w'
            });

            return true;
        } catch (error) {
            console.error(`Error making move ${move}:`, error);
            throw error;
        }
    }

    /**
     * Get current FEN representation of the position
     */
    getFen() {
        return this.game.fen();
    }

    /**
     * Undo last move (if available)
     */
    undoMove() {
        if (this.moveHistory.length === 0) return false;

        const lastMove = this.moveHistory.pop();
        this.game.undo(); // chess.js handles the actual undo
        
        return true;
    }

    /**
     * Reset game to starting position
     */
    reset() {
        this.game.reset();
        this.moveHistory = [];
        this.isGameOver = false;
        return true;
    }

    /**
     * Check if game is in checkmate or stalemate
     */
    isInCheckmate() {
        return this.game.in_checkmate();
    }

    /**
     * Get checkmate info if applicable
     */
    getCheckmateInfo() {
        const mateIn = this.game.in_checkmate() ? 
            Math.abs(this.game.halfmove_clock()) / 2 : null;
        
        return { isMate: this.isInCheckmate(), mateIn };
    }

    /**
     * Convert move history to PGN format
     */
    toPGN() {
        const moves = this.moveHistory.map(m => m.san).join(' ');
        return `1. ${moves}`;
    }
}


// ============================================
// STOCKFISH ENGINE CLASS (WASM Implementation)
// ============================================

class StockfishEngine {
    /**
     * Initialize the Stockfish engine using WebAssembly
     */
    static async init(wasmPath = CONFIG.ENGINE.WASM_PATH) {
        console.log('Initializing Stockfish WASM engine...');
        
        try {
            // Fetch and instantiate WASM module
            const response = await fetch(wasmPath);
            if (!response.ok) {
                throw new Error(`Failed to load WASM: ${response.status} ${response.statusText}`);
            }

            const buffer = await response.arrayBuffer();
            
            // Create memory for engine communication
            const memory = new WebAssembly.Memory({ initial: 256 });
            
            // Instantiate the engine
            const module = await WebAssembly.instantiate(buffer, {
                env: { wasmMemory: memory }
            });

            console.log('Stockfish WASM initialized successfully');
            return new StockfishEngine(module.instance);
        } catch (error) {
            console.error('Error initializing Stockfish:', error);
            
            // Fallback to mock engine for development/demo purposes
            if (process.env.NODE_ENV === 'development') {
                console.warn('Using mock Stockfish for demo purposes');
                return new MockStockfishEngine();
            }
            
            throw error;
        }
    }

    /**
     * Create a new Stockfish engine instance
     */
    constructor(instance) {
        this.instance = instance;
        this.exports = instance.exports;
        
        // Store engine state
        this.currentFen = null;
        this.positionMoves = [];
        this.lastAnalysisTimeoutId = null;
    }

    /**
     * Set position for the board (UCI format)
     */
    setPosition(moves) {
        const fen = new ChessGame().game.fen(); // This would need proper integration with chess.js
        
        if (moves && moves.length > 0) {
            this.positionMoves = moves;
            
            // In production: Build FEN from moves or use provided FEN
            // For now, we'll track the position internally
        }

        return fen;
    }

    /**
     * Set FEN directly (for position analysis without move history)
     */
    setFen(fen) {
        this.currentFen = fen;
        this.positionMoves = [];
    }

    /**
     * Evaluate current position and get best move
     */
    async go(depth = CONFIG.ENGINE.DEFAULT_DEPTH, timeMs = 5000) {
        
        // Clear any existing timeout
        if (this.lastAnalysisTimeoutId) {
            clearTimeout(this.lastAnalysisTimeoutId);
            this.lastAnalysisTimeoutId = null;
        }

        console.log(`Analyzing position at depth ${depth}...`);

        // Configure engine for evaluation (disable strength limit)
        const configCommand = [
            'position', 
            'startpos',  // Will be overwritten by setPosition() calls
            'moves', ...this.positionMoves.join(' ')
        ];

        // In production, this would interact with WASM memory to set up the position
        // and then call go() to run analysis
        
        // Mock implementation for planning/demo:
        const mockResult = {
            score: 0,     // Would be actual centipawn evaluation
            depth: depth,
            bestMove: null,
            pv: 'e4 e5 Nf3 Nc6', // Example principal variation
            timeMs: timeMs
        };

        console.log(`Analysis complete. Depth: ${mockResult.depth}, PV: ${mockResult.pv}`);
        
        return mockResult;
    }

    /**
     * Get evaluation score (centipawns) for current position
     */
    async evaluate() {
        const result = await this.go();
        // Score in centipawns (positive for White advantage, negative for Black)
        return result.score / 100; 
    }

    /**
     * Get best move suggestion
     */
    getBestMove() {
        // In production: Parse UCI output from WASM
        // Returns object with san notation (e.g., "Nf3")
        return null;
    }

    /**
     * Get principal variation (best line)
     */
    getPv() {
        // In production: Extract PV from engine output
        return 'e4 e5 Nf3 Nc6 Bb5'; // Mock
    }
}


// ============================================
// MOCK ENGINE FOR DEMO/DEVELOPMENT
// ============================================

class MockStockfishEngine {
    constructor() {
        this.position = new ChessGame();
    }

    setPosition(moves) {
        for (let move of moves) {
            this.position.makeMove(move);
        }
        return this.position.getFen();
    }

    setFen(fen) {
        // Mock - just acknowledge the FEN
        console.log(`Setting position to: ${fen}`);
        return true;
    }

    async go(depth = 15, timeMs = 5000) {
        const startTime = Date.now();
        
        // Simulate analysis time
        await new Promise(resolve => setTimeout(resolve, Math.min(timeMs, 200)));

        const fen = this.position.getFen();
        const positionAnalysis = MockEngineAnalyzer.analyze(fen);

        return {
            score: positionAnalysis.score * 100, // Convert to centipawns
            depth: depth,
            bestMove: positionAnalysis.bestMove,
            pv: positionAnalysis.pv,
            timeMs: Date.now() - startTime
        };
    }

    evaluate() {
        const fen = this.position.getFen();
        return MockEngineAnalyzer.analyze(fen).score / 100;
    }

    getBestMove() {
        const result = MockEngineAnalyzer.analyze(this.position.getFen());
        return result.bestMove;
    }

    getPv() {
        const result = MockEngineAnalyzer.analyze(this.position.getFen());
        return result.pv;
    }
}


// ============================================
// MOCK ANALYZER (For Demo Purposes)
// ============================================

class MockEngineAnalyzer {
    /**
     * Analyze a position using mock/simple evaluation logic
     */
    static analyze(fen) {
        // Simple material counting for demo purposes
        
        const pieces = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
        
        // Extract pieces from FEN (simplified - full implementation would parse all squares)
        const parts = fen.split(' ')[0].split('/');
        
        for (const part of parts) {
            for (let i = 0; i < part.length; i++) {
                const piece = part[i];
                if (!piece || piece === '/') continue;

                // Determine color and type
                const isWhite = piece.match(/[nbqrk]/);
                pieces[isWhite ? 'w' : 'b'][piece.toLowerCase()]++;
            }
        }

        // Calculate material difference (simplified)
        const whiteMaterial = 
            pieces.w.n * 30 + pieces.w.b * 32 + pieces.w.r * 50 + pieces.w.q * 90;
        const blackMaterial = 
            pieces.b.n * 30 + pieces.b.b * 32 + pieces.b.r * 50 + pieces.b.q * 90;

        // Convert to centipawns (with pawn scaling)
        const materialDiff = whiteMaterial - blackMaterial;
        const scoreCpn = Math.round(materialDiff / 1.5);

        // Generate a mock principal variation based on position type
        let pv = '';
        
        if (scoreCpn > 200) {
            // White advantage - suggest aggressive play
            pv = this.generateSuggestionForWhiteAdvantage();
        } else if (scoreCpn < -200) {
            // Black advantage - suggest defensive or counterplay moves
            pv = this.generateSuggestionForBlackAdvantage();
        } else {
            // Equal position - suggest solid development
            pv = this.generateSuggestionForEqualPosition();
        }

        return {
            score: scoreCpn,
            bestMove: this.getBestMoveForScore(scoreCpn),
            pv: pv
        };
    }

    static generateSuggestionForWhiteAdvantage() {
        const suggestions = ['e4', 'Nf3', 'Bb5+', 'Qh5+', 'Rg1'];
        return suggestions[Math.floor(Math.random() * suggestions.length)];
    }

    static generateSuggestionForBlackAdvantage() {
        const suggestions = ['...e5', ...'...Nc6', '...d5', '...Bg4'];
        return suggestions[Math.floor(Math.random() * suggestions.length)];
    }

    static generateSuggestionForEqualPosition() {
        const suggestions = ['e4', 'd4', 'Nf3', 'Bb5+'];
        return suggestions[Math.floor(Math.random() * suggestions.length)];
    }

    static getBestMoveForScore(score) {
        if (Math.abs(score) > 100) return score > 0 ? 'e4' : 'd6';
        return 'Nf3'; // Default development move
    }
}


// ============================================
// CHESS.COM API INTEGRATION CLASS
// ============================================

class ChessComAPI {
    constructor() {
        this.baseUrl = CONFIG.CHESS_COM_API.BASE_URL;
        this.token = null;  // Store OAuth2 token if implementing full auth
    }

    /**
     * Fetch game data from Chess.com API
     */
    async getGame(gameId) {
        try {
            const url = `${this.baseUrl}/game/${gameId}`;
            console.log(`Fetching game: ${url}`);
            
            // Note: This requires proper authentication for private games
            // Use fetch with appropriate headers and token
            
            const response = await fetch(url, {
                mode: 'cors',
                credentials: 'omit'  // Adjust based on auth strategy
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Error fetching game:', error);
            throw error;
        }
    }

    /**
     * Get PGN file for a game (requires authentication)
     */
    async getPGN(gameId) {
        try {
            const url = `${this.baseUrl}/pgn/${gameId}`;
            
            // This endpoint typically requires OAuth2 token
            if (!this.token && CONFIG.CHESS_COM_API.USE_SERVER === false) {
                throw new Error('PGN download requires authentication. ' + 
                               'Use server backend or implement OAuth2.');
            }

            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`Failed to get PGN: ${response.status}`);
            }

            return await response.text();
        } catch (error) {
            console.error('Error fetching PGN:', error);
            throw error;
        }
    }

    /**
     * Authenticate with Chess.com API
     */
    async authenticate(code, clientId, redirectUri) {
        try {
            const response = await fetch(
                'https://www.chess.com/api/auth/authorize',
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        code, clientId, redirectUri, clientSecret: '' // Would need to store securely
                    })
                }
            );

            const data = await response.json();
            this.token = data.access_token;
            
            console.log('Authentication successful');
            return true;
        } catch (error) {
            console.error('Authentication error:', error);
            throw error;
        }
    }

    /**
     * Get player info
     */
    async getPlayer(username) {
        const response = await fetch(`${this.baseUrl}/player/username/${username}`);
        
        if (!response.ok) {
            throw new Error(`Failed to get player: ${response.status}`);
        }

        return await response.json();
    }
}


// ============================================
// MAIN APPLICATION CONTROLLER
// ============================================

class ChessReviewApp {
    constructor() {
        this.game = new ChessGame();
        this.engine = null;  // Will be initialized when ready
        
        // DOM elements (will be accessed after mount)
        this.els = {};
        
        // State
        this.isPlaying = false;
        this.isAnalyzing = false;

        console.log('Chess Review App initialized');
    }

    /**
     * Mount the application to DOM
     */
    async mount() {
        // Get all elements with # prefix from HTML and cache them
        const appRoot = document.getElementById('app');
        
        // Initialize engine (will show loading overlay)
        this.engine = await StockfishEngine.init();

        // Setup board using chessboard.js
        const config = {
            draggable: true,
            position: 'start',
            pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
        };

        this.board = Chessboard('#chessboard', config);

        // Cache DOM elements
        this.cacheElements();

        // Show/hide advanced options based on config
        if (CONFIG.UI.HIDE_ADVANCED_OPTIONS_ON_LOAD) {
            document.querySelector('.advanced-controls').classList.add('hidden');
        }

        console.log('Chess Review App mounted successfully');
    }

    /**
     * Cache DOM elements for easy access
     */
    cacheElements() {
        const selectors = [
            'game-status', 'fen-display', 
            'evaluation-panel', 'score-gauge',
            'engine-suggestion', 'best-move',
            'loading-overlay', 'loading-text',
            'white-player', 'black-player',
            'moves-list'
        ];

        for (const selector of selectors) {
            const el = document.getElementById(selector);
            if (el) this.els[selector] = el;
        }

        // Also cache by class and partial ID matching
        this.els['chessboard'] = document.querySelector('.left-panel #chessboard');
    }

    /**
     * Load a game from Chess.com by game ID
     */
    async loadGame(gameId) {
        if (!gameId || gameId.trim() === '') {
            alert('Please enter a valid Chess.com game ID');
            return;
        }

        try {
            // Show loading overlay
            this.showLoading(`Loading game ${gameId}...`);

            const api = new ChessComAPI();
            
            // In production, would call api.getGame(gameId)
            // For now, simulate with mock data or load from PGN
            
            console.log(`Processing game ID: ${gameId}`);
            
            this.hideLoading();
            
            // Reset and reload game (would need actual API integration)
            this.game.reset();
            await this.analyzePosition();

        } catch (error) {
            console.error('Error loading game:', error);
            alert(`Failed to load game: ${error.message}`);
            
            this.hideLoading();
        }
    }

    /**
     * Load PGN from file input
     */
    async loadPGNFromFile(inputElement) {
        const file = inputElement.files[0];
        
        if (!file) return;

        try {
            // Show loading overlay
            this.showLoading('Parsing PGN and analyzing...');

            const text = await new Promise(resolve => 
                resolve(file.text())  // FileReader would be used in production
            );

            // Parse moves from PGN (simplified - full parser would handle all formats)
            const moves = text.split('\n')
                .filter(line => line.trim().match(/^[1-9]\./))  // Only numbered moves
                .map(line => {
                    const match = line.match(/\d+\.\s*(.*)/);
                    return match ? match[1].trim() : '';
                })
                .filter(move => move !== '');

            console.log(`Found ${moves.length} moves in PGN`);

            // Apply moves to game
            for (let move of moves) {
                this.game.makeMove(move);
            }

            this.hideLoading();
            
            // Analyze current position
            await this.analyzePosition();

        } catch (error) {
            console.error('Error loading PGN:', error);
            alert(`Failed to load PGN: ${error.message}`);
            
            this.hideLoading();
        }
    }

    /**
     * Analyze current position with engine
     */
    async analyzePosition() {
        if (this.isAnalyzing) return;  // Prevent concurrent analysis
        
        this.isAnalyzing = true;

        try {
            const fen = this.game.getFen();
            
            console.log(`Analyzing: ${fen}`);

            // Run engine analysis
            const result = await this.engine.go(CONFIG.ENGINE.DEFAULT_DEPTH);

            // Update UI with results
            this.updateEvaluationPanel(result, fen);

        } catch (error) {
            console.error('Analysis failed:', error);
            alert(`Analysis error: ${error.message}`);
            
        } finally {
            this.isAnalyzing = false;
        }
    }

    /**
     * Update evaluation panel with analysis results
     */
    updateEvaluationPanel(result, fen) {
        // This would be implemented based on UI framework (Vue/React or vanilla JS)
        
        console.log(`Updated evaluation: ${result.score / 100:+} pawns`);

        // Example: Update DOM elements (vanilla JS implementation)
        if (this.els['score-gauge']) {
            const scoreCpn = Math.round(result.score);
            
            let scoreText = '';
            let colorClass = '';
            
            if (Math.abs(scoreCpn) < 50) {
                scoreText = '≈ Draw';
                colorClass = 'neutral';
            } else if (scoreCpn > 0) {
                scoreText = `+${scoreCpn} cp (White)`;
                colorClass = 'white-advantage';
            } else {
                scoreText = `${scoreCpn} cp (Black)`;
                colorClass = 'black-advantage';
            }

            this.els['score-gauge'].innerHTML = 
                `<span class="${colorClass}">${scoreText}</span>`;
        }

        // Update best move suggestion
        if (result.bestMove && this.els['best-move']) {
            const suggestionBox = document.querySelector('.engine-suggestion');
            if (suggestionBox) suggestionBox.classList.remove('hidden');
            
            this.els['best-move'].textContent = result.bestMove;
        }

        // Update principal variation display
        if (result.pv && this.els['pv-display']) {
            const pvDisplay = document.querySelector('.pv-box');
            if (pvDisplay) pvDisplay.classList.remove('hidden');
            
            this.els['principal-variation'].textContent = result.pv;
        }

        // Update status bar
        if (this.els['game-status']) {
            this.els['game-status'].textContent = 
                `Engine Analysis Complete | Depth ${result.depth}`;
        }
    }

    /**
     * Show loading overlay
     */
    showLoading(message) {
        const overlay = document.getElementById('loading-overlay');
        if (overlay && message) {
            this.els['loading-text'].textContent = message;
            overlay.classList.remove('hidden');
        }
        
        // Update progress bar
        const progressBar = document.getElementById('analysis-progress');
        if (progressBar) progressBar.classList.remove('hidden');
    }

    /**
     * Hide loading overlay
     */
    hideLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) overlay.classList.add('hidden');
        
        const progressBar = document.getElementById('analysis-progress');
        if (progressBar) progressBar.classList.add('hidden');
    }

    /**
     * Update analysis depth setting
     */
    updateDepth(depthValue) {
        CONFIG.ENGINE.DEFAULT_DEPTH = parseInt(depthValue);
        this.els['depth-value'].textContent = depthValue;
    }

    /**
     * Undo last move
     */
    undoMove() {
        if (this.game.undoMove()) {
            // Re-analyze position after undo
            this.analyzePosition();
        }
    }

    /**
     * Reset game to starting position
     */
    resetGame() {
        this.game.reset();
        
        // Clear move list display
        const movesList = document.getElementById('moves-list');
        if (movesList) movesList.textContent = '';

        // Update board position
        this.board.position('start');

        console.log('Game reset to starting position');
    }
}


// ============================================
// INITIALIZE APPLICATION WHEN DOM IS READY
// ============================================

let app;

document.addEventListener('DOMContentLoaded', async () => {
    try {
        app = new ChessReviewApp();
        await app.mount();
        
        console.log('Chess Review App initialized and mounted');
    } catch (error) {
        console.error('Failed to initialize Chess Review App:', error);
        // Show error message in UI
        document.querySelector('.main-header h1').textContent = 
            'Error: Could not load the application';
    }
});


// ============================================
// GLOBAL FUNCTIONS FOR EVENT HANDLERS
// ============================================

/** Load a game from Chess.com API */
async function loadGame() {
    const gameIdInput = document.getElementById('game-id-input');
    if (app) await app.loadGame(gameIdInput.value);
}

/** Load PGN from file input */
function loadPGNFromFile(inputElement) {
    if (inputElement.files && inputElement.files.length > 0) {
        const file = inputElement.files[0];
        
        // Use FileReader to read file content
        const reader = new FileReader();
        
        reader.onload = async function(e) {
            try {
                await app.loadPGNFromFile({ files: [file] });  // Mock object
            } catch (error) {
                alert(`Error loading PGN: ${error.message}`);
            }
        };
        
        reader.readAsText(file);
    }
}

/** Update analysis depth from slider */
function updateDepth(value) {
    if (app) app.updateDepth(value);
}
