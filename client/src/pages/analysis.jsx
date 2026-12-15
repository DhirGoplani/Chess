import { useParams } from "react-router-dom";
import AnalysisView from "../analysis/AnalysisView";

export default function Analysis() {
  const { gameId } = useParams();
  return <AnalysisView key={gameId || "pgn"} gameId={gameId} />;
}
