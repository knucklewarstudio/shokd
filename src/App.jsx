import { lazy, Suspense, useEffect, useState } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import MobileTabBar from '@/components/MobileTabBar';
import SoundEffects from '@/components/SoundEffects';
import RouteMusic from '@/components/RouteMusic';
import PresenceBeacon from '@/components/PresenceBeacon';
import HolidayTheme from '@/components/HolidayTheme';
import { ensureHolidayCards } from '@/game/holiday';
import { ensureCardSets } from '@/game/cardSets';
import { ensureMaps } from '@/game/mapRegistry';
import { ensureProperties } from '@/game/properties';
import { cn } from '@/lib/utils';
import { isSupabaseAuthEnabled } from '@/lib/supabaseAuthRedirects';
import '@/styles/app-wide-refresh.css';

// Pages load on demand so the game screen is the only thing the shell waits for.
const Home = lazy(() => import('@/pages/Home'));
const Play = lazy(() => import('@/pages/Play'));
const Tutorial = lazy(() => import('@/pages/Tutorial'));
const Deck = lazy(() => import('@/pages/Deck'));
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ClaimAccount = lazy(() => import('@/pages/ClaimAccount'));
const ClaimAccountComplete = lazy(() => import('@/pages/ClaimAccountComplete'));
const SupabaseAuthCallback = lazy(() => import('@/pages/SupabaseAuthCallback'));
const SupabaseCompleteProfile = lazy(() => import('@/pages/SupabaseCompleteProfile'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const Mfa = lazy(() => import('@/pages/Mfa'));
const OAuthConsent = lazy(() => import('@/pages/OAuthConsent'));
const Legal = lazy(() => import('@/pages/Legal'));
const Profile = lazy(() => import('@/pages/Profile'));
const Friends = lazy(() => import('@/pages/Friends'));
const History = lazy(() => import('@/pages/History'));
const Settings = lazy(() => import('@/pages/Settings'));
const Achievements = lazy(() => import('@/pages/Achievements'));
const Leaderboard = lazy(() => import('@/pages/Leaderboard'));
const Packs = lazy(() => import('@/pages/Packs'));
const Matches = lazy(() => import('@/pages/Matches'));
const Admin = lazy(() => import('@/pages/Admin'));
const TournamentHub = lazy(() => import('@/pages/TournamentHub'));

function RouteFallback() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-border border-t-foreground"></div>
    </div>
  );
}

/** Every screen of the app. Kept in one place so the tab bar and transitions wrap them all. */
const AppRoutes = () => (
  <Routes>
    {/* Home tab */}
    <Route path="/" element={<Home />} />
    {/* Play tab */}
    <Route path="/play" element={<Play />} />
    <Route path="/tutorial" element={<Tutorial />} />
    {/* Deck tab */}
    <Route path="/deck" element={<Deck />} />
    {/* Packs tab */}
    <Route path="/packs" element={<Packs />} />
    <Route path="/matches" element={<Matches />} />
    <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
      <Route path="/achievements" element={<Achievements />} />
    </Route>
    {/* Leaderboard tab */}
    <Route path="/leaderboard" element={<Leaderboard />} />
    {/* Profile tab */}
    <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
      <Route path="/profile" element={<Profile />} />
      <Route path="/friends" element={<Friends />} />
      <Route path="/history" element={<History />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/tournaments/:tournamentId" element={<TournamentHub />} />
    </Route>
    {/* Auth */}
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/claim-account" element={<ClaimAccount />} />
    <Route path="/claim-account/complete" element={<ClaimAccountComplete />} />
    <Route path="/auth/callback" element={isSupabaseAuthEnabled ? <SupabaseAuthCallback /> : <Navigate to="/login" replace />} />
    <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
      <Route path="/complete-profile" element={isSupabaseAuthEnabled ? <SupabaseCompleteProfile /> : <Navigate to="/" replace />} />
    </Route>
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/mfa" element={isSupabaseAuthEnabled ? <Navigate to="/settings" replace /> : <Mfa />} />
    <Route path="/oauth/consent" element={<OAuthConsent />} />
    {/* Legal */}
    <Route path="/legal" element={<Legal />} />
    <Route path="/legal/:slug" element={<Legal />} />
    <Route path="*" element={<PageNotFound />} />
  </Routes>
);

const AnimatedApp = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  // The game screen keeps fixed HUD pieces, so it only fades.
  const slide = !reduceMotion && !location.pathname.startsWith('/play');

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          className={cn(isAuthenticated && 'pb-tabbar md:pb-0')}
          initial={slide ? { opacity: 0, x: 10 } : { opacity: 0 }}
          animate={{ opacity: 1, x: 0 }}
          exit={slide ? { opacity: 0, x: -6 } : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' }}
        >
          <Suspense fallback={<RouteFallback />}>
            <AppRoutes />
          </Suspense>
        </motion.div>
      </AnimatePresence>
      <MobileTabBar />
    </>
  );
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const [cardsReady, setCardsReady] = useState(false);

  // Card sets built in the admin panel join the catalogue before any page reads it.
  useEffect(() => {
    ensureHolidayCards();
    Promise.all([ensureCardSets(), ensureMaps(), ensureProperties()]).finally(() => setCardsReady(true));
  }, []);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth || !cardsReady) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-border border-t-foreground"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <>
      <RouteMusic />
      <PresenceBeacon />
      <AnimatedApp />
    </>
  );
};

function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router basename={import.meta.env.BASE_URL}>
          <ScrollToTop />
          <SoundEffects />
          <HolidayTheme />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
