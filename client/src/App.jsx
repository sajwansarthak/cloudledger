import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { GuestOnly, RequireAuth } from './components/RouteGuards.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import { MonthProvider } from './context/MonthProvider.jsx';
import { ToastProvider } from './context/ToastProvider.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';

// Signed-in pages are loaded on demand, so the login screen does not download the
// charting library. Layout wraps them in <Suspense>.
const named = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const DashboardPage = named(() => import('./pages/DashboardPage.jsx'), 'DashboardPage');
const ProjectsPage = named(() => import('./pages/ProjectsPage.jsx'), 'ProjectsPage');
const ProjectDetailPage = named(() => import('./pages/ProjectDetailPage.jsx'), 'ProjectDetailPage');

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MonthProvider>
          <ToastProvider>
            <Routes>
              <Route element={<GuestOnly />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>
              <Route element={<RequireAuth />}>
                <Route element={<Layout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="projects" element={<ProjectsPage />} />
                  <Route path="projects/:projectId" element={<ProjectDetailPage />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ToastProvider>
        </MonthProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
