# Chess.com Game Reviewer - Comprehensive Plan & Research

## Executive Summary

This document outlines a complete plan to build an open-source chess game reviewer for Chess.com using Stockfish-based AI models, with alternatives like LeelaChessZero (LC0) and other neural network engines.

---

## 1. Research: Open-Source Chess Engine Options

### 1.1 Primary Candidates

| Engine | License | Performance | Notes |
|--------|---------|-------------|-------|
| **Stockfish** | Apache 2.0 | ★★★★★ (Best) | UCI chess engine, SNN/NNUE support, WebAssembly available |
| **LC0** (Leela Chess Zero) | MIT | ★★★★☆ | Neural network-based, lighter weight, WASM available |
| **Cerebrum** | Apache 2.0 | ★★★★★ | Stockfish fork with NNUE, faster than Stockfish on some hardware |
| **Komodo** | GPL 3.0 | ★★★★☆ | Commercial engine, free version available |

### 1.2 Recommended Stack: Stockfish via WebAssembly

For Chess.com integration, we recommend:

```
Stockfish (v17+) + WASM + Browser API → No backend needed for basic analysis
```

**Alternative: LC0 for lightweight deployment**
- Smaller model sizes (~50MB vs ~300MB Stockfish)
- Faster on low-end devices
- Good enough for most practical purposes

---

## 2. System Architecture

### 2.1 High-Level Design

```
┌─────────────────────────────────────────────────────────────┐
│                    Chess.com Game Reviewer                   │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐ │
│  │   User UI    │────▶│   Engine API │────▶│  Analysis    │ │
│  │   (Web App)  │     │  (Stockfish) │     │   Results     │ │
│  └──────────────┘     └──────────────┘     └──────────────┘ │
│       ▲                    │                      │          │
│       │                    ▼                      ▼          │
│    Browser              WASM Engine        Chess.com API     │
│    Chrome/Edge/Firefox                            Integration│
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Component Breakdown

#### A. Frontend (Web Application)
- **Framework**: Vue.js / React / Vanilla JS (Chessboard.js + Chess.js libraries)
- **UI Components**:
  - PGN import/parse viewer
  - Move-by-move analysis panel
  - Position evaluation display
  - Engine suggestions overlay
  - Tactics trainer module
  - Opening explorer

#### B. Engine Layer (WASM-based)
```python
# Stockfish WASM integration pattern
engine = StockfishEngine(
    wasm_path="stockfish.wasm",  # Pre-compiled or download dynamically
    thread_count=4,              # Use web worker threads
    skill_level=20               # Disable strength limit for full analysis
)

def analyze_position(fen):
    engine.position("startpos", chess_board)
    engine.set_fen(fen)
    return {
        "score": engine.eval(),
        "best_move": engine.move().san,
        "depth": engine.depth()
    }
```

#### C. Chess.com Integration Layer
- **Authentication**: OAuth2 token handling (for advanced features)
- **Game Fetching**: GET `/api/game/{game_id}`
- **PGN Export**: Download game data via API calls
- **User Profile**: Fetch ELO, rating history

---

## 3. Technical Implementation Plan

### Phase 1: Core Engine Integration (Weeks 1-2)

#### Step 1.1: Stockfish WASM Setup
```javascript
// Using WebAssembly to run Stockfish in browser
async function loadStockfish() {
    // Option A: CDN loading
    const wasm = await fetch('https://github.com/official-stockfish/wasm/releases/download/v17.0/stockfish.wasm')
                    .then(r => r.arrayBuffer());
    
    // Option B: Local file (more reliable)
    const response = await fetch('/assets/stockfish-17.wasm');
    const buffer = await response.arrayBuffer();
    return WebAssembly.instantiate(buffer, {
        env: {
            wasmMemory: new WebAssembly.Memory({ initial: 256 }),
            // Stockfish WASM exports...
        }
    });
}

// Initialize engine instance
const stockfishInstance = await loadStockfish();
```

#### Step 1.2: Engine API Wrapper
Create a unified interface for different engines:

```typescript
interface ChessEngine {
    position(moves: string[]): void;
    set_fen(fen: string): void;
    go(depth?: number, time_ms?: number): Promise<Move>;
    eval(): number;  // Evaluation in centipawns
    pv(): string;   // Principal variation
}

class StockfishEngine implements ChessEngine {
    private instance: WebAssembly.Instance;
    
    async position(moves: string[]): Promise<void> {
        const fen = this.getFenFromMoves(moves);
        await this.instance.exports.go(`position fen ${fen}`, null, 1000);
    }
    
    async go(depth?: number): Promise<Move> {
        return new Promise((resolve) => {
            const command = depth ? `go depth ${depth}` : 'go';
            // ... process UCI output stream
        });
    }
}

class Lc0Engine implements ChessEngine {
    // Similar interface, different WASM module
}
```

#### Step 1.3: PGN Parser & Position State
Use existing libraries:

```bash
npm install chess.js chessboard.js pgn-parser
# OR for TypeScript:
yarn add chess.js @chrisoakman/chessboardjs pgn-parser
```

```javascript
import { Chess } from 'chess.js';

function parsePGN(pgnString) {
    const game = new Chess();
    const moves = pgnString.split(' ').filter(m => m !== '');
    
    for (let move of moves) {
        game.move(move);
    }
    
    return {
        fen: game.fen(),
        colorToMove: game.turn(),
        inCheck: game.in_check(),
        isMate: game.is_mate()
    };
}

function analyzePosition(fen, engine) {
    engine.set_fen(fen);
    
    // Configure evaluation parameters
    const params = [
        `iseval true`,
        'skill 20',      // Maximize strength
        'depth 15'       // Analysis depth
    ];
    
    return new Promise((resolve) => {
        engine.go(params.join(' '), null, 5000).then(moveResult => {
            resolve({
                score: moveResult.score / 100, // Convert centipawns to pawns
                bestMove: moveResult.move,
                depth: moveResult.depth || 10,
                pv: moveResult.pv || ''
            });
        });
    });
}
```

---

### Phase 2: Chess.com API Integration (Weeks 3-4)

#### Step 2.1: API Authentication & Access

```javascript
// Chess.com API v2 documentation
// https://api.chesscom.net/

class ChessComAPI {
    constructor() {
        this.baseUrl = 'https://api.chesscom.net/v2';
        // Note: Full authentication requires OAuth2 flow for private data
    }
    
    async getGame(gameId) {
        const response = await fetch(`${this.baseUrl}/game/${gameId}`);
        return response.json();
    }
    
    async getPGN(gameId) {
        // PGN download endpoint (requires auth token for full games)
        const response = await fetch(`${this.baseUrl}/pgn/${gameId}`, {
            headers: {
                'Authorization': `Bearer ${this.getAuthToken()}`
            }
        });
        return response.text();
    }
    
    async getPlayer(username) {
        const response = await fetch(`${this.baseUrl}/player/username/${username}`);
        return response.json();
    }
}

// Handle different game types (rapid, blitz, bullet, casual)
const gameTypes = [
    'bullet', 'blitz', 'rapid', 'bullet-rapid', 
    'blitz-rapid', 'casual'
];
```

#### Step 2.2: Game Fetcher Utility

```javascript
class GameFetcher {
    constructor(api, engine) {
        this.api = api;
        this.engine = engine;
    }
    
    async fetchAndAnalyze(gameId) {
        const gameData = await this.api.getGame(gameId);
        
        // Extract moves from game object
        const moves = [gameData.wm, gameData.bm];
        const fen = gameData.fen || this.generateFENFromMoves(moves);
        
        // Analyze the position
        const analysis = await analyzePosition(fen, this.engine);
        
        return {
            gameId,
            player1: gameData.p1,
            player2: gameData.p2,
            moves,
            fen,
            lastPositionAnalysis: analysis
        };
    }
}
```

---

### Phase 3: UI Implementation (Weeks 5-7)

#### Step 3.1: Main Chessboard Component

```vue
<!-- Chess.vue -->
<template>
    <div class="chess-reviewer">
        <!-- Board Display -->
        <div id="chessboard"></div>
        
        <!-- Analysis Panel -->
        <div class="analysis-panel">
            <h3>Evaluation: {{ evaluation }} ({{ evalColor }})</h3>
            
            <!-- Best Move Suggestion -->
            <div v-if="suggestedMove" 
                 :class="{ isCorrect: isBestMove }">
                <strong>Suggested:</strong> {{ suggestedMove.san }}
                <span class="move-notation">
                    {{ suggestedMove.from }} → {{ suggestedMove.to }}
                </span>
            </div>
            
            <!-- Principal Variation -->
            <div v-if="pv" class="principal-variation">
                <strong>Variation:</strong><br>
                {{ pv.split(' ').slice(0, 10).join(' ') }}...
            </div>
        </div>
        
        <!-- PGN Input/Export -->
        <textarea v-model="pgnInput" @input="updatePosition"></textarea>
        
        <!-- Game History -->
        <div class="game-history">
            <h4>Moves</h4>
            <pre>{{ formattedMoves }}</pre>
        </div>
    </div>
</template>

<script>
import Chess from 'chess.js';
import StockfishEngine from '@/engine/stockfish-wasm.js';

export default {
    data() {
        return {
            game: new Chess(),
            fen: '',
            evaluation: 0,
            suggestedMove: null,
            pgnInput: ''
        };
    },
    
    async mounted() {
        this.engine = await StockfishEngine.init();
        this.updatePosition(); // Analyze initial position
    },
    
    methods: {
        async updatePosition() {
            const moves = this.game.history({ verbose: true });
            this.fen = this.game.fen();
            
            try {
                const analysis = await analyzePosition(this.fen, this.engine);
                this.evaluation = analysis.score;
                this.suggestedMove = analysis.bestMove;
                
                // Update board
                this.els['chessboard'].board.position(this.fen);
            } catch (e) {
                console.error('Analysis error:', e);
            }
        },
        
        loadPGN(pgnString) {
            const moves = pgnString.split(' ').filter(m => m !== '');
            for (let move of moves) {
                this.game.move(move);
            }
            this.updatePosition();
        }
    }
};
</script>

<style scoped>
.analysis-panel {
    position: fixed;
    right: 0;
    top: 0;
    height: 100vh;
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 20px;
}

.is-correct { color: #4caf50; }
</style>
```

#### Step 3.2: Evaluation Display Component

```vue
<!-- Evaluation.vue -->
<template>
    <div class="evaluation-card">
        <!-- Score Gauge -->
        <div class="score-gauge">
            <span :class="{ positive: evaluation > 0 }">{{ evaluation }}%</span>
            <span :class="{ neutral: Math.abs(evaluation) < 50 }">Draw</span>
            <span :class="{ negative: evaluation < 0 }">{{ Math.abs(evaluation) }}</span>%
        </div>
        
        <!-- Color Indicator -->
        <div class="color-indicator" :style="{ background: evalColor }"></div>
        
        <!-- Depth Info -->
        <div class="meta-info">
            Depth: {{ depth }} | Time: {{ timeMs }}ms
        </div>
    </div>
</template>

<script>
export default {
    props: ['evaluation', 'evalColor', 'depth'],
    data() {
        return {
            timeMs: 500, // Default analysis time
        };
    }
};
</script>

<style scoped>
.score-gauge {
    font-size: 2rem;
    text-align: center;
}

.positive { color: #4caf50; }
.negative { color: #f44336; }
.neutral { color: #9e9e9e; }

.color-indicator {
    width: 100%;
    height: 8px;
    border-radius: 4px;
}
</style>
```

---

### Phase 4: Advanced Features (Weeks 8-10)

#### Step 4.1: Multi-Engine Comparison Mode

```javascript
class MultiEngineAnalyzer {
    constructor() {
        this.engines = [
            StockfishEngine.create(),     // Main engine
            LC0Engine.load('/lc0.wasm'),  // Neural network alternative
            // Can add more engines...
        ];
    }
    
    async compare(fen) {
        const results = [];
        
        for (const engine of this.engines) {
            const analysis = await analyzePosition(fen, engine);
            results.push({
                engine: engine.name,
                score: analysis.score,
                bestMove: analysis.bestMove,
                depth: analysis.depth,
                timeMs: Date.now() - analysis.startTime
            });
        }
        
        return results;
    }
}

// Display comparison in UI
async function showComparison(fen) {
    const analyzer = new MultiEngineAnalyzer();
    const comparison = await analyzer.compare(fen);
    
    // Render comparison table
    const table = document.getElementById('comparison-table');
    table.innerHTML = comparison.map(r => `
        <tr>
            <td>${r.engine}</td>
            <td>${r.score > 0 ? '+' : ''}${Math.round(r.score)}%</td>
            <td>${r.bestMove.san}</td>
            <td>${r.depth} depth</td>
            <td>${(r.timeMs / 1000).toFixed(2)}s</td>
        </tr>
    `).join('');
}
```

#### Step 4.2: Tactics Trainer Module

```javascript
class TacticsTrainer {
    constructor(engine) {
        this.engine = engine;
        this.solvedCount = 0;
        this.failedCount = 0;
    }
    
    async findTactic(fen) {
        // Use stockfish to identify tactical motifs
        const analysis = await analyzePosition(fen, this.engine);
        
        // Look for mate attacks or winning material moves
        const tactics = await this.identifyTactics(analysis, fen);
        
        return {
            isWinning: tactics.isWinning,
            solution: tactics.moves,
            difficulty: tactics.difficulty  // Easy/Medium/Hard/Impossible
        };
    }
    
    async identifyTactics(positionAnalysis, fen) {
        const tactics = [];
        
        // Check for immediate wins (mate in 1-3 moves)
        tactics.push({
            type: 'Mate Attack',
            moves: await this.findMateSequence(fen),
            difficulty: 'Medium'
        });
        
        // Check for material gain opportunities
        if (positionAnalysis.score > 50) {
            tactics.push({
                type: 'Material Gain',
                description: 'Position favors White significantly',
                suggestedMove: positionAnalysis.bestMove.san
            });
        }
        
        return tactics[0] || null; // Return best tactic found
    }
}

// UI for tactics training
class TacticsUI {
    constructor() {
        this.trainer = new TacticsTrainer(engine);
    }
    
    async renderPuzzle(fen) {
        const puzzle = await this.trainer.findTactic(fen);
        
        // Render puzzle with timer and move validation
        const timer = new Timer(5 * 60 * 1000); // 5 minute default
        timer.start();
    }
}
```

#### Step 4.3: Opening Explorer Module

```javascript
class OpeningExplorer {
    constructor(engine) {
        this.engine = engine;
        this.openingsDB = new Map(); // Load from database or API
    }
    
    async analyzeOpening(position) {
        const analysis = await analyzePosition(position.fen, this.engine);
        
        return {
            openingName: this.identifyOpening(position),
            variation: analysis.pv.split(' ').slice(1, 5).join(' '),
            evaluation: analysis.score,
            engineRecommendation: this.getBestMove(analysis)
        };
    }
    
    identifyOpening(position) {
        // Check common opening patterns from position
        const fen = position.fen();
        
        if (fen.includes('rnbqkbnr/pppppppp/8')) {
            return 'Start Position';
        }
        
        // More complex pattern matching...
    }
}
```

---

## 4. Deployment Options

### Option A: Browser-Based (Recommended)
- **Pros**: No backend needed, privacy-focused, instant deployment
- **Cons**: WASM download time on first load (~10MB for Stockfish WASM)
- **Implementation**: Single HTML file or CDN-based

### Option B: Node.js Backend + WASM Worker
```javascript
// server.js - Express backend with Web Worker
const express = require('express');
const { Worker } = require('worker_threads');
const fs = require('fs');

const app = express();
app.use(express.json());
app.get('/api/analyze', async (req, res) => {
    // Spawn worker thread to run Stockfish
    const worker = new Worker('./stockfish-analyzer.js');
    
    worker.on('message', (analysisResult) => {
        res.json(analysisResult);
    });
});
```

### Option C: Electron Desktop App
- Full desktop application with file system access
- Better for local PGN storage and batch analysis

---

## 5. Performance Optimization Strategies

### 5.1 Engine Caching
```javascript
class EngineCache {
    constructor() {
        this.cache = new Map(); // FEN → Analysis result
        this.maxSize = 1000;
    }
    
    async analyzeWithCache(fen, engine) {
        const cached = this.cache.get(fen);
        if (cached && !this.isStale(cached)) {
            return cached.result;
        }
        
        // Analyze fresh
        const result = await analyzePosition(fen, engine);
        this.setCacheEntry(fen, result);
        
        return result;
    }
    
    isStale(entry) {
        const age = Date.now() - entry.timestamp;
        return age > 300000; // Invalidate after 5 minutes of play
    }
}
```

### 5.2 Progressive Depth Analysis
```javascript
class ProgressiveAnalyzer {
    async analyzeWithProgress(fen, engine, maxDepth = 15) {
        const progressCallback = (depth, score) => {
            this.updateUI(depth / maxDepth);
            console.log(`Depth ${depth}: ${score}%`);
        };
        
        // Analyze at multiple depths progressively
        for (let depth = 1; depth <= maxDepth; depth++) {
            if (this.shouldContinue()) {
                const analysis = await analyzePosition(fen, engine, depth);
                
                // If position is clearly won/lost, stop early
                if (Math.abs(analysis.score) > 50) {
                    this.showClearAdvantage();
                    break;
                }
            }
        }
    }
}
```

### 5.3 Web Worker for Analysis
```javascript
// Use separate worker thread to avoid UI blocking
const worker = new Worker('./analysis-worker.js');

worker.onmessage = (e) => {
    const { fen, analysis } = e.data;
    this.updateBoard(analysis);
};

function analyzePositionInWorker(fen) {
    return new Promise((resolve) => {
        worker.postMessage({ fen }, [fen]); // Transfer FEN string
    });
}
```

---

## 6. Chess.com Integration Best Practices

### 6.1 Game Import Flow
```javascript
async function importChessGame(gameId) {
    try {
        // Fetch game data
        const game = await fetch(`https://api.chesscom.net/v2/game/${gameId}`)
            .then(r => r.json());
        
        // Convert to PGN format
        const moves = [game.wm, ...game.bm];
        let pgn = '';
        
        if (game.p1.cw) {
            pgn += `[Event "Casual Game"]\n`;
            pgn += `[Date "${new Date().toISOString().split('T')[0]}"]\n`;
            pgn += `[White "${game.p1.username}"]\n`;
            pgn += `[Black "${game.p2.username}"]\n`;
        } else {
            // Blitz/Rapid games don't have CW data
            pgn = game.fen; // Start from current position
        }
        
        for (let move of moves) {
            if (!pgn.includes('1.')) pgn += '1. ';
            pgn += move + ' ';
        }
        
        // Load into app and analyze
        const chess = new Chess();
        for (let move of moves) {
            chess.move(move);
        }
        
        await this.analyzePosition(chess.fen());
        
    } catch (error) {
        console.error('Failed to import game:', error);
    }
}
```

### 6.2 Error Handling & Retry Logic
```javascript
class GameImportManager {
    async importWithRetry(gameId, maxRetries = 3) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                return await this.api.getGame(gameId);
            } catch (error) {
                if (error.status === 401 && attempt < maxRetries) {
                    // Need authentication - prompt user
                    await this.authenticate();
                    continue;
                }
                throw error;
            }
        }
    }
}
```

---

## 7. Testing & Validation

### 7.1 Unit Tests for Engine Integration
```javascript
describe('StockfishEngine', () => {
    let engine;
    
    before(async () => {
        engine = await StockfishEngine.init();
    });
    
    it('should evaluate starting position as draw', async () => {
        const analysis = await analyzePosition('startpos', engine);
        expect(Math.abs(analysis.score)).to.be.lessThan(100); // Within 1 pawn
    });
    
    it('should suggest correct moves for known positions', async () => {
        const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
        // White plays e4, now Black should respond with Nf6 or similar
        const analysis = await analyzePosition(fen, engine);
        expect(['Nf6', 'e5', 'e6']).to.include(analysis.bestMove.san.toLowerCase());
    });
});
```

### 7.2 Performance Benchmarks
```javascript
// Benchmark different configurations
async function runBenchmarks() {
    const positions = [
        'startpos', // Opening position
        'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
        'rnbqk2r/pppp1ppp/5n2/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 2' // Sicilian opening
    ];
    
    const results = [];
    
    for (const fen of positions) {
        const start = Date.now();
        const analysis = await analyzePosition(fen, engine);
        const duration = Date.now() - start;
        
        results.push({
            position: fen.length,
            depth: 15,
            timeMs: duration,
            score: analysis.score,
            movesEvaluated: duration / 10 // Approximation
        });
    }
    
    console.log('Benchmarks:', JSON.stringify(results, null, 2));
}
```

---

## 8. Roadmap & Timeline

### Month 1: Foundation (Weeks 1-4)
- [ ] Week 1: Research & Architecture Design ✅
- [ ] Week 2: Stockfish WASM Integration
- [ ] Week 3: PGN Parser & Position Analysis
- [ ] Week 4: Basic UI Implementation

### Month 2: Core Features (Weeks 5-8)
- [ ] Week 5: Chess.com API Integration
- [ ] Week 6: Game Import & Review Functionality
- [ ] Week 7: Evaluation Display Components
- [ ] Week 8: Multi-Engine Comparison

### Month 3: Advanced Features (Weeks 9-12)
- [ ] Week 9: Tactics Trainer Module
- [ ] Week 10: Opening Explorer Integration
- [ ] Week 11: Performance Optimization & Caching
- [ ] Week 12: Testing, Documentation & Deployment

---

## 9. Dependencies Summary

### npm Packages Required
```json
{
    "dependencies": {
        "chess.js": "^0.15.0",              // Chess game logic
        "@chrisoakman/chessboardjs": "^1.0.0"  // Board UI (optional, for visual enhancement)
    },
    "devDependencies": {
        "pgn-parser": "^1.2.1",            // PGN parsing utility
        "webpack": "^5.x",                 // Bundling
        "@babel/core": "^7.x"              // Transpilation
    }
}
```

### WASM Files to Download
- `stockfish-17.wasm` (~30MB) - Main engine from official releases
- Optional: `lc0.wasm` (~50MB) - Neural network alternative

---

## 10. Alternative Approaches & Considerations

### 10.1 Stockfish vs LC0 Trade-offs

| Aspect | Stockfish | LC0 |
|--------|-----------|-----|
| **Strength** | Best overall chess engine | Good for casual play |
| **Speed** | Slower, needs more memory | Faster, lighter weight |
| **Position Evaluation** | Accurate endgames | Less precise in some positions |
| **Opening Knowledge** | Excellent | Good enough |
| **WebAssembly Support** | Mature | Available but less tested |

**Recommendation**: Use Stockfish WASM as primary engine, LC0 as fallback for low-resource environments.

### 10.2 Alternative Deployment Strategies

#### A. Cloud-Based (Server-Side)
- Deploy on AWS/Azure/Heroku
- Use native binaries instead of WASM
- Pros: Faster analysis, no download time
- Cons: Privacy concerns, costs, rate limits

#### B. Hybrid Approach (Recommended for MVP)
```javascript
// Browser-based UI with optional server backend
class HybridEngineManager {
    constructor(useServer = false) {
        this.useServer = useServer;
        this.engine = StockfishWasm.init(); // Default to WASM
    }
    
    async analyze(fen, depth) {
        if (this.useServer) {
            return await fetch('/api/analyze', {
                method: 'POST',
                body: JSON.stringify({ fen, depth })
            });
        } else {
            return await this.engine.analyze(fen); // WASM analysis
        }
    }
}
```

---

## 11. Security & Privacy Considerations

### 11.1 Data Privacy (WASM Advantage)
- All analysis runs in-browser → No data sent to external servers
- PGN files stored locally on user's device
- Chess.com API calls only for game data retrieval (user-initiated)

### 11.2 Security Best Practices
```javascript
// Validate all user input before processing
function validatePGN(pgnString) {
    const moves = pgnString.split(' ').filter(m => m !== '');
    
    if (moves.length > 500) {
        throw new Error('Too many moves'); // Prevent DoS
    }
    
    return true;
}

// Sanitize API responses
async function safeFetchGame(gameId, baseUrl = 'https://api.chesscom.net/v2') {
    try {
        const response = await fetch(`${baseUrl}/game/${gameId}`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Failed to fetch game:', error);
        // Fallback: Try alternative endpoint or show error UI
    }
}
```

---

## 12. Future Enhancements

### Phase 4 Features (Post-MVP)
- [ ] Built-in PGN database (Lichess opening explorer integration)
- [ ] User profiles with analysis history
- [ ] Tournament mode with live analysis updates
- [ ] Social sharing of analyzed games
- [ ] Integration with third-party chess platforms

### Phase 5: Advanced AI Features
- [ ] Custom training data collection from analyzed games
- [ ] Position-specific engine tuning
- [ ] Variant support (Fischer Random, Crazyhouse)
- [ ] Multi-language UI and commentary

---

## Summary & Recommendations

### Recommended Tech Stack
1. **Engine**: Stockfish v17 via WebAssembly (primary), LC0 as alternative
2. **Frontend**: Vanilla JS or Vue.js 3 with TypeScript
3. **Libraries**: chess.js, pgn-parser, Chessboard.js (optional)
4. **Deployment**: Static HTML/JS files hosted on GitHub Pages/Vercel

### Key Implementation Steps
1. Start with basic Stockfish WASM integration
2. Implement PGN parser and position analysis
3. Build simple UI for game review
4. Add Chess.com API integration
5. Implement evaluation display and move suggestions
6. Add advanced features (multi-engine, tactics trainer)

### Estimated Timeline: 10-12 Weeks
- MVP Complete in 6-8 weeks with core functionality
- Full feature set achievable in 3 months part-time development

---

*Document created for Chess.com Game Reviewer project planning.*
*Research and architecture based on open-source chess engine ecosystems as of December 2024.*