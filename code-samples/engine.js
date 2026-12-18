// One search in flight per worker. A canceled review discards the entire worker
// so a late bestmove cannot be applied to a different game.
export class Engine {
  constructor() {
    this.worker = new Worker('./vendor/stockfish-18-lite-single.js');
    this.worker.onmessage = ({data}) => {
      for (const line of String(data).split(/\r?\n/)) this.receive?.(line.trim());
    };
    this.worker.onerror = () => this.stop('Stockfish failed to load. Reload the extension or check the packaged engine files.');
  }

  wait(handle, ms) {
    if (this.closed) return Promise.reject(Error(this.closed));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.stop('Stockfish timed out. Try again at a lower depth.'), ms);
      const finish = (fn, value) => {
        clearTimeout(timer);
        this.receive = this.fail = null;
        fn(value);
      };
      this.receive = line => handle(line, value => finish(resolve, value));
      this.fail = reason => finish(reject, Error(reason));
    });
  }

  async start() {
    const ready = this.wait((line, done) => {
      if (line === 'uciok') {
        this.worker.postMessage('setoption name Hash value 32');
        this.worker.postMessage('setoption name MultiPV value 3');
        this.worker.postMessage('ucinewgame');
        this.worker.postMessage('isready');
      }
      if (line === 'readyok') done();
    }, 30000);
    this.worker.postMessage('uci');
    await ready;
  }

  search(position, depth, update, background = false) {
    let latest;
    const sign = position.fen.split(' ')[1] === 'w' ? 1 : -1;
    const result = this.wait((line, done) => {
      if (line.startsWith('bestmove ')) {
        if (!latest) return this.stop('Stockfish returned no score. Retry the analysis.');
        done({...latest, best: line.split(/\s+/)[1]});
        return;
      }
      const score = line.match(/\bscore (cp|mate) (-?\d+)/);
      const d = line.match(/\bdepth (\d+)/);
      const pv = line.split(' pv ')[1];
      const multipv = Number(line.match(/\bmultipv (\d+)/)?.[1] || 1);
      if (!score || !d || !pv || /upperbound|lowerbound/.test(line)) return;
      const value = sign * Number(score[2]);
      const mate = score[1] === 'mate' ? value : null;
      latest ||= {lines: []};
      latest.depth = Number(d[1]);
      latest.lines[multipv-1] = {
        depth: Number(d[1]), mate,
        cp: mate === null ? value : Math.sign(value) * (100000 - Math.abs(value)),
        pv: pv.trim().split(/\s+/).slice(0, 8)
      };
      latest.lines[multipv-1].best = latest.lines[multipv-1].pv[0];
      latest.best = latest.lines[0]?.best;
      latest.cp = latest.lines[0]?.cp;
      latest.mate = latest.lines[0]?.mate;
      latest.pv = latest.lines[0]?.pv;
      update(latest);
    }, 20000);
    this.worker.postMessage(position.command);
    this.worker.postMessage('go depth ' + depth + ' movetime ' + (depth <= 12 ? 1500 : background ? 3000 : 5000));
    return result;
  }

  stop(reason = 'Canceled') {
    this.closed = reason;
    this.worker.terminate();
    this.fail?.(reason);
  }
}

