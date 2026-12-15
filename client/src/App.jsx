import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Register from "./pages/register";
import Lobby from "./pages/lobby";
import Game from "./pages/game";
import Home from "./pages/home";
import PvcLobby from "./pages/pvc/PvcLobby";
import PvcGame from "./pages/pvc/PvcGame";
import ForgotPassword from "./pages/forgotpassword";
import ResetPassword from "./pages/resetpassword";
import History from "./pages/history";
import Analysis from "./pages/analysis";
import Profile from "./pages/profile";
import Friends from "./pages/friends";
import ToastContainer from "./components/ToastContainer";
import ChallengeNotifier from "./components/ChallengeNotifier";
import AmbientLoungeBg from "./components/AmbientLoungeBg";

function hasValidToken() {
  const token = localStorage.getItem("token");
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function ProtectedRoute({ children }) {
  if (!hasValidToken()) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  if (hasValidToken()) {
    return <Navigate to="/home" replace />;
  }
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <div className="relative min-h-screen">
        <AmbientLoungeBg />
        <ToastContainer />
        <ChallengeNotifier />
        <div className="relative z-10 min-h-screen">
          <Routes>
        <Route
          path="/"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <Register />
            </PublicOnlyRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lobby"
          element={
            <ProtectedRoute>
              <Lobby />
            </ProtectedRoute>
          }
        />
        <Route
          path="/game/:gameId"
          element={
            <ProtectedRoute>
              <Game />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pvc"
          element={
            <ProtectedRoute>
              <PvcLobby />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pvc/game/:gameId"
          element={
            <ProtectedRoute>
              <PvcGame />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analysis"
          element={
            <ProtectedRoute>
              <Analysis />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analysis/:gameId"
          element={
            <ProtectedRoute>
              <Analysis />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/friends"
          element={
            <ProtectedRoute>
              <Friends />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to={hasValidToken() ? "/home" : "/"} replace />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
