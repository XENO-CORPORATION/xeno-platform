import React, { useEffect } from 'react';
import PlatformNotifications from './components/platform/Notifications';
import { ConfirmActionHost } from './components/platform/confirmAction';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { isEmbeddedChatPath, isWorkspaceEmbed, leaveEmbed } from './lib/workspaceEmbed';

import Home3 from "./pages/Home3";
import HomeV21Redirect from "./pages/HomeV21Redirect";
import StaticDocRedirect from "./pages/StaticDocRedirect";
import { lazyRoute } from './components/platform/lazyRoute';

const ProductPage = lazyRoute(() => import('./pages/ProductPage'));
const PublicProjects = lazyRoute(() => import('./pages/PublicProjects'));
const ProductReleases = lazyRoute(() => import('./pages/ProductReleases'));
const ProductReleaseDetail = lazyRoute(() => import('./pages/ProductReleaseDetail'));
const ProductDownload = lazyRoute(() => import('./pages/ProductDownload'));
const ProductPrivacy = lazyRoute(() => import('./pages/ProductPrivacy'));
const ProductsIndex = lazyRoute(() => import('./pages/ProductsIndex'));
const ReleaseNotes = lazyRoute(() => import('./pages/ReleaseNotes'));
const Blog = lazyRoute(() => import('./pages/Blog'));
const BlogPost = lazyRoute(() => import('./pages/BlogPost'));
const Learn = lazyRoute(() => import('./pages/Learn'));
const LearnTutorial = lazyRoute(() => import('./pages/LearnTutorial'));
const Privacy = lazyRoute(() => import('./pages/Privacy'));
const Terms = lazyRoute(() => import('./pages/Terms'));
const Support = lazyRoute(() => import('./pages/Support'));
const Features = lazyRoute(() => import('./pages/Features'));
const Pricing = lazyRoute(() => import('./pages/Pricing'));
const OpenSource = lazyRoute(() => import('./pages/OpenSource'));
const Roadmap = lazyRoute(() => import('./pages/Roadmap'));
const Templates = lazyRoute(() => import('./pages/Templates'));
const ApiReference = lazyRoute(() => import('./pages/ApiReference'));
const About = lazyRoute(() => import('./pages/About'));
const Careers = lazyRoute(() => import('./pages/Careers'));
const Press = lazyRoute(() => import('./pages/Press'));
const Partners = lazyRoute(() => import('./pages/Partners'));
const Security = lazyRoute(() => import('./pages/Security'));
const Refunds = lazyRoute(() => import('./pages/Refunds'));
const Cookies = lazyRoute(() => import('./pages/Cookies'));
const Withdrawal = lazyRoute(() => import('./pages/Withdrawal'));
const Impressum = lazyRoute(() => import('./pages/Impressum'));
const OverviewPage = lazyRoute(() => import('./pages/Overview'));

/* Deferred routes, chosen from a measurement of the entry chunk rather than from
 * a guess about which page "looks heavy" (scripts/entry-chunk-inventory.mjs).
 *
 * The docs and forum routes are what pulled the markdown toolchain — katex at
 * ~600 KB, parse5 at ~273 KB via rehype-raw, react-syntax-highlighter, and the
 * whole unified/micromark/mdast pipeline — into the bundle every visitor
 * downloads, along with all sixteen src/content/docs modules. None of it is
 * reachable from the homepage, and every byte of it was on the homepage.
 *
 * `/` stays EAGER on purpose: deferring the route a first-time visitor actually
 * lands on trades a smaller download for a blank frame plus a second round trip,
 * which is worse on exactly the connection this is meant to help.
 *
 * There is now exactly ONE homepage. `/v1` and `/v2` — with their whole
 * `components/landing/` and `components/landing-v2/` chromes — were removed
 * 2026-09-12. Each was a second, unmaintained copy of the marketing shell,
 * and both had drifted: neither header read auth state at all (zero useAuth
 * references in either), so a signed-in visitor still got an acquisition CTA
 * — v2's literally said "Sign in" — after the real header was fixed to know
 * who you are. `/v3` stays as an alias for `/` — it renders the SAME component,
 * so it is a spelling of the live homepage, not a copy that can rot. */
const Marketplace = lazyRoute(() => import('./pages/Marketplace'));
const Forum = lazyRoute(() => import('./pages/Forum'));
const ForumThread = lazyRoute(() => import('./pages/ForumThread'));
const ForumNew = lazyRoute(() => import('./pages/ForumNew'));
const ForumModeration = lazyRoute(() => import('./pages/ForumModeration'));
const RemoteRuns = lazyRoute(() => import('./pages/RemoteRuns'));
const ComputeConsole = lazyRoute(() => import('./pages/ComputeConsole'));
const COMPUTE_TAB_PATHS: Record<string, string> = { machines: '/', nodes: '/pool', marketplace: '/rent', earnings: '/earnings' };
function ComputeHostRedirect() {
  React.useEffect(() => {
    const h = window.location.hostname;
    if (h === 'xenosystem.ai' || h === 'www.xenosystem.ai' || h === 'xenostudio.ai' || h === 'www.xenostudio.ai') {
      const tab = new URLSearchParams(window.location.search).get('tab') || '';
      const path = COMPUTE_TAB_PATHS[tab] || '/';
      window.location.replace(`https://compute.xenosystem.ai${path}`);
    }
  }, []);
  const h = typeof window !== 'undefined' ? window.location.hostname : '';
  if (h === 'xenosystem.ai' || h === 'www.xenosystem.ai' || h === 'xenostudio.ai' || h === 'www.xenostudio.ai') {
    return null;
  }
  return <ComputeConsole />;
}
const DocsHome = lazyRoute(() => import('./pages/DocsHome'));
const ProductDocs = lazyRoute(() => import('./pages/ProductDocs'));
const ProductDocsRedirect = lazyRoute(
  () => import('./pages/ProductDocs').then((m) => ({ default: m.ProductDocsRedirect })),
);
const SharedChatView = lazyRoute(() => import('./pages/SharedChatView'));
import { OSStateProvider } from './components/os/OSStateContext';
const OSAuthInterface = lazyRoute(() => import('./components/os/OSAuthInterface'));
const OSHomeInterface = lazyRoute(() => import('./components/os/OSHomeInterface'));
const OSAuthWithContainers = lazyRoute(() => import('./components/dashboard/OSAuthWithContainers').then(module => ({ default: module.OSAuthWithContainers })));
const OSContainerWizard = lazyRoute(() => import('./components/os/OSContainerWizard'));
const JoinSession = lazyRoute(() => import('./components/os/JoinSession'));
import { AuthProvider } from './contexts/AuthContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import { CollaborationProvider } from './contexts/CollaborationContext';
import ProtectedRoute from './components/auth/ProtectedRoute';

// Auth layout with shared video panel
import AuthLayout from './components/layouts/AuthLayout';
const AuthContent = lazyRoute(() => import('./pages/AuthContent'));
const AuthRouteAlias = lazyRoute(() => import('./pages/AuthRouteAlias'));
const ActivateAccount = lazyRoute(() => import('./pages/ActivateAccount'));
const Onboarding = lazyRoute(() => import('./pages/Onboarding'));
const DownloadResume = lazyRoute(() => import('./pages/DownloadResume'));
const DeviceAuthContent = lazyRoute(() => import('./pages/DeviceAuthContent'));
const AccountConnected = lazyRoute(() => import('./pages/AccountConnected'));
const ContactContent = lazyRoute(() => import('./pages/ContactContent'));
const ForgotPassword = lazyRoute(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyRoute(() => import('./pages/ResetPassword'));
const VerifyEmail = lazyRoute(() => import('./pages/VerifyEmail'));

// Import MultiChatContainer for standalone xeno-chat.com domain
const MultiChatContainer = lazyRoute(() => import('./components/playground/Chat/MultiChatContainer'));


// Lazy load StudioVideoCanvas for standalone canvas page
const StudioVideoCanvas = lazyRoute(() =>
  import('./components/playground/Studio/VideoStudio')
    .then(module => ({ default: module.StudioVideoCanvas }))
);

// Domain detection for xeno-chat.com standalone chat interface
const isXenoChatDomain = typeof window !== 'undefined' &&
  (window.location.hostname === 'xeno-chat.com' ||
   window.location.hostname === 'www.xeno-chat.com' ||
   window.location.hostname === 'chat.xeno-studio.com');

/**
 * Keep the compact conversation URLs shareable without asking OverviewPage's
 * nested router to match a path outside `/overview/*`. A same-page chat can
 * safely use `/c/:id`, but a hard reload must first enter the canonical route
 * so the conversation component mounts and hydrates the persisted messages.
 */
/** /workspace/... is the XENO workspace, served as its own page; a link or navigate() to it loads that page. */
const LeaveToWorkspace: React.FC = () => {
  const location = useLocation();
  React.useEffect(() => { window.location.replace(location.pathname + location.search + location.hash); }, [location.pathname, location.search, location.hash]);
  return null;
};

const ConversationRouteRedirect: React.FC = () => {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const target = conversationId
    ? `/chat/c/${encodeURIComponent(conversationId)}`
    : '/chat';
  return <Navigate to={target} replace />;
};

const LibraryRouteRedirect: React.FC = () => {
  const location = useLocation();
  return <Navigate to={`/chat/library${location.search}`} replace />;
};

/**
 * Project workspaces use a compact URL while navigating inside chat. A hard
 * reload must enter Overview's nested router so the same workspace component
 * mounts, reloads the account-owned project, and restores its backend data.
 */
const ProjectRouteRedirect: React.FC = () => {
  const { projectId, conversationId } = useParams<{ projectId?: string; conversationId?: string }>();
  const target = projectId && conversationId
    ? `/chat/projects/${encodeURIComponent(projectId)}/c/${encodeURIComponent(conversationId)}`
    : projectId
      ? `/chat/projects/${encodeURIComponent(projectId)}`
      : '/chat/projects';
  return <Navigate to={target} replace />;
};


/**
 * Inside the XENO workspace's chat frame (src/lib/workspaceEmbed.ts) this app shows the chat and nothing
 * else. Any other page it is sent to - sign-in, onboarding, billing, a product page - belongs to the
 * whole tab, so the tab goes there instead of the frame showing a second site inside the workspace.
 */
function WorkspaceEmbedGuard(): null {
  const location = useLocation();
  const embedded = isWorkspaceEmbed();
  React.useEffect(() => {
    if (embedded && !isEmbeddedChatPath(location.pathname)) leaveEmbed(location.pathname + location.search + location.hash);
  }, [embedded, location.pathname, location.search, location.hash]);
  return null;
}

function App() {
  // Fix iOS Safari 100vh issue
  useEffect(() => {
    const setHeight = () => {
      document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
    };

    setHeight();
    window.addEventListener('resize', setHeight);
    window.addEventListener('orientationchange', setHeight);

    return () => {
      window.removeEventListener('resize', setHeight);
      window.removeEventListener('orientationchange', setHeight);
    };
  }, []);

  // Render standalone chat interface for xeno-chat.com domain
  if (isXenoChatDomain) {
    return (
      <AuthProvider>
        {/* Mounted in BOTH shells. A notification surface that exists in only one
            of them fails silently in the other, which is how the Hub unsigned
            badge ended up telling exactly the wrong half of its audience. */}
        <PlatformNotifications />
        <ConfirmActionHost />
        <Routes>
          {/* Standalone Chat Interface - Full viewport */}
          <Route path="/" element={
            <ProtectedRoute>
              <div className="w-full h-screen bg-[#0a0a0b]">
                <MultiChatContainer isStandalone={true} />
              </div>
            </ProtectedRoute>
          } />

          {/* Authentication Page */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<AuthContent mode="signin" />} />
            <Route path="/signup" element={<AuthContent mode="signup" />} />
            <Route path="/auth" element={<AuthRouteAlias />} />
          </Route>

          {/* Catch-all: redirect to chat */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    );
  }

  // Default: the full xenostudio.ai experience
  return (
    <AuthProvider>
      <WorkspaceEmbedGuard />
      <PlatformNotifications />
      <ConfirmActionHost />
      <WorkspaceProvider>
      <CollaborationProvider>
        <OSStateProvider>
          <Routes>
            {/* Landing: nginx serves the static Home v21 document at `/`; this hands in-app navigation to it. /v3 keeps the previous React homepage. */}
            <Route path="/" element={<HomeV21Redirect />} />
            <Route path="/v3" element={<Home3 />} />{/* alias — keep existing links working */}
            <Route path="/marketplace" element={<Marketplace />} />
            {/* Product pages — registry-driven, one template for all products */}
            <Route path="/products" element={<StaticDocRedirect to="/products" />} />
            <Route path="/product/:slug" element={<ProductPage />} />
            <Route path="/product/:slug/download" element={<ProductDownload />} />
            <Route path="/product/:slug/releases" element={<ProductReleases />} />
            <Route path="/product/:slug/releases/:version" element={<ProductReleaseDetail />} />
            {/* Canonical docs live under /docs — redirect the per-product path in. */}
            <Route path="/product/:slug/docs" element={<ProductDocsRedirect />} />
            {/* Per-product privacy policy. A web-store listing needs a stable
                public URL for a policy describing what THAT product does with
                your data. Products with no authored policy redirect to the
                platform-wide /privacy, so this path is never a dead end. */}
            <Route path="/product/:slug/privacy" element={<ProductPrivacy />} />
            {/* XENO Swarm was renamed to XENO Anima — keep old links working. */}
            <Route path="/product/swarm" element={<Navigate to="/product/anima" replace />} />
            {/* Legacy /download retired → the Hub download page (client-side, so
                in-app links like the header Download button land there too). */}
            <Route path="/download" element={<Navigate to="/product/hub/download" replace />} />
            {/* /product/extension/download is UNROUTED, and the reason recorded
                here no longer holds. It said the R2 feed
                (apps/extension/releases.json) "was withdrawn and now 404s", so
                the page could only render an error. Measured 2026-09-12: that
                feed answers 200 and serves stable 1.2.0. src/pages/
                ExtensionDownload.tsx still exists (618 lines), and both
                server/services/extensionReleaseService.js and
                scripts/publish-extension-releases.mjs name it as the consumer
                they keep their shape in parity with — so a live pipeline feeds
                a page nothing can reach. Restoring the route is a product
                decision (the catalog has extension at delivery:'soon' with an
                externalUrl), not a cleanup; until it is made this falls through
                to /product/:slug/download, which redirects to the product page. */}
            <Route path="/releases/:version" element={<ReleaseNotes />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/learn/:slug" element={<LearnTutorial />} />
            {/* XENO Forum. Only :shortId resolves a thread — the trailing slug is
                decorative, so a retitled thread never breaks a citation (SPEC D9).
                /community redirects in because that is what people type and what
                inbound links will use. */}
            <Route path="/forum" element={<Forum />} />
            <Route path="/forum/new" element={<ForumNew />} />
            <Route path="/forum/moderation" element={<ForumModeration />} />
            <Route path="/forum/t/:shortId" element={<ForumThread />} />
            <Route path="/forum/t/:shortId/:slug" element={<ForumThread />} />
            <Route path="/community" element={<Navigate to="/forum" replace />} />
            <Route path="/remote/runs" element={
              <ProtectedRoute>
                <RemoteRuns />
              </ProtectedRoute>
            } />
            <Route path="/compute" element={
              <ProtectedRoute>
                <ComputeHostRedirect />
              </ProtectedRoute>
            } />

            {/* Auth Layout Routes - Shared video panel, swappable right content */}
            {/* Standalone, OUTSIDE AuthLayout: a confirmation step has nobody
                left to persuade, so it gets no hero panel. */}
            <Route path="/auth/activate" element={<ActivateAccount />} />

            {/* Onboarding. Also outside AuthLayout, and for the same reason as
                activation: it owns the whole viewport and imposes its own
                chrome. It sits on the authenticated side of the funnel — the
                page itself redirects anyone who has already finished. */}
            <Route path="/onboarding" element={<Onboarding />} />

            {/* Where every interrupted download comes back to. Deliberately
                OUTSIDE any auth layout: a signed-out visitor lands here after
                Stripe or an OAuth bounce, and wrapping it in a guard would
                redirect away the one page that knows how to finish the job. */}
            <Route path="/download/resume" element={<DownloadResume />} />

            {/* RFC 8628 verification URI. The provider emits /device (short, like
                google.com/device); /activate is kept for clients that already printed it. */}
            <Route element={<AuthLayout />}>
              <Route path="/device" element={<DeviceAuthContent protocol="oidc" />} />
              <Route path="/activate" element={<DeviceAuthContent protocol="oidc" />} />
            </Route>

            {/* The ONE page every flow lands on after a third party (Google, Meta, LinkedIn, X) sends the person back.
                Display only, closed vocabulary; outside the site gate (nginx). See pages/AccountConnected.tsx. */}
            <Route element={<AuthLayout />}>
              <Route path="/account/connected" element={<AccountConnected />} />
            </Route>

            <Route element={<AuthLayout />}>
              <Route path="/login" element={<AuthContent mode="signin" />} />
              <Route path="/signup" element={<AuthContent mode="signup" />} />
              {/* Backward-compatible aliases. Canonical human routes are
                  /login and /signup; protocol routes remain /api/oauth2/*. */}
              <Route path="/auth" element={<AuthRouteAlias />} />
              <Route path="/auth/:app" element={<AuthRouteAlias />} />
              {/* Old CLI clients still use this custom device-code surface. */}
              <Route path="/auth/:app/device" element={<DeviceAuthContent protocol="legacy" />} />
              {/* Password reset + email verification — public (the token is the credential) */}
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              {/* /support supersedes the old 5-FAQ /help page (2026-09-11). Kept as a
                  redirect, not deleted: the path is linked from older builds and email. */}
              <Route path="/help" element={<Navigate to="/support" replace />} />
              <Route path="/contact" element={<ContactContent />} />
            </Route>

            {/* Public Legal Pages - No auth required */}
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            {/* Support centre. Public and unauthenticated on purpose: somebody
                reading a bank statement has no account open, and may not have one. */}
            <Route path="/support" element={<Support />} />
            {/* Marketing / resource / legal pages (footer) */}
            <Route path="/features" element={<Features />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/open-source" element={<OpenSource />} />
            <Route path="/roadmap" element={<Roadmap />} />
            <Route path="/docs" element={<DocsHome />} />
            <Route path="/docs/:slug" element={<ProductDocs />} />
            <Route path="/docs/:slug/:page" element={<ProductDocs />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/api-reference" element={<ApiReference />} />
            <Route path="/about" element={<About />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/press" element={<Press />} />
            <Route path="/partners" element={<Partners />} />
            <Route path="/security" element={<Security />} />
            <Route path="/refunds" element={<Refunds />} />
            <Route path="/cookies" element={<Cookies />} />
            {/* Statutory withdrawal instruction (Art. 246a EGBGB Anlage 1/2).
                Both spellings routed: /widerruf is what a German consumer will
                type, /withdrawal is what the English pages link to. An
                instruction nobody can reach has instructed nobody. */}
            <Route path="/withdrawal" element={<Withdrawal />} />
            <Route path="/widerruf" element={<Withdrawal />} />
            <Route path="/impressum" element={<Impressum />} />

            {/* Standalone Video Studio Canvas - Full page interface */}
            <Route path="/studio/video/canvas/:projectId?" element={
              <ProtectedRoute>
                <StudioVideoCanvas />
              </ProtectedRoute>
            } />

            {/* Direct Conversation and Sub-surface Routes */}
            <Route path="/c/:conversationId" element={<ConversationRouteRedirect />} />
            <Route path="/c" element={<ConversationRouteRedirect />} />
            <Route path="/public-projects" element={<PublicProjects />} />
            <Route path="/public-projects/:projectId" element={<PublicProjects />} />
            <Route path="/projects/:projectId/c/:conversationId" element={<ProjectRouteRedirect />} />
            <Route path="/projects/:projectId" element={<ProjectRouteRedirect />} />
            <Route path="/projects" element={<ProjectRouteRedirect />} />
            <Route path="/scheduled" element={<Navigate to="/chat/scheduled" replace />} />
            <Route path="/library" element={<LibraryRouteRedirect />} />
            <Route path="/artifacts" element={<LibraryRouteRedirect />} />
            <Route path="/customize" element={<Navigate to="/chat/customize" replace />} />

            {/* Public Shared Conversation Viewer (no auth required) */}
            <Route path="/share/:token" element={<SharedChatView />} />
            <Route path="/share/e/:token" element={<SharedChatView />} />

            {/* /chat -> the overview chat */}
            {/* The chat: /chat, /chat/c/:id, /chat/projects/... (src/components/playground/Chat/chatRoutes.ts). It runs in
                the same shell as before, which drops its chrome inside the workspace frame. */}
            <Route path="/chat/*" element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            } />

            {/* Test comparison routes for user evaluation */}
            <Route path="/test/chat-main" element={
              <ProtectedRoute>
                <div className="w-full h-screen">
                  <MultiChatContainer isStandalone={false} />
                </div>
              </ProtectedRoute>
            } />
            <Route path="/test/chat-standalone" element={
              <ProtectedRoute>
                <div className="w-full h-screen bg-[#0a0a0b]">
                  <MultiChatContainer isStandalone={true} />
                </div>
              </ProtectedRoute>
            } />

            {/* Protected Routes - Only accessible after authentication */}
            <Route path="/workspace/*" element={<LeaveToWorkspace />} />
            <Route path="/overview/*" element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            } />

            {/* NEW: Phase 1 Foundation - Container Management */}
            <Route path="/os/containers" element={
              <ProtectedRoute>
                <div className="min-h-screen">
                  <OSAuthWithContainers />
                </div>
              </ProtectedRoute>
            } />

            {/* Container Configuration Wizard - PROTECTED */}
            <Route path="/os/container-wizard" element={
              <ProtectedRoute>
                <OSContainerWizard />
              </ProtectedRoute>
            } />

            {/* OS Connect full-viewport route - Connect to XenoOS container - PROTECTED */}
            <Route path="/os/connect" element={
              <ProtectedRoute>
                <OSAuthInterface onClose={() => window.history.back()} />
              </ProtectedRoute>
            } />

            {/* OS Home full-viewport route - PROTECTED */}
            <Route path="/os/home" element={
              <ProtectedRoute>
                <OSHomeInterface />
              </ProtectedRoute>
            } />

            {/* Join Collaboration Session - PROTECTED */}
            <Route path="/os/join/:token" element={
              <ProtectedRoute>
                <JoinSession />
              </ProtectedRoute>
            } />

            {/* Catch-all: redirect unknown paths to home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </OSStateProvider>
      </CollaborationProvider>
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
