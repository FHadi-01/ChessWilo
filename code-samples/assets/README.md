# Stockfish v17 WebAssembly Binary - Download Instructions

## ⚠️ Required: Download Stockfish WASM (~30MB)

This directory should contain the Stockfish v17 WebAssembly module for browser-based analysis.

### How to Add Stockfish WASM:

```bash
# Method 1: Using wget (Linux/Mac)
wget https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm -O stockfish-17.wasm

# Method 2: Using curl (Linux/Mac)  
curl -L https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm > stockfish-17.wasm

# Method 3: Windows PowerShell
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://github.com/official-stockfish/WASM_builds/releases/download/v17/stockfish-17.wasm" -OutFile "stockfish-17.wasm"

# Method 4: Manual download (easiest)
# 1. Visit: https://github.com/official-stockfish/WASM_builds/releases/tag/v17
# 2. Download the .wasm file for your platform
# 3. Save it with this exact name: stockfish-17.wasm
```

### Alternative Engine Options

If you prefer a smaller binary (~50% size):

**LC0 (Leela Chess Zero)**: 
- Visit https://github.com/LeelaChessZero/lc0/releases
- Download `lc0_wasm64.wasm`
- Rename to: `stockfish-17.wasm` (app will auto-detect)
- Note: LC0 is less precise in endgames but runs on weaker devices

### Expected File Size

- **Stockfish v17 WASM**: ~32 MB compressed (~36 MB after decompression)
- Verify with: `du -h stockfish-17.wasm` (should show ~30-40MB)

### After Download

Once the .wasm file is in this directory, start the web server and open `index.html`:

```bash
python -m http.server 8000
# Visit: http://localhost:8000/index.html
```

---

## Testing Your Installation

Open browser console (F12) and run:

```javascript
// Check if WASM file is accessible
fetch('/assets/stockfish-17.wasm')
  .then(r => { 
      console.log('✓ WASM file loaded, size:', r.headers.get('content-length'), 'bytes');
  })
  .catch(err => { 
      console.error('✗ Failed to load WASM:', err.message);
  });
```

---

## Troubleshooting

### Error: "Failed to fetch" or CORS issues

**Solution**: The wasm file must be served via HTTP server, not `file://` protocol. Use:
```bash
python -m http.server 8000
# NOT: opening index.html directly in browser from filesystem
```

### Error: WASM initialization failed

**Solutions to try:**
1. Verify file size is ~30MB+ (not empty)
2. Ensure filename is exactly `stockfish-17.wasm`
3. Try different browser (Chrome/Edge recommended for best WASM support)
4. Clear browser cache and reload page

### Error: "Memory allocation failed"

**Cause**: Browser running out of memory  
**Solution**: Close other tabs/apps, increase available RAM before loading
