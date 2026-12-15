import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import Square from "./square";
import Piece from "./piece";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

const TYPE_MAP = { p: "P", n: "N", b: "B", r: "R", q: "Q", k: "K" };
const PROMOTION_CHOICES = [
  { code: "q", label: "Queen" },
  { code: "r", label: "Rook" },
  { code: "b", label: "Bishop" },
  { code: "n", label: "Knight" },
];

export default function Board({
  chess,
  playerColour = "white",
  orientation = null,
  onMove,
  lastMove,
  hintArrow = null,
  engineThinking = false,
  readOnly = false,
  size,
}) {
  const [selected, setSelected] = useState(null);
  const [legalDests, setLegalDests] = useState([]);
  const [premove, setPremove] = useState(null);
  const [promotionPending, setPromotionPending] = useState(null);
  const [lastDraggedMove, setLastDraggedMove] = useState(null);

  // Drag state
  const [dragState, setDragState] = useState(null);
  const dragRef = useRef(null);

  const wrapperRef = useRef(null);
  const [renderedWidth, setRenderedWidth] = useState(size || 512);

  const viewColour = orientation || playerColour;
  const board = chess.board();
  const isPlayerTurn =
    !readOnly && !engineThinking && (chess.turn() === "w") === (playerColour === "white");

  const effectiveSelected = readOnly ? null : selected;
  const effectiveLegalDests = useMemo(() => (readOnly ? [] : legalDests), [readOnly, legalDests]);
  const effectivePremove = readOnly ? null : premove;
  const effectivePromotion = readOnly ? null : promotionPending;

  const displayRanks = useMemo(
    () => (viewColour === "black" ? [...RANKS].reverse() : RANKS),
    [viewColour]
  );
  const displayFiles = useMemo(
    () => (viewColour === "black" ? [...FILES].reverse() : FILES),
    [viewColour]
  );

  // Measure board container responsively
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        if (w > 0) setRenderedWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sqPx = renderedWidth / 8;

  // Execute queued premove asynchronously when turn returns
  useEffect(() => {
    if (!isPlayerTurn || !effectivePremove) return;
    const pm = effectivePremove;
    const timer = setTimeout(() => {
      setPremove(null);
      const moves = chess.moves({ verbose: true });
      const legal = moves.some((m) => m.from === pm.from && m.to === pm.to);
      if (legal) {
        onMove(pm.from, pm.to, pm.promotion);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [isPlayerTurn, effectivePremove, chess, onMove]);

  const checkSquare = useMemo(() => {
    if (!chess.isCheck()) return null;
    const turn = chess.turn();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === "k" && p.color === turn) {
          return FILES[c] + RANKS[r];
        }
      }
    }
    return null;
  }, [chess, board]);

  const slideVector = useMemo(() => {
    if (!lastMove?.from || !lastMove?.to) return null;
    if (
      lastDraggedMove &&
      lastDraggedMove.from === lastMove.from &&
      lastDraggedMove.to === lastMove.to
    ) {
      return null;
    }
    const fromCol = displayFiles.indexOf(lastMove.from[0]);
    const fromRow = displayRanks.indexOf(lastMove.from[1]);
    const toCol = displayFiles.indexOf(lastMove.to[0]);
    const toRow = displayRanks.indexOf(lastMove.to[1]);
    if (fromCol === -1 || toCol === -1 || fromRow === -1 || toRow === -1) return null;
    const x = (fromCol - toCol) * sqPx;
    const y = (fromRow - toRow) * sqPx;
    if (x === 0 && y === 0) return null;
    return { sq: lastMove.to, x, y, key: `${lastMove.from}-${lastMove.to}-${chess.history().length}` };
  }, [lastMove, lastDraggedMove, displayFiles, displayRanks, sqPx, chess]);

  const getSquareFromPoint = useCallback(
    (clientX, clientY) => {
      const el = wrapperRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return displayFiles[col] + displayRanks[row];
    },
    [displayFiles, displayRanks]
  );

  const attemptMove = useCallback(
    (from, to, viaDrag = false) => {
      if (readOnly) return false;

      if (!isPlayerTurn) {
        if (from === to) return false;
        const movingPiece = chess.get(from);
        if (!movingPiece || (movingPiece.color === "w") !== (playerColour === "white")) return false;
        const isPromotion =
          movingPiece.type === "p" &&
          ((playerColour === "white" && to[1] === "8") ||
            (playerColour === "black" && to[1] === "1"));
        setSelected(null);
        setLegalDests([]);
        setPremove({ from, to, promotion: isPromotion ? "q" : undefined });
        return true;
      }

      const legalMoves = chess.moves({ square: from, verbose: true });
      const matching = legalMoves.find((m) => m.to === to);
      if (!matching) return false;

      const movingPiece = chess.get(from);
      const isPromotion =
        movingPiece?.type === "p" &&
        ((playerColour === "white" && to[1] === "8") ||
          (playerColour === "black" && to[1] === "1"));

      setSelected(null);
      setLegalDests([]);

      if (isPromotion) {
        setPromotionPending({ from, to, color: movingPiece.color });
        return true;
      }

      setLastDraggedMove(viaDrag ? { from, to } : null);
      onMove(from, to, undefined);
      return true;
    },
    [readOnly, isPlayerTurn, chess, playerColour, onMove]
  );

  const handleSquareClick = useCallback(
    (square) => {
      if (readOnly) return;
      const piece = chess.get(square);

      if (!isPlayerTurn) {
        if (!effectiveSelected) {
          if (!piece || (piece.color === "w") !== (playerColour === "white")) {
            setPremove(null);
            return;
          }
          setSelected(square);
          return;
        }

        if (effectiveSelected === square) {
          setSelected(null);
          setPremove(null);
          return;
        }

        if (piece && (piece.color === "w") === (playerColour === "white")) {
          setSelected(square);
          return;
        }

        attemptMove(effectiveSelected, square, false);
        return;
      }

      if (effectivePremove) setPremove(null);

      if (!effectiveSelected) {
        if (!piece || (piece.color === "w") !== (playerColour === "white")) return;
        const moves = chess.moves({ square, verbose: true });
        setSelected(square);
        setLegalDests(moves.map((m) => m.to));
        return;
      }

      if (effectiveSelected === square) {
        setSelected(null);
        setLegalDests([]);
        return;
      }

      if (piece && (piece.color === "w") === (playerColour === "white")) {
        const moves = chess.moves({ square, verbose: true });
        setSelected(square);
        setLegalDests(moves.map((m) => m.to));
        return;
      }

      if (effectiveLegalDests.includes(square)) {
        attemptMove(effectiveSelected, square, false);
        return;
      }

      setSelected(null);
      setLegalDests([]);
    },
    [
      readOnly,
      isPlayerTurn,
      chess,
      playerColour,
      effectiveSelected,
      effectivePremove,
      effectiveLegalDests,
      attemptMove,
    ]
  );

  const handleSquarePointerDown = useCallback(
    (e, square) => {
      if (readOnly || effectivePromotion) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;

      const piece = chess.get(square);
      const isOwnPiece = piece && (piece.color === "w") === (playerColour === "white");

      if (!isOwnPiece) {
        handleSquareClick(square);
        return;
      }

      const startX = e.clientX;
      const startY = e.clientY;
      const moves = isPlayerTurn ? chess.moves({ square, verbose: true }).map((m) => m.to) : [];

      dragRef.current = {
        from: square,
        piece,
        startX,
        startY,
        active: false,
        moves,
      };

      const onPointerMove = (moveEvt) => {
        const cur = dragRef.current;
        if (!cur) return;
        const dist = Math.hypot(moveEvt.clientX - cur.startX, moveEvt.clientY - cur.startY);
        if (!cur.active && dist >= 5) {
          cur.active = true;
          setSelected(cur.from);
          setLegalDests(cur.moves);
        }
        if (cur.active) {
          const hoverSq = getSquareFromPoint(moveEvt.clientX, moveEvt.clientY);
          setDragState({
            from: cur.from,
            piece: cur.piece,
            clientX: moveEvt.clientX,
            clientY: moveEvt.clientY,
            hoverSq,
            active: true,
          });
        }
      };

      const cleanupListeners = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
      };

      const onPointerUp = (upEvt) => {
        cleanupListeners();
        const cur = dragRef.current;
        dragRef.current = null;
        setDragState(null);
        if (!cur) return;

        if (!cur.active) {
          handleSquareClick(cur.from);
          return;
        }

        const targetSq = getSquareFromPoint(upEvt.clientX, upEvt.clientY);
        if (targetSq && targetSq !== cur.from) {
          const moved = attemptMove(cur.from, targetSq, true);
          if (!moved) {
            setSelected(null);
            setLegalDests([]);
          }
        }
      };

      const onPointerCancel = () => {
        cleanupListeners();
        dragRef.current = null;
        setDragState(null);
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
    },
    [
      readOnly,
      effectivePromotion,
      chess,
      playerColour,
      isPlayerTurn,
      handleSquareClick,
      getSquareFromPoint,
      attemptMove,
    ]
  );

  const handlePromotionChoice = useCallback(
    (pieceCode) => {
      if (!effectivePromotion) return;
      const { from, to } = effectivePromotion;
      setPromotionPending(null);
      setLastDraggedMove(null);
      onMove(from, to, pieceCode);
    },
    [effectivePromotion, onMove]
  );

  const promoBtnSize = Math.min(Math.max(sqPx * 0.9, 44), 64);

  return (
    <div
      ref={wrapperRef}
      onContextMenu={(e) => {
        e.preventDefault();
        setPremove(null);
        setSelected(null);
        setLegalDests([]);
      }}
      style={{
        maxWidth: size ? `${size}px` : "560px",
        touchAction: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
      className="relative w-full aspect-square rounded-2xl overflow-hidden p-1.5 sm:p-2 cm-glass-primary border border-[#F3EBDD]/15 shadow-[0_22px_56px_rgba(0,0,0,0.55)] shrink-0"
    >
      <div className="relative grid grid-cols-8 grid-rows-8 w-full h-full rounded-xl overflow-hidden ring-1 ring-[#241D17]/80">
        {displayRanks.map((rank, ri) =>
          displayFiles.map((file, fi) => {
            const square = file + rank;
            const colIndex = FILES.indexOf(file);
            const rowIndex = RANKS.indexOf(rank);
            const isLight = (rowIndex + colIndex) % 2 === 0;
            const piece = board[rowIndex]?.[colIndex];

            const isSelected = effectiveSelected === square;
            const isPremove =
              effectivePremove &&
              (effectivePremove.from === square || effectivePremove.to === square);
            const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
            const isCheck = checkSquare === square;
            const hasLegal = effectiveLegalDests.includes(square);
            const legalMove = hasLegal ? (piece ? "capture" : "move") : null;
            const isDraggedOrigin = dragState?.active && dragState.from === square;
            const isDragTarget =
              dragState?.active &&
              dragState.hoverSq === square &&
              (hasLegal || !isPlayerTurn);

            const slideFrom =
              slideVector && slideVector.sq === square
                ? { x: slideVector.x, y: slideVector.y }
                : null;

            return (
              <Square
                key={square}
                square={square}
                isLight={isLight}
                isSelected={isSelected}
                isPremove={!!isPremove}
                isLastMove={!!isLastMove}
                isCheck={isCheck}
                isDragTarget={!!isDragTarget}
                legalMove={legalMove}
                rank={rank}
                file={file}
                showRank={fi === 0}
                showFile={ri === 7}
                onPointerDown={(e) => handleSquarePointerDown(e, square)}
              >
                {piece && (
                  <Piece
                    key={slideFrom ? slideVector.key : `${piece.color}-${piece.type}`}
                    type={TYPE_MAP[piece.type]}
                    color={piece.color === "w" ? "white" : "black"}
                    isHidden={isDraggedOrigin}
                    slideFrom={slideFrom}
                  />
                )}
              </Square>
            );
          })
        )}

        {/* Engine Best-Move Hint Arrow */}
        {hintArrow?.from && hintArrow?.to && (() => {
          const fi = displayFiles.indexOf(hintArrow.from[0]);
          const ri = displayRanks.indexOf(hintArrow.from[1]);
          const ti = displayFiles.indexOf(hintArrow.to[0]);
          const tri = displayRanks.indexOf(hintArrow.to[1]);
          if (fi < 0 || ri < 0 || ti < 0 || tri < 0) return null;

          const x1 = fi * 100 + 50;
          const y1 = ri * 100 + 50;
          const x2 = ti * 100 + 50;
          const y2 = tri * 100 + 50;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const endX = x2 - (dx / len) * 20;
          const endY = y2 - (dy / len) * 20;

          return (
            <svg
              aria-hidden="true"
              viewBox="0 0 800 800"
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            >
              <defs>
                <marker
                  id="cm-best-move-head"
                  markerWidth="4.2"
                  markerHeight="4.2"
                  refX="2.5"
                  refY="2.1"
                  orient="auto"
                >
                  <polygon points="0 0, 4.2 2.1, 0 4.2" fill="rgba(197, 164, 109, 0.9)" />
                </marker>
              </defs>
              <line
                x1={x1}
                y1={y1}
                x2={endX}
                y2={endY}
                stroke="rgba(197, 164, 109, 0.85)"
                strokeWidth="16"
                strokeLinecap="round"
                markerEnd="url(#cm-best-move-head)"
              />
            </svg>
          );
        })()}
      </div>

      {/* Floating Dragged Piece */}
      {dragState?.active && dragState.piece && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: `${dragState.clientX - sqPx / 2}px`,
            top: `${dragState.clientY - sqPx / 2}px`,
            width: `${sqPx}px`,
            height: `${sqPx}px`,
            pointerEvents: "none",
            zIndex: 100,
          }}
          className="flex items-center justify-center"
        >
          <Piece
            type={TYPE_MAP[dragState.piece.type]}
            color={dragState.piece.color === "w" ? "white" : "black"}
            isDragging={true}
          />
        </div>
      )}

      {/* Pawn Promotion Picker */}
      {effectivePromotion && (
        <div
          onClick={() => setPromotionPending(null)}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-30 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cm-glass-modal rounded-2xl p-4 text-center max-w-full"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#B8AD9D] mb-3">
              Promote Pawn
            </div>
            <div className="flex gap-2">
              {PROMOTION_CHOICES.map(({ code, label }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handlePromotionChoice(code)}
                  title={label}
                  aria-label={`Promote to ${label}`}
                  style={{ width: `${promoBtnSize}px`, height: `${promoBtnSize}px` }}
                  className="cm-btn flex items-center justify-center rounded-xl cm-glass-inset hover:border-[#C5A46D] hover:bg-[#84966A]/25 cursor-pointer"
                >
                  <Piece
                    type={TYPE_MAP[code]}
                    color={effectivePromotion.color === "w" ? "white" : "black"}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
