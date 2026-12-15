import { useState } from "react";
import { IconZap, IconX } from "../components/Icons";

/**
 * Glassmorphic PGN importer card allowing any Chess.com, Lichess, or OTB PGN
 * to be loaded directly into Stockfish 19 WASM analysis.
 */
export default function PgnImportCard({ onImport, onCancel = null, initialPgn = "" }) {
  const [text, setText] = useState(initialPgn);
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    try {
      onImport(text);
    } catch (err) {
      setError(err?.message || "Unable to parse PGN.");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-2xl mx-auto rounded-2xl cm-glass-primary p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-editorial text-xl font-bold text-[#F3EBDD]">
            Import PGN for Stockfish Analysis
          </h2>
          <p className="text-xs text-[#B8AD9D] mt-1">
            Paste any Chess.com, Lichess, or standard PGN to analyze every move locally with Stockfish 19 WASM.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close PGN importer"
            className="cm-btn w-8 h-8 rounded-lg cm-glass-inset flex items-center justify-center text-[#B8AD9D] hover:text-[#F3EBDD] cursor-pointer shrink-0"
          >
            <IconX size={15} />
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="cm-pgn-input"
          className="block font-heading text-xs font-bold uppercase tracking-wider text-[#B8AD9D]"
        >
          PGN Text
        </label>
        <textarea
          id="cm-pgn-input"
          rows={8}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError("");
          }}
          placeholder={`[Event "Live Chess"]\n[White "Player1"]\n[Black "Player2"]\n1. e4 e5 2. Nf3 Nc6 ...`}
          aria-describedby={error ? "cm-pgn-error" : undefined}
          className="w-full rounded-xl cm-glass-inset px-3.5 py-3 text-xs font-mono-num text-[#F3EBDD] placeholder-[#B8AD9D]/50 focus:outline-none focus:border-[#C5A46D]/65 resize-y"
        />
        {error && (
          <p id="cm-pgn-error" role="alert" className="text-xs text-[#E8968F] font-medium">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="cm-btn px-4 py-2.5 rounded-xl cm-glass-inset text-xs font-semibold text-[#B8AD9D] hover:text-[#F3EBDD] cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="cm-btn px-5 py-2.5 rounded-xl bg-[#84966A] hover:bg-[#A6B58A] text-[#241D17] text-xs font-bold flex items-center gap-2 cursor-pointer"
        >
          <IconZap size={15} />
          <span>Analyze with Stockfish 19</span>
        </button>
      </div>
    </form>
  );
}
