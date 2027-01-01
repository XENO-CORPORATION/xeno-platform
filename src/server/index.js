import path from 'path';
import canvasRoutes from './routes/canvasRoutes.js';
import projectItemPeopleRoutes from './routes/projectItemPeopleRoutes.js';
import placesRoutes, { agentTurn as placesAgentTurn } from './routes/placesRoutes.js';
import { meModesRouter, workspaceModesRouter } from './routes/modesRoutes.js';
import xenoTasksRoutes, { taskTokenAuth, unlessTaskToken, mcpChallenge, protectedResourceMetadata } from './routes/xenoTasksRoutes.js';
import { TASKS_OPENAPI } from './services/tasksOpenApi.js';
import platformAgentRoutes from './routes/platformAgentRoutes.js';
import animaRoutes, { animaWebhookRouter } from './routes/animaRoutes.js';
import skillsRoutes from './routes/skillsRoutes.js';
import workforceDivisionRoutes from './routes/workforceDivisionRoutes.js';
import workforcePeopleRoutes from './routes/workforcePeopleRoutes.js';
import peopleLifecycleRoutes from './routes/peopleLifecycleRoutes.js';
import orchestratorRoutes from './routes/orchestratorRoutes.js';
import workforceEventRoutes from './routes/workforceEventRoutes.js';
import corpusRoutes from './routes/corpusRoutes.js';
import { createResearchRouter } from './routes/researchRoutes.js';
import { recoverInterrupted as recoverResearchRuns } from './services/xenoResearch.js';
import workspaceApiRoutes from './routes/workspaceApiRoutes.js';
import xenoMcpRoutes, { management as xenoMcpManagement, personOnly as mcpPersonOnly, mcpResourceMetadata } from './routes/xenoMcpRoutes.js';
import userNotificationsRoutes from './routes/userNotificationsRoutes.js';
import { startTaskSweeps } from './services/taskNotifyEmail.js';
import { sendDigests, digestsEnabled } from './services/inbox.js';
import { sweep as sweepAccountDeletions } from './services/accountDeletion.js';
import { sweepLiveRuns } from './services/agentCloudRuns.js';
import { sweepDueReminders, deliverAgentEvents, sweepExpiredLeases, onTaskTransition } from './services/xenoTasks.js';
import { dispatchAnimaPlatformEvent } from './services/animaService.js';
import { emitWorkspaceEvent } from './services/commandCenter.js';
import workspaceAreaRoutes from './routes/workspaceAreaRoutes.js';
import publishRoutes from './routes/publishRoutes.js';
import automateRoutes, { hooksRouter as automateHooksRoutes } from './routes/automateRoutes.js';
import communityBotRoutes, { webhooksRouter as communityBotWebhooksRouter } from './routes/communityBotRoutes.js';
import depotEventsRoutes from './routes/depotEventsRoutes.js';
import { startAutomateWorker } from './workers/automateWorker.js';
import { startMentionWakeWorker } from './workers/mentionWakeWorker.js';
import { startAnimaWakeWorker } from './workers/animaWakeWorker.js';
import { startProjectChangeWorker } from './workers/projectChangeWorker.js';
import { startLedgerChainAudit } from './services/ledgerChainAudit.js';
import { startComputeMeter } from './workers/computeMeter.js';
import messageRoutes from './routes/messageRoutes.js';
import commsIdentityRoutes from './routes/commsIdentityRoutes.js';
import mailRoutes from './routes/mailRoutes.js';
import workspaceAnalyticsRoutes from './routes/workspaceAnalyticsRoutes.js';
import formsRoutes from './routes/formsRoutes.js';
import brandKitRoutes from './routes/brandKitRoutes.js';
import siteRecordRoutes from './routes/siteRecordRoutes.js';
import fontRoutes, { actorOf as fontActorOf, fail as fontFail } from './routes/fontRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import * as fontsService from './services/fonts.js';
import workspaceDocsRoutes from './routes/workspaceDocsRoutes.js';
import { areaFromRequest } from './utils/resourceArea.js';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { isLocalPreview } from './services/runtimePolicy.js';
import http from 'http';

// Determine the directory name for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly configure dotenv to load the .env file from the project root
if (!isLocalPreview()) dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import express from 'express';
import cors from 'cors';
import { apiOrigin, acceptedSiteOrigins, extensionOrigins, pathScopedOriginAllowed, issuerForHost } from './config/hosts.js';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import OpenAI, { toFile } from 'openai';
import Xeno from 'xeno-ai';
import util from 'util';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import FormData from 'form-data';
import pg from 'pg';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { buildUntrustedProjectDataMessage, inertProviderMessageText } from './services/chatProjectPrompt.js';
import jwt from 'jsonwebtoken';
import { WebSocketServer as WebSocket } from 'ws';
import chokidar from 'chokidar';
import zlib from 'zlib';
import tar from 'tar-stream';
import { promisify } from 'util';
const gzipAsync = promisify(zlib.gzip);

// Import custom routes
import { integrateContainerProvisioning } from './containerIntegration.js';
import fileSystemRoutes from './routes/fileSystemRoutes.js';
import authRoutes from './routes/authRoutes.js';
import cliAuthRoutes from './routes/cliAuthRoutes.js';
import conversionRoutes from './routes/conversionRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import imageRoutes, { imagePublicRoutes } from './routes/imageRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import { legacyNotebookRedirect } from './routes/chatCorpusRedirect.js';
import libraryRoutes from './routes/libraryRoutes.js';
import projectFolderRoutes from './routes/projectFolderRoutes.js';
import tokenizerRoutes from './routes/tokenizerRoutes.js';
import userDataRoutes from './routes/userDataRoutes.js';
import browserRoutes from './routes/browserRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { workspaceRoutes, workspaceInviteRoutes } from './routes/workspaceRoutes.js';
import { accountOperationRoutes } from './routes/accountWorkspaceOperationRoutes.js';
import workforceRoutes from './routes/workforceRoutes.js';
import projectPublicationRoutes from './routes/projectPublicationRoutes.js';
import { resolveBillingAccountId } from './services/walletService.js';
import { xenoModelCatalog, PROVIDER_LABELS, prettyModelName, xenoChatCompletion, normalizeXenoModelId, XENO_API_BASE, XENO_API_KEY, xenoApiConfigured } from './utils/xenoChat.js';
import { appendOwnerPrivateModelsGrouped, findOwnerPrivateModel, isOwnerPrivateUser, completeOwnerPrivateChat } from './utils/ownerPrivateModels.js';
import { meterPremiumChat, meterMediaGeneration } from './utils/inferenceMeter.js';
import { runToolLoop, toolsForSurface, TOOL_BUDGETS } from './utils/chatToolLoop.js';
import { chatWebContextService, webSearchAvailable } from './services/chatWebContext.js';
import { publishTurnProgress, publishTurnDelta, publishTurnReasoning, turnProgressChannel, finishTurnWithProgress, failTurnWithProgress } from './utils/turnProgress.js';
import { streamCompletion } from './utils/streamingCompletion.js';
import { toProviderMessages } from './utils/chatMessageParts.js';
import { attachReferencedImage } from './utils/imageReferral.js';
import { shapeChatResponse } from './utils/chatResponseShape.js';
import { searchInfoFromAnnotations } from './utils/searchInfo.js';
import { openProjectContextTurn, closeProjectContextTurn } from './utils/projectContextTurn.js';
import { autoImageFallback } from './utils/autoImageFallback.js';
import { estimateMessageTokens, getCreditCost } from './utils/creditCosts.js';
import { deductCredits, refundCredits, logUsage as logCreditUsage } from './utils/creditTransactions.js';
import { resolveEntitlements, gateMeta } from './utils/entitlementGate.js';
import { watermarkBuffer } from './utils/watermark.js';
import youtubeRoutes, { youtubePublicRoutes } from './routes/youtubeRoutes.js';
import collaborationRoutes from './routes/collaborationRoutes.js';
import emailRoutes from './routes/emailRoutes.js';
import officeCanvasRoutes from './routes/officeCanvasRoutes.js';
import downloadRoutes from './routes/downloadRoutes.js';
import productDownloadRoutes, { grantRouter as downloadGrantRouter, updateGrantRouter } from './routes/productDownloadRoutes.js';
import { router as downloadFunnelRouter } from './routes/downloadFunnelRoutes.js';
import { sweepExpiredIntents } from './services/downloadFunnel.js';
import { sweepRetention, RETENTION_SWEEP_INTERVAL_MS } from './services/dataRetention.js';
import { sweepExpiredArtifacts } from './services/artifactService.js';
import { sweepLibraryTrash } from './services/libraryOrganise.js';
import { evictLocalCopies, storeFileObject, sweepOrphanObjects, syncFileObjects } from './services/storageObjects.js';
import { addVersion, latestFor, revisionFor, fileIdOf } from './services/storageVersions.js';
import * as storageOps from './services/storageOperations.js';
import { ifMatchRevision } from './routes/libraryRoutes.js';
import { sweepExports } from './services/accountExport.js';
import { requireSupportedClient } from './middleware/requireSupportedClient.js';
import clientPolicyRoutes from './routes/clientPolicyRoutes.js';
import v2ClientBootstrapRoutes from './routes/v2ClientBootstrapRoutes.js';
import faviconRoutes from './routes/faviconRoutes.js';
import xenoRoutes from './routes/xenoRoutes.js';
import marketplaceRoutes from './routes/marketplaceRoutes.js';
import billingRoutes, { stripeWebhook } from './routes/billingRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import accountGiftRoutes from './routes/accountGiftRoutes.js';
import accountIntegrationRoutes from './routes/accountIntegrationRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import v2LedgerRoutes from './routes/v2LedgerRoutes.js';
import serviceLedgerRoutes from './routes/serviceLedgerRoutes.js';
import connectAuthorityRoutes from './routes/connectAuthorityRoutes.js';
import depotAuthorityRoutes from './routes/depotAuthorityRoutes.js';
import depotRoutes from './routes/depotRoutes.js';
import webConnectRoutes from './routes/webConnectRoutes.js';
import siteGateRoutes from './routes/siteGateRoutes.js';
import oauth2Routes from './routes/oauth2Routes.js';
import shellSessionRoutes from './routes/shellSessionRoutes.js';
import v2MeRoutes from './routes/v2MeRoutes.js';
import spawnProfileRoutes from './routes/spawnProfileRoutes.js';
import spawnSkillRoutes from './routes/spawnSkillRoutes.js';
import toolsRoutes from './routes/toolsRoutes.js';
import spawnDeviceRoutes from './routes/spawnDeviceRoutes.js';
import { spawnItemRouter } from './routes/spawnItemRoutes.js';
import spawnBackupRoutes from './routes/spawnBackupRoutes.js';
import spawnCanvasRoutes from './routes/spawnCanvasRoutes.js';
import v2AuthzRoutes from './routes/v2AuthzRoutes.js';
import v2InferenceRoutes from './routes/v2InferenceRoutes.js';
import inferenceSessionKeyRoutes from './routes/inferenceSessionKeyRoutes.js';
import browserRelayRoutes, { accountBrowserRouter, corpusRelayRoutes, remoteRelayRoutes, animaLocalRelayRoutes, accountCorpusRouter, accountRemotePcsRouter, accountAnimaLocalRouter } from './routes/browserRelayRoutes.js';
import { acpRelayRoutes, accountAcpRouter } from './routes/acpRelayRoutes.js';
import { sweepForgottenCalls } from './services/browserRelay.js';
import { handleRelayConnection, isRelayRequest } from './services/browserRelaySocket.js';
import { handlePortConnection, isPortRequest, selectProtocol, authenticateUpgrade as authenticatePortUpgrade } from './services/computePorts.js';
import inferenceCredentialRoutes from './routes/inferenceCredentialRoutes.js';
import inferenceServiceRoutes from './routes/inferenceServiceRoutes.js';
import handleRoutes from './routes/handleRoutes.js';
import { oidcAuth } from './middleware/oidcAuth.js';
import { relatedOrigins } from './services/twoStep.js';
import companyRoutes from './routes/companyRoutes.js';
import { requireDpopIfBound } from './middleware/dpopResource.js';
import { discovery as oidcDiscovery } from './utils/oidcProvider.js';
import { databaseMiddleware, pool as researchPool } from './middleware/database.js';
import { browserSessionMiddleware } from './middleware/browserSession.js';
import { previewSessionMiddleware } from './middleware/previewSession.js';
import blogRoutes from './routes/blogRoutes.js';
import learnRoutes from './routes/learnRoutes.js';
import forumRoutes from './routes/forumRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import releaseRoutes from './routes/releaseRoutes.js';
import customersRoutes from './routes/customersRoutes.js';
import computeRoutes from './routes/computeRoutes.js';
import creatorRoutes from './routes/creatorRoutes.js';
import clipRoutes from './routes/clipRoutes.js';
import cinemaRoutes from './routes/cinemaRoutes.js';
import githubRoutes from './routes/githubRoutes.js';
import liveRoutes from './routes/liveRoutes.js';
import schedulingRoutes from './routes/schedulingRoutes.js';
import compensationRoutes from './routes/compensationRoutes.js';
import externalProviderRoutes from './routes/externalProviderRoutes.js';
import { sendDueReminders as sendSchedulingReminders } from './services/scheduling.js';
import { requireActivated } from './services/accountActivation.js';
import agentRoutes from './routes/agentRoutes.js';
import artifactRoutes from './routes/artifactRoutes.js';
import { createArtifactViewerRouter } from './routes/artifactViewerRoutes.js';
import { createStorageSharedRouter } from './routes/storageSharedRoutes.js';
import { authMiddleware, optionalAuthMiddleware } from './middleware/auth.js';
import { suspensionGate } from './middleware/suspensionGate.js';
import { initCleanupService } from './services/cleanupService.js';
import { startDownloadCleanup } from './services/downloadService.js';
import { startConversionWorker } from './services/conversionWorker.js';
import { runStartupSchema } from './services/startupSchema.js';
import { startScheduledTasksWorker } from './workers/chatScheduledWorker.js';
import { startLibraryIngestionWorker } from './workers/libraryIngestionWorker.js';
import mediaGenerationRoutes from './routes/mediaGenerationRoutes.js';
import { startMediaGenerationWorker } from './workers/mediaGenerationWorker.js';
import { startCreatorMediaWorker } from './workers/creatorMediaWorker.js';
import { createCreatorWorkerHooks, shutdownCreatorTimers } from './services/creatorService.js';
import { startClipMediaWorker } from './workers/clipMediaWorker.js';
import { startCinemaPipelineWorker } from './workers/cinemaPipelineWorker.js';
import { createLeaderElection } from './services/leaderElection.js';
import { render as renderMetrics } from './services/metrics.js';
import { enforceEnv } from './config/requiredEnv.js';
import { breakerSnapshot } from './services/upstream.js';
import { reasoningCapabilityForModel, reasoningEffortForModel } from './lib/chatModelCapabilities.js';
import { annotateCatalogueRoutes } from './services/providerCredentials.js';
import { requestSurface } from './utils/requestSurface.js';
import { mergeCatalogueWithRoutes } from './utils/modelCatalogueMerge.js';
import { buildEffortFamilies, effortOptionsFor } from './utils/reasoningEffortFamilies.js';
import { CLIENT_UPLOAD_SOURCES, registerManagedLibraryFile } from './services/libraryAssets.js';
import { assembleProjectContext } from './services/chatProjectContext.js';

// Round 8: Infrastructure imports
import healthRoutes from './routes/healthRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import emailWebhookRoutes from './routes/emailWebhookRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import docsRoutes from './routes/docsRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import { requestLoggerMiddleware, logger } from './middleware/requestLogger.js';
import { staticCacheMiddleware, apiCacheMiddleware, securityHeadersMiddleware } from './middleware/cdnOptimization.js';
import {
  llmLimiter, imageGenLimiter, uploadLimiter, clientIp,
  loginFailureLimiter, loginAddressCeiling, registerLimiter, recoveryMailLimiter, tokenRedeemLimiter,
} from './middleware/rateLimiter.js';
import { rateLimitKey, requesterRateLimitKey } from './utils/clientIp.js';
import { globalLimiterSkips, isAuthenticatedLedgerServiceCall, isAuthenticatedDepotStorageCall, oauthTokenLimiterOptions } from './utils/globalLimiterSkip.js';
import storageDepotServiceRoutes from './routes/storageDepotServiceRoutes.js';
import { ALLOWED_UPLOAD_MIMES, MAX_UPLOAD_SIZE } from './utils/uploadPolicy.js';
import { createStorageUploadRouter } from './routes/storageUploadRoutes.js';
import { startUploadSessionSweeps } from './services/storageUploads.js';
import { sweepExpiredHolds, MICRO_PER_CREDIT } from './utils/creditLedgerV2.js';
import * as creditLedgerForReconcile from './utils/creditLedgerV2.js';
import { proxyReceiptVerifierFromEnv, reconcileUnmeasuredDraws } from './services/proxyUsageReceipts.js';
import { syncGatewayCatalogue } from './services/gatewayCatalogueSync.js';
import { seedMarketplace } from './database/seeds/marketplace-seed.js';
import { seedForum } from './database/seeds/forum-seed.js';
import { initBackgroundJobs } from './services/backgroundJobs.js';
import { startNotificationEmailSweep } from './services/forumNotifyEmail.js';
import { startWebhookPushSweep } from './services/forumWebhookPush.js';
import { startWorkspaceInviteDeliveryWorker } from './services/workspaceInviteDelivery.js';
import { startWebhookDeliveryWorker } from './services/webhookDelivery.js';
import { startAgentNotificationEmailWorker } from './services/agentNotificationEmailDelivery.js';
import { describeRequestError } from './utils/requestErrorLog.js';

// ── Internal-service JSON POST helper (replaces the axios dependency) ──────────
// Uses the module's existing `fetch` + an AbortController timeout. Returns
// { ok, status, data } for ANY completed HTTP response (does NOT throw on non-2xx,
// unlike axios). Throws a tagged { isNoResponse:true } error ONLY when no response
// arrives (network failure or timeout) — this mirrors axios's error.request branch
// so callers keep their exact status-code behavior. Zero third-party HTTP client.
async function postJsonToService(url, body, { timeoutMs = 60000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let resp;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      const e = new Error(`No response from ${url}: ${err?.message || err}`);
      e.isNoResponse = true;
      e.cause = err;
      throw e;
    }
    let data = null;
    const text = await resp.text();
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    return { ok: resp.ok, status: resp.status, data };
  } finally {
    clearTimeout(timer);
  }
}

// ── XENO gateway image client (no direct third-party AI) ──────────────────────
// The platform makes ZERO direct third-party AI calls. Chat image generation + edit
// route through the XENO gateway's OpenAI-compatible /v1/images/* endpoints — exactly
// like /api/xeno/images/* (see routes/xenoRoutes.js). XENO_API_KEY is an internal
// service key that is credit-EXEMPT on the gateway, so the platform meters credits
// LOCALLY (deductCredits / meterMediaGeneration) with no double charge. When the key
// is absent, the image branches 500 with a clear "gateway not configured" error.
const xenoImageClient = process.env.XENO_API_KEY
  ? new Xeno({ apiKey: process.env.XENO_API_KEY, baseURL: `${apiOrigin()}/v1` })
  : null;

// PostgreSQL connection: reuse the single shared pool from middleware/database.js
// instead of opening a second 10-connection pool per replica.
const pool = researchPool;

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniquePrefix = uuidv4();
    // Sanitize originalname to prevent path traversal
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${uniquePrefix}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
    files: 10, // Max 10 files per request
  },
});

// Create Express app with increased limits for image processing
const app = express();
// Preview authority is checked before normalization, logging and every router.
app.use(previewSessionMiddleware(pool));
const PORT = process.env.BACKEND_PORT || 8090;
// Every key this process needs, checked once, before anything serves. A missing
// REQUIRED key refuses to boot; a missing EXPECTED key boots degraded and is
// exported on /metrics so an alert fires. See config/requiredEnv.js for why.
const configCheck = enforceEnv('backend');
const JWT_DEFAULT_SECRET = 'xenostudio-super-secret-jwt-key-change-in-production';
const JWT_SECRET = process.env.JWT_SECRET || JWT_DEFAULT_SECRET;
// SECURITY: never run on a missing/committed-default signing secret in production — with
// it, anyone can forge an HS256 token for ANY user. Fail fast instead of just warning.
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || JWT_SECRET === JWT_DEFAULT_SECRET)) {
  console.error('FATAL: JWT_SECRET is unset or equals the committed default in production. Refusing to boot. Set a strong JWT_SECRET.');
  process.exit(1);
}

// =============================================================================
// SECURITY MIDDLEWARE (must be first)
// =============================================================================

// Helmet: sets security-related HTTP headers (CSP, X-Frame-Options, etc.)
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for SPA with inline scripts/styles
  crossOriginEmbedderPolicy: false, // Disabled for cross-origin resource loading
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow cross-origin requests for API
}));

// Remove X-Powered-By header (defense in depth — Helmet also does this)
app.disable('x-powered-by');

// Trust the reverse-proxy chain (Cloudflare tunnel -> nginx -> app) so req.ip is the
// REAL client IP, not the loopback proxy hop. Without this every IP-keyed rate limiter
// (auth, global, generation) collapses to ONE shared global bucket. `1` = trust the first
// hop (nginx on the same host); the CF edge sets CF-Connecting-IP which nginx forwards as
// X-Forwarded-For. (Blocker #7 INFRA-7.1.)
app.set('trust proxy', 1);

// HTTP Parameter Pollution protection
app.use(hpp());

// Structured request logging (JSON output with request ID correlation)
app.use(requestLoggerMiddleware);

// CDN cache headers for static assets & security headers
app.use(securityHeadersMiddleware);
app.use(staticCacheMiddleware);

// Global rate limiting, two layers (see requesterRateLimitKey in utils/clientIp.js for why):
//   per ADDRESS  2000/min  the ceiling: everyone behind one address together, whatever credential they send
//   per PERSON    300/min  a signed-in person (by a digest of their credential), or an anonymous address
// It was one layer, 200/min per address, which a single person spent in four or five workspace page loads.
const limiterBase = {
  windowMs: 60 * 1000, // 1 minute
  standardHeaders: true, // Return rate limit info in headers
  legacyHeaders: false,
  validate: { ip: false }, // custom keys (CF-Connecting-IP) — skip the built-in req.ip validator
  message: { success: false, error: 'Too many requests, please try again later.' },
  // Mounted on '/api/', so req.path has '/api' stripped: compare the FULL path, or the skip never matches.
  skip: (req) => globalLimiterSkips(req.baseUrl + req.path) || isAuthenticatedLedgerServiceCall(req) || isAuthenticatedDepotStorageCall(req),
};
const globalAddressCeiling = rateLimit({ ...limiterBase, max: 2000, keyGenerator: rateLimitKey });
const globalLimiter = rateLimit({ ...limiterBase, max: 300, keyGenerator: requesterRateLimitKey });
app.use('/api/', globalAddressCeiling, globalLimiter);

// ── Minimum supported client build ──────────────────────────────────────────
//
// 🔴 This is what makes a licence requirement retroactive. A build shipped
// before enforcement existed has no check compiled into it and nothing we deploy
// can make that binary refuse itself — but it is only worth running because of
// what it can REACH, and that is all on this side of the wire. So we stop
// answering it.
//
// It works on builds that predate the idea because clients already identify
// themselves without having been asked to: production logs carry XenoCode/0.2.0
// and XenoHarbor/0.2.0 straight out of Electron's and Node's default
// User-Agent. See services/clientVersion.js.
//
// Mounted on /api only, and AFTER the rate limiter so a refused client cannot
// spend more of the estate than any other caller. Every product defaults to NO
// floor — a policy row is created deliberately, per product, because a table
// that defaulted to enforcing would have locked out every user at once the
// moment it was added.
app.use('/api/', databaseMiddleware, requireSupportedClient);
// Resolve the browser's opaque HttpOnly BFF session before any API router.
// This injects a two-minute, process-local bearer for the existing unified
// auth middleware and enforces double-submit CSRF on unsafe cookie requests.
app.use('/api/', browserSessionMiddleware(pool));
// A suspended account is refused on EVERY /api route that sees a credential —
// once, here — not only where a route remembered to check (middleware/suspensionGate.js).
app.use('/api/', suspensionGate(pool));
// NFR-07: the no-store default for /api responses, set BEFORE any router runs. It sat at the END of
// this file for as long as it has existed, so it applied only to requests no route answered -- every
// reply had already been sent without a Cache-Control header at all, leaving the decision to the
// browser or any intermediary. A route that WANTS a cache policy sets its own and this leaves it alone.
app.use('/api/', apiCacheMiddleware);
app.use('/api/client-policy', databaseMiddleware, clientPolicyRoutes);
app.use('/api/v2/client', databaseMiddleware, express.json({ limit: '64kb' }), v2ClientBootstrapRoutes);
// A cited site's favicon, through us (never the site from the user's browser). Public, cached; routes/faviconRoutes.js.
app.use('/api/favicon', faviconRoutes);

// The auth surface, limiter by limiter (middleware/rateLimiter.js §1a). These
// used to share ONE bucket of 10 requests / 15 min per IP that counted successes,
// which locked a whole NAT out of every auth endpoint after ten sign-ins — found
// by dogfooding 2026-09-17. Failures count; a correct password never does.
// The other XENO site hosts that may use this site's passkeys (WebAuthn related origins). Public by design, like the spec's.
app.get('/.well-known/webauthn', (_req, res) => { res.set('Cache-Control', 'public, max-age=3600'); res.json(relatedOrigins()); });
app.use('/api/auth/login', loginAddressCeiling, loginFailureLimiter);
app.use('/api/auth/two-step', loginFailureLimiter);
app.use('/api/auth/passkey', loginFailureLimiter);
app.use('/api/auth/register', registerLimiter);
app.use('/api/auth/register-with-handle', registerLimiter);
app.use('/api/auth/forgot-password', recoveryMailLimiter);
app.use('/api/auth/resend-verification', recoveryMailLimiter);
app.use('/api/auth/reset-password', tokenRedeemLimiter);
app.use('/api/auth/verify-email', tokenRedeemLimiter);

// Stricter rate limiter for AI generation endpoints: 30 requests per minute
const generationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { ip: false },
  keyGenerator: rateLimitKey,
  message: { success: false, error: 'Generation rate limit exceeded. Please wait before trying again.' },
});
app.use('/api/chat/generate', generationLimiter);
app.use('/api/chat/web-context', generationLimiter);
app.use('/api/xeno/', generationLimiter);

// ── Retire legacy un-metered provider endpoints (Blocker #4b / LEAK-8) ─────────
// These raw OpenAI / FAL passthrough routes predate the metered /api/xeno/* and
// /api/chat/generate paths. They charge NO credits, apply NO entitlement gate, and
// return raw provider output (incl. clean URLs) — a live free-inference cost leak
// while OPENAI_API_KEY is set (FAL ones are inert only because VITE_FAL_KEY is unset).
// None are called by the frontend/services (verified by whole-repo grep). Disabled by
// default; set ENABLE_LEGACY_PROVIDER_ENDPOINTS=true only after re-wiring a given route
// through meterMediaGeneration + watermark.
const RETIRED_PROVIDER_PATHS = new Set([
  '/api/generate-image',
  '/api/openai/images/generations',
  '/api/openai/images/edits',
  '/api/openai/images/variations',
  '/api/openai/responses/create',
  '/api/ideogram-reframe',
  '/api/fal',
]);
app.use((req, res, next) => {
  if (process.env.ENABLE_LEGACY_PROVIDER_ENDPOINTS === 'true') return next();
  // Express routing is NON-strict (trailing slash optional) and CASE-INSENSITIVE, so an
  // exact case-sensitive Set.has(req.path) is bypassable with `/api/GENERATE-IMAGE` or
  // `/api/generate-image/` — which would still dispatch to the live un-metered handler.
  // Normalize the way Express matches (lowercase + strip trailing slashes) before testing.
  const p = req.path.replace(/\/+$/, '').toLowerCase() || '/';
  const retired = RETIRED_PROVIDER_PATHS.has(p)
    || p === '/api/fal'
    || p.startsWith('/api/fal/')
    || p.startsWith('/api/fal-direct');
  if (retired) {
    return res.status(410).json({
      error: 'This endpoint has been retired. Use the metered /api/xeno/images/* or /api/chat/generate endpoints.',
      code: 'ENDPOINT_RETIRED',
    });
  }
  next();
});

// CRITICAL FIX: Increase server limits for large image data
// This prevents 431 "Request Header Fields Too Large" errors when processing images
app.use((req, res, next) => {
  // Set timeout for large image processing requests
  req.setTimeout(300000); // 5 minutes
  res.setTimeout(300000); // 5 minutes
  next();
});

// CORS: restrict to known origins in production
// CORS_ORIGINS (explicit CSV) still wins, byte-for-byte as before. Otherwise the
// list is derived from config/hosts.js: the canonical site origin + its www twin
// + anything in XENO_ALIAS_SITE_ORIGINS, plus the two dev origins. With no env
// set this is exactly the array that used to be hardcoded here.
//
// DUAL-HOMING: to accept a second domain, add it to XENO_ALIAS_SITE_ORIGINS —
// do NOT move XENO_SITE_ORIGIN. Widening this allowlist is additive and
// individually revertible; moving the canonical origin is not.
// Extension origins are appended rather than folded into the CORS_ORIGINS
// branch: setting CORS_ORIGINS replaces the site list, and an operator narrowing
// that should not silently un-authorise the browser extension as a side effect.
const ALLOWED_ORIGINS = [
  ...(process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [...acceptedSiteOrigins(), 'http://localhost:5173', 'http://localhost:4040']),
  ...extensionOrigins(),
];

// Delegate form: a path-scoped origin (config/hosts.js PATH_SCOPED_ORIGINS — XENO Places) is allowed only on its
// own path prefixes, so the origin decision needs the request path.
app.use(cors((req, done) => done(null, {
  origin: process.env.NODE_ENV === 'production'
    ? (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, desktop app, etc.)
        if (!origin || ALLOWED_ORIGINS.includes(origin) || pathScopedOriginAllowed(origin, req.originalUrl)) {
          callback(null, true);
        } else {
          console.warn(`[CORS] Blocked request from unlisted origin: ${origin}`);
          // Deny WITHOUT an Error. Passing one makes cors call next(err), which
          // reaches the Express error handler and answers 500 {"error":"Internal
          // server error"} — so a policy decision was reported to the caller as
          // our server breaking. The browser extension hit exactly this: sign-in
          // failed with "Internal server error" and nothing was actually broken.
          // callback(null, false) omits the CORS headers, which is what a denial
          // IS: the browser blocks it with a real CORS message, and a non-browser
          // client gets the normal response instead of a fake fault.
          callback(null, false);
        }
      }
    : true, // Allow all origins in development
  maxAge: 86400, // 24 hours
  // The admission headers say why a reply was capped, so a browser client must be able to read them cross-origin.
  exposedHeaders: ['X-Xeno-Max-Output-Granted', 'X-Xeno-Max-Output-Requested'],
  credentials: true
})));

// Cookie parser for tracking proxy context
app.use(cookieParser());

// IMPORTANT: Mount browser proxy routes BEFORE JSON body parser
// This allows browser proxy to handle raw POST bodies from proxied pages
// The browserRoutes handles its own body parsing
// SECURITY: databaseMiddleware + authMiddleware are REQUIRED — these routes drive
// docker exec / Browserless / server-side fetch and must never be anonymous.
app.use('/api/browser', databaseMiddleware, authMiddleware, express.raw({ type: '*/*', limit: '10mb' }), browserRoutes);
console.log('🌐 Browser routes integrated: /api/browser/* (mounted early for raw body handling)');

// Stripe billing webhook — MUST be mounted BEFORE express.json so the raw request
// body survives for signature verification (billingService.constructEvent).
app.use('/api/billing/webhook', express.raw({ type: 'application/json' }), (req, res, next) => { req.db = pool; next(); }, stripeWebhook);
console.log('💳 Billing webhook integrated: /api/billing/webhook (raw body, pre-json)');
// Mail delivery events (Resend, Svix-signed) — same raw-body, pre-json contract.
app.use('/api/email/webhooks', express.raw({ type: '*/*', limit: '1mb' }), (req, res, next) => { req.db = pool; next(); }, emailWebhookRoutes);
// Dev › Automate's signed webhook trigger (services/xenoWorkflow.js): the HMAC covers the raw body, so it is read before the JSON parser
app.use('/api/automate/hooks', express.raw({ type: '*/*', limit: '256kb' }), (req, res, next) => { req.db = pool; next(); }, automateHooksRoutes);
// Social › Bots inbound webhooks (Discord Ed25519, Telegram secret-token, Slack HMAC-SHA256): raw bytes verified before JSON parser
app.use('/api/community-bots/webhooks', express.raw({ type: '*/*', limit: '256kb' }), (req, res, next) => { req.db = pool; next(); }, communityBotWebhooksRouter);
// XENO Anima's inbound signed webhook wake endpoint (services/animaService.js): raw bytes, HMAC-SHA256 verified, no browser JWT
app.use('/api/v2/anima/webhooks', express.raw({ type: '*/*', limit: '256kb' }), (req, res, next) => { req.db = pool; next(); }, animaWebhookRouter);
// XENO Depot's signed event feed (services/depotEvents.js, decision 0001 §7): raw bytes, HMAC-verified, before the JSON parser.
app.use('/api/depot/events', express.raw({ type: '*/*', limit: '256kb' }), (req, res, next) => { req.db = pool; next(); }, depotEventsRoutes);
// XENO Storage: an app's project files (services/projectFolders.js). Mounted BEFORE the global body parsers so a
// project's .json or .txt arrives as its own bytes, not parsed into an object.
app.use('/api/storage/projects', databaseMiddleware, projectFolderRoutes({ uploadsDir }));
// XENO Storage: XENO Depot's content-addressed objects, for Depot's server only (service token, no user session).
// BEFORE the global body parsers: the 100 MB express.raw below would otherwise read the body first and this
// namespace's 1 MiB object cap would never apply.
app.use('/api/storage/service/depot/v1', databaseMiddleware, storageDepotServiceRoutes);
// XENO Storage upload sessions: files in parts straight to object storage (no 100 MB wall, progress, resume). Before the
// global body parsers, so a part's raw body is read once, capped at one part (routes/storageUploadRoutes.js).
app.use('/api/library/uploads', areaFromRequest, createStorageUploadRouter({ authMiddleware, databaseMiddleware, uploadsDir }));

// ULTRA HIGH LIMITS for base64 image data processing
// Bound evidence requests before the general 100 MB parser allocates their body.
app.use('/api/forum/report', express.json({ limit: '17mb', type: 'application/json' }));
app.use(express.json({
  limit: '100mb',
  parameterLimit: 50000,
  type: ['application/json', 'text/plain']
}));

app.use(express.urlencoded({ 
  limit: '100mb', 
  extended: true,
  parameterLimit: 50000
}));

// Increase raw body limit for any other body parsers
app.use(express.raw({ limit: '100mb' }));
app.use(express.text({ limit: '100mb' }));

app.use('/uploads', express.static(uploadsDir));


/*
 * `parseResponseBackend` lived here and is now `cleanAssistantText` in
 * utils/chatMessageParts.js — moved, not deleted, when the parts[] conversion was extracted
 * so a second route could reuse it (2026-09-14).
 *
 * ⚠️ Its last caller went with that conversion. Leaving the function behind would leave a
 * second copy of rules that have MOVED, and the copy is the one that goes stale — this
 * ecosystem has the scar for it. The module is the single implementation.
 */

// Utility function to clean text content (collapse newlines, remove leading/trailing markdown emphasis)
// const cleanTextContentHelper = (text) => text ? text.replace(/\n{3,}/g, '\n\n').replace(/^\s*([*_]{1,2})\s*|\s*([*_]{1,2})\s*$/g, '').trim() : '';

// NEW Consolidated utility function to clean text content
const cleanTextContent = (text) => {
    if (!text) return '';
    // 1. Normalize newlines (reduce 3+ newlines to 2)
    let cleaned = text.replace(/\n{3,}/g, '\n\n');
    // 2. Remove leading/trailing markdown emphasis (asterisks, underscores) from the whole string
    cleaned = cleaned.replace(/^\s*([*_]{1,2})\s*|\s*([*_]{1,2})\s*$/g, '');
    // 3. Final trim
    return cleaned.trim();
};

// Integrate custom routes
console.log('🔧 Integrating custom routes...');

// CLI authentication routes (mounted BEFORE /api/auth so the more-specific
// path always wins). Browser-OAuth + device-code flows for xeno-agent-cli.
// authMiddleware is applied inline only on /complete and /device-code/verify
// inside cliAuthRoutes.js — the other endpoints are public (the session_id
// IS the secret).
app.use('/api/auth/cli', databaseMiddleware, cliAuthRoutes);
console.log('🔐 CLI auth routes integrated: /api/auth/cli/*');

// Authentication routes with database middleware
app.use('/api/auth', databaseMiddleware, authRoutes);
console.log('🔐 Authentication routes integrated: /api/auth/*');

// Container provisioning routes
integrateContainerProvisioning(app);

// File system routes with database middleware
app.use('/api/filesystem', (req, res, next) => {
  req.db = pool;
  next();
}, fileSystemRoutes);

// Conversion routes — SECURITY: require auth at the mount (identity comes only from
// req.user, never from headers). uploadLimiter caps the file-upload endpoint.
app.use('/api/conversion/upload', uploadLimiter);
// ── ACTIVATION GATE ────────────────────────────────────────────────────────
//
// `requireActivated` is applied to the PLATFORM surfaces above (generation,
// media, workspaces) and deliberately NOT to:
//
//   /api/auth     you must be able to sign in to learn you are unactivated,
//                 and to ask for the link again
//   /api/v2/me    the client needs to READ its own state to render the prompt
//   /api/email    the unsubscribe link is clicked from mail, unauthenticated
//   /api/forum    the Record is public by design (SPEC D2)
//   /api/billing  never block someone from paying you
//
// A gate that blocks login does not read as "confirm your email" — it reads as
// "your account is broken", and support cannot tell those apart either.
app.use('/api/conversion', databaseMiddleware, authMiddleware, requireActivated, conversionRoutes);

// Video Studio routes (with auth and database middleware)
app.use('/api/video', databaseMiddleware, authMiddleware, requireActivated, videoRoutes);
console.log('🎬 Video Studio routes integrated: /api/video/*');


// Xeno AI proxy routes (credit-tracked generation)
app.use('/api/xeno', databaseMiddleware, authMiddleware, requireActivated, xenoRoutes);
console.log('🎯 Xeno AI proxy routes integrated: /api/xeno/*');

// Marketplace routes (catalog, commerce, developer publishing, admin review).
// Auth is applied PER-ROUTE inside the router: catalog/listing reads use
// optionalAuthMiddleware (public, entitlement-aware), while commerce/developer/
// admin routes require authMiddleware. Mounting with only databaseMiddleware.
// Rate-limit the metered pay-per-use invoke surface (keyed per user, IP fallback).
app.use('/api/marketplace/invoke', llmLimiter);
app.use('/api/marketplace', databaseMiddleware, marketplaceRoutes);
app.use('/api/billing', databaseMiddleware, billingRoutes);
console.log('💳 Billing routes integrated: /api/billing/* (checkout, portal, config)');

// Account + dashboard read-aggregation surface (account UI / home dashboard).
// Pure reads over users + v2 ledger + plan + ReBAC workspaces. Auth per-route.
// ACCT-02..08 gifts, returns, gift preferences and history. Money movement is CLOSED until ACCOUNT_GIFTS_OPEN=true (§22.1).
app.use('/api/account/gifts', databaseMiddleware, accountGiftRoutes);
app.use('/api/account-integrations', databaseMiddleware, authMiddleware, accountIntegrationRoutes);
app.use('/api/account', databaseMiddleware, accountRoutes);
// Workforce definitions are not agent principal/key provisioning. Auth and
// fine-grained workforce scopes are enforced per route by the canonical router.
app.use('/api/workforce', databaseMiddleware, workforceRoutes);
// Only explicitly published projections are public; management authenticates in the router.
app.use('/api/public-projects', databaseMiddleware, projectPublicationRoutes);
app.use('/api/dashboard', databaseMiddleware, dashboardRoutes);
console.log('👤 Account + dashboard routes integrated: /api/account/* + /api/dashboard/*');

// Workspaces / teams (multi-tenant): workspace entity tables + ReBAC membership
// (workspace:<id>#<role>@user:<id>). Standard authMiddleware — not OIDC-gated.
app.use('/api/workspaces', databaseMiddleware, authMiddleware, requireActivated, workspaceRoutes);
app.use('/api/orgs', databaseMiddleware, authMiddleware, requireActivated, companyRoutes);
app.use('/api/workspace-invites', databaseMiddleware, authMiddleware, workspaceInviteRoutes);
app.use('/api/account-operations', databaseMiddleware, authMiddleware, accountOperationRoutes);
// One search and one "needs you" feed across a person's chats, projects and Library, each aware of the area.
app.use('/api/workspace', databaseMiddleware, authMiddleware, requireActivated, areaFromRequest, workspaceAreaRoutes);
app.use('/api/publish', databaseMiddleware, authMiddleware, requireActivated, publishRoutes);
// Corpo › Forms (services/forms.js): auth per route — the respondent's /public/:token side needs no account
app.use('/api/forms', databaseMiddleware, formsRoutes);
app.use('/api/stock', databaseMiddleware, stockRoutes);   // XENO Stock, Studio › Libraries (services/stock.js)
app.use('/api/fonts', databaseMiddleware, fontRoutes);   // XENO Fonts, Studio › Libraries (services/fonts.js)
app.use('/api/sites', databaseMiddleware, siteRecordRoutes);   // XENO Sites: the workspace's record of published sites (services/siteRecords.js)
app.use('/api/brand-kits', databaseMiddleware, brandKitRoutes);   // XENO Assets, Studio › Libraries (services/brandKits.js)
app.use('/api/automate', databaseMiddleware, authMiddleware, requireActivated, automateRoutes);   // Dev › Automate = XENO Workflow (services/xenoWorkflow.js)
app.use('/api/community-bots', databaseMiddleware, authMiddleware, requireActivated, communityBotRoutes);   // Social › Bots = XENO Community Bots (services/communityBots.js)
// XENO Message = XENO Comms, server-to-server (services/xenoComms.js). The platform keeps no messages.
app.use('/api/message', databaseMiddleware, authMiddleware, requireActivated, messageRoutes);
// XENO Comms' validation URL: it asks here about every bearer it receives (the workspace's assertions and app sessions).
app.use('/api/comms', databaseMiddleware, commsIdentityRoutes);
app.use('/api/mail', databaseMiddleware, authMiddleware, requireActivated, mailRoutes);   // Office › Mail = XENO Mail, server-to-server (services/xenoMail.js)
app.use('/api/workspace-analytics', databaseMiddleware, authMiddleware, requireActivated, workspaceAnalyticsRoutes);
app.use('/api/workspace-docs', databaseMiddleware, authMiddleware, requireActivated, workspaceDocsRoutes);   // Office › Write and Notes: documents that are Storage files (services/workspaceDocs.js)   // Corpo › Analytics: a workspace's own dashboards (services/analytics.js)   // XENO Publish = XENO Post, server-to-server (services/xenoPost.js)
// XENO Connect's host adapter asks here what a token or person may do right now (CONNECT_SERVICE_TOKEN; fails closed).
app.use('/api/connect/authority', databaseMiddleware, connectAuthorityRoutes);
// XENO Depot's gate asks here what a xeno-depot token may do on a repo (DEPOT_SERVICE_TOKEN; fails closed). Decision 0001 §3.
app.use('/api/depot/authority', databaseMiddleware, depotAuthorityRoutes);
// A signed-in person's side of XENO Depot: credentials for their headless agents (services/depotAuthority.js).
app.use('/api/depot', databaseMiddleware, authMiddleware, requireActivated, depotRoutes);
// Website Storage → XENO Connect (Connected clouds). Website cookie sessions only; tokens stay in this process.
app.use('/api/storage/connect', databaseMiddleware, authMiddleware, webConnectRoutes);
// The site gate: nginx asks before serving any page (SITE_GATE=on). Fails closed. See routes/siteGateRoutes.js.
app.use('/api/site-gate', databaseMiddleware, siteGateRoutes);
// XENO Tasks (codename Telos) — the shared work tracker for people and agents (xeno-tasks/SPEC.md).
// agents reach Tasks with their own credential (Bearer xtk_...), checked before the person sign-in middleware
// MCP discovery (RFC 9728 protected-resource metadata; RFC 8414 authorization-server metadata) at the site root
app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/api/tasks/mcp'], protectedResourceMetadata);
app.get('/.well-known/oauth-authorization-server', (req, res) => res.json(oidcDiscovery(issuerForHost(req.headers.host))));
// OIDC Discovery 1.0 §4 at the issuer's own root (nginx `location = /.well-known/openid-configuration`). Same document as
// /api/oauth2/.well-known/openid-configuration; a verifier that discovers keys from `iss` (Lore) needs this one.
app.get('/.well-known/openid-configuration', (req, res) => res.json(oidcDiscovery(issuerForHost(req.headers.host))));
// The Tasks REST contract is public: a document with no data in it, so native clients can check their schemas
// against it in CI without a credential.
app.get('/api/tasks/openapi.json', (req, res) => { res.set('cache-control', 'public, max-age=300'); res.json(TASKS_OPENAPI); });
app.use('/api/canvases', databaseMiddleware, authMiddleware, requireActivated, canvasRoutes);
app.use('/api/projects', databaseMiddleware, authMiddleware, requireActivated, projectItemPeopleRoutes);   // who is on a project item (services/projectItemPeople.js)
// XENO Places — the building where a workspace's humans and agents work (xeno-places/SPEC.md). Layout, hosted
// sessions and a scope-filtered snapshot of the live workforce records; it owns no org data.
app.post('/api/places/:placeId/agents/:pid/turn', databaseMiddleware, authMiddleware, requireActivated, llmLimiter, express.json({ limit: '1mb' }), placesAgentTurn(aiRoutes));
app.use('/api/places', databaseMiddleware, authMiddleware, requireActivated, placesRoutes);
// Custom modes + trade packs (XENO MODES - SPEC.md §8c): the account's modes and a workspace's setup. Mounted BEFORE the
// OIDC-gated /api/v2/me so the website session reaches /modes; one service (services/modeApply.js).
app.use('/api/v2/me/modes', databaseMiddleware, authMiddleware, requireActivated, meModesRouter);
app.use('/api/v2/workspaces', databaseMiddleware, authMiddleware, requireActivated, workspaceModesRouter);
app.use('/api/tasks', databaseMiddleware, mcpChallenge, taskTokenAuth, unlessTaskToken(authMiddleware), unlessTaskToken(requireActivated), xenoTasksRoutes);
// XENO MCP — one hosted MCP address for every agent (XENO AGENT SURFACES & CONNECTORS - SPEC.md §7). The
// management routes are the person's (their session); the endpoint itself is an agent's (its OAuth token).
app.get('/.well-known/oauth-protected-resource/api/mcp', mcpResourceMetadata);
app.use('/api/mcp', databaseMiddleware, (req, res, next) => (req.path === '/' || req.path === '/catalogue' ? xenoMcpRoutes(req, res, next) : next()));
app.use('/api/mcp', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, xenoMcpManagement);
// REST over the same catalogue (WORKSPACE AGENT SURFACE P1): /api/v1/<division>/<domain>/<verb> + /api/v1/openapi.json
app.use('/api/v1', databaseMiddleware, workspaceApiRoutes);
app.use('/api/agents', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, platformAgentRoutes);
// XENO Anima 24/7 Runtime (Item 10): always-on Minds, earned Souls, durable triggers, channels & Swarms.
app.use('/api/v2/anima', databaseMiddleware, authMiddleware, requireDpopIfBound, requireActivated, animaRoutes);
// the skills library (docs/AGENT-IDENTITY-SKILLS-CORPUS.md): a person's and their workspaces' skills, pinned to agents
app.use('/api/skills', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, skillsRoutes);
app.use('/api/divisions', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, workforceDivisionRoutes);
// People in a company workspace (xeno-company SPEC §7.3 D-EMP): profiles, org chart, directory, time off, on/offboarding.
app.use('/api/people', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, peopleLifecycleRoutes);
app.use('/api/people', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, workforcePeopleRoutes);
app.use('/api/orchestrator', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, orchestratorRoutes);
app.use('/api/audit', databaseMiddleware, authMiddleware, requireActivated, mcpPersonOnly, workforceEventRoutes);
// XENO Corpus: tenets, signed verdicts, proposals (services/xenoCorpus.js). Not person-only: an agent proposes here too.
app.use('/api/corpus', databaseMiddleware, authMiddleware, requireActivated, corpusRoutes);
// XENO Research (services/xenoResearch.js): notebooks on a project, runs in XENO Box, claims in Corpus.
app.use('/api/research', databaseMiddleware, authMiddleware, requireActivated, createResearchRouter({ pool: researchPool }));
app.use('/api/notifications', databaseMiddleware, authMiddleware, requireActivated, userNotificationsRoutes);
console.log('🏢 Workspace routes integrated: /api/workspaces/* + /api/workspace-invites/*');

// ── Account & Ledger v2 (additive, flag-gated) ───────────────────────────────
// Mounted ONLY when LEDGER_V2_ENABLED=true, so the default (flag off) is a
// byte-for-byte no-op — the routes don't exist. This is the double-entry,
// idempotent, micro-credit spend surface the @xeno/account-client SDK calls.
// See 'XENO ACCOUNT - ARCHITECTURE.md' + database/migrate-account-v2.js.
if (process.env.LEDGER_V2_ENABLED === 'true') {
  // SERVICE-authenticated ledger surface for trusted backend services (e.g.
  // xeno-agents-api) acting ON BEHALF OF a user via a shared LEDGER_SERVICE_TOKEN.
  // Mounted with databaseMiddleware (req.db = pool) but WITHOUT oidcAuth/authMiddleware
  // — the router does its own constant-time bearer-token check and fails CLOSED when
  // LEDGER_SERVICE_TOKEN is unset. Registered BEFORE the user surface: Express matches
  // the full path, so the more-specific /api/v2/ledger/service never falls through to
  // (nor is shadowed by) the /api/v2/ledger user router below.
  app.use('/api/v2/ledger/service', databaseMiddleware, serviceLedgerRoutes);
  // oidcAuth accepts BOTH the new RS256 OIDC token and the legacy HS256 token.
  app.use('/api/v2/ledger', databaseMiddleware, oidcAuth, v2LedgerRoutes);
  console.log('💳 Ledger v2 routes integrated: /api/v2/ledger/* + /service/* (LEDGER_V2_ENABLED)');
}

// Grant exchange is service-token, not OIDC — the gateway has no user session.
// Mounted BEFORE the user vault so `/credential` is never stolen by oidcAuth.
// Fail-closed when INFERENCE_GRANT_TOKEN is unset (see inferenceGrantAuth.js).
// 🔴 POST /credential RETURNS a provider secret. Never add it to a body logger.
app.use('/api/v2/inference/credential', databaseMiddleware, inferenceCredentialRoutes);
app.use('/api/v2/inference/service', databaseMiddleware, inferenceServiceRoutes);

// ── OIDC provider v2 (additive, flag-gated) ──────────────────────────────────
// Mounted ONLY when OIDC_ENABLED=true → default (flag off) is a no-op. The
// legacy HS256 /api/auth/* surface is UNTOUCHED (Identity Plan R2). New RS256 +
// JWKS surface for "Sign in with XENO" across the ecosystem.
if (process.env.OIDC_ENABLED === 'true') {
  // Mounted under /api/* because the edge only routes /api to the backend.
  app.post('/api/oauth2/token', rateLimit(oauthTokenLimiterOptions(rateLimitKey)));
  app.use('/api/oauth2', databaseMiddleware, oauth2Routes);
  app.use('/api/v2/me', databaseMiddleware, oidcAuth, v2MeRoutes);
  // Spawn's account calls: a key-bound token must bring its proof (Spawn sends DPoP on every call; htu on the host it
  // calls is accepted through XENO_ALIAS_SITE_ORIGINS, utils/dpop.js htuMatches).
  app.use('/api/v2/spawn/profiles', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnProfileRoutes);
  app.use('/api/v2/spawn/skills', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnSkillRoutes);
  app.use('/api/tools', toolsRoutes);
  app.use('/api/v2/spawn/devices', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnDeviceRoutes);
  // Spawn sync v2: projects, named sessions, and the end-to-end encrypted conversation backup (ciphertext in the person's Storage)
  app.use('/api/v2/spawn/projects', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnItemRouter('project'));
  app.use('/api/v2/spawn/sessions', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnItemRouter('session'));
  app.use('/api/v2/spawn/backup', databaseMiddleware, oidcAuth, requireDpopIfBound, spawnBackupRoutes({ uploadsDir }));
  // Signs in inside the router (authMiddleware + requireDpopIfBound), as the Compute routes do.
  app.use('/api/v2/spawn/canvases', databaseMiddleware, spawnCanvasRoutes);
  app.use('/api/v2/authz', databaseMiddleware, oidcAuth, v2AuthzRoutes);
  // Per-product inference routing + the provider-key vault.
  // 🔴 POST /api/v2/inference/credentials CARRIES A USER'S PROVIDER KEY.
  // It must never be added to a request-body logger, and nothing under this
  // mount returns plaintext. See `XENO CREDENTIAL HYGIENE - PLAYBOOK.md`.
  // Short-lived model keys for a person's own agent session (XENO Spawn's XENO mode). 🔴 The response carries a live
  // key: never add this route to a body logger. Mounted with the auth that records req.auth (scope, DPoP binding).
  app.use('/api/v2/inference/session-keys', databaseMiddleware, authMiddleware, inferenceSessionKeyRoutes);
  // XENO Extension browser relay: the person's connected browsers. Mounted with the auth that records
  // req.auth (scope + DPoP binding) because every route here requires a BOUND token (see the routes file).
  app.use('/api/v2/browser', databaseMiddleware, authMiddleware, browserRelayRoutes);
  app.use('/api/account/browsers', databaseMiddleware, authMiddleware, accountBrowserRouter);
  // XENO Corpus on a person's PC, over the same relay (services/corpusLocalMcp.js)
  app.use('/api/v2/corpus', databaseMiddleware, authMiddleware, corpusRelayRoutes);
  app.use('/api/v2/remote', databaseMiddleware, authMiddleware, remoteRelayRoutes);
  app.use('/api/account/corpus-pcs', databaseMiddleware, authMiddleware, accountCorpusRouter);
  app.use('/api/account/remote-pcs', databaseMiddleware, authMiddleware, accountRemotePcsRouter);
  // XENO ACP Platform Bridge (XENO ACP PLATFORM BRIDGE - SPEC.md): personal local ACP hosts over DPoP-bound WSS.
  app.use('/api/v2/acp', databaseMiddleware, authMiddleware, acpRelayRoutes);
  app.use('/api/account/acp-bridges', databaseMiddleware, authMiddleware, accountAcpRouter);
  // XENO Anima v4 local PC daemon hand (RELAY_SURFACES.anima_local): DPoP-bound WSS & account host management.
  app.use('/api/v2/anima/local', databaseMiddleware, authMiddleware, animaLocalRelayRoutes);
  app.use('/api/account/anima-hosts', databaseMiddleware, authMiddleware, accountAnimaLocalRouter);
  app.use('/api/v2/inference', databaseMiddleware, oidcAuth, v2InferenceRoutes);
  // XENO handle registry (handle = login = identity = @xenostudio.ai address)
  app.use('/api/v2/handles', databaseMiddleware, oidcAuth, handleRoutes);
  // XENO Shell shared sessions: discovery + signalling only; content is peer-to-peer, E2E encrypted.
  app.use('/api/v2/shell/sessions', databaseMiddleware, oidcAuth, shellSessionRoutes);
  app.get('/api/oauth2/.well-known/openid-configuration', (req, res) => res.json(oidcDiscovery(issuerForHost(req.headers.host))));
  console.log('🔐 OIDC provider integrated: /api/oauth2/* + /api/v2/me + /api/v2/authz (OIDC_ENABLED)');
}
console.log('🛒 Marketplace routes integrated: /api/marketplace/*');

// Image Studio public routes (no auth required for xeno-flow)
app.use('/api/image', databaseMiddleware, imagePublicRoutes);
console.log('🎨 Image Studio public routes integrated: /api/image/xeno-flow/*');

// Image Studio routes (with auth and database middleware)
app.use('/api/image', databaseMiddleware, authMiddleware, requireActivated, imageRoutes);
console.log('🎨 Image Studio routes integrated: /api/image/*');

// Chat routes - init and generate endpoints don't require auth, others do
// Create a conditional auth middleware that skips auth for public paths
const chatAuthMiddleware = (req, res, next) => {
  console.log('[ChatAuth] Path:', req.path, 'Original URL:', req.originalUrl);
  // Shared conversation reads are deliberately public: the 256-bit share token is
  // the bearer capability. Accepting a share remains authenticated, as do all
  // mutation routes. Keep this method + exact-path check narrow so
  // /share/:token/accept never inherits the public exemption.
  const publicPaths = ['/init'];
  const isPublicShareRead = req.method === 'GET' && /^\/share\/[^/]+$/.test(req.path);
  if (isPublicShareRead) {
    return optionalAuthMiddleware(req, res, next);
  }
  if (publicPaths.some(path => req.path === path || req.path.startsWith(path))) {
    console.log('[ChatAuth] Skipping auth for public path:', req.path);
    return next();
  }
  // Apply auth middleware for all other chat routes
  console.log('[ChatAuth] Applying auth for path:', req.path);
  return authMiddleware(req, res, next);
};
// AREA: the area a request was made in (X-Xeno-Area), so what it stores lands there. A label, never an authority.
app.use('/api', areaFromRequest);
// a project's Corpus was first served at /projects/<id>/notebook: those addresses 308 to /corpus BEFORE sign-in is
// checked (a path rewrite reveals nothing), so any caller is sent to the address it then signs in at
app.use('/api/chat', legacyNotebookRedirect);
app.use('/api/chat', databaseMiddleware, chatAuthMiddleware, chatRoutes);
console.log('💬 Chat routes integrated: /api/chat/*');

// Canonical account asset plane. Chat keeps compatibility aliases, while every
// product can consume this route without depending on chat internals.
app.use('/api/library', databaseMiddleware, libraryRoutes);
console.log('📚 Library routes integrated: /api/library/*');

// Tokenizer routes - no auth required (public utility)
app.use('/api/tokenize', tokenizerRoutes);
console.log('🔢 Tokenizer routes integrated: /api/tokenize/*');

// User data routes - settings, files, usage tracking (requires auth)
app.use('/api/user-data', databaseMiddleware, authMiddleware, userDataRoutes);
console.log('👤 User data routes integrated: /api/user-data/*');

// Browser routes are mounted early in the middleware chain (before JSON body parser)
// to handle raw POST bodies from proxied pages. See line ~105.

// AI Routes (for chat completion with multiple providers) - requires auth
app.use('/api/ai', databaseMiddleware, authMiddleware, llmLimiter, aiRoutes);

// YouTube Routes (channel management and analytics)
// Public routes first (OAuth callback - no auth needed, Google redirects here)
app.use('/api/youtube', databaseMiddleware, youtubePublicRoutes);
// Authenticated routes
app.use('/api/youtube', databaseMiddleware, authMiddleware, youtubeRoutes);
console.log('📺 YouTube routes integrated: /api/youtube/*');

// Collaboration API routes (Figma-style real-time collaboration)
// Public, unauthenticated ON PURPOSE — an unsubscribe link is clicked from an inbox
// by someone who may not be signed in and may no longer have an account. Authority
// comes from the HMAC token in the link, not from a session.
app.use('/api/email', databaseMiddleware, emailRoutes);
app.use('/api/collaboration', databaseMiddleware, collaborationRoutes);
console.log('🤝 Collaboration routes integrated: /api/collaboration/*');

// Office Canvas routes (multi-canvas + sharing)
app.use('/api/office-canvas', databaseMiddleware, officeCanvasRoutes);
console.log('🖼️ Office Canvas routes integrated: /api/office-canvas/*');

// Download API routes (YouTube, Twitter, Instagram, TikTok downloads)
// Extension releases are public (handled by publicPaths in auth middleware)
// Rate-limit download starts (spawns yt-dlp — expensive).
app.use('/api/download/start', llmLimiter);
app.use('/api/download', databaseMiddleware, authMiddleware, downloadRoutes);
// Minting a download grant is the AUTHENTICATED half of the paywall
// (owner override 2026-08-24). 401 belongs to authMiddleware and 403 to the
// canDownload entitlement, so this must sit behind both.
// The funnel is user-AWARE but not user-REQUIRED, and that is the whole point:
// an intent exists precisely because the person does not have an account yet.
// Requiring auth here would mean the funnel only ever sees people who already
// converted — the one population it does not need to measure.
//
// Mounted BEFORE the authenticated grant router on the same prefix. Express runs
// mounts in order and this router only declares /intent paths, so /grant falls
// through to the authenticated mount below. Reversing these two lines would put
// authMiddleware in front of the anonymous endpoints and silently 401 every
// first-time visitor.
app.use('/api/downloads', databaseMiddleware, optionalAuthMiddleware, downloadFunnelRouter);
app.use('/api/downloads', databaseMiddleware, authMiddleware, downloadGrantRouter);
// The UPDATER's half (Phase 3). Same two middlewares for the same reasons; a
// separate mount because "may install" and "may receive a security fix for what
// is already installed" are not obviously the same permission, and collapsing
// them would decide that by accident. See productDownloadRoutes.js.
app.use('/api/updates', databaseMiddleware, authMiddleware, updateGrantRouter);

// The deep-link stays public and un-DB'd, because its URL is printed in release
// notes and emails and must not 404. It no longer serves bytes on its own: a
// request without a valid grant is redirected to sign in (HTML) or refused
// (JSON). It cannot be mounted behind authMiddleware — a plain <a href>
// navigation carries no Authorization header, so that would refuse every real
// customer. See the header of productDownloadRoutes.js.
app.use('/product', productDownloadRoutes);
console.log('⬇️ Product download deep-links: /product/:slug/download/:os (grant required)');
app.use('/api/blog', databaseMiddleware, blogRoutes);
app.use('/api/learn', databaseMiddleware, learnRoutes);
// XENO Forum — the community Record. Public, cacheable reads only in v0.1
// (SPEC "XENO FORUM - SPEC.md" §9). No auth middleware: nothing here is
// personal, and /api/forum/feed (the only personal endpoint) is v0.4.
app.use('/api/forum', databaseMiddleware, forumRoutes);
// XENO support — Help ▸ Contact support (supportTickets.js): private requests, XENO staff, agent drafts ratified by a person.
app.use('/api/support', databaseMiddleware, supportRoutes);
// The platform's own release record (releaseRecord.js): deploys, features, notes — staff only; customers read What's new.
app.use('/api/releases', databaseMiddleware, releaseRoutes);
// XENO Customers — Corpo › Customers (customers.js): the workspace CRM; agents read and draft, people keep and delete.
app.use('/api/customers', databaseMiddleware, customersRoutes);
app.use('/api/compute', databaseMiddleware, computeRoutes);
// BYO Storage & BYO Compute external providers (zero vendor lock-in)
app.use('/api/providers', databaseMiddleware, authMiddleware, externalProviderRoutes);
// XENO Creator — multi-tenant production workspaces, channels, runs, gates, preflight & SSE (creator.xenosystem.ai)
app.use('/api/creator', databaseMiddleware, creatorRoutes);
// XENO Clip — multi-tenant cloud studio, native xeno-edit video ingest/render & R2 Range streaming (clip.xenosystem.ai)
app.use('/api/clip', databaseMiddleware, clipRoutes);
// XENO Cinema — multi-tenant 8-department film studio, fixed person gates (G3/LOCK/PUB) & SSE (cinema.xenosystem.ai)
app.use('/api/cinema', databaseMiddleware, cinemaRoutes);
app.use('/api/github', databaseMiddleware, githubRoutes);
app.use('/api/live', databaseMiddleware, liveRoutes);
// Corpo › Scheduling (services/scheduling.js): workspace booking pages + public guest booking/manage pages + ICS feed.
app.use('/api/scheduling', databaseMiddleware, schedulingRoutes);
app.use('/api/compensation', databaseMiddleware, compensationRoutes);
// Agent identity — a PLATFORM primitive shared with Marketplace, Company and
// Comms (XENO FORUM - SPEC.md D8). Under /api/v2/* per the identity plan's
// rule that new surfaces sit beside the frozen legacy /api/auth/*.
app.use('/api/v2/agents', databaseMiddleware, agentRoutes);
// XENO Artifacts — the hosted home for pages an agent publishes from XENO Agent
// CLI (`Artifact` tool, `/artifacts promote --cloud`). The API is owner-only and
// sits behind authMiddleware; the VIEWER at /a/<id> takes the browser session
// cookie (or a share link) so a pasted URL opens in a browser with no bearer.
// Raw revision files are served under the artifact CSP + `sandbox`, the same
// policy the CLI's loopback viewer enforces (routes/artifactViewerRoutes.js).
app.use('/api/artifacts', databaseMiddleware, authMiddleware, artifactRoutes);
app.use('/a', databaseMiddleware, browserSessionMiddleware(pool), createArtifactViewerRouter());
// XENO Storage: a folder shared by a sign-in link. Backend-rendered, session resolved here; see routes/storageSharedRoutes.js.
app.use('/storage/shared', databaseMiddleware, browserSessionMiddleware(pool), createStorageSharedRouter());
console.log('⬇️ Download routes integrated: /api/download/*');

// Round 8: Infrastructure routes
// Health check routes (readiness, liveness, detailed health)
app.use('/api', databaseMiddleware, healthRoutes);
console.log('[Infra] Health check routes: /api/health, /api/ready, /api/live');

// Webhook management (requires auth)
app.use('/api/webhooks', databaseMiddleware, authMiddleware, webhookRoutes);
console.log('[Infra] Webhook routes: /api/webhooks/*');

// Analytics (event tracking + admin dashboard)
app.use('/api/analytics', databaseMiddleware, authMiddleware, analyticsRoutes);
console.log('[Infra] Analytics routes: /api/analytics/*');

// Background job management (admin only)
app.use('/api/jobs', databaseMiddleware, authMiddleware, jobRoutes);
app.use('/api/generations', databaseMiddleware, authMiddleware, mediaGenerationRoutes);
console.log('[Infra] Job queue routes: /api/jobs/*');

// API documentation (Swagger UI + OpenAPI spec)
app.use('/api/docs', docsRoutes);
console.log('[Infra] API docs: /api/docs');

console.log('✅ Custom routes integrated successfully');

// =============================================================================
// HEALTH & STATUS ENDPOINTS
// =============================================================================

// Basic status (for load balancers, uptime monitoring)
app.get('/api/status', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running', timestamp: new Date().toISOString() });
});

// Detailed health check (for monitoring dashboards)
/*
 * ⚠ SHADOWED — THIS HANDLER NEVER RUNS.
 *
 * `/api/health` is served by src/server/routes/healthRoutes.js, whose router is
 * mounted earlier, so Express matches there and this block is unreachable. Proven
 * 2026-07-30: the live response contains `checks.redis` and `checks.r2_cdn` and an
 * `uptime` object, none of which exist here — and a field added here did not
 * appear in the response at all.
 *
 * Left in place rather than deleted because removing a route handler is a bigger
 * change than this note deserves, but do NOT add behaviour here expecting it to
 * take effect. The backup-freshness check that belongs on this endpoint lives in
 * healthRoutes.js for exactly this reason.
 */
app.get('/api/health', async (req, res) => {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    checks: {}
  };

  // Check database connectivity
  try {
    const dbStart = Date.now();
    await pool.query('SELECT 1');
    health.checks.database = { status: 'ok', responseTime: Date.now() - dbStart };
  } catch (err) {
    health.status = 'degraded';
    health.checks.database = { status: 'error', error: 'Database connection failed' };
  }

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});

// Health endpoint for Docker/Nginx (simple text response)
app.get('/health', (req, res) => {
  res.status(200).send('ok');
});

// OpenRouter Models API - Fetch available models grouped by company
// Cache for models. The gateway's list is already filtered to ROUTABLE models from its
// availability sweep, so this cache is how long a model that has stopped answering stays
// offered here. It was 30 minutes (2026-09-30: `deepseek-v4-flash-vision-exp` answered 503 to
// every request while the picker kept offering it, newest-first, as the default). The gateway
// call is one cheap request; a minute bounds the lag to the sweep's own cadence.
let modelsCache = null;
let modelsCacheTimestamp = 0;
let modelsRefreshInflight = null;
const MODELS_CACHE_DURATION = 60 * 1000;
const MODELS_STALE_MAX_AGE = 10 * 60 * 1000;

async function fetchGroupedModelsCatalog() {
  if (modelsRefreshInflight) return modelsRefreshInflight;
  modelsRefreshInflight = (async () => {
    console.log('🔄 Fetching fresh models from the XENO API...');
    const allModels = await xenoModelCatalog();
    console.log(`📊 Received ${allModels.length} total models from the XENO API`);

    const EFFORT_SUFFIX = /-(high|low|medium|none|xhigh|max)$/;
    const effortFamilies = buildEffortFamilies(allModels.filter((m) => String(m.type || 'text').toLowerCase() === 'text').map((m) => String(m.id)));
    const textModels = allModels.filter(m =>
      String(m.type || 'text').toLowerCase() === 'text' && !EFFORT_SUFFIX.test(String(m.id))
    );
    console.log(`📊 ${textModels.length} text chat models after filtering (of ${allModels.length})`);

    const byProvider = {};
    for (const m of textModels) {
      const prov = String(m.owned_by || 'xeno').toLowerCase();
      (byProvider[prov] = byProvider[prov] || []).push(m);
    }

    const groupedModels = {};
    for (const [prov, models] of Object.entries(byProvider)) {
      const companyName = PROVIDER_LABELS[prov] || (prov.charAt(0).toUpperCase() + prov.slice(1));
      models.sort((a, b) => (b.created || 0) - (a.created || 0));
      const latestModels = models.slice(0, 40).map(model => {
        const id = String(model.id).toLowerCase();
        const supportsReasoning = reasoningCapabilityForModel(id);
        const supportsVision = /gemini|gpt-5|gpt-4o|claude|pixtral|vision|llama-4|grok-4/.test(id);
        const efforts = effortOptionsFor(String(model.id), effortFamilies, supportsReasoning);
        const pickerName = efforts.length
          ? prettyModelName(String(model.id).replace(/-tiered$/i, ''))
          : (model.name || prettyModelName(model.id));

        return {
          id: model.id,
          ...(efforts.length ? { efforts } : {}),
          name: pickerName,
          maxTokens: model.context_length || model.max_tokens || 128000,
          created: model.created,
          description: model.description || '',
          pricing: model.pricing,
          inputModalities: supportsVision ? ['text', 'image'] : ['text'],
          outputModalities: ['text'],
          supportsReasoning,
          supportsVision,
          supportsFileUpload: supportsVision,
          paths: ['premium', 'byok'],
          defaultPath: 'premium',
          ...(model.availability !== undefined ? {
            available: model.available === true,
            availability: String(model.availability),
            availabilityCheckedAt: model.availability_checked_at || null,
          } : {}),
        };
      });
      if (latestModels.length > 0) groupedModels[companyName] = latestModels;
    }

    const result = {
      success: true,
      timestamp: new Date().toISOString(),
      totalCompanies: Object.keys(groupedModels).length,
      companies: groupedModels,
    };
    modelsCache = result;
    modelsCacheTimestamp = Date.now();
    console.log(`✅ Models cached: ${Object.keys(groupedModels).length} companies`);
    return result;
  })().finally(() => {
    modelsRefreshInflight = null;
  });
  return modelsRefreshInflight;
}

// Warm the gateway catalog asynchronously at startup so the first Chat open hits RAM.
if (xenoApiConfigured && process.env.NODE_ENV !== 'test') {
  const warmTimer = setTimeout(() => {
    fetchGroupedModelsCatalog().catch((err) => {
      console.warn('[models] startup warm failed (will retry on request):', err?.message || err);
    });
  }, 1500);
  warmTimer.unref?.();
}

// Companies to include and their prefixes
const COMPANY_PREFIXES = {
  'OpenAI': 'openai/',
  'Anthropic': 'anthropic/',
  'Google': 'google/',
  'Meta': 'meta-llama/',
  'Mistral': 'mistralai/',
  'DeepSeek': 'deepseek/',
  'Alibaba': 'qwen/',
  'xAI': 'x-ai/',
};

/**
 * The picker lists what a REQUEST would get: the gateway's catalogue plus every model
 * the account's own keys make reachable, each stamped with its route. Derived from the
 * same level walk a request uses (`annotateCatalogueRoutes`), never from a provider
 * call. A failure here degrades to the gateway list — a picker is never a 500.
 */
async function withAccountRoutes(req, gatewayResult) {
  const userId = req.user?.id;
  if (!userId || !req.db) return appendOwnerPrivateModelsGrouped(gatewayResult, userId);
  try {
    const ids = Object.values(gatewayResult.companies || {}).flat().map((m) => m.id);
    const annotated = await annotateCatalogueRoutes(req.db, userId, { surface: requestSurface(req), modelIds: ids });
    const merged = mergeCatalogueWithRoutes(gatewayResult, annotated, { reasoningCapabilityForModel, prettyModelName });
    return appendOwnerPrivateModelsGrouped(merged, userId);
  } catch (error) {
    console.warn('[models] account routes unavailable, serving the gateway list:', error.message);
    return appendOwnerPrivateModelsGrouped(gatewayResult, userId);
  }
}

app.get('/api/models', databaseMiddleware, authMiddleware, async (req, res) => {
  try {
    const now = Date.now();
    const age = now - modelsCacheTimestamp;

    // Fresh cache hit: serve immediately from RAM.
    if (modelsCache && age < MODELS_CACHE_DURATION) {
      return res.json(await withAccountRoutes(req, modelsCache));
    }

    // Stale-while-revalidate: serve immediately and refresh in background via singleflight
    // so live user Chat opens never block 300-1400ms on upstream catalog fetches.
    if (modelsCache && age < MODELS_STALE_MAX_AGE) {
      fetchGroupedModelsCatalog().catch((err) => {
        console.warn('[models] background refresh failed:', err?.message || err);
      });
      return res.json(await withAccountRoutes(req, modelsCache));
    }

    const result = await fetchGroupedModelsCatalog();
    res.json(await withAccountRoutes(req, result));

  } catch (error) {
    if (modelsCache) {
      console.warn('[models] upstream failed, serving stale cache:', error?.message || error);
      return res.json(await withAccountRoutes(req, modelsCache));
    }
    console.error('❌ Error fetching models:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch models'
    });
  }
});

// Test database connection (restricted in production)
app.get('/api/test-db', async (req, res) => {
  // SECURITY: Disable in production to prevent information disclosure
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ success: false, error: 'Not found' });
  }
  try {
    const result = await pool.query('SELECT NOW() as current_time');
    res.json({
      success: true,
      message: 'Database connection successful',
      time: result.rows[0].current_time
    });
  } catch (error) {
    console.error('Database test error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Database connection failed'
    });
  }
});

// NOTE: /api/auth/* is served by authRoutes.js (mounted on '/api/auth' above). The former
// inline init/register/login/validate handlers here were dead (shadowed by that mount) and
// used a divergent token model (opaque sessions + direct credit grants); removed to
// eliminate the latent auth-flip risk if the mount order ever changed.

// File upload endpoint with validation
// one list for every upload path, shared with XENO Storage upload sessions (utils/uploadPolicy.js)

// XENO Storage: upload a NEW VERSION of a file the caller owns (services/storageVersions.js). The same type and
// size rules as an upload; the bytes go through the same registration, allowance check and security scan.
app.post('/api/library/assets/file/:id/versions', databaseMiddleware, authMiddleware, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
  const drop = () => { try { fs.unlinkSync(req.file.path); } catch { /* best-effort orphan cleanup */ } };
  if (!ALLOWED_UPLOAD_MIMES.has(req.file.mimetype)) { drop(); return res.status(400).json({ success: false, error: `File type '${req.file.mimetype}' is not allowed` }); }
  if (req.file.size > MAX_UPLOAD_SIZE) { drop(); return res.status(400).json({ success: false, error: 'File exceeds maximum size of 100MB' }); }
  let opKey; try { opKey = storageOps.keyFrom(req); } catch (e) { drop(); return res.status(e.status).json({ success: false, code: e.code, error: e.message }); }
  try {
    // the file's id or its newest version's id; with If-Match (a sync client), only on top of the version it last saw
    const fileId = await revisionFor(req.db, req.params.id);
    const expected = ifMatchRevision(req);
    // Idempotency-Key: a retry returns the first committed outcome; its bytes are dropped, never registered twice
    const out = await storageOps.run(req.db, { userId: req.user.id, key: opKey, route: 'version',
      binding: { fileId: (await fileIdOf(req.db, fileId)) || fileId, expected, workspace: null, bytes: opKey ? await storageOps.fileFingerprint(req.file.path) : null, mime: req.file.mimetype },
      apply: async () => {
        if (expected && expected !== String(await latestFor(req.db, fileId))) return { status: 412, body: { success: false, code: 'version_conflict', error: 'The file has a newer version than the one this change was made on.', current: await latestFor(req.db, fileId) } };
        const result = await addVersion(req.db, req.user.id, fileId, { filename: path.basename(req.file.path), mimeType: req.file.mimetype, fileSize: req.file.size, storagePath: req.file.path }, registerManagedLibraryFile);
        if (result.notFound) return { status: 404, body: { success: false, code: 'not_found', error: 'File not found' } };
        return { status: 200, body: { success: true, file: result.file } };
      } });
    if (out.replayed || out.status >= 300) drop();
    if (out.replayed) res.set('Idempotent-Replayed', 'true');
    res.status(out.status).json(out.body);
  } catch (error) {
    drop();
    if (error instanceof storageOps.IdempotencyError) return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    if (error?.code === 'storage_full') return res.status(507).json({ success: false, code: 'storage_full', error: error.message, usedBytes: error.usedBytes, allowanceBytes: error.allowanceBytes });
    if (error?.code === 'version_conflict') return res.status(412).json({ success: false, code: 'version_conflict', error: error.message });
    console.error('Failed to add a file version:', error);
    res.status(500).json({ success: false, error: 'Failed to save the new version' });
  }
});

// XENO Fonts: a person's own font. It lands in the workspace's Library; services/fonts.js decides whether it may.
app.post('/api/fonts/uploads', databaseMiddleware, authMiddleware, requireActivated, upload.single('font'), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, code: 'no_file', error: 'No font was sent' });
  try {
    const r = await fontsService.uploadFont(req.db, await fontActorOf(req), { workspace: req.body?.workspace || null, storagePath: req.file.path, originalName: req.file.originalname, size: req.file.size, rightsConfirmed: req.body?.rightsConfirmed });
    storeFileObject(req.db, { id: r.fileId, storage_path: req.file.path, content_sha256: r.contentSha256 }).catch((e) => console.warn('[Fonts] object store:', e.message));
    res.json({ success: true, upload: r.upload });
  } catch (e) {
    try { fs.unlinkSync(req.file.path); } catch { /* best-effort */ }
    if (e && e.code === 'STORAGE_QUOTA') return res.status(413).json({ success: false, code: e.code, error: e.message });
    fontFail(res, e);
  }
});

app.post('/api/upload', databaseMiddleware, authMiddleware, upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // SECURITY: Validate file type
  if (!ALLOWED_UPLOAD_MIMES.has(req.file.mimetype)) {
    // Remove the uploaded file
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: `File type '${req.file.mimetype}' is not allowed` });
  }

  // SECURITY: Validate file size
  if (req.file.size > MAX_UPLOAD_SIZE) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'File exceeds maximum size of 100MB' });
  }

  let opKey; try { opKey = storageOps.keyFrom(req); } catch (e) { try { fs.unlinkSync(req.file.path); } catch {} return res.status(e.status).json({ success: false, code: e.code, error: e.message }); }
  const uploadWorkspace = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(req.body?.workspace || '')) ? String(req.body.workspace) : null;
  try {
    // Idempotency-Key (xeno-storage/SPEC.md 7.3): a retry of a committed upload returns its response; these bytes are dropped
    const out = await storageOps.run(req.db, { userId: req.user.id, key: opKey, route: 'upload',
      binding: { workspace: uploadWorkspace, name: req.file.originalname, mime: req.file.mimetype, bytes: opKey ? await storageOps.fileFingerprint(req.file.path) : null },
      apply: async () => ({ status: 200, body: await registerUpload() }) });
    if (out.replayed) { try { fs.unlinkSync(req.file.path); } catch {} res.set('Idempotent-Replayed', 'true'); }
    return res.status(out.status).json(out.body);
  } catch (error) {
    try { fs.unlinkSync(req.file.path); } catch { /* best-effort orphan cleanup */ }
    if (error instanceof storageOps.IdempotencyError) return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    console.error('Failed to persist uploaded file:', error);
    if (error?.code === 'storage_full') return res.status(507).json({ success: false, code: 'storage_full', error: error.message, usedBytes: error.usedBytes, allowanceBytes: error.allowanceBytes });
    return res.status(500).json({ success: false, error: 'Failed to persist uploaded file' });
  }
  async function registerUpload() {
    const filePath = req.file.path;
    const fileUrl = `${req.protocol}://${req.get('host')}/uploads/${path.basename(filePath)}`;
    const stored = await registerManagedLibraryFile(req.db, {
      userId: req.user.id,
      // XENO Storage: an upload into a team folder belongs to that workspace (edit rights are checked on registration)
      workspaceId: uploadWorkspace,
      enforceAllowance: true, // XENO Storage: an upload the person is adding must fit the plan
      filename: path.basename(filePath),
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      storagePath: filePath,
      // a CLIENT-declared source, from a closed list: `chat-generation` marks a file the server's own
      // image tool made, which a message may reference during its scan — no upload may claim it
      metadata: { source: CLIENT_UPLOAD_SOURCES.includes(req.body?.source) ? req.body.source : 'upload' },
      area: req.xenoArea ?? null,   // AREA: an upload lands in the area it was made in
    });
    const libraryId = stored.id;
    // XENO Storage: the bytes go to the object store now, not at the next sweep (the sweep is the safety net)
    storeFileObject(req.db, { id: libraryId, storage_path: filePath, content_sha256: stored.content_sha256 }).catch((e) => console.warn('[Storage] immediate copy failed, the sweep will retry:', e.message));

    return {
      success: true,
      message: 'File uploaded successfully',
      file: {
        id: libraryId,
        fileId: stored.file_id ? String(stored.file_id) : null,   // XENO Storage: the file's id, the same through every version
        name: req.file.originalname,
        size: req.file.size,
        type: req.file.mimetype,
        url: fileUrl,
        content_url: `/api/library/assets/${libraryId}/content`,
        created_at: stored.created_at,
      }
    };
  }
});

// Define a list of models that use the standard chat completions endpoint
const chatCompletionModels = [
    "gpt-4o", 
    "gpt-4o-2024-11-20", 
    "o3-2025-04-16", 
    "o4-mini-2025-04-16"
    // Add other standard OpenAI chat models here if needed
];

// Enhanced error handling for large image requests
app.use('/api/chat/generate', (err, req, res, next) => {
  if (err) {
    if (err.type === 'entity.too.large' || err.status === 413) {
      return res.status(413).json({
        error: 'Request Too Large',
        message: 'The image data is too large. Please use a smaller image or reduce the resolution.',
        code: 'IMAGE_TOO_LARGE'
      });
    }
    if (err.status === 431) {
      return res.status(431).json({
        error: 'Request Header Fields Too Large',
        message: 'The request headers are too large. This issue has been addressed - please restart the server and try again.',
        code: 'HEADERS_TOO_LARGE'
      });
    }
    return res.status(500).json({
      error: 'Server Error',
      message: 'An unexpected error occurred',
      code: 'INTERNAL_ERROR'
      // SECURITY: Do not expose err.message to clients
    });
  }
  next();
});

// --- Chat Generation Route (Refactored for OpenRouter) ---
app.post('/api/chat/generate', databaseMiddleware, authMiddleware, async (req, res) => {
    // --- LOG REQUEST INFO FOR DEBUGGING (with size monitoring) ---
    const requestSize = JSON.stringify(req.body).length;
    console.log('>>> REQUEST INFO:', {
        timestamp: new Date().toISOString(),
        task: req.body.task,
        requestSizeMB: (requestSize / (1024 * 1024)).toFixed(2),
        hasImageData: !!req.body.imageData,
        imageDataSizeMB: req.body.imageData ? (req.body.imageData.length / (1024 * 1024)).toFixed(2) : 'N/A'
    });
    
    // Only log full body for small requests to avoid overwhelming logs
    if (requestSize < 10000) { // Less than 10KB
        console.log('>>> SMALL REQUEST BODY:', JSON.stringify(req.body, null, 2));
    } else {
        console.log('>>> LARGE REQUEST DETECTED - Body logging skipped for performance');
    }
    if (req.body.task === 'image') {
        console.log('Handling conversational image generation task with Responses API');
        let imgUserId, imgCost = 0, imgCharged = false, imgEnt = null;
        // Deterministic per-request id: the debit uses `imggen:<id>` as its ledger
        // transactionId and every refund path uses `imggen-refund:<id>` — so retries
        // dedupe and a double-refund is impossible. Assigned a real implementation
        // right after the debit succeeds; a no-op before that.
        const imgRequestId = randomUUID();
        let refundImgCharge = async () => {};
        try {
            const { messages, previousResponseId, previousImageGenerationCallId, imageContexts } = req.body;

            if (!messages || !Array.isArray(messages) || messages.length === 0) {
                return res.status(400).json({ error: 'Invalid request: messages array is required for image generation.' });
            }

            // Extract prompt from the last user message
            let imagePrompt = '';
            const lastUserMessage = messages.filter(m => m.role === 'user').pop();

            if (lastUserMessage) {
                if (typeof lastUserMessage.content === 'string') {
                    imagePrompt = lastUserMessage.content;
                } else if (Array.isArray(lastUserMessage.content)) {
                    const textPart = lastUserMessage.content.find(p => p.type === 'text');
                    if (textPart && typeof textPart.text === 'string') {
                        imagePrompt = textPart.text;
                    }
                }
            }

            if (!imagePrompt) {
                // Fallback: check original messages structure from frontend if specific parsing above fails
                const firstMessage = req.body.messages[0];
                if (firstMessage && firstMessage.role === 'user' && Array.isArray(firstMessage.parts) && firstMessage.parts[0] && firstMessage.parts[0].type === 'text') {
                    imagePrompt = firstMessage.parts[0].text;
                }
            }
            
            if (!imagePrompt) {
                 console.error('Could not extract a valid prompt from messages:', messages);
                 return res.status(400).json({ error: 'Image prompt could not be extracted from messages.' });
            }

            // Entitlement gate + metering: charge before generating, refund on any failure below.
            imgUserId = req.user?.id;
            imgEnt = await resolveEntitlements(req.db, imgUserId);
            imgCost = getCreditCost('image', 'gpt-image-2') || getCreditCost('image', 'gpt-high');
            const imgDebit = await deductCredits(req.db, imgUserId, imgCost, {
                transactionId: `imggen:${imgRequestId}`,
                surface: 'chat',
                operation: 'image-generation',
                model: 'gpt-image-2',
            });
            if (!imgDebit.success) {
                return res.status(402).json({ error: 'Insufficient credits', required: imgCost, current: imgDebit.currentCredits ?? 0 });
            }
            imgCharged = true;
            refundImgCharge = async () => {
                const refundRef = `imggen-refund:${imgRequestId}`;
                try {
                    const r = await refundCredits(req.db, imgUserId, imgCost, {
                        transactionId: refundRef,
                        operation: 'image-generation',
                    });
                    if (!r?.success) {
                        console.error(`[imggen] refund FAILED user=${imgUserId} ref=${refundRef}:`, r?.error || 'unknown');
                    }
                } catch (refundErr) {
                    console.error(`[imggen] refund ERROR user=${imgUserId} ref=${refundRef}:`, refundErr.message);
                }
            };

            console.log(`Extracted image prompt (truncated): "${imagePrompt.substring(0, 50)}${imagePrompt.length > 50 ? '... [image prompt truncated for logging]' : ''}"`);

            // XENO gateway: ZERO direct third-party AI calls. Image generation flows through
            // the gateway's OpenAI-compatible /v1/images/generations (same client as
            // /api/xeno/images/*). Credits are already metered LOCALLY above (deductCredits);
            // XENO_API_KEY is credit-exempt on the gateway, so there is NO double charge.
            // The gateway does NOT expose /v1/responses, so the old conversational chaining
            // (previousResponseId / image_generation_call ids) becomes independent generations
            // — EXCEPT the combination path, which carries real image bytes and is routed
            // through /v1/images/edits for continuity.
            if (!xenoImageClient) {
                console.error('XENO_API_KEY is missing — image gateway is not configured.');
                if (imgCharged) await refundImgCharge();
                return res.status(500).json({ error: 'Server configuration error: image gateway is not configured.' });
            }

            // Extract just the base64 payload from a gateway image item ({ b64_json } | { url }).
            const itemToBase64 = async (item) => {
                if (!item) return null;
                if (item.b64_json) return item.b64_json;
                if (item.base64) return item.base64;
                if (typeof item.url === 'string') {
                    if (item.url.startsWith('data:')) return item.url.split(',')[1] || null;
                    if (item.url.startsWith('http')) {
                        try {
                            const r = await fetch(item.url);
                            if (!r.ok) return null;
                            return Buffer.from(await r.arrayBuffer()).toString('base64');
                        } catch { return null; }
                    }
                }
                return null;
            };

            // Finish an image response: watermark Free output FAIL-CLOSED (a watermark failure
            // refunds + errors rather than leaking a clean, commercial-usable image to Free),
            // log usage, and return the frontend's exact response shape.
            const finishImage = async (rawB64, modelLabel, respId, callId) => {
                let outImageData = rawB64;
                if (imgEnt?.watermark) {
                    try {
                        outImageData = (await watermarkBuffer(Buffer.from(rawB64, 'base64'))).toString('base64');
                    } catch (wmErr) {
                        console.error('[watermark] image task failed (fail-closed, refunding):', wmErr.message);
                        if (imgCharged) await refundImgCharge();
                        return res.status(500).json({ error: 'Image generation failed. Please try again.' });
                    }
                }
                const imageBuffer = Buffer.from(outImageData, 'base64');
                const storedName = `${randomUUID()}-xeno-generated.png`;
                const storedPath = path.join(uploadsDir, storedName);
                let libraryItemId = null;
                try {
                    await fs.promises.writeFile(storedPath, imageBuffer);
                    const stored = await registerManagedLibraryFile(req.db, {
                        userId: imgUserId,
                        filename: storedName,
                        originalName: `XENO image ${new Date().toISOString().replace(/[:.]/g, '-')}.png`,
                        mimeType: 'image/png',
                        fileSize: imageBuffer.length,
                        storagePath: storedPath,
                        metadata: { source: 'chat-generation', prompt: imagePrompt, model: modelLabel },
                        area: req.xenoArea ?? null,   // AREA: a picture a chat made lands in that chat's area
                    });
                    libraryItemId = stored.id;
                } catch (persistError) {
                    try { await fs.promises.unlink(storedPath); } catch { /* no file or best-effort cleanup */ }
                    console.error('[imggen] failed to persist generated image in account library:', persistError.message);
                    if (imgCharged) await refundImgCharge();
                    return res.status(500).json({ error: 'Image generation could not be saved. Please try again.' });
                }
                await logCreditUsage(req.db, imgUserId, 'image:gpt-image-2', imgCost, { route: '/api/chat/generate:image' }).catch(() => {});
                return res.json({
                    imageData: outImageData,
                    modelIdUsed: modelLabel,
                    responseId: respId,               // opaque token — preserves the ImageStudio contract
                    imageGenerationCallId: callId,    // opaque token — preserves the ImageStudio contract
                    libraryItemId,
                    libraryContentUrl: `/api/library/assets/${libraryItemId}/content`,
                    entitlement: gateMeta(imgEnt),
                });
            };

            // Multi-context combination carrying real image bytes → route through gateway edit
            // (combine by editing the PRIMARY image, describing the rest in the prompt — the same
            // strategy the old Responses path used, now on the gateway).
            const { combinationImages } = req.body;
            const hasCombinationImages = Array.isArray(combinationImages) && combinationImages.length > 0;
            const hasEditedImages = hasCombinationImages
                && combinationImages.some(img => img.isLatestVersion && img.imageData);

            if (hasEditedImages) {
                console.log('🎨 Combination with real image bytes — routing through gateway image edit');
                const sortedImages = [...combinationImages]
                    .filter(img => img.isLatestVersion && img.imageData)
                    .sort((a, b) => String(a.contextId).localeCompare(String(b.contextId)));
                const primaryImage = sortedImages[0];
                const secondaryImages = sortedImages.slice(1);
                const combinationPrompt = `${imagePrompt}. Primary scene: ${primaryImage.description}. Add to this scene: ${secondaryImages.map(img => img.description).join(', ')}.`;

                let primaryImageData = primaryImage.imageData;
                if (typeof primaryImageData === 'string' && primaryImageData.startsWith('data:image/')) {
                    const base64Match = primaryImageData.match(/data:image\/[^;]+;base64,(.+)/);
                    if (base64Match && base64Match[1]) primaryImageData = base64Match[1];
                }

                const editResponse = await xenoImageClient.image.edit({
                    model: 'gpt-image-2', // gateway conversational image-edit model
                    image: primaryImageData, // base64 — xeno-ai sends `image` as a JSON field, not multipart
                    prompt: combinationPrompt,
                    n: 1,
                    response_format: 'b64_json',
                });
                const comboB64 = await itemToBase64(editResponse?.data?.[0]);
                if (!comboB64) {
                    if (imgCharged) await refundImgCharge();
                    return res.status(500).json({ error: 'Image combination failed to return data.' });
                }
                return await finishImage(comboB64, 'gpt-image-2-edit', `combination_${Date.now()}`, `combination_${Date.now()}`);
            }

            // An edited-image context must carry its bytes via the edit_image task (the frontend
            // already switches to it). Refund + 400 here (the pre-gateway code 400'd WITHOUT a
            // refund — a latent charge-and-give-nothing bug, fixed).
            if (previousImageGenerationCallId && String(previousImageGenerationCallId).startsWith('edited_img_')) {
                if (imgCharged) await refundImgCharge();
                return res.status(400).json({
                    error: 'Edited image context requires image data. Please use edit_image task instead.',
                    requiresImageData: true,
                    contextType: 'edited_image'
                });
            }

            // Plain generation — fresh, or a conversational follow-up degraded to an independent
            // generation (the gateway has no /v1/responses chaining; the frontend does not resend
            // image bytes on a plain follow-up, so continuity there is not recoverable server-side).
            console.log('Calling XENO gateway /v1/images/generations for conversational image generation with gpt-image-2...');
            const genModel = req.body.imageModel || req.body.model || 'gpt-image-2';
            const genResponse = await xenoImageClient.image.generate({
                model: genModel === 'gpt-image-1' ? 'gpt-image-2' : genModel, // XENO API image-gen model
                prompt: imagePrompt,
                width: 1024,
                height: 1024,
                n: 1,
                response_format: 'b64_json',
            });
            const genB64 = await itemToBase64(genResponse?.data?.[0]);
            if (!genB64) {
                console.error('No image data returned from gateway:', genResponse);
                if (imgCharged) await refundImgCharge();
                return res.status(500).json({ error: 'Image generation failed: No image data returned.' });
            }
            return await finishImage(genB64, 'gpt-image-2', `xeno_resp_${randomUUID()}`, `xeno_imgcall_${randomUUID()}`);

        } catch (error) {
            if (imgCharged) await refundImgCharge();
            console.error('Error in conversational image generation task:', error);
            return res.status(500).json({ error: 'Failed to generate image. Please try again.' });
        }
    }
    // <<< END: Image Generation Task Handling >>>

    // <<< ADDED: Prompt Refinement Task Handling >>>
    else if (req.body.task === 'refine_image_prompt') {
        console.log('Handling prompt refinement task for model:', req.body.selectedModelId);
        try {
            const { messages, systemPrompt, selectedModelId } = req.body;

            if (!messages || !Array.isArray(messages) || messages.length === 0 || !selectedModelId) {
                return res.status(400).json({ error: 'Invalid request: messages array and selectedModelId are required for prompt refinement.' });
            }
            if (!xenoApiConfigured()) {
                return res.status(503).json({ error: 'Premium inference unavailable', message: 'The inference service is not configured.' });
            }

            // 1. Construct a new system prompt or append to the existing one to guide the LLM.
            const refinementInstruction = "Based on the last user message in the following conversation, generate a concise and descriptive image prompt. The image prompt should be suitable for an AI image generation model like DALL-E. Output ONLY the refined image prompt itself, with no other text, titles, or conversational filler. For example, if the user says 'draw that cool car we were talking about', and the context was a red Ferrari, you should output something like 'A vibrant red Ferrari sports car on a scenic coastal road at sunset'.";
            
            let finalSystemPromptContent = systemPrompt ? `${systemPrompt}\n\nIMAGE PROMPT REFINEMENT TASK:\n${refinementInstruction}` : `IMAGE PROMPT REFINEMENT TASK:\n${refinementInstruction}`;

            // 2. Format messages (similar to the main chat logic, but the system prompt is key here)
            let apiMessages = [];
            if (finalSystemPromptContent) {
                apiMessages.push({ role: "system", content: finalSystemPromptContent });
            }

            // Add user/assistant messages for context. No need to clean history aggressively here as the LLM needs full context.
            messages.forEach(msg => {
                const role = msg.role === 'model' ? 'assistant' : msg.role;
                let contentParts = [];
                if (msg.parts && Array.isArray(msg.parts)) {
                    msg.parts.forEach(part => {
                        if (part.type === 'text' && part.text && part.text.trim() !== '') {
                            contentParts.push({ type: 'text', text: part.text });
                        } else if (part.type === 'image') {
                            // For prompt refinement, we don't send actual image data or malformed URLs.
                            // Add a textual placeholder indicating an image was present.
                            const imagePlaceholderText = (msg.role === 'user') ? '[Image uploaded by user]' : '[Image generated by AI]';
                            contentParts.push({ type: 'text', text: imagePlaceholderText });
                        }
                        // Other part types (like files) can be omitted or summarized if too verbose for prompt refinement
                    });
                } else if (msg.text && msg.text.trim() !== '') { // Legacy
                    contentParts.push({ type: 'text', text: msg.text });
                }

                if (contentParts.length > 0) {
                    if (contentParts.length === 1 && contentParts[0].type === 'text') {
                        apiMessages.push({ role: role, content: contentParts[0].text });
                    } else {
                        apiMessages.push({ role: role, content: contentParts });
                    }
                }
            });
            
            // Create a deep copy for logging to avoid altering original apiMessages if complex objects are involved.
            const messagesForLoggingRefinement = JSON.parse(JSON.stringify(apiMessages));
            messagesForLoggingRefinement.forEach(logMsg => {
                if (Array.isArray(logMsg.content)) {
                    logMsg.content.forEach(part => {
                        if (part.type === 'image_url' && part.image_url && typeof part.image_url.url === 'string' && part.image_url.url.startsWith('data:')) {
                            part.image_url.url = part.image_url.url.substring(0, 50) + '... [truncated for logging]';
                        }
                    });
                }
            });
            console.log("[Prompt Refinement] Final apiMessages for refinement (images truncated):", JSON.stringify(messagesForLoggingRefinement).substring(0,500));

            // Route prompt refinement through the XENO API, metered on the user's credits.
            let data = {};
            try {
                const metered = await meterPremiumChat(req.db, req.user?.id, {
                    model: selectedModelId, provider: 'xeno', requestId: randomUUID(),
                    estInputTokens: estimateMessageTokens(apiMessages), maxTokens: 1024,
                    run: ({ maxOutputTokens }) => xenoChatCompletion({ model: selectedModelId, messages: apiMessages, max_tokens: maxOutputTokens }),
                });
                data = metered.result;
            } catch (err) {
                if (err.http === 402) return res.status(402).json({ error: 'Insufficient credits', message: 'Top up credits to use premium models.' });
                if (err.http === 403) return res.status(403).json({ error: 'Account frozen' });
                console.error('Error calling XENO API for prompt refinement:', err.message);
                return res.status(err.status || 500).json({ error: `Failed to refine prompt: ${err.message}` });
            }
            const refinedPromptText = (data.choices?.[0]?.message?.content || '').trim();

            if (!refinedPromptText) {
                console.error('Prompt refinement failed, LLM returned empty content:', data);
                return res.status(500).json({ error: 'Prompt refinement failed: LLM returned empty content.' });
            }

            console.log('Prompt refinement successful. Refined Prompt (truncated):', refinedPromptText.substring(0, 50) + (refinedPromptText.length > 50 ? '... [refined prompt truncated for logging]' : ''));
            return res.json({
                refinedPromptText: refinedPromptText,
                modelIdUsed: selectedModelId // The chat model ID that did the refinement
            });

        } catch (error) {
            console.error('Error in prompt refinement task:', error);
            return res.status(500).json({ error: 'Failed to refine prompt. Please try again.' });
        }
    }
    // <<< END: Prompt Refinement Task Handling >>>

    // <<< ADDED: Image Edit Task Handling >>>
    else if (req.body.task === 'edit_image') {
        console.log('Handling image edit task with XENO gateway Image Edits API');
        try {
            let { imageData, prompt, model = 'nano_banana', mask, background, outputFormat = 'png', quality = 'auto', size = 'auto' } = req.body;
            // The gateway image models are flux-*; reject stale OpenAI ids the frontend may still send.
            if (!model || model === 'auto' || model === 'gpt-image-1' || String(model).startsWith('dall-e') || String(model).startsWith('flux')) model = 'nano_banana';

            if (!imageData || !prompt) {
                return res.status(400).json({ error: 'Invalid request: imageData and prompt are required for image editing.' });
            }

            if (!xenoImageClient) {
                console.error('XENO_API_KEY is missing — image gateway is not configured.');
                return res.status(500).json({ error: 'Server configuration error: image gateway is not configured.' });
            }

            // Convert base64 image data to buffer for the gateway edit API
            let imageBuffer;
            if (imageData.startsWith('data:')) {
                // Extract base64 from data URI
                const base64Data = imageData.split(',')[1];
                imageBuffer = Buffer.from(base64Data, 'base64');
            } else {
                // Assume it's already base64
                imageBuffer = Buffer.from(imageData, 'base64');
            }

            // Determine the correct file extension from the data URI or default to PNG
            let fileExtension = 'png';
            let mimeType = 'image/png';
            
            if (imageData.startsWith('data:image/jpeg')) {
                fileExtension = 'jpg';
                mimeType = 'image/jpeg';
            } else if (imageData.startsWith('data:image/webp')) {
                fileExtension = 'webp';
                mimeType = 'image/webp';
            } else if (imageData.startsWith('data:image/png')) {
                fileExtension = 'png';
                mimeType = 'image/png';
            }

            console.log('🎨 Detected MIME type:', mimeType);
            console.log('🎨 File extension:', fileExtension);
            console.log('🎨 Data URI prefix:', imageData.substring(0, 30));

            // Create a temporary file for the image with correct extension.
            // Name it with a per-request random token (NOT Date.now(), which collides for
            // two concurrent edits in the same ms → one request would read the other's source
            // image and return an edit of it, a cross-user content bleed).
            const editTempToken = randomUUID();
            const tempImagePath = path.join(uploadsDir, `temp-edit-${editTempToken}.${fileExtension}`);
            fs.writeFileSync(tempImagePath, imageBuffer);
            
            // Verify the file was created correctly
            const fileStats = fs.statSync(tempImagePath);
            console.log('🎨 Temporary file created:', tempImagePath);
            console.log('🎨 File size:', fileStats.size, 'bytes');

            console.log('🎨 Calling XENO gateway Image Edits API...');
            console.log('🎨 Prompt:', prompt.substring(0, 100) + (prompt.length > 100 ? '...' : ''));
            console.log('🎨 Model:', model);
            console.log('🎨 Output format:', outputFormat);

            // Prepare mask file stream if provided
            let tempMaskPath = null;
            let maskFileStream = null;
            if (mask) {
                let maskBuffer;
                if (mask.startsWith('data:')) {
                    const base64Mask = mask.split(',')[1];
                    maskBuffer = Buffer.from(base64Mask, 'base64');
                } else {
                    maskBuffer = Buffer.from(mask, 'base64');
                }
                
                // Determine mask file extension and MIME type
                let maskExtension = 'png';
                if (mask.startsWith('data:image/jpeg')) {
                    maskExtension = 'jpg';
                } else if (mask.startsWith('data:image/webp')) {
                    maskExtension = 'webp';
                }
                
                tempMaskPath = path.join(uploadsDir, `temp-mask-${editTempToken}.${maskExtension}`);
                fs.writeFileSync(tempMaskPath, maskBuffer);
                maskFileStream = fs.createReadStream(tempMaskPath);
            }

            // Prepare the request parameters based on the OpenAI Node.js library format
            // Use toFile helper to ensure proper MIME type handling
            const requestParams = {
                model: model,
                image: await toFile(fs.createReadStream(tempImagePath), `image.${fileExtension}`, { type: mimeType }),
                prompt: prompt,
                n: 1
            };

            // Add mask if provided
            if (maskFileStream) {
                // Determine mask MIME type
                let maskMimeType = 'image/png';
                if (tempMaskPath.endsWith('.jpg') || tempMaskPath.endsWith('.jpeg')) {
                    maskMimeType = 'image/jpeg';
                } else if (tempMaskPath.endsWith('.webp')) {
                    maskMimeType = 'image/webp';
                }
                
                const maskExtension = tempMaskPath.split('.').pop();
                requestParams.mask = await toFile(maskFileStream, `mask.${maskExtension}`, { type: maskMimeType });
            }

            // Only add response_format for dall-e-2, not gpt-image-1
            if (model === 'dall-e-2') {
                requestParams.response_format = 'b64_json';
            }

            // Add optional parameters for gpt-image-2 / gpt-image-1
            if (model === 'gpt-image-2' || model === 'gpt-image-1') {
                if (background) requestParams.background = background;
                if (outputFormat) requestParams.output_format = outputFormat;
                if (quality) requestParams.quality = quality;
                if (size) requestParams.size = size;
            }

            // Entitlement gate + metering (Blocker #4b / LEAK-8f): this OpenAI edit path was
            // previously ungated, uncharged, and un-watermarked. Now: resolve the plan, reserve
            // the edit cost via the hold→settle meter, run the provider inside run(), watermark
            // Free output before settle (a watermark failure voids the hold → no charge, no leak),
            // and settle. Temp files are cleaned in both the success and failure paths.
            const editUserId = req.user?.id;
            if (!editUserId) {
                try { fs.unlinkSync(tempImagePath); } catch {}
                try { if (tempMaskPath && fs.existsSync(tempMaskPath)) fs.unlinkSync(tempMaskPath); } catch {}
                return res.status(401).json({ error: 'Not authenticated' });
            }
            const editEnt = await resolveEntitlements(req.db, editUserId);
            // Idempotency key. Prefer a client-supplied id (updated clients send a per-action
            // requestId, reused verbatim on retry). If ABSENT, do NOT mint a fresh random id —
            // that gives every retry / double-click a new hold and double-charges. Instead
            // derive a DETERMINISTIC key from the edit's content + a coarse 5-min bucket, so a
            // retry of the same edit reuses the hold (meterMediaGeneration → 409, charged once);
            // a deliberate re-run after the bucket rolls gets a fresh key. (Blocker #4b review.)
            const editIdemBucket = Math.floor(Date.now() / 300000);
            const editContentKey = createHash('sha256')
                .update([editUserId, model, prompt, mask || '', imageData, editIdemBucket].join('\n'))
                .digest('hex').slice(0, 48);
            const editReqId = req.body.requestId || req.headers['x-request-id'] || `edit:${editContentKey}`;
            const editUnitCost = getCreditCost('edit', model);
            const cleanupEditTemps = () => {
                try { fs.unlinkSync(tempImagePath); } catch {}
                try { if (tempMaskPath && fs.existsSync(tempMaskPath)) fs.unlinkSync(tempMaskPath); } catch {}
            };

            let meteredEdit;
            try {
                meteredEdit = await meterMediaGeneration(req.db, editUserId, {
                    surface: 'image_edit', operation: 'chat.edit_image', model, provider: 'xeno',
                    requestId: editReqId, unitCostMicro: editUnitCost * MICRO_PER_CREDIT, count: 1,
                    run: async () => {
                        // xeno-ai SDK: `image`/`mask` are base64/URL JSON fields (NOT multipart).
                        const response = await xenoImageClient.image.edit({
                            image: imageData,
                            prompt,
                            model,
                            mask: mask || undefined,
                            response_format: 'b64_json',
                        });
                        cleanupEditTemps();
                        const item0 = response?.data?.[0];
                        if (!item0) {
                            throw new Error('Image editing failed: no image data returned');
                        }
                        let edited = item0.b64_json || item0.base64 || null;
                        if (!edited && typeof item0.url === 'string') {
                            if (item0.url.startsWith('data:')) edited = item0.url.split(',')[1] || null;
                            else if (item0.url.startsWith('http')) {
                                const rr = await fetch(item0.url);
                                if (rr.ok) edited = Buffer.from(await rr.arrayBuffer()).toString('base64');
                            }
                        }
                        if (!edited) {
                            throw new Error('Image editing failed: no image data returned');
                        }
                        // Free tier: watermark the edited image (self-contained base64).
                        if (editEnt.watermark && typeof edited === 'string' && edited) {
                            edited = (await watermarkBuffer(Buffer.from(edited, 'base64'))).toString('base64');
                        }
                        return { data: [{ b64_json: edited }] };
                    },
                });
            } catch (err) {
                cleanupEditTemps();
                if (err?.http === 402) return res.status(402).json({ error: 'Insufficient credits', message: 'Top up credits to edit images.' });
                if (err?.http === 403) return res.status(403).json({ error: 'Account frozen' });
                if (err?.http === 409) return res.status(409).json({ error: 'Duplicate request — use a new requestId', code: 'DUPLICATE_REQUEST' });
                console.error('Error in image edit task:', err);
                return res.status(err?.status || 500).json({ error: 'Failed to edit image. Please try again.', credits_refunded: true });
            }

            return res.json({
                imageData: meteredEdit.result.data[0].b64_json,
                modelIdUsed: model,
                editType: 'image_edit',
                prompt: prompt,
                credits_used: meteredEdit.creditsCharged,
                entitlement: gateMeta(editEnt),
            });

        } catch (error) {
            console.error('Error in image edit task:', error);
            return res.status(500).json({ error: 'Failed to edit image. Please try again.' });
        }
    }
    // <<< END: Image Edit Task Handling >>>

    // <<< Retired direct-provider tasks (SAM2 segmentation + IC-Light relight/background) >>>
    // These branches called https://queue.fal.run directly (with VITE_FAL_KEY). The platform
    // makes ZERO direct third-party AI calls, so they are removed. They return a clean 501
    // until/unless a replacement is wired through the metered XENO gateway.
    else if (['segment_image', 'auto_segment_image', 'iclight_relight', 'iclight_background'].includes(req.body.task)) {
        console.log(`[retired] Direct-FAL task '${req.body.task}' is unavailable (no direct third-party calls).`);
        return res.status(501).json({
            error: 'This feature is currently unavailable.',
            code: 'FEATURE_UNAVAILABLE',
            task: req.body.task,
        });
    }
    // <<< END retired direct-provider tasks >>>

    console.log(`Received request on /api/chat/generate for OpenRouter model: ${req.body.selectedModelId}`);

    try {
        // <<< RECEIVE effectiveReasoningState >>>
        const { messages, systemPrompt, selectedModelId, effectiveReasoningState, conversationId, projectId } = req.body;

        /*
         * Which surface this turn is, and therefore which tool budget applies.
         *
         * 🔴 Validated against a known list, never trusted as sent. The budget bounds how many
         * metered upstream calls one user message can cost (Chat 10, Research 50, ~+1 for the
         * final answer), so an arbitrary string here would be a spend control set by the client.
         *
         * 🔴 ABSENT AND UNKNOWN ARE DIFFERENT INPUTS, and collapsing them shipped a real defect.
         *
         * The first version resolved anything unrecognised to 'chat'. That is right for a MISSING
         * field — an older client, or another caller, gets the ordinary Chat surface and its
         * smaller budget. It is wrong for a NAMED mode: 'code' and 'agents' are real modes whose
         * capability statement says "You have no tool you can invoke in this mode, and no web
         * access", and the fallback handed them `web_search` anyway.
         *
         * That is the 2026-09-13 fabrication defect inverted. Then, the prompt promised a tool
         * that did not exist and the model narrated using it. Here the tool exists in a mode whose
         * prompt denies it — so the model is told it cannot search while holding something that
         * searches, and either half can win. A contradiction between the tool list and the prompt
         * is the bug, in whichever direction it points.
         *
         * So: unnamed -> 'chat'; named-but-budgetless -> itself, and it gets no tool. The
         * capability statement and the tool list are then two views of the same fact.
         */
        const requestedSurface = typeof req.body?.chatSurface === 'string' ? req.body.chatSurface.trim() : '';
        const chatSurface = requestedSurface || 'chat';
        /** Reported back so the client can show what the turn actually did. */
        let toolLoopStats = null;

        // Basic validation
        if (messages === undefined || !Array.isArray(messages) || selectedModelId === undefined || effectiveReasoningState === undefined) {
            console.error('Invalid request payload:', req.body);
            return res.status(400).json({ error: 'Invalid request: messages array, selectedModelId, and effectiveReasoningState are required.' });
        }

        if (findOwnerPrivateModel(selectedModelId)) {
            if (!isOwnerPrivateUser(req.user?.id)) {
                return res.status(404).json({ error: 'model_not_found', message: 'The requested model does not exist or you do not have access to it.' });
            }
            const privMessages = toProviderMessages(messages, { systemPrompt: systemPrompt ? systemPrompt.trim() : null });
            const privSurface = Object.hasOwn(TOOL_BUDGETS, chatSurface || 'chat') ? (chatSurface || 'chat') : 'chat';
            const useSearch = webSearchAvailable() && toolsForSurface(privSurface).length > 0;
            if (useSearch) {
                const looped = await runToolLoop({
                    messages: privMessages,
                    surface: privSurface,
                    turnId: req.body?.requestId || randomUUID(),
                    callModel: ({ messages: loopMsgs, tools }) => completeOwnerPrivateChat({
                        model: selectedModelId,
                        messages: loopMsgs,
                        conversationId,
                        userId: req.user.id,
                        tools,
                    }),
                    runSearch: ({ query, depth }) => chatWebContextService.searchAndFetch({
                        actorId: String(req.user.id),
                        conversationId: String(conversationId || randomUUID()),
                        userMessageId: null,
                        turnId: randomUUID(),
                        query,
                        count: depth === 'deep' ? 8 : 5,
                        depth,
                    }),
                });
                const outputText = looped?.message?.content || '';
                return res.json(shapeChatResponse({
                    data: { choices: [{ message: looped.message }] },
                    outputText,
                    selectedModelId,
                    effectiveReasoningState: false,
                }));
            }
            const data = await completeOwnerPrivateChat({
                model: selectedModelId,
                messages: privMessages,
                conversationId,
                userId: req.user.id,
            });
            const outputText = data?.choices?.[0]?.message?.content || '';
            return res.json(shapeChatResponse({ data, outputText, selectedModelId, effectiveReasoningState: false }));
        }

        if (!XENO_API_KEY) {
             return res.status(503).json({ error: 'Premium inference unavailable', message: 'The inference service is not configured.' });
        }

        // --- Start OpenRouter API Call Logic ---

        // 1. Format messages for OpenRouter (similar to OpenAI standard)
        let apiMessages = [];
        let projectContext = null;
        let projectContextRecordId = null;
        let projectContextRequestHash = null;
        
        // Handle System Prompt (potentially add reasoning/table instructions if needed)
        let finalSystemPromptContent = systemPrompt ? systemPrompt.trim() : null;
        // 🔴 Gate on projectId ALONE. The pair used to be `if (projectId || conversationId)` with an
        // inner `if (!projectId || !conversationId)`, which refused EVERY request carrying a bare
        // conversationId — and the client sends one for every persisted conversation while sending
        // projectId only for project-backed ones. So an ordinary saved chat could not generate at
        // all (introduced 499b527; live: 3 requests, 3× 400, zero 200s).
        //
        // A conversationId without a project is the NORMAL case and means plain chat: fall through
        // with no project context. A projectId without a conversationId is still refused — project
        // context is assembled and RECORDED against a conversation, so there is nowhere to put it.
        if (projectId) {
            if (!conversationId) {
                return res.status(400).json({ error: 'Project generation requires projectId and conversationId.' });
            }
            /*
             * Assemble project context and OPEN its audit record.
             *
             * 🔴 EXTRACTED to utils/projectContextTurn.js (2026-09-14) so the streaming route
             * can serve project conversations. Without it that route would answer project
             * questions from the model's own knowledge — no sources, no record, confidently
             * wrong, and nothing in the audit trail to show it happened.
             */
            try {
                const opened = await openProjectContextTurn({
                    db: req.db,
                    userId: req.user.id,
                    projectId,
                    conversationId,
                    messages,
                    selectedModelId,
                    assemble: assembleProjectContext,
                });
                projectContext = opened.context;
                projectContextRecordId = opened.recordId;
                projectContextRequestHash = opened.requestHash;
            } catch (contextError) {
                const status = contextError.status || (contextError.code === 'invalid_id' ? 400 : 404);
                return res.status(status).json({ error: contextError.message, code: contextError.code || 'project_context_failed' });
            }
            finalSystemPromptContent = [finalSystemPromptContent, projectContext.instructions].filter(Boolean).join('\n\n');
        }

        /*
         * Open the progress channel — AFTER every early-return validation, never before.
         *
         * 🔴 Writing a frame sends the headers, and from that moment `res.status(...).json(...)`
         * can no longer set a status or content type: it throws ERR_HTTP_HEADERS_SENT and the
         * client gets a truncated body with no error at all. The 400/503/404 refusals above must
         * therefore still answer as ordinary JSON, so this sits below the last of them — the
         * project-context catch — where the request is known to be one we will actually run.
         *
         * Returns null unless the client sent `Accept: text/event-stream`, so every existing
         * client keeps byte-identical behaviour and this can ship ahead of any client change.
         */
        const progress = turnProgressChannel(req, res);

        // const useReasoning = req.body.useReasoning === true; // <<< REMOVE old flag check >>>
        
        // <<< USE effectiveReasoningState for prompt instructions >>>
        if (effectiveReasoningState) {
            console.log(`Effective Reasoning State is TRUE for ${selectedModelId}. Checking for marker instructions.`);
            // Add appropriate instructions based on model type
            // Models that use native API reasoning field - NO marker instructions needed
            const usesNativeReasoningField = reasoningCapabilityForModel(selectedModelId) !== 'disabled';

            // Legacy models that need marker instructions in prompt
            const isPotentiallyGeminiStyle = false; // Now handled by native reasoning
            const isPotentiallyOpenAIStyle = selectedModelId.includes('openai/') &&
                                             !selectedModelId.includes('openai/o1') &&
                                             !selectedModelId.includes('openai/o3') &&
                                             !selectedModelId.includes('openai/o4');
            const isPotentiallyQwenStyle = usesNativeReasoningField; 

            let reasoningInstruction = "";
            // Only add markers if state is TRUE and model needs them
            if (isPotentiallyGeminiStyle || isPotentiallyOpenAIStyle) { 
                 const modelsToExcludeMarkers = [
                     'anthropic/claude-3.5-sonnet',
                     'deepseek/deepseek-chat-v3-0324:free'
                 ];
                 if (!modelsToExcludeMarkers.includes(selectedModelId)) {
                    // Make instructions more emphatic for Gemini/OpenAI styles
                    if (isPotentiallyGeminiStyle) {
                        reasoningInstruction = "CRITICAL INSTRUCTION: You MUST follow this response format. First, write out your step-by-step thinking process under a heading formatted exactly as 'Thinking Process:'. After you have completed your entire thinking process, and only then, write out your final answer under a heading formatted exactly as 'Final Answer:'. Do not deviate from this structure. Both headings are mandatory.";
                    } else {
                        reasoningInstruction = "Follow this format strictly:\nThinking Process:\n[Your step-by-step thinking process here]\nFinal Answer:\n[Your final answer here]";
                    }
                    console.log(`   -> Adding marker instructions for ${selectedModelId}.`);
                 } else {
                     console.log(`   -> Model ${selectedModelId} is excluded from marker instructions.`);
                 }
            } else if (isPotentiallyQwenStyle) {
                console.log(`   -> Model ${selectedModelId} is Qwen-style, no marker instructions added.`);
                // Qwen might use fields, no instruction needed in system prompt
            } else {
                 console.log(`   -> Model type not recognized for specific marker instructions.`);
                 // Potentially add a generic fallback if needed, but maybe not necessary
                 // reasoningInstruction = "Think step-by-step..."; 
            }
            
            // Apply instruction if generated
            if (reasoningInstruction) {
                finalSystemPromptContent = finalSystemPromptContent 
                    ? `${reasoningInstruction}\n\n${finalSystemPromptContent}` 
                    : reasoningInstruction;
            }
        } else {
             console.log(`Effective Reasoning State is FALSE for ${selectedModelId}. No reasoning instructions added.`);
        }

        // Add the final system prompt if it exists
        if (finalSystemPromptContent) {
             apiMessages.push({ role: "system", content: finalSystemPromptContent });
        }
        if (projectContext?.contentBlocks?.length) {
             apiMessages.push(buildUntrustedProjectDataMessage(projectContext.contentBlocks));
        }
        
        /*
         * Re-attach a previously generated image when the user refers to it.
         *
         * 🔴 EXTRACTED to utils/imageReferral.js (2026-09-14) so /api/ai/chat/stream can serve
         * chat turns without silently losing the behaviour. These 119 lines lived only here, and
         * a route that lacks them answers "make that one bigger" as if no image existed — it
         * still answers, which is why nothing would surface the loss.
         *
         * Proven equivalent to the inline version across 17 cases before the swap, including one
         * that pins the 3-turn lookback bound specifically.
         */
        attachReferencedImage(messages, { skip: Boolean(req.body.task) });


        /*
         * Convert the client's parts[] history into OpenAI-shaped messages.
         *
         * 🔴 EXTRACTED to utils/chatMessageParts.js (2026-09-14) so a SECOND route can use it.
         * These ~90 lines lived only here, which is the entire reason /api/ai/chat/stream — a
         * complete, metered streaming endpoint — could not be used by the product: it forwards
         * `messages` upstream untouched, so every image, PDF and text attachment would have
         * vanished with no error. Copying the rules into that route instead would leave two
         * implementations to disagree, invisibly, since both still return a plausible answer.
         *
         * Proven byte-identical to the inline version across 20 cases covering every branch
         * before the swap, and pinned by scripts/chat-message-parts.test.mjs.
         */
        console.log(`Processing message history. effectiveReasoningState: ${effectiveReasoningState}`);
        apiMessages.push(...toProviderMessages(messages));

        // <<< NEW DETAILED LOGGING FOR apiMessages >>>
        console.log('[API Call Prep] Verifying apiMessages before sending to OpenRouter:');
        if (apiMessages && apiMessages.length > 0) {
            apiMessages.forEach((msg, index) => {
                let contentPreview = '';
                if (typeof msg.content === 'string') {
                    contentPreview = msg.content.substring(0, 150);
                } else if (Array.isArray(msg.content)) {
                    contentPreview = JSON.stringify(msg.content.map(part => {
                        if (part.type === 'image_url' && part.image_url && typeof part.image_url.url === 'string' && part.image_url.url.startsWith('data:')) {
                            return { ...part, image_url: { ...part.image_url, url: part.image_url.url.substring(0, 70) + '...[truncated]' } };
                        } else if (part.type === 'text' && typeof part.text === 'string' && part.text.length > 100) {
                            return { ...part, text: part.text.substring(0,100) + '...[truncated]' };
                        }
                        return part;
                    })).substring(0, 200);
                }
                console.log(`  Message [${index}] | Role: ${msg.role} | Content Preview: ${contentPreview}...`);
            });
            console.log(`Total messages in apiMessages: ${apiMessages.length}`);
        } else {
            console.log('  apiMessages is empty or undefined.');
        }
        // <<< END NEW DETAILED LOGGING >>>

        // 3. Prepare Body
        const bodyPayload = {
            "model": selectedModelId, // Use the ID sent from the frontend directly
            "messages": apiMessages,
            // Optional: Pass temperature etc. if needed
            // "temperature": 1, // Example
            // "max_tokens": 8192, // Example
        };

        // Add reasoning parameter for reasoning-capable models when reasoning is enabled
        if (effectiveReasoningState) {
            const requestedEffort = ['low', 'medium', 'high'].includes(req.body?.reasoningEffort) ? req.body.reasoningEffort : null;
            const reasoningEffort = requestedEffort && reasoningCapabilityForModel(selectedModelId) === 'toggleable'
              ? requestedEffort
              : reasoningEffortForModel(selectedModelId, true);
            if (reasoningEffort) {
                // XENO API's preferred OpenAI-compatible field. Fixed-effort aliases
                // deliberately omit it because the model ID already selects effort.
                bodyPayload.reasoning_effort = reasoningEffort;
                console.log(`   -> Added reasoning_effort: "${reasoningEffort}" for model ${selectedModelId}`);
            }
        }
        bodyPayload.model = normalizeXenoModelId(bodyPayload.model);

        // 4. Make the call — routed through the XENO API and METERED on the user's
        //    credits (hold worst-case → run → settle actual / void on failure).
        console.log(`Calling XENO API with model: ${bodyPayload.model}`);

        let data = {};
        try {
            // Pooled workspace billing (Phase 4, flag-gated): when enabled and the
            // request carries an x-xeno-workspace context whose workspace is in
            // 'pooled' mode and the caller is a member, bill the workspace wallet
            // instead of the personal one. Default (flag off) → bill the user.
            let billingSubjectId = req.user?.id;
            if (process.env.WORKSPACE_BILLING_ENABLED === 'true' && req.headers['x-xeno-workspace']) {
                try { billingSubjectId = (await resolveBillingAccountId(req.db, req.user.id, String(req.headers['x-xeno-workspace']))).id; }
                catch (e) { console.warn('[billing] workspace resolve failed, using personal:', e.message); }
            }
            /*
             * One metered upstream call. The tool loop calls this repeatedly — once per
             * iteration — so `requestId` MUST differ per call.
             *
             * 🔴 `holdId` derives from `requestId` and is idempotent on it (so client retries do
             * not stack holds). Reuse one id across a loop and the second hold silently collides
             * with the first: under-billed, or a failed turn depending on settle order. The loop
             * mints `"<turnId>:<iteration>"` — distinct within the turn, and deterministic so
             * replaying the same turn re-uses the same holds rather than charging twice.
             */
            const callModelOnce = async ({ messages: loopMessages, tools, requestId }) => {
                const payload = { ...bodyPayload, messages: loopMessages };
                if (Array.isArray(tools) && tools.length) {
                    payload.tools = tools;
                    payload.tool_choice = 'auto';
                }
                const metered = await meterPremiumChat(req.db, billingSubjectId, {
                    model: payload.model, provider: 'xeno', requestId,
                    estInputTokens: estimateMessageTokens(payload.messages || []),
                    maxTokens: payload.max_tokens || 4096,
                    run: async ({ maxOutputTokens }) => {
                        // The upstream is told the ceiling the reservation covers, never the requested one (admission lease).
                        payload.max_tokens = maxOutputTokens;
                        /*
                         * 🔴 STREAM when the client opened a progress channel, buffer otherwise.
                         *
                         * `streamCompletion` returns the SAME `{ choices, usage }` a buffered
                         * call does — which is the whole reason this is a two-line branch rather
                         * than a rewrite. The ~130 lines of post-processing below read exactly
                         * `data.choices` and `data.usage` (measured), so every one of them works
                         * untouched while the user now sees the answer being written.
                         *
                         * This is also why the client was NOT migrated to /api/ai/chat/stream:
                         * that would have meant porting the image-referral heuristic and the
                         * project-context path to chase a transport. The transport comes here.
                         */
                        if (progress) {
                            return streamCompletion({
                                url: `${XENO_API_BASE}/chat/completions`,
                                apiKey: XENO_API_KEY,
                                payload,
                                onDelta: (textChunk) => publishTurnDelta(res, textChunk),
                                onReasoning: (textChunk) => publishTurnReasoning(res, textChunk),
                            });
                        }
                        const response = await fetch(`${XENO_API_BASE}/chat/completions`, {
                            method: "POST",
                            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${XENO_API_KEY}` },
                            body: JSON.stringify(payload),
                        });
                        const responseBody = await response.text();
                        if (!response.ok) {
                            let errorData = {};
                            try { errorData = JSON.parse(responseBody); } catch (e) { errorData = { error: { message: `API request failed with status ${response.status}.` } }; }
                            const e = new Error(errorData.error?.message || `XENO API Error: Status ${response.status}`);
                            e.status = response.status;
                            throw e;
                        }
                        return JSON.parse(responseBody);
                    },
                });
                return metered.result;
            };

            /*
             * The surface decides the budget and whether a tool is offered at all.
             *
             * ⚠️ `toolsForSurface` returns [] for anything without a budget, so a mode we have
             * not wired cannot be handed a tool it cannot run — the fabrication defect one layer
             * down. A turn where the model never calls the tool costs exactly ONE upstream call,
             * unchanged from before this landed.
             */
            const toolSurface = Object.hasOwn(TOOL_BUDGETS, chatSurface) ? chatSurface : null;
            if (!toolSurface || !webSearchAvailable()) {
                data = await callModelOnce({
                    messages: bodyPayload.messages,
                    tools: [],
                    requestId: randomUUID(),
                });
            } else {
                // One id for the whole turn: it drives the per-iteration credit holds AND the
                // Web Context idempotency key, so the two can never disagree about what a turn is.
                const chatTurnId = `chatgen-${randomUUID()}`;
                const loop = await runToolLoop({
                    messages: bodyPayload.messages,
                    surface: toolSurface,
                    turnId: chatTurnId,
                    callModel: callModelOnce,
                    /*
                     * Progress, streamed while the turn runs.
                     *
                     * 🔴 This route ANSWERS with one JSON body — ~130 lines of post-processing
                     * (reasoning extraction, project-context hashing, image handling, usage) sit
                     * between the model call and `res.json`, and all of it assumes a complete
                     * text. So the turn is not converted to a token stream here; instead the
                     * SEARCH PHASES are published as they happen and the complete response is
                     * still returned normally.
                     *
                     * That is the half that actually fixes the reported problem. A 10-search
                     * turn was silent for its whole duration and read as a hang; what makes a
                     * wait legible is seeing WHICH QUERY is running, which is exactly what
                     * Anthropic, OpenAI and Gemini all surface. Token-level streaming for this
                     * route is a larger change and is tracked separately.
                     */
                    onProgress: (progress) => publishTurnProgress(res, progress),
                    runSearch: async ({ query, depth }) => chatWebContextService.searchAndFetch({
                        actorId: req.user.id,
                        conversationId: conversationId || null,
                        userMessageId: null,
                        // Per-turn: two turns asking the same question are two requests, not one.
                        turnId: chatTurnId,
                        query,
                        count: 6,
                        depth,
                    }),
                });
                data = { choices: [{ message: loop.message, finish_reason: 'stop' }] };
                toolLoopStats = {
                    searches: loop.searches,
                    iterations: loop.iterations,
                    cappedOut: loop.cappedOut,
                    sources: loop.sources,
                };
                console.log(`[tool-loop] ${toolSurface}: ${loop.searches} search(es), ${loop.iterations} call(s)${loop.cappedOut ? ' (capped)' : ''}`);
            }
        } catch (err) {
            if (err.http === 402) return res.status(402).json({ error: 'Insufficient credits', message: 'Top up credits to use premium models.' });
            if (err.http === 403) return res.status(403).json({ error: 'Account frozen' });
            console.error('Error calling XENO API:', err.message);
            return res.status(err.status || 500).json({ error: `${err.message}`.trim() });
        }
        // Log with potentially sensitive data (like image content) truncated or summarized
        const dataForLogging = JSON.parse(JSON.stringify(data)); // Deep copy
        if (dataForLogging.choices && dataForLogging.choices[0] && dataForLogging.choices[0].message && dataForLogging.choices[0].message.content) {
            // If content is very long, truncate it for logging.
            // This is a generic truncation, specific handling for base64 image data in response content might be needed if models start returning that directly.
            if (typeof dataForLogging.choices[0].message.content === 'string' && dataForLogging.choices[0].message.content.length > 50) {
                 dataForLogging.choices[0].message.content = dataForLogging.choices[0].message.content.substring(0, 50) + "... [AI response truncated for logging]";
            }
        }
        console.log('OpenRouter API Response (content truncated if long):', JSON.stringify(dataForLogging));

        // Extract text - structure follows OpenAI standard
        let outputText = inertProviderMessageText(data.choices?.[0]?.message);
        let returnedImageData = null;

        /*
         * A model asked to draw often returns EMPTY text rather than refusing, so the user
         * sees a blank reply. Generate the picture instead.
         *
         * 🔴 EXTRACTED to utils/autoImageFallback.js (2026-09-14) so the streaming route
         * behaves the same way — without it that route returns the blank reply, which reads
         * as the product being broken rather than a model limitation.
         */
        const fallbackImage = await autoImageFallback({
            outputText,
            messages: req.body.messages,
            imageClient: xenoImageClient,
        });
        if (fallbackImage) {
            returnedImageData = fallbackImage.imageData;
            outputText = fallbackImage.outputText;
        }

        if (!outputText) {
            outputText = 'Response generated.';
        }

        // Convert literal '\n' to actual newline characters for the main output text
        outputText = String(outputText).replace(/\\n/g, '\n');

        // --- START RESPONSE FORMATTING --- 
        let finalResponse = {};
        /*
         * Shape the completion into the response the client expects.
         *
         * 🔴 EXTRACTED to utils/chatResponseShape.js (2026-09-14). These ~190 lines produced
         * `answer` / `thinking` / `reasoningProcessed` / `modelIdUsed` and lived ONLY here, so
         * /api/ai/chat/stream could not serve a chat turn without the client losing reasoning
         * display, thinking panes and model attribution.
         *
         * Moved verbatim, not retyped: every branch is model-specific handling earned against a
         * real model behaving badly. Proven equivalent across 12 cases before the swap.
         */
        const modelIdUsed = selectedModelId;
        finalResponse = shapeChatResponse({
            data,
            outputText,
            selectedModelId,
            effectiveReasoningState,
        });
        // --- END RESPONSE FORMATTING --- 

        /*
         * Citations from the provider's annotations.
         *
         * 🔴 EXTRACTED to utils/searchInfo.js (2026-09-14) so the streaming route can produce
         * them too — without this an answer arrives with its citations stripped, looking like
         * unsourced assertion. Returns null when there were none, so the field stays OFF the
         * response rather than shipping an empty shell the client would render as a header.
         */
        const annotationSearchInfo = searchInfoFromAnnotations(data);
        if (annotationSearchInfo) finalResponse.searchInfo = annotationSearchInfo;

        // <<< START: ADD usage data to response >>>
        if (data.usage) {
            finalResponse.usage = {
                prompt_tokens: data.usage.prompt_tokens || 0,
                completion_tokens: data.usage.completion_tokens || 0,
                total_tokens: data.usage.total_tokens || 0
            };
            console.log("   -> Added usage data:", finalResponse.usage);
        }
        // <<< END: ADD usage data to response >>>

        if (returnedImageData) {
            finalResponse.imageData = returnedImageData;
            finalResponse.modelIdUsed = 'gpt-image-2';
        }
        if (projectContext) {
            // Close the audit record with a hash of the answer. Guarded so a retry cannot
            // rewrite a turn that already settled — see the module.
            await closeProjectContextTurn({
                db: req.db,
                recordId: projectContextRecordId,
                requestHash: projectContextRequestHash,
                responseText: finalResponse.text || '',
            });
            finalResponse.projectContextId = projectContextRecordId;
            finalResponse.projectSources = projectContext.manifest.sources;
        }

        /*
         * What the tool loop actually did.
         *
         * 🔴 Without this the searches are INVISIBLE: the answer would cite sources the client
         * never received and could not render or link. That is how a real capability comes to
         * look like the fabrication it replaced — the user sees claims about live data with
         * nothing behind them.
         *
         * `cappedOut` travels too, so a truncated answer can be labelled as one rather than
         * presented as complete.
         */
        if (toolLoopStats) {
            finalResponse.searchInfo = {
                queries: [],
                sources: toolLoopStats.sources,
                supports: [],
            };
            finalResponse.toolUse = {
                searches: toolLoopStats.searches,
                iterations: toolLoopStats.iterations,
                cappedOut: toolLoopStats.cappedOut,
            };
        }

        /*
         * Return the final response.
         *
         * In stream mode the SAME object goes out as a terminal `result` frame — the two
         * transports must never disagree on the payload, or the client grows two parsers and
         * one of them rots. `res.json` here would throw ERR_HTTP_HEADERS_SENT, since progress
         * frames have already sent the headers.
         */
        console.log("Final response object being sent to frontend:", finalResponse);
        if (progress) return finishTurnWithProgress(res, finalResponse);
        return res.json(finalResponse);

    } catch (error) {
        console.error('Error in /api/chat/generate route:', error);
        const errorResponsePayload = { error: 'Failed to generate chat response. Please try again.' };
        console.log("[BACKEND CATCH] Sending error to frontend:", errorResponsePayload);
        /*
         * 🔴 If progress frames already went out, the status is 200 and the headers are sent —
         * `res.status(500).json(...)` throws ERR_HTTP_HEADERS_SENT and the client is left with a
         * truncated stream and no explanation, which is strictly worse than the error we were
         * trying to report. So a streamed turn reports its failure IN BAND.
         *
         * Read off `res.locals`, not the `progress` handle: that const is scoped inside the
         * `try`, and a throw from ABOVE its declaration would leave it undefined here. The
         * response object knows the truth in every case.
         */
        if (res.locals?.turnProgressOpen) {
            return failTurnWithProgress(res, {
                code: 'generation_failed',
                message: errorResponsePayload.error,
            });
        }
        return res.status(500).json(errorResponsePayload);
    }
});
// --- End Chat Generation Route ---

/*
 * API Endpoint: /api/xeno-search
 * Method: POST
 * Description: Receives a search query, calls the Python Xeno Search service,
 *              and returns the results.
 * Request Body:
 *   {
 *     "query": "string (required)",
 *     "search_type": "string (optional, default: 'normal')",
 *     "num_results": "number (optional, default: 5)"
 *   }
 * Responses:
 *   200 OK: Returns JSON from Python service.
 *   400 Bad Request: If query is missing.
 *   500 Internal Server Error / Other 5xx: If errors occur calling Python service.
 */
app.post('/api/xeno-search', databaseMiddleware, authMiddleware, async (req, res) => {
  const { query, search_type = 'normal', num_results = 5 } = req.body;
  // Use docker network name when in container, fallback to localhost for local dev
  const pythonServiceUrl = process.env.NODE_ENV === 'production'
    ? 'http://xeno-search:8000/api/xeno-search-internal'
    : 'http://localhost:8000/api/xeno-search-internal';

  if (!query) {
    return res.status(400).json({ error: 'Search query is required.' });
  }

  console.log(`[Node.js Backend] Received /api/xeno-search request: Query='${query}', Type='${search_type}', NumResults='${num_results}'`);

  try {
    const pythonServicePayload = {
      query: query,
      search_type: search_type,
      num_results: parseInt(num_results, 10) || 5,
    };

    console.log(`[Node.js Backend] Calling Python service at ${pythonServiceUrl} with payload:`, pythonServicePayload);

    const response = await postJsonToService(pythonServiceUrl, pythonServicePayload, {
      timeoutMs: 60000, // 60 seconds timeout
    });

    if (!response.ok) {
      // The service responded with a non-2xx status (axios error.response equivalent)
      console.error('[Node.js Backend] Python Service Error Data:', response.data);
      console.error('[Node.js Backend] Python Service Error Status:', response.status);
      return res.status(response.status || 500).json({
        error: 'Search service error',
      });
    }

    console.log('[Node.js Backend] Successfully received response from Python service.');
    res.json(response.data);

  } catch (error) {
    console.error('[Node.js Backend] Error calling Python service:', error.message);
    if (error.isNoResponse) {
      // No response was received — network failure or timeout (axios error.request equivalent)
      console.error('[Node.js Backend] No response received from Python service.');
      res.status(503).json({ error: 'Search service unavailable' });
    } else {
      // Unexpected error setting up / processing the request
      console.error('[Node.js Backend] Internal error contacting Python service:', error.message);
      res.status(500).json({ error: 'Internal server error while contacting Xeno Search service.' });
    }
  }
});

/**
 * API Endpoint: /api/v2/engine/dynamic-search
 * Dynamic real-time search using Xeno Search Engine
 * Crawls authoritative sites on-demand based on query topics
 */
app.post('/api/v2/engine/dynamic-search', databaseMiddleware, authMiddleware, async (req, res) => {
  const { query, max_pages = 10, index_results = true } = req.body;

  const pythonServiceUrl = process.env.NODE_ENV === 'production'
    ? 'http://xeno-search:8000/api/v2/engine/dynamic-search'
    : 'http://localhost:8000/api/v2/engine/dynamic-search';

  if (!query) {
    return res.status(400).json({ error: 'Search query is required.' });
  }

  console.log(`[Dynamic Search] Query='${query}', MaxPages=${max_pages}`);

  try {
    const response = await postJsonToService(pythonServiceUrl, {
      query,
      max_pages: parseInt(max_pages, 10) || 10,
      index_results: Boolean(index_results)
    }, {
      timeoutMs: 120000, // 2 minutes timeout for dynamic crawling
    });

    if (!response.ok) {
      return res.status(response.status || 500).json({
        error: 'Dynamic search service error',
      });
    }

    console.log(`[Dynamic Search] Found ${response.data?.total_results || 0} results`);
    res.json(response.data);

  } catch (error) {
    console.error('[Dynamic Search] Error:', error.message);
    if (error.isNoResponse) {
      res.status(503).json({ error: 'Dynamic Search service unreachable.' });
    } else {
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});

/**
 * Authenticated provider-specific search proxies. Provider credentials stay in
 * the internal xeno-search container and are never sent to the browser.
 */
for (const provider of ['google', 'brave']) {
  app.post(`/api/v2/engine/${provider}-search`, databaseMiddleware, authMiddleware, async (req, res) => {
    const { query } = req.body;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: 'Search query is required.' });
    }

    const serviceUrl = process.env.NODE_ENV === 'production'
      ? `http://xeno-search:8000/api/v2/engine/${provider}-search`
      : `http://localhost:8000/api/v2/engine/${provider}-search`;

    try {
      const body = provider === 'google'
        ? { query, num_results: Math.min(Math.max(parseInt(req.body.num_results, 10) || 10, 1), 50) }
        : { query, count: Math.min(Math.max(parseInt(req.body.count, 10) || 10, 1), 50) };
      const response = await postJsonToService(serviceUrl, body, { timeoutMs: 45000 });
      if (!response.ok) {
        const detail = response.data?.detail || response.data?.error || `${provider} search service error`;
        return res.status(response.status || 500).json({ error: detail });
      }
      return res.json(response.data);
    } catch (error) {
      console.error(`[${provider} Search] Error:`, error.message);
      return res.status(error.isNoResponse ? 503 : 500).json({
        error: error.isNoResponse ? `${provider} Search service unreachable.` : 'Internal server error.'
      });
    }
  });
}

// API endpoint to fetch metadata from a URL
app.post('/api/fetch-metadata', databaseMiddleware, authMiddleware, async (req, res) => {
  const { url } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  // Validate URL format
  try {
    new URL(url);
  } catch (e) {
    console.error(`Invalid URL format received: ${url}`);
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  try {
    console.log(`Fetching metadata for URL: ${url}`);
    
    // Enhanced Fetch options
    const fetchOptions = {
      method: 'GET', // Ensure GET method
      headers: {
        // More comprehensive User-Agent
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br', // Accept compressed content
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Pragma': 'no-cache',
        'Cache-Control': 'no-cache'
      },
      redirect: 'follow', // Follow redirects
      timeout: 10000 // Add a 10-second timeout
    };

    // Fetch the webpage content
    const response = await fetch(url, fetchOptions);
    
    if (!response.ok) {
      // Log more details on fetch failure
      console.error(`Failed to fetch URL: ${url} - Status: ${response.status} ${response.statusText}`);
      throw new Error(`HTTP error ${response.status}`); // Throw a more specific error
    }
    
    // Check content type - Proceed only if it looks like HTML
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('text/html')) {
      console.warn(`Skipping metadata extraction for non-HTML content: ${url} (Content-Type: ${contentType})`);
      // Return minimal data or indicate non-HTML content
      return res.json({
        title: url, // Use URL as title if no HTML
        description: 'Content is not HTML, preview unavailable.',
        favicon: '',
        url: url // Return the original URL requested
      }); 
    }
    
    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Extract metadata
    const metadata = {
      title: $('title').text() || $('meta[property="og:title"]').attr('content') || '',
      description: $('meta[name="description"]').attr('content') || 
                  $('meta[property="og:description"]').attr('content') || '',
      favicon: '',
      url: url // Store the requested URL here as well
    };
    
    // Use Google's favicon service for reliable favicon fetching (avoids CORS issues)
    try {
      const parsedUrl = new URL(url);
      metadata.favicon = `https://www.google.com/s2/favicons?domain=${parsedUrl.hostname}&sz=32`;
    } catch (favError) {
      console.warn(`Could not extract domain for favicon: ${url}`);
      metadata.favicon = '';
    }
    
    console.log('Extracted metadata:', metadata);
    
    res.json(metadata);
    
  } catch (error) {
    // Log the specific error message
    console.error(`Error processing metadata for ${url}:`, error.message, error.stack);
    // Return a structured error response
    res.status(500).json({ 
      error: 'Failed to process metadata'
    });
  }
});

// WebSocket for real-time image streaming (simplified implementation)
app.get('/api/openai/stream/setup', databaseMiddleware, authMiddleware, (req, res) => {
  // This would setup WebSocket connections for streaming
  // For now, return connection info
  res.json({
    supported: false,
    message: 'Streaming implementation requires WebSocket setup'
  });
});

// --- XenoRun Code Execution API Routes ---
// XenoRun is our proprietary code execution engine running locally

const XENORUN_URL = process.env.XENORUN_URL || 'http://xenorun:3000';

// Fetch available runtimes from XenoRun
app.get('/api/piston/runtimes', databaseMiddleware, authMiddleware, async (req, res) => {
  try {
    console.log('Fetching runtimes from XenoRun...');
    const response = await fetch(`${XENORUN_URL}/api/v1/runtimes`);

    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`XenoRun runtimes unavailable (${response.status}): ${errorText}`);
      // Degrade gracefully: no runtimes → the UI disables code execution, no client-facing error.
      return res.json([]);
    }

    const xenorunRuntimes = await response.json();
    // Convert XenoRun format to Piston-compatible format for frontend compatibility
    const runtimes = xenorunRuntimes.map(r => ({
      language: r.name.toLowerCase(),
      version: r.version,
      aliases: r.aliases || [],
      runtime: r.name
    }));

    console.log(`Successfully fetched ${runtimes.length} runtimes from XenoRun.`);
    res.json(runtimes);

  } catch (error) {
    // XenoRun not deployed / unreachable → degrade gracefully so the chat loads without a
    // console 500; an empty runtimes list disables code execution in the UI. (Was: 500.)
    console.warn('XenoRun runtimes unavailable:', error.message);
    res.json([]);
  }
});

// Execute code via XenoRun
app.post('/api/piston/execute', databaseMiddleware, authMiddleware, async (req, res) => {
  try {
    console.log('Executing code via XenoRun...');
    const requestBody = req.body;

    // Basic validation - accept both Piston format and direct XenoRun format
    if (!requestBody || !requestBody.language) {
      return res.status(400).json({ error: 'Invalid request body. Missing language.' });
    }

    // Extract code from Piston format (files array) or direct code property
    let code = '';
    if (requestBody.files && Array.isArray(requestBody.files) && requestBody.files.length > 0) {
      code = requestBody.files[0].content || requestBody.files[0];
    } else if (requestBody.code) {
      code = requestBody.code;
    } else {
      return res.status(400).json({ error: 'No code provided.' });
    }

    console.log(`Executing language: ${requestBody.language}`);

    const response = await fetch(`${XENORUN_URL}/api/v1/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: requestBody.language,
        code: code,
        stdin: requestBody.stdin || '',
        timeout: requestBody.timeout || 10000,
        memoryLimit: requestBody.memoryLimit || 256
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error(`XenoRun execution error (${response.status}):`, result);
      return res.status(response.status).json(result);
    }

    // Convert XenoRun response to Piston-compatible format for frontend
    const pistonResponse = {
      run: {
        stdout: result.stdout || '',
        stderr: result.stderr || '',
        code: result.exitCode,
        signal: null,
        output: result.stdout || result.stderr || ''
      },
      language: result.language,
      version: 'XenoRun'
    };

    console.log('Successfully executed code via XenoRun.');
    res.json(pistonResponse);

  } catch (error) {
    // XenoRun not deployed / unreachable → clear, retryable status instead of a generic 500.
    console.warn('XenoRun execute unavailable:', error.message);
    res.status(503).json({ error: 'Code execution is temporarily unavailable.' });
  }
});

// --- End XenoRun Code Execution API Routes ---

// LaTeX to PDF compilation using local TeX Live service
// Full TeX Live installation - supports ALL LaTeX packages and features
app.post('/api/latex/compile', databaseMiddleware, authMiddleware, async (req, res) => {
  try {
    const { latex, command = 'pdflatex' } = req.body;
    
    if (!latex) {
      return res.status(400).json({ error: 'LaTeX content is required' });
    }
    
    console.log(`📄 Compiling LaTeX document (${latex.length} chars) with ${command}`);
    
    // Use local LaTeX service (Docker container with full TeX Live)
    const latexServiceUrl = process.env.LATEX_SERVICE_URL || 'http://latex:3001';
    
    try {
      const response = await fetch(`${latexServiceUrl}/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latex }),
        timeout: 120000, // 2 minute timeout for complex documents
      });
      
      const result = await response.json();
      
      if (!response.ok || result.error) {
        console.error('LaTeX compilation error:', result.error);
        return res.status(400).json({ 
          error: 'LaTeX compilation failed', 
          details: result.error || 'Unknown error'
        });
      }
      
      if (result.pdf) {
        // Convert base64 PDF to buffer and send
        const pdfBuffer = Buffer.from(result.pdf, 'base64');
        
        res.set({
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline; filename="document.pdf"',
          'Content-Length': pdfBuffer.length,
        });
        
        res.send(pdfBuffer);
        console.log(`✅ LaTeX compiled successfully (${pdfBuffer.length} bytes)`);
        return;
      }
      
      return res.status(500).json({ error: 'No PDF generated' });
      
    } catch (fetchError) {
      console.error('LaTeX service connection error:', fetchError.message);
      
      // Fallback to LaTeX.Online if local service is unavailable
      console.log('⚠️ Local LaTeX service unavailable, falling back to LaTeX.Online...');
      
      const pack = tar.pack();
      pack.entry({ name: 'document.tex' }, latex);
      pack.finalize();
      
      const chunks = [];
      for await (const chunk of pack) {
        chunks.push(chunk);
      }
      const tarBuffer = Buffer.concat(chunks);
      
      const formData = new FormData();
      formData.append('file', tarBuffer, {
        filename: 'upload.tar',
        contentType: 'application/x-tar',
      });
      
      const fallbackResponse = await fetch(`https://texlive2020.latexonline.cc/data?target=document.tex&command=${command}`, {
        method: 'POST',
        body: formData,
        headers: formData.getHeaders(),
      });
      
      if (fallbackResponse.ok) {
        const pdfArrayBuffer = await fallbackResponse.arrayBuffer();
        const pdfBuffer = Buffer.from(pdfArrayBuffer);
        
        res.set({
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline; filename="document.pdf"',
          'Content-Length': pdfBuffer.length,
        });
        
        res.send(pdfBuffer);
        console.log(`✅ LaTeX compiled via fallback (${pdfBuffer.length} bytes)`);
        return;
      }
      
      const errorText = await fallbackResponse.text();
      return res.status(fallbackResponse.status).json({ 
        error: 'LaTeX compilation failed', 
        details: errorText 
      });
    }
    
  } catch (error) {
    console.error('LaTeX proxy error:', error);
    res.status(500).json({ 
      error: 'Failed to compile LaTeX'
    });
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Check database connection
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        server: 'running'
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Service unavailable'
    });
  }
});

// 🔴 REGISTERED BEFORE THE 404 CATCH-ALL BELOW. Express matches in
// registration order, so a route added after it is unreachable and answers
// 404 forever with nothing to show it was ever wrong.
// Prometheus scrape target. Deliberately NOT under /api: nginx proxies /api/*
// to the public internet, and request metrics plus a build SHA are operational
// detail, not a public surface. Prometheus runs on the same Docker network and
// scrapes each replica container directly.
//
// isLeader is passed in because it is the one gauge that MUST differ between
// replicas — two replicas reporting 1 means the background work is running
// twice, and no request metric would ever show that.
app.get('/metrics', (_req, res) => {
  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.send(renderMetrics({
    isLeader: () => backgroundLeader.isLeader(),
    breakers: () => breakerSnapshot(),
    configMissing: () => configCheck.missingExpected,
    cacheMs: 2000,
  }));
});

// Handle 404 - with proxy redirect for relative URLs from proxied pages
app.use((req, res) => {
  const referer = req.get('Referer') || '';
  const requestedPath = req.originalUrl || req.path;

  // Check if this request came from a proxied page and is requesting a relative resource
  // The Referer will contain /api/browser/proxy?url= if it's from a proxied page
  if (referer.includes('/api/browser/proxy?url=')) {
    try {
      // Extract the original site URL from the referer
      const refererUrl = new URL(referer);
      const originalUrlParam = refererUrl.searchParams.get('url');

      if (originalUrlParam) {
        const originalUrl = new URL(decodeURIComponent(originalUrlParam));
        const originalOrigin = originalUrl.origin;

        // Build the correct URL for the requested resource
        let targetUrl;
        if (requestedPath.startsWith('/')) {
          targetUrl = originalOrigin + requestedPath;
        } else {
          // Handle relative paths
          const basePath = originalUrl.pathname.substring(0, originalUrl.pathname.lastIndexOf('/') + 1);
          targetUrl = originalOrigin + basePath + requestedPath;
        }

        // Redirect to the proxy with the correct URL
        const proxyUrl = `/api/browser/proxy?url=${encodeURIComponent(targetUrl)}`;
        console.log(`[Proxy Redirect] ${requestedPath} -> ${targetUrl}`);
        return res.redirect(302, proxyUrl);
      }
    } catch (e) {
      console.error('[Proxy Redirect] Error parsing referer:', e.message);
    }
  }

  // For ES module imports without Referer, check the proxy context cookie
  // This handles dynamic imports like import('/vendor.js') where browser doesn't send Referer
  const proxyOrigin = req.cookies?.xeno_proxy_origin;
  if (proxyOrigin && requestedPath.startsWith('/') && !requestedPath.startsWith('/api/')) {
    // Check if this looks like a web resource (JS, CSS, fonts, etc.)
    const isWebResource = /\.(js|mjs|css|woff2?|ttf|eot|otf|json|svg|png|jpg|jpeg|gif|webp|ico)(\?|$)/i.test(requestedPath);
    if (isWebResource) {
      try {
        const targetUrl = proxyOrigin + requestedPath;
        const proxyUrl = `/api/browser/proxy?url=${encodeURIComponent(targetUrl)}`;
        console.log(`[Proxy Redirect Cookie] ${requestedPath} -> ${targetUrl}`);
        return res.redirect(302, proxyUrl);
      } catch (e) {
        console.error('[Proxy Redirect Cookie] Error:', e.message);
      }
    }
  }

  // Default 404 response
  res.status(404).json({ error: 'Not found' });
});

// Create HTTP server from Express app
const server = http.createServer(app);

// Create WebSocket server
// A Compute named port answers with its own subprotocol, never the one-use ticket offered beside it; every other
// socket keeps ws's default (the first one offered).
const wss = new WebSocket({ server, handleProtocols: (protocols, req) => (isPortRequest(req) ? selectProtocol(protocols) : (protocols.values().next().value ?? false)) });

// Store connected clients with their session info
const wsClients = new Map();

// Collaboration session maps
// Map<sessionId, Map<WebSocket, ClientInfo>>
const collabSessions = new Map();
// Map<canvasId, Map<WebSocket, ClientInfo>>
const officeCanvasSessions = new Map();

// Collaboration message types
const CollabMessageTypes = {
  AUTH: 'auth',
  AUTH_SUCCESS: 'auth_success',
  AUTH_ERROR: 'auth_error',
  JOIN_SESSION: 'join_session',
  LEAVE_SESSION: 'leave_session',
  SESSION_JOINED: 'session_joined',
  SESSION_LEFT: 'session_left',
  USER_JOINED: 'user_joined',
  USER_LEFT: 'user_left',
  CURSOR_MOVE: 'cursor_move',
  CURSOR_UPDATE: 'cursor_update',
  SELECTION_CHANGE: 'selection_change',
  SELECTION_UPDATE: 'selection_update',
  FILE_OPERATION: 'file_operation',
  FILE_SYNC: 'file_sync',
  WINDOW_OPERATION: 'window_operation',
  WINDOW_SYNC: 'window_sync',
  ICON_POSITION: 'icon_position',
  ICON_POSITION_UPDATE: 'icon_position_update',
  CHAT_MESSAGE: 'chat_message',
  PING: 'ping',
  PONG: 'pong'
};

const OfficeCanvasMessageTypes = {
  JOIN: 'office_canvas_join',
  LEAVE: 'office_canvas_leave',
  JOINED: 'office_canvas_joined',
  USER_JOINED: 'office_canvas_user_joined',
  USER_LEFT: 'office_canvas_user_left',
  CURSOR: 'office_canvas_cursor',
  CURSOR_UPDATE: 'office_canvas_cursor_update',
  PATCH: 'office_canvas_patch',
  NODE_MOVE: 'office_canvas_node_move'
};

const OFFICE_PARTICIPANT_COLORS = [
  '#3B82F6', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B',
  '#EF4444', '#6366F1', '#14B8A6', '#F97316', '#06B6D4'
];

function getOfficeColor(userId) {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash << 5) - hash + userId.charCodeAt(i);
    hash |= 0;
  }
  return OFFICE_PARTICIPANT_COLORS[Math.abs(hash) % OFFICE_PARTICIPANT_COLORS.length];
}

async function canAccessOfficeCanvas(canvasId, userId) {
  const result = await pool.query(
    `SELECT c.id
     FROM office_canvases c
     LEFT JOIN office_canvas_collaborators col
       ON col.canvas_id = c.id AND col.user_id = $2
     WHERE c.id = $1 AND (c.owner_id = $2 OR col.user_id = $2)
     LIMIT 1`,
    [canvasId, userId]
  );
  return result.rows.length > 0;
}

function broadcastToOfficeCanvas(canvasId, message, excludeUserId = null) {
  const sessionClients = officeCanvasSessions.get(canvasId);
  if (!sessionClients) return;
  const messageStr = JSON.stringify(message);
  sessionClients.forEach((clientInfo, ws) => {
    if (excludeUserId && clientInfo.userId === excludeUserId) return;
    if (ws.readyState === 1) {
      ws.send(messageStr);
    }
  });
}

function getOfficeCanvasUsers(canvasId) {
  const sessionClients = officeCanvasSessions.get(canvasId);
  if (!sessionClients) return [];
  const users = [];
  sessionClients.forEach((clientInfo) => {
    users.push({
      id: clientInfo.userId,
      displayName: clientInfo.displayName || 'User',
      avatarUrl: clientInfo.avatarUrl,
      color: clientInfo.officeCanvasColor || getOfficeColor(clientInfo.userId || 'user'),
      cursorX: clientInfo.officeCursorX || 0,
      cursorY: clientInfo.officeCursorY || 0,
    });
  });
  return users;
}

async function resolveWebSocketUserByToken(token) {
  if (!token || typeof token !== 'string') return null;

  // Preferred path: token exists in active session table.
  const sessionResult = await pool.query(
    `SELECT u.*
     FROM users u
     JOIN user_sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
       AND s.expires_at > $2
       AND u.is_active = true
     LIMIT 1`,
    [token, new Date().toISOString()]
  );

  if (sessionResult.rows.length > 0) {
    return sessionResult.rows[0];
  }

  // Fallback path: accept valid JWT bearer token directly.
  try {
    // SECURITY: pin the algorithm so a forged token can't dictate its own verification.
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const userId = decoded?.userId || decoded?.id;
    if (!userId) return null;

    const userResult = await pool.query(
      `SELECT *
       FROM users
       WHERE id = $1 AND is_active = true
       LIMIT 1`,
      [userId]
    );

    return userResult.rows[0] || null;
  } catch {
    return null;
  }
}

// Debounced cursor updates to database
const cursorUpdateQueue = new Map();

function updateCursorInDB(sessionId, odea, x, y, windowId) {
  const key = `${sessionId}:${odea}`;
  if (cursorUpdateQueue.has(key)) {
    clearTimeout(cursorUpdateQueue.get(key));
  }
  cursorUpdateQueue.set(key, setTimeout(async () => {
    try {
      await pool.query(
        `UPDATE os_session_participants
         SET cursor_x = $1, cursor_y = $2, cursor_window_id = $3, last_seen_at = NOW()
         WHERE session_id = $4 AND user_id = $5`,
        [x, y, windowId, sessionId, odea]
      );
    } catch (error) {
      console.error('Error updating cursor in DB:', error);
    }
    cursorUpdateQueue.delete(key);
  }, 500));
}

// Broadcast to all users in a collaboration session
function broadcastToCollabSession(sessionId, message, excludeUserId = null) {
  const sessionClients = collabSessions.get(sessionId);
  if (!sessionClients) return;
  const messageStr = JSON.stringify(message);
  sessionClients.forEach((clientInfo, ws) => {
    if (excludeUserId && clientInfo.odea === excludeUserId) return;
    if (ws.readyState === 1) { // WebSocket.OPEN = 1
      ws.send(messageStr);
    }
  });
}

// Get all users in a collaboration session
function getCollabSessionUsers(sessionId) {
  const sessionClients = collabSessions.get(sessionId);
  if (!sessionClients) return [];
  const users = [];
  sessionClients.forEach((clientInfo) => {
    users.push({
      id: clientInfo.odea,
      odea: clientInfo.odea,
      displayName: clientInfo.displayName,
      avatarUrl: clientInfo.avatarUrl,
      color: clientInfo.collabColor,
      cursorX: clientInfo.cursorX || 0,
      cursorY: clientInfo.cursorY || 0,
      cursorWindowId: clientInfo.cursorWindowId,
      selection: clientInfo.selection || []
    });
  });
  return users;
}

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  // The browser relay owns one path. `wss` is created with no `path`, so every upgrade arrives here and
  // the two owners are told apart once, at the top, rather than by whichever `message` handler runs first.
  // The relay's own frames are decoded by services/browserRelaySocket.js; the collaboration socket below
  // never sees them, and neither branch can shadow the other.
  // XENO Compute named ports (services/computePorts.js): a socket to a server on the caller's machine.
  if (isPortRequest(req)) {
    handlePortConnection(ws, req, pool, { authenticate: (r) => authenticatePortUpgrade(pool, r) }).catch((e) => { console.error('[compute-ports] connection failed', e && e.message); try { ws.close(1011, 'port error'); } catch {} });
    return;
  }
  if (isRelayRequest(req)) {
    handleRelayConnection(ws, req).catch((e) => {
      console.error('[browser-relay] connection failed', e && e.message);
      try { ws.close(1011, 'relay error'); } catch {}
    });
    return;
  }
  const clientId = Date.now() + Math.random().toString(36).substr(2, 9);
  const clientInfo = {
    id: clientId,
    ip: req.socket.remoteAddress,
    connectedAt: new Date(),
    userAgent: req.headers['user-agent'],
    sessionToken: null,
    userId: null,
    // Collaboration fields
    collabSessionId: null,
    odea: null,
    displayName: null,
    avatarUrl: null,
    collabColor: '#3B82F6',
    cursorX: 0,
    cursorY: 0,
    cursorWindowId: null,
    selection: [],
    collabPermissions: null
    ,
    // Office canvas realtime fields
    officeCanvasId: null,
    officeCanvasColor: '#3B82F6',
    officeCursorX: 0,
    officeCursorY: 0
  };

  wsClients.set(ws, clientInfo);

  console.log(`🔌 WebSocket client connected: ${clientId}`);

  // Send welcome message
  ws.send(JSON.stringify({
    type: 'welcome',
    clientId: clientId,
    message: 'Connected to XenoStudio WebSocket Server'
  }));

  // Handle incoming messages
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log(`📨 WebSocket message from ${clientId}:`, message.type);

      // Handle authentication
      if (message.type === 'authenticate') {
        const { token } = message;
        if (token) {
          resolveWebSocketUserByToken(token).then(user => {
            if (user) {
              clientInfo.sessionToken = token;
              clientInfo.userId = user.id;
              clientInfo.odea = user.id;
              clientInfo.displayName = user.display_name || user.username || 'User';
              clientInfo.avatarUrl = user.avatar_url || null;
              clientInfo.collabColor = clientInfo.collabColor || '#3B82F6';
              ws.send(JSON.stringify({
                type: 'authenticated',
                user: {
                  id: user.id,
                  username: user.username,
                  display_name: user.display_name
                }
              }));
              console.log(`✅ WebSocket client ${clientId} authenticated as ${user.username}`);
            } else {
              ws.send(JSON.stringify({
                type: 'auth_error',
                message: 'Invalid or expired token'
              }));
            }
          }).catch(error => {
            console.error('WebSocket auth error:', error);
            ws.send(JSON.stringify({
              type: 'auth_error',
              message: 'Authentication failed'
            }));
          });
        }
      }

      // Handle file operation requests
      else if (message.type === 'file_operation') {
        handleFileOperation(ws, message);
      }

      // ===========================================
      // COLLABORATION MESSAGE HANDLERS
      // ===========================================

      // Handle auth for collaboration (using session token)
      else if (message.type === CollabMessageTypes.AUTH) {
        const { token } = message;
        if (token) {
          resolveWebSocketUserByToken(token).then(user => {
            if (user) {
              clientInfo.sessionToken = token;
              clientInfo.userId = user.id;
              clientInfo.odea = user.id;
              clientInfo.displayName = user.display_name || user.username || 'User';
              clientInfo.avatarUrl = user.avatar_url;
              ws.send(JSON.stringify({
                type: CollabMessageTypes.AUTH_SUCCESS,
                user: {
                  id: user.id,
                  displayName: clientInfo.displayName,
                  avatarUrl: clientInfo.avatarUrl
                }
              }));
              console.log(`✅ Collaboration auth: ${clientId} as ${clientInfo.displayName}`);
            } else {
              ws.send(JSON.stringify({
                type: CollabMessageTypes.AUTH_ERROR,
                error: 'Invalid or expired token'
              }));
            }
          }).catch(error => {
            console.error('Collaboration auth error:', error);
            ws.send(JSON.stringify({
              type: CollabMessageTypes.AUTH_ERROR,
              error: 'Authentication failed'
            }));
          });
        }
      }

      // Handle join collaboration session
      else if (message.type === CollabMessageTypes.JOIN_SESSION) {
        if (!clientInfo.userId) {
          ws.send(JSON.stringify({
            type: 'error',
            error: 'Not authenticated'
          }));
          return;
        }

        const { sessionId } = message;

        // Get participant info from database
        pool.query(
          'SELECT * FROM os_session_participants WHERE session_id = $1 AND user_id = $2',
          [sessionId, clientInfo.userId]
        ).then(async (result) => {
          if (result.rows.length === 0) {
            ws.send(JSON.stringify({
              type: 'error',
              error: 'Not a participant in this session'
            }));
            return;
          }

          const participant = result.rows[0];

          // Update client info
          clientInfo.collabSessionId = sessionId;
          clientInfo.collabColor = participant.color;
          clientInfo.collabPermissions = participant.permissions;

          // Add to session map
          if (!collabSessions.has(sessionId)) {
            collabSessions.set(sessionId, new Map());
          }
          collabSessions.get(sessionId).set(ws, clientInfo);

          // Update participant as active in DB
          await pool.query(
            `UPDATE os_session_participants
             SET is_active = true, last_seen_at = NOW()
             WHERE session_id = $1 AND user_id = $2`,
            [sessionId, clientInfo.userId]
          );

          // Get existing users in session
          const existingUsers = getCollabSessionUsers(sessionId);

          // Send session joined confirmation
          ws.send(JSON.stringify({
            type: CollabMessageTypes.SESSION_JOINED,
            sessionId,
            odea: clientInfo.userId,
            color: clientInfo.collabColor,
            users: existingUsers
          }));

          // Broadcast user joined to others
          broadcastToCollabSession(sessionId, {
            type: CollabMessageTypes.USER_JOINED,
            user: {
              id: clientInfo.odea,
              odea: clientInfo.odea,
              displayName: clientInfo.displayName,
              avatarUrl: clientInfo.avatarUrl,
              color: clientInfo.collabColor
            }
          }, clientInfo.userId);

          console.log(`🤝 User ${clientInfo.displayName} joined collab session ${sessionId}`);
        }).catch(error => {
          console.error('Error joining session:', error);
          ws.send(JSON.stringify({
            type: 'error',
            error: 'Failed to join session'
          }));
        });
      }

      // Handle leave collaboration session
      else if (message.type === CollabMessageTypes.LEAVE_SESSION) {
        if (clientInfo.collabSessionId) {
          const sid = clientInfo.collabSessionId;

          // Remove from session map
          const sessionMap = collabSessions.get(sid);
          if (sessionMap) {
            sessionMap.delete(ws);
            if (sessionMap.size === 0) {
              collabSessions.delete(sid);
            }
          }

          // Update participant as inactive in DB
          pool.query(
            `UPDATE os_session_participants
             SET is_active = false, last_seen_at = NOW()
             WHERE session_id = $1 AND user_id = $2`,
            [sid, clientInfo.userId]
          ).catch(err => console.error('Error updating participant:', err));

          // Broadcast user left
          broadcastToCollabSession(sid, {
            type: CollabMessageTypes.USER_LEFT,
            odea: clientInfo.userId
          });

          clientInfo.collabSessionId = null;

          ws.send(JSON.stringify({
            type: CollabMessageTypes.SESSION_LEFT,
            sessionId: sid
          }));

          console.log(`🤝 User ${clientInfo.displayName} left collab session ${sid}`);
        }
      }

      // Handle cursor move
      else if (message.type === CollabMessageTypes.CURSOR_MOVE) {
        if (!clientInfo.collabSessionId) return;

        const { x, y, windowId } = message;
        clientInfo.cursorX = x;
        clientInfo.cursorY = y;
        clientInfo.cursorWindowId = windowId;

        // Update in database (debounced)
        updateCursorInDB(clientInfo.collabSessionId, clientInfo.userId, x, y, windowId);

        // Broadcast to session immediately
        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.CURSOR_UPDATE,
          odea: clientInfo.userId,
          displayName: clientInfo.displayName,
          color: clientInfo.collabColor,
          x,
          y,
          windowId
        }, clientInfo.userId);
      }

      // Handle selection change
      else if (message.type === CollabMessageTypes.SELECTION_CHANGE) {
        if (!clientInfo.collabSessionId) return;

        clientInfo.selection = message.selection || [];

        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.SELECTION_UPDATE,
          odea: clientInfo.userId,
          color: clientInfo.collabColor,
          selection: clientInfo.selection
        }, clientInfo.userId);
      }

      // Handle file operation broadcast
      else if (message.type === CollabMessageTypes.FILE_OPERATION) {
        if (!clientInfo.collabSessionId) return;

        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.FILE_SYNC,
          odea: clientInfo.userId,
          displayName: clientInfo.displayName,
          operation: message.operation,
          path: message.path,
          newPath: message.newPath,
          itemType: message.itemType,
          timestamp: new Date().toISOString()
        });
      }

      // Handle window operation broadcast
      else if (message.type === CollabMessageTypes.WINDOW_OPERATION) {
        if (!clientInfo.collabSessionId) return;

        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.WINDOW_SYNC,
          odea: clientInfo.userId,
          displayName: clientInfo.displayName,
          operation: message.operation,
          windowId: message.windowId,
          windowType: message.windowType,
          windowTitle: message.windowTitle,
          position: message.position,
          size: message.size,
          timestamp: new Date().toISOString()
        });
      }

      // Handle chat message
      else if (message.type === CollabMessageTypes.CHAT_MESSAGE) {
        if (!clientInfo.collabSessionId) return;

        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.CHAT_MESSAGE,
          odea: clientInfo.userId,
          displayName: clientInfo.displayName,
          avatarUrl: clientInfo.avatarUrl,
          color: clientInfo.collabColor,
          message: message.message,
          timestamp: new Date().toISOString()
        });
      }

      // Handle icon position broadcast (for real-time icon drag sync)
      else if (message.type === CollabMessageTypes.ICON_POSITION) {
        if (!clientInfo.collabSessionId) return;

        broadcastToCollabSession(clientInfo.collabSessionId, {
          type: CollabMessageTypes.ICON_POSITION_UPDATE,
          odea: clientInfo.userId,
          displayName: clientInfo.displayName,
          iconId: message.iconId,
          position: message.position,
          isDragging: message.isDragging,
          timestamp: new Date().toISOString()
        }, clientInfo.userId);
      }

      // ===========================================
      // OFFICE CANVAS REALTIME MESSAGE HANDLERS
      // ===========================================
      else if (message.type === OfficeCanvasMessageTypes.JOIN) {
        if (!clientInfo.userId) {
          ws.send(JSON.stringify({ type: 'error', error: 'Not authenticated' }));
          return;
        }

        const { canvasId } = message;
        if (!canvasId) {
          ws.send(JSON.stringify({ type: 'error', error: 'canvasId is required' }));
          return;
        }

        canAccessOfficeCanvas(canvasId, clientInfo.userId).then((allowed) => {
          if (!allowed) {
            ws.send(JSON.stringify({ type: 'error', error: 'No access to this canvas' }));
            return;
          }

          if (clientInfo.officeCanvasId && clientInfo.officeCanvasId !== canvasId) {
            const previousMap = officeCanvasSessions.get(clientInfo.officeCanvasId);
            if (previousMap) {
              previousMap.delete(ws);
              if (previousMap.size === 0) {
                officeCanvasSessions.delete(clientInfo.officeCanvasId);
              }
              broadcastToOfficeCanvas(clientInfo.officeCanvasId, {
                type: OfficeCanvasMessageTypes.USER_LEFT,
                canvasId: clientInfo.officeCanvasId,
                userId: clientInfo.userId
              }, clientInfo.userId);
            }
          }

          clientInfo.officeCanvasId = canvasId;
          clientInfo.officeCanvasColor = getOfficeColor(clientInfo.userId);

          if (!officeCanvasSessions.has(canvasId)) {
            officeCanvasSessions.set(canvasId, new Map());
          }
          officeCanvasSessions.get(canvasId).set(ws, clientInfo);

          const users = getOfficeCanvasUsers(canvasId);

          ws.send(JSON.stringify({
            type: OfficeCanvasMessageTypes.JOINED,
            canvasId,
            users
          }));

          broadcastToOfficeCanvas(canvasId, {
            type: OfficeCanvasMessageTypes.USER_JOINED,
            canvasId,
            user: {
              id: clientInfo.userId,
              displayName: clientInfo.displayName || 'User',
              avatarUrl: clientInfo.avatarUrl,
              color: clientInfo.officeCanvasColor
            }
          }, clientInfo.userId);
        }).catch((error) => {
          console.error('Office canvas join error:', error);
          ws.send(JSON.stringify({ type: 'error', error: 'Failed to join canvas' }));
        });
      }

      else if (message.type === OfficeCanvasMessageTypes.LEAVE) {
        if (!clientInfo.officeCanvasId) return;
        const sid = clientInfo.officeCanvasId;
        const sessionMap = officeCanvasSessions.get(sid);
        if (sessionMap) {
          sessionMap.delete(ws);
          if (sessionMap.size === 0) {
            officeCanvasSessions.delete(sid);
          }
        }
        clientInfo.officeCanvasId = null;
        broadcastToOfficeCanvas(sid, {
          type: OfficeCanvasMessageTypes.USER_LEFT,
          canvasId: sid,
          userId: clientInfo.userId
        }, clientInfo.userId);
      }

      else if (message.type === OfficeCanvasMessageTypes.CURSOR) {
        if (!clientInfo.officeCanvasId) return;
        const { x, y } = message;
        clientInfo.officeCursorX = Number.isFinite(x) ? x : 0;
        clientInfo.officeCursorY = Number.isFinite(y) ? y : 0;

        broadcastToOfficeCanvas(clientInfo.officeCanvasId, {
          type: OfficeCanvasMessageTypes.CURSOR_UPDATE,
          canvasId: clientInfo.officeCanvasId,
          userId: clientInfo.userId,
          displayName: clientInfo.displayName || 'User',
          color: clientInfo.officeCanvasColor,
          x: clientInfo.officeCursorX,
          y: clientInfo.officeCursorY
        }, clientInfo.userId);
      }

      else if (message.type === OfficeCanvasMessageTypes.PATCH) {
        if (!clientInfo.officeCanvasId) return;
        const canvasId = clientInfo.officeCanvasId;
        if (message.canvasId && message.canvasId !== canvasId) return;

        broadcastToOfficeCanvas(canvasId, {
          type: OfficeCanvasMessageTypes.PATCH,
          canvasId,
          userId: clientInfo.userId,
          displayName: clientInfo.displayName || 'User',
          color: clientInfo.officeCanvasColor,
          realtime: message.realtime === true,
          version: message.version,
          updatedAt: message.updatedAt,
          state: message.state
        }, clientInfo.userId);
      }

      else if (message.type === OfficeCanvasMessageTypes.NODE_MOVE) {
        if (!clientInfo.officeCanvasId) return;
        const canvasId = clientInfo.officeCanvasId;
        if (message.canvasId && message.canvasId !== canvasId) return;
        if (!message.nodeId || typeof message.x !== 'number' || typeof message.y !== 'number') return;

        broadcastToOfficeCanvas(canvasId, {
          type: OfficeCanvasMessageTypes.NODE_MOVE,
          canvasId,
          userId: clientInfo.userId,
          displayName: clientInfo.displayName || 'User',
          nodeId: message.nodeId,
          x: message.x,
          y: message.y
        }, clientInfo.userId);
      }

      // Handle ping
      else if (message.type === CollabMessageTypes.PING) {
        ws.send(JSON.stringify({ type: CollabMessageTypes.PONG }));
      }

      // ===========================================
      // END COLLABORATION HANDLERS
      // ===========================================

      // Broadcast other messages to authenticated clients
      else if (clientInfo.userId) {
        broadcastToAuthenticatedClients(message, ws);
      }

    } catch (error) {
      console.error('Error processing WebSocket message:', error);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format'
      }));
    }
  });

  // Handle disconnection
  ws.on('close', async () => {
    const info = wsClients.get(ws);
    if (info) {
      console.log(`🔌 WebSocket client disconnected: ${info.id}`);

      // Clean up collaboration session
      if (info.collabSessionId) {
        const sessionMap = collabSessions.get(info.collabSessionId);
        if (sessionMap) {
          sessionMap.delete(ws);
          if (sessionMap.size === 0) {
            collabSessions.delete(info.collabSessionId);
          }
        }

        // Update participant as inactive in DB
        if (info.userId) {
          try {
            await pool.query(
              `UPDATE os_session_participants
               SET is_active = false, last_seen_at = NOW()
               WHERE session_id = $1 AND user_id = $2`,
              [info.collabSessionId, info.userId]
            );
          } catch (error) {
            console.error('Error updating participant on disconnect:', error);
          }
        }

        // Broadcast user left
        broadcastToCollabSession(info.collabSessionId, {
          type: CollabMessageTypes.USER_LEFT,
          odea: info.userId
        });
      }

      // Clean up office canvas session
      if (info.officeCanvasId) {
        const officeMap = officeCanvasSessions.get(info.officeCanvasId);
        if (officeMap) {
          officeMap.delete(ws);
          if (officeMap.size === 0) {
            officeCanvasSessions.delete(info.officeCanvasId);
          }
        }

        broadcastToOfficeCanvas(info.officeCanvasId, {
          type: OfficeCanvasMessageTypes.USER_LEFT,
          canvasId: info.officeCanvasId,
          userId: info.userId
        }, info.userId);
      }

      wsClients.delete(ws);
    }
  });

  // Handle errors
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// File operation handler
// SECURITY (2026-10-08): this handler used to run read_file, write_file, delete_file and list_directory on
// whatever path the client sent, with no containment. Any signed-in account could read, overwrite or delete any
// file the server process can reach, including its own environment. The operations are removed, not filtered:
// a path filter on a general file API loses to the next encoding trick. Files are served by /api/filesystem and
// /api/library, which are scoped to the caller. The message is still answered so an old client gets a clear
// reason instead of silence. scripts/ws-file-operation.test.mjs fails if a filesystem call returns here.
async function handleFileOperation(ws, message) {
  ws.send(JSON.stringify({
    type: 'error',
    code: 'file_operation_removed',
    operation: typeof message?.operation === 'string' ? message.operation.slice(0, 40) : undefined,
    message: 'File operations over this connection are not available.'
  }));
}

function broadcastFileChange(filePath, changeType, userId) {
  const message = {
    type: 'file_change',
    filePath: filePath,
    changeType: changeType,
    userId: userId,
    timestamp: new Date().toISOString()
  };

  wsClients.forEach((clientInfo, clientWs) => {
    if (clientInfo.userId && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(message));
    }
  });
}

// Broadcast messages to authenticated clients
function broadcastToAuthenticatedClients(message, excludeWs = null) {
  wsClients.forEach((clientInfo, clientWs) => {
    if (clientInfo.userId && clientWs !== excludeWs && clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({
        ...message,
        from: wsClients.get(excludeWs)?.id,
        timestamp: new Date().toISOString()
      }));
    }
  });
}

// Set up file watching for real-time synchronization
const watcher = chokidar.watch([], {
  ignored: [
    '**/node_modules/**',
    '**/.git/**',
    '**/dist/**',
    '**/build/**',
    '**/*.log'
  ],
  persistent: true,
  ignoreInitial: true
});

// File change handler
watcher.on('change', (filePath) => {
  console.log(`📁 File changed: ${filePath}`);
  broadcastFileChange(filePath, 'change', 'system');
});

watcher.on('add', (filePath) => {
  console.log(`📁 File added: ${filePath}`);
  broadcastFileChange(filePath, 'add', 'system');
});

watcher.on('unlink', (filePath) => {
  console.log(`📁 File deleted: ${filePath}`);
  broadcastFileChange(filePath, 'delete', 'system');
});

// API endpoint to watch/unwatch directories
// SECURITY: Restrict to safe base directories to prevent path traversal
const SAFE_WATCH_BASES = ['/app/uploads', '/app/storage', '/app/conversions'];

app.post('/api/files/watch', databaseMiddleware, authMiddleware, (req, res) => {
  const { directories, action } = req.body;

  if (!Array.isArray(directories)) {
    return res.status(400).json({ error: 'Directories must be an array' });
  }

  // SECURITY: Validate all directories are within allowed base paths
  const resolvedDirs = directories.map(d => path.resolve(d));
  const unsafeDirs = resolvedDirs.filter(d =>
    !SAFE_WATCH_BASES.some(base => d.startsWith(base))
  );
  if (unsafeDirs.length > 0) {
    return res.status(403).json({ error: 'Cannot watch directories outside allowed paths' });
  }

  try {
    if (action === 'add') {
      resolvedDirs.forEach(dir => {
        if (fs.existsSync(dir)) {
          watcher.add(dir);
        }
      });
      res.json({ success: true, message: `Added ${directories.length} directories to watch` });
    } else if (action === 'remove') {
      resolvedDirs.forEach(dir => {
        watcher.unwatch(dir);
      });
      res.json({ success: true, message: `Removed ${directories.length} directories from watch` });
    } else {
      res.status(400).json({ error: 'Action must be "add" or "remove"' });
    }
  } catch (error) {
    console.error('Watch operation error:', error.message);
    res.status(500).json({ error: 'Watch operation failed' });
  }
});

// API endpoint to get watched directories
app.get('/api/files/watched', databaseMiddleware, authMiddleware, (req, res) => {
  const watchedPaths = watcher.getWatched();
  const directories = Object.keys(watchedPaths);
  res.json({ directories });
});

// =============================================================================
// GLOBAL ERROR HANDLER (must be last middleware)
// =============================================================================
app.use((err, req, res, next) => {
  // Log the error server-side. A body-parser rejection is logged by kind, never by its body.
  console.error('[Global Error Handler]', describeRequestError(err));

  // SECURITY: Never expose internal error details to clients in production
  const isDev = process.env.NODE_ENV !== 'production';

  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      success: false,
      error: 'Request payload too large',
      ...(isDev && { details: err.message })
    });
  }

  if (err.status === 431) {
    return res.status(431).json({
      success: false,
      error: 'Request header fields too large'
    });
  }

  res.status(err.status || 500).json({
    success: false,
    error: isDev ? err.message : 'Internal server error'
  });
});

// =============================================================================
// GRACEFUL SHUTDOWN
// =============================================================================
let webhookDeliveryWorker;
let emailNotificationWorker;
let webhookDeliveryStopping = false;
function gracefulShutdown(signal) {
  // Set FIRST: a signal can arrive while startup migrations are still running, and without
  // it the worker would start after the shutdown had already passed that line.
  webhookDeliveryStopping = true;
  shutdownCreatorTimers();
  const deliveryStopped = Promise.all([
    webhookDeliveryWorker?.close(),
    emailNotificationWorker?.close(),
  ]);
  console.log(`\n${signal} received. Starting graceful shutdown...`);

  // Hand leadership over BEFORE draining: a standby should pick the background
  // work up while this replica is still finishing its in-flight requests.
  void backgroundLeader.stop();

  // Stop accepting new connections
  server.close(async () => {
    console.log('HTTP server closed.');

    // Close database pool
    try {
      await deliveryStopped;
    await pool.end();
      console.log('Database pool closed.');
    } catch (err) {
      console.error('Error closing database pool:', err.message);
    }

    process.exit(0);
  });

  // Force exit after 30 seconds
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle unhandled rejections and uncaught exceptions
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UnhandledRejection]', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[UncaughtException]', error);
  // Give time for logs to flush, then exit
  setTimeout(() => process.exit(1), 1000);
});

// The listener and workers remain stopped until the required schema is ready.
// 🔴 EXACTLY ONE replica runs the recurring background work. Without this, a
// second replica means customers get every Forum notification twice, and — the
// quieter half — two retention sweepers delete concurrently while two hold
// sweepers void the same credit holds. A Postgres advisory lock rather than a
// config flag, because a flag cannot fail over: if the flagged replica dies the
// sweeps just stop and nothing says so. See services/leaderElection.js.
const backgroundLeader = createLeaderElection(pool);
backgroundLeader.start();


app.locals.migrationsReady = false;

/**
 * Run ALL startup migrations, in order, AWAITED and fail-closed. The account/ledger
 * v2 surface (money-idempotency index, hash-chain columns + append-only trigger,
 * holds/grants/spend_caps, OIDC tables) is additive + idempotent but was previously
 * only applied by a hand-run CLI — it's now folded in here so a fresh box is never
 * silently missing the objects the ledger/auth code assumes. seedMarketplace is
 * best-effort (not schema-critical), so its failure does not block readiness.
 */
async function runStartupMigrations() {
  await runStartupSchema(pool);
  // XENO Corpus's bundle digest on skill versions made before it existed (expand step; idempotent)
  await import('./services/skills.js').then((m) => m.backfillBundleDigests(pool)).then((n) => n && console.log(`[Skills] bundle digest filled on ${n} version(s)`)).catch(err => console.error('[Skills] bundle digest backfill warning (non-fatal):', err.message));
  await seedMarketplace(pool).catch(err => console.error('[Seed] marketplace warning (non-fatal):', err.message));
  // The Forum needs its SPACES to exist before anything works — with no spaces a
  // deploy yields an empty page and every post fails with "unknown space".
  // Idempotent and insert-only (keyed on a deterministic short_id), so re-running
  // on every boot updates the seeded rows and touches nothing a user created.
  await seedForum(pool).catch(err => console.error('[Seed] forum warning (non-fatal):', err.message));
}

try {
  await runStartupMigrations();
} catch (err) {
  console.error('FATAL: startup migrations failed — refusing to serve traffic:', err);
  process.exit(1);
}

// Nothing below this boundary can serve requests, perform scheduled work or
// announce readiness while migrations are pending, deferred or rejected.
if (!webhookDeliveryStopping) {
  webhookDeliveryWorker = startWebhookDeliveryWorker(pool);
  emailNotificationWorker = startAgentNotificationEmailWorker(pool);
}
// Nothing below this boundary can serve requests, perform scheduled work or
// announce readiness while migrations are pending, deferred or rejected.
app.locals.migrationsReady = true;
if (!isLocalPreview()) {
startConversionWorker();
initCleanupService();
startDownloadCleanup();
{
    app.locals.migrationsReady = true;
    console.log('✅ Database migrations complete — readiness gate open');
    // Phantom-hold sweeper: void expired credit_holds every 15 min so stranded holds do
    // not linger in state='held' (the available-balance math already ignores expired holds,
    // but this keeps the table bounded and the state truthful). (Blocker #7 INFRA-7.3.)
    // Corpo › Scheduling reminders: once per booking, a page's reminder_minutes before it starts (mail only when
    // SCHEDULING_EMAILS=true; the host's notification always).
    const remindBookings = () => sendSchedulingReminders(pool)
      .then((r) => { if (r.reminded) console.log(`[Scheduling] reminded ${r.reminded} booking(s)`); })
      .catch((e) => console.error('[Scheduling] reminders error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(remindBookings, 60 * 1000);
      t.unref(); remindBookings();
      return () => clearInterval(t);
    });
    // Open canvases hear what changed in their project (workers/projectChangeWorker.js).
    backgroundLeader.whenLeader(() => startProjectChangeWorker(pool));
    const sweepHolds = () => sweepExpiredHolds(pool)
      .then((n) => { if (n) console.log(`[HoldSweeper] voided ${n} expired hold(s)`); })
      .catch((e) => console.error('[HoldSweeper] error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(sweepHolds, 15 * 60 * 1000);
      t.unref(); sweepHolds();
      return () => clearInterval(t);
    });

    // XENO Storage upload sessions (services/storageUploads.js): finish a session whose server restarted mid-way,
    // abort ones abandoned for two days. Leader only, like the other storage sweeps.
    backgroundLeader.whenLeader(() => { const t = startUploadSessionSweeps(pool, { uploadsDir }); return () => clearInterval(t); });

    // XENO Storage: every account file gets a verified copy in object storage (services/storageObjects.js).
    // New files are picked up within five minutes; the first run backfills what is already there.
    const copyFiles = () => syncFileObjects(pool)
      .then((r) => { if (r.stored || r.failed) console.log(`[Storage] copied ${r.stored} file(s), ${r.bytes} bytes; failed ${r.failed} ${JSON.stringify(r.errors)}`); })
      .catch((e) => console.error('[Storage] error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(copyFiles, 60 * 1000);
      t.unref(); copyFiles();
      return () => clearInterval(t);
    });

    // XENO Storage: the object store is the home of a file's bytes and this disk is a cache. Cached copies that
    // are verified in the object store and idle for STORAGE_CACHE_HOURS (default 24) are removed; the objects of
    // files deleted for good are removed too. STORAGE_CACHE_HOURS=off keeps every copy on disk.
    const cacheHours = String(process.env.STORAGE_CACHE_HOURS || '24').trim().toLowerCase();
    const tidyStorage = () => (cacheHours === 'off' ? Promise.resolve(null) : evictLocalCopies(pool, { idleHours: Math.max(1, Number(cacheHours) || 24) }))
      .then((r) => { if (r && (r.evicted || r.failed)) console.log(`[Storage] cache: removed ${r.evicted} local copy(ies), ${r.bytes} bytes; kept ${r.kept} recent; skipped ${r.failed}`); })
      .then(() => sweepOrphanObjects(pool))
      .then((r) => { if (r.records) console.log(`[Storage] deleted files: ${r.records} record(s), ${r.objects} object(s) removed`); })
      .then(() => storageOps.sweep(pool)) // retry records past their 24 h retention
      .catch((e) => console.error('[Storage] tidy error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(tidyStorage, 30 * 60 * 1000);
      t.unref(); setTimeout(tidyStorage, 2 * 60 * 1000).unref();
      return () => clearInterval(t);
    });

    // Late-usage reconciler: an unmeasured run draw (a cut stream) is corrected downward once the
    // inner proxy's durable receipt of the provider's own usage is available. Off unless the receipt
    // source is configured (XENO_USAGE_RECEIPT_URL + XENO_USAGE_RECEIPT_READER_KEY).
    const receiptVerifier = proxyReceiptVerifierFromEnv();
    if (receiptVerifier) {
      const reconcileDraws = () => reconcileUnmeasuredDraws(pool, receiptVerifier, { ledger: creditLedgerForReconcile })
        .then((r) => { if (r.corrected || r.failed) console.log(`[DrawReconciler] corrected=${r.corrected} pending=${r.pending} failed=${r.failed}`); })
        .catch((e) => console.error('[DrawReconciler] error:', e.message));
      backgroundLeader.whenLeader(() => {
        const t = setInterval(reconcileDraws, 5 * 60 * 1000);
        t.unref(); reconcileDraws();
        return () => clearInterval(t);
      });
    }

    // Download-intent sweeper. `expires_at` was in the schema with nothing
    // reading it; expiry is now enforced on read (so the deadline is real at
    // every instant) and this only decides how long rows are KEPT. Expired
    // intents are MARKED rather than deleted — "tried and never came back" is a
    // real funnel outcome, and deleting it would silently improve every
    // conversion rate by erasing the failures.
    const sweepIntents = () => sweepExpiredIntents(pool)
      .then(({ marked, deleted }) => {
        if (marked || deleted) console.log(`[FunnelSweeper] expired ${marked}, pruned ${deleted}`);
      })
      .catch((e) => console.error('[FunnelSweeper] error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(sweepIntents, 30 * 60 * 1000);
      t.unref(); sweepIntents();
      return () => clearInterval(t);
    });

    // Gateway catalogue sync: gateway_model_aliases.provider follows the gateway's
    // own catalogue (services/gatewayCatalogueSync.js) so provider-aware BYOK
    // routing can refuse a mismatch itself instead of attempting it. On start and
    // every 30 min; leader-only, like the sweeps. Unconfigured = says so once.
    const syncCatalogue = () => syncGatewayCatalogue(pool)
      .then((r) => {
        if (r.skipped) { if (!syncCatalogue.saidSkip) { console.log(`[CatalogueSync] disabled: ${r.skipped}`); syncCatalogue.saidSkip = true; } return; }
        console.log(`[CatalogueSync] ${r.total} models: +${r.inserted} inserted, ${r.updated} provider updated, ${r.inherited} alias(es) inherited, ${r.unchanged} unchanged`);
      })
      .catch((e) => console.error('[CatalogueSync] error (table left as it was):', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(syncCatalogue, 30 * 60 * 1000);
      t.unref(); syncCatalogue();
      return () => clearInterval(t);
    });

    // Data retention. Four tables added for the download funnel and the version
    // floor grow one row per user action; none of them had an end, which is a
    // scheduled outage rather than a slow leak. Policy per table lives in ONE
    // place (services/dataRetention.js) because "how long do we keep X?" is a
    // question auditors and GDPR requests ask, and "read four files" is the
    // wrong answer. checkout_consents is deliberately NOT pruned — see there.
    const sweepRet = () => sweepRetention(pool)
      .then((counts) => {
        const parts = Object.entries(counts).map(([t, n]) => `${t}:${n}`);
        if (parts.length) console.log(`[Retention] pruned ${parts.join(' ')}`);
      })
      // Artifacts expire per ARTIFACTS_RETENTION_DAYS_* (services/artifactService.js) — soft-deleted, bounded batches.
      .then(() => sweepExpiredArtifacts(pool))
      .then((r) => { if (r?.expired) console.log(`[Retention] artifacts expired:${r.expired}`); })
      // The Library's trash keeps an item for TRASH_DAYS, then it is deleted forever (services/libraryOrganise.js).
      .then(() => sweepLibraryTrash(pool))
      .then((r) => { if (r?.purged) console.log(`[Retention] library trash purged:${r.purged}`); })
      // A data export is kept EXPORT_KEEP_DAYS; a build whose process died is marked failed (services/accountExport.js).
      .then(() => sweepExports(pool))
      .then((r) => { if (r?.expired || r?.stale) console.log(`[Retention] data exports expired:${r.expired} stale:${r.stale}`); })
      .catch((e) => console.error('[Retention] error:', e.message));
    backgroundLeader.whenLeader(() => {
      const t = setInterval(sweepRet, RETENTION_SWEEP_INTERVAL_MS);
      t.unref(); sweepRet();
      return () => clearInterval(t);
    });
}

// Initialize background job queues
initBackgroundJobs(pool).catch(err => {
  console.error('[BackgroundJobs] Init warning:', err.message);
});

// Forum notification email sweep (WP1). No-ops unless FORUM_NOTIFICATION_EMAILS
// is exactly "true" — mailing real users is a switch somebody throws, never a
// side effect of a deploy. This call is what makes the bridge REACHABLE; the
// service being correct is not the same as it running.
backgroundLeader.whenLeader(() => startNotificationEmailSweep(pool));
// XENO Tasks: notification email (on unless TASK_NOTIFICATION_EMAILS=false) and due reminders, on the leader only
backgroundLeader.whenLeader(() => startTaskSweeps(pool, { sweepDueReminders, deliverAgentEvents, sweepExpiredLeases }));
// a Corpus answer is forgotten as soon as it's read; this catches the ones a replica died holding
backgroundLeader.whenLeader(() => {
  const forget = setInterval(() => sweepForgottenCalls(pool).catch((e) => console.error('[Relay] forget sweep failed:', e.message)), 5 * 60_000);
  forget.unref?.();
  return () => clearInterval(forget);
});
// the inbox: a run that ended tells its owner even if nobody has its page open; digests go out hourly when switched on
backgroundLeader.whenLeader(() => {
  const runs = setInterval(() => sweepLiveRuns(pool).catch((e) => console.error('[AgentRuns] sweep failed:', e.message)), 60000);
  const mail = setInterval(() => sendDigests(pool).catch((e) => console.error('[Inbox] digest sweep failed:', e.message)), 3600000);
  const erase = setInterval(() => sweepAccountDeletions(pool).catch((e) => console.error('[AccountDeletion] sweep failed:', e.message)), 3600000);
  runs.unref?.(); mail.unref?.(); erase.unref?.();
  console.log(`[Inbox] live run sweep every 60s, digests hourly (${digestsEnabled() ? 'on' : 'off'})`);
  return () => { clearInterval(runs); clearInterval(mail); clearInterval(erase); };
});
// Loop D push half. The delivery engine it feeds had ZERO producers before this
// line existed — see forumWebhookPush.js.
backgroundLeader.whenLeader(() => startWebhookPushSweep(pool));
// Dev › Automate: the ONE delivery loop for workspace workflows (schedules due → runs queued → the XENO Workflow runner)
backgroundLeader.whenLeader(() => startAutomateWorker(pool));
backgroundLeader.whenLeader(() => startMentionWakeWorker(pool));
backgroundLeader.whenLeader(() => startAnimaWakeWorker(pool));
onTaskTransition(async (db, task, { from, to }) => {
  const recipients = new Set([task.owner_user_id, task.assignee_id, task.reviewer_id].filter(Boolean).map(String));
  for (const uid of recipients) {
    emitWorkspaceEvent(uid, { type: 'command_center_dirty', source: 'tasks', ref: `T-${task.number}` });
    await dispatchAnimaPlatformEvent(db, {
      ownerUserId: uid,
      kind: 'task_event',
      eventType: `task.${to}`,
      title: `T-${task.number} · ${task.title}`,
      detail: `Moved from ${from} to ${to}`,
      ref: `T-${task.number}`,
      dedupeId: `t:${task.id}:${to}:${Date.now().toString().slice(0, -4)}`,
    }).catch(() => {});
  }
});
// The money journal's hash chain, verified every hour for every account (services/ledgerChainAudit.js)
backgroundLeader.whenLeader(() => startLedgerChainAudit(pool));
// XENO Compute: settle running machines' hours and reserve the next, on the leader only (workers/computeMeter.js)
backgroundLeader.whenLeader(() => startComputeMeter(pool));
// Invitation mail is CLAIMED durably before it is dispatched, so a crash between the
// commit and the send cannot lose an invitation — which the previous inline send could.
// Leader-elected because two replicas draining one queue would double-send: the claim
// makes a lost ACK safe, not a second dispatcher.
backgroundLeader.whenLeader(() => startWorkspaceInviteDeliveryWorker(pool));
// Development can embed these loops for convenience. Production runs them in
// the explicit chat-workers service so an API restart cannot silently own or
// erase correctness-critical worker health.
if (process.env.NODE_ENV !== 'production' || process.env.CHAT_EMBEDDED_WORKERS === 'true') {
  startScheduledTasksWorker(pool);
  startLibraryIngestionWorker(pool);
  startMediaGenerationWorker(pool);
  startCreatorMediaWorker(pool, createCreatorWorkerHooks());
  startClipMediaWorker(pool);
  startCinemaPipelineWorker(pool);
}
} else {
  console.log('[Local preview] Background processing, notifications and file cleanup are disabled');
}

// Start main server
server.listen(PORT, process.env.BACKEND_HOST, () => {
  console.log(`🚀 XenoStudio Main Server running on port ${PORT}`);
  console.log(`🔌 WebSocket server available at ws://localhost:${PORT}`);
  console.log(`📁 File uploads available at: http://localhost:${PORT}/uploads/`);
  console.log(`💾 Persistent File System API available at: http://localhost:${PORT}/api/filesystem/*`);
  console.log(`🐳 Container Provisioning API available at: http://localhost:${PORT}/api/containers/*`);
  console.log(`🔄 File Conversion API available at: http://localhost:${PORT}/api/conversion/*`);
  console.log(`🎨 FAL.ai proxy available at: http://localhost:${PORT}/api/fal/*`);
  console.log(`🎯 SAM 2 segmentation available via FAL.ai integration`);
  console.log(`📊 Real-time file synchronization enabled`);
  console.log(`\n✅ Server ready! Use Ctrl+C to stop.`);
  // a research run that was in Box when the process stopped cannot be resumed: fail it, then pick up the queue
  recoverResearchRuns(researchPool).catch((e) => console.error('[research] recover', e.message));
}); 

export default app;
