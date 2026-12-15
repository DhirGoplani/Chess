import { Chess } from "chess.js";
import { parseUciInfoLine, uciLineToSan } from "./uciParser";

const WORKER_PATH = "/stockfish/stockfish-19-lite-single.js";

/**
 * Manages the single-threaded Stockfish 19 WASM Web Worker, UCI handshake,
 * Multi-PV line aggregation, and safe cancellation when stepping rapidly.
 */
export class StockfishClient {
  constructor() {
    this.worker = null;
    this.readyPromise = null;
    this.isReady = false;
    this.currentMultiPv = 3;
    this.activeJob = null;
    this.pendingJob = null;
    this.requestSeq = 0;
    this.terminated = false;
  }

  init() {
    if (this.readyPromise) return this.readyPromise;
    if (this.terminated) {
      this.terminated = false;
    }

    this.readyPromise = new Promise((resolve, reject) => {
      try {
        const worker = new Worker(WORKER_PATH);
        this.worker = worker;

        let uciOk = false;

        const onInitMessage = (event) => {
          const line = typeof event.data === "string" ? event.data : "";
          if (!line) return;

          if (line === "uciok" && !uciOk) {
            uciOk = true;
            worker.postMessage("setoption name Hash value 32");
            worker.postMessage(`setoption name MultiPV value ${this.currentMultiPv}`);
            worker.postMessage("isready");
            return;
          }

          if (line === "readyok") {
            worker.removeEventListener("message", onInitMessage);
            worker.addEventListener("message", this.handleMessage);
            this.isReady = true;
            resolve();
          }
        };

        worker.addEventListener("message", onInitMessage);
        worker.addEventListener("error", (err) => {
          reject(new Error(err?.message || "Failed to start Stockfish WASM worker"));
        });

        worker.postMessage("uci");
      } catch (err) {
        reject(err);
      }
    });

    return this.readyPromise;
  }

  handleMessage = (event) => {
    const line = typeof event.data === "string" ? event.data : "";
    if (!line || !this.activeJob) return;

    const job = this.activeJob;

    if (line.startsWith("info ")) {
      if (job.superseded) return;
      const parsed = parseUciInfoLine(line, job.turn);
      if (!parsed) return;

      const translated = uciLineToSan(job.fen, parsed.pvUci, 7);
      job.linesMap.set(parsed.multipv, {
        multipv: parsed.multipv,
        depth: parsed.depth,
        score: parsed.score,
        pvUci: parsed.pvUci,
        sanText: translated.sanText,
        firstSan: translated.sanMoves[0] || null,
        firstMove: translated.firstMove,
      });

      const lines = Array.from(job.linesMap.values())
        .sort((a, b) => a.multipv - b.multipv)
        .slice(0, job.multiPv);

      job.latestDepth = Math.max(job.latestDepth, parsed.depth);
      job.latestLines = lines;

      job.onUpdate?.({
        depth: job.latestDepth,
        lines,
        bestMove: lines[0]?.firstMove || null,
        bestSan: lines[0]?.firstSan || null,
        score: lines[0]?.score || null,
      });
      return;
    }

    if (line.startsWith("bestmove")) {
      const bestUci = line.split(/\s+/)[1] || null;
      const finishedJob = job;
      this.activeJob = null;

      if (!finishedJob.superseded) {
        const lines = finishedJob.latestLines;
        finishedJob.resolve({
          bestUci: bestUci && bestUci !== "(none)" ? bestUci : null,
          bestMove: lines[0]?.firstMove || null,
          bestSan: lines[0]?.firstSan || null,
          score: lines[0]?.score || null,
          depth: finishedJob.latestDepth,
          lines,
        });
      } else {
        finishedJob.resolve(null);
      }

      if (this.pendingJob && !this.terminated) {
        const next = this.pendingJob;
        this.pendingJob = null;
        this.dispatchJob(next);
      }
    }
  };

  dispatchJob(job) {
    if (!this.worker || this.terminated) {
      job.resolve(null);
      return;
    }

    this.activeJob = job;
    if (this.currentMultiPv !== job.multiPv) {
      this.currentMultiPv = job.multiPv;
      this.worker.postMessage(`setoption name MultiPV value ${job.multiPv}`);
    }
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }

  /**
   * Evaluate a FEN. Supersedes any in-flight search cleanly before running.
   */
  async analyzePosition({ fen, depth = 15, multiPv = 3, onUpdate }) {
    if (this.terminated) return null;
    await this.init();
    if (this.terminated || !this.worker) return null;

    let turn = "w";
    try {
      turn = new Chess(fen).turn();
    } catch {
      return null;
    }

    const id = ++this.requestSeq;

    return new Promise((resolve) => {
      const job = {
        id,
        fen,
        turn,
        depth,
        multiPv,
        onUpdate,
        resolve,
        superseded: false,
        linesMap: new Map(),
        latestLines: [],
        latestDepth: 0,
      };

      if (this.activeJob) {
        this.activeJob.superseded = true;
        if (this.pendingJob) {
          this.pendingJob.resolve(null);
        }
        this.pendingJob = job;
        this.worker.postMessage("stop");
      } else {
        this.dispatchJob(job);
      }
    });
  }

  stop() {
    if (this.pendingJob) {
      this.pendingJob.resolve(null);
      this.pendingJob = null;
    }
    if (this.activeJob && this.worker) {
      this.activeJob.superseded = true;
      this.worker.postMessage("stop");
    }
  }

  terminate() {
    this.terminated = true;
    this.isReady = false;
    this.readyPromise = null;
    if (this.pendingJob) {
      this.pendingJob.resolve(null);
      this.pendingJob = null;
    }
    if (this.activeJob) {
      this.activeJob.superseded = true;
      this.activeJob.resolve(null);
      this.activeJob = null;
    }
    if (this.worker) {
      try {
        this.worker.postMessage("quit");
      } catch {
        // ignore
      }
      this.worker.terminate();
      this.worker = null;
    }
  }
}
