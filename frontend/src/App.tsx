import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './lib/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Workspaces from './pages/Workspaces';
import WorkspaceDetail from './pages/WorkspaceDetail';
import Metrics from './pages/Metrics';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route 
          path="/workspaces" 
          element={
            <ProtectedRoute>
              <Workspaces />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/workspaces/:id" 
          element={
            <ProtectedRoute>
              <WorkspaceDetail />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/metrics" 
          element={
            <ProtectedRoute>
              <Metrics />
            </ProtectedRoute>
          } 
        />
        <Route path="*" element={<Navigate to="/workspaces" />} />
      </Routes>
    </Router>
  );
}

export default App;
