import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';
import { db, Campaign, EmailTemplate, RecipientStatus } from './src/server/db.js';
import { sendBulkMailCampaign, processScheduledCampaigns, validateEmailString } from './src/server/mailEngine.js';

dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bulk-sender-secret-1082';

app.use(express.json({ limit: '20mb' }));

// ----------------------------------------------------
// Middleware: Logging
// ----------------------------------------------------
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// ----------------------------------------------------
// Middleware: Custom Rate Limiting
// ----------------------------------------------------
const ipRequestHistory = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 120;

function rateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = (req.headers['x-forwarding-for'] as string) || req.ip || 'unknown';
  const now = Date.now();
  const tracking = ipRequestHistory.get(ip);

  if (!tracking || now > tracking.resetTime) {
    ipRequestHistory.set(ip, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW_MS,
    });
    return next();
  }

  tracking.count++;
  if (tracking.count > MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      error: 'Too many requests. Please slow down and try again later.',
    });
  }

  next();
}

app.use(rateLimiter);

// ----------------------------------------------------
// Middleware: JWT Security Protection
// ----------------------------------------------------
export interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string };
}

function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required. Please authenticate.' });
  }

  jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired session token.' });
    }
    req.user = decoded as { id: string; email: string };
    next();
  });
}

// ----------------------------------------------------
// Authentication API Endpoints
// ----------------------------------------------------
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.getUserByEmail(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email address or password hash mismatch.' });
  }

  const matches = bcrypt.compareSync(password, user.passwordHash);
  if (!matches) {
    return res.status(401).json({ error: 'Invalid email address or password hash mismatch.' });
  }

  // Create JWT Session Token
  const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: '72h',
  });

  return res.json({
    message: 'Authorized successfully',
    token,
    user: {
      id: user.id,
      email: user.email,
    },
  });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required to register.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  
  // Basic validation
  if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long for security.' });
  }

  const existingUser = db.getUserByEmail(cleanEmail);
  if (existingUser) {
    return res.status(400).json({ error: 'A user with this email address already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const newUser = {
    id: `user-${Math.random().toString(36).substring(2, 9)}`,
    email: cleanEmail,
    passwordHash,
  };

  db.addUser(newUser);

  return res.status(201).json({
    message: 'Account created successfully! You can now log in using your credentials.',
    email: newUser.email,
  });
});

app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.user });
});

// ----------------------------------------------------
// Email Campaigns REST API
// ----------------------------------------------------

// Get campaigns list & stats with pagination, keyword search & filter status
app.get('/api/mail/history', authenticateToken, (req: Request, res: Response) => {
  const q = (req.query.q as string || '').toLowerCase();
  const statusFilter = req.query.status as string || '';
  const page = parseInt(req.query.page as string || '1');
  const limit = parseInt(req.query.limit as string || '8');

  let campaigns = db.getCampaigns();

  // Search filter
  if (q) {
    campaigns = campaigns.filter(
      (c) =>
        c.subject.toLowerCase().includes(q) ||
        c.body.toLowerCase().includes(q) ||
        c.recipients.some((r) => r.email.toLowerCase().includes(q))
    );
  }

  // Status Filter
  if (statusFilter) {
    campaigns = campaigns.filter((c) => c.status === statusFilter);
  }

  // Sort by date newest first
  campaigns.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Pagination bounds
  const total = campaigns.length;
  const startIndex = (page - 1) * limit;
  const paginated = campaigns.slice(startIndex, startIndex + limit);

  return res.json({
    campaigns: paginated,
    metadata: {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
  });
});

// Get campaign by id (crucial for polling current sending percentage!)
app.get('/api/mail/campaign/:id', authenticateToken, (req: Request, res: Response) => {
  const campaign = db.getCampaignById(req.params.id);
  if (!campaign) {
    return res.status(404).json({ error: 'Campaign record not found' });
  }
  return res.json(campaign);
});

// High Performance Analytics Dashboard
app.get('/api/mail/analytics', authenticateToken, (req: Request, res: Response) => {
  const campaigns = db.getCampaigns();

  let totalEmailsSent = 0;
  let successfulDeliveries = 0;
  let failedDeliveries = 0;

  campaigns.forEach((c) => {
    // Collect sending stats
    if (c.status !== 'scheduled') {
      totalEmailsSent += c.totalRecipients;
      successfulDeliveries += c.successfulDeliveries;
      failedDeliveries += c.failedDeliveries;
    }
  });

  // Daily sending statistics (last 7 days timeline)
  const last7Days: { [key: string]: { date: string; sent: number; success: number; failed: number } } = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayKey = d.toISOString().split('T')[0];
    last7Days[dayKey] = {
      date: d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }),
      sent: 0,
      success: 0,
      failed: 0,
    };
  }

  campaigns.forEach((c) => {
    if (c.status !== 'scheduled') {
      const campDate = c.timestamp.split('T')[0];
      if (last7Days[campDate]) {
        last7Days[campDate].sent += c.totalRecipients;
        last7Days[campDate].success += c.successfulDeliveries;
        last7Days[campDate].failed += c.failedDeliveries;
      }
    }
  });

  const timeline = Object.values(last7Days);

  return res.json({
    stats: {
      totalCampaigns: campaigns.length,
      totalSent: totalEmailsSent,
      successfulDeliveries,
      failedDeliveries,
      successPercentage: totalEmailsSent > 0 ? Math.round((successfulDeliveries / totalEmailsSent) * 100) : 100,
    },
    timeline,
  });
});

// Create and trigger an email dispatch
app.post('/api/mail/send', authenticateToken, (req: Request, res: Response) => {
  const { subject, body, recipients, scheduledFor, templateId } = req.body;

  if (!subject || !body) {
    return res.status(400).json({ error: 'Subject and email body contents are required' });
  }

  if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: 'Recipients array must contain at least 1 valid email' });
  }

  const uniqueRecipients = Array.from(new Set(recipients.map((r: string) => r.trim().toLowerCase())))
    .filter((e) => e.length > 0);

  if (uniqueRecipients.length === 0) {
    return res.status(400).json({ error: 'No valid non-empty recipient emails provided.' });
  }

  const recipientStatuses: RecipientStatus[] = uniqueRecipients.map((email) => ({
    email,
    status: 'pending',
  }));

  const isSchedule = !!scheduledFor;

  const newCampaign: Campaign = {
    id: `camp-${Math.random().toString(36).substring(2, 9)}`,
    subject,
    body,
    recipients: recipientStatuses,
    totalRecipients: recipientStatuses.length,
    successfulDeliveries: 0,
    failedDeliveries: 0,
    status: isSchedule ? 'scheduled' : 'pending',
    timestamp: new Date().toISOString(),
    scheduledFor: isSchedule ? new Date(scheduledFor).toISOString() : undefined,
    templateId,
  };

  db.addCampaign(newCampaign);

  // Trigger campaign thread in background if it is not a scheduled run
  if (!isSchedule) {
    sendBulkMailCampaign(newCampaign.id);
  }

  return res.status(201).json({
    message: isSchedule ? 'Campaign scheduled successfully' : 'Campaign initialised and dispatch started',
    campaignId: newCampaign.id,
    scheduled: isSchedule,
  });
});

// Retry failing emails in an existing campaign
app.post('/api/mail/retry', authenticateToken, (req: Request, res: Response) => {
  const { campaignId } = req.body;

  if (!campaignId) {
    return res.status(400).json({ error: 'Campaign ID is required' });
  }

  const campaign = db.getCampaignById(campaignId);
  if (!campaign) {
    return res.status(404).json({ error: 'Campaign not found' });
  }

  if (campaign.status === 'sending') {
    return res.status(400).json({ error: 'This campaign is currently compiling dispatch pipelines' });
  }

  // Set failed recipient records back to pending
  let retryingCount = 0;
  const updatedRecipients = campaign.recipients.map((r) => {
    if (r.status === 'failed') {
      retryingCount++;
      return { ...r, status: 'pending' as const, error: undefined };
    }
    return r;
  });

  if (retryingCount === 0) {
    return res.status(400).json({ error: 'No failed recipient entries detected to retry in this batch' });
  }

  db.updateCampaign(campaignId, {
    recipients: updatedRecipients,
    status: 'pending',
    failedDeliveries: campaign.failedDeliveries - retryingCount,
  });

  // Dispatch campaign background task
  sendBulkMailCampaign(campaignId);

  return res.json({
    message: `Resuming dispatch for ${retryingCount} outstanding failed deliveries.`,
    campaignId,
  });
});

// Cancel or delete a pending/scheduled campaign
app.delete('/api/mail/campaign/:id', authenticateToken, (req: Request, res: Response) => {
  const campaign = db.getCampaignById(req.params.id);
  if (!campaign) {
    return res.status(404).json({ error: 'Campaign not found' });
  }

  if (campaign.status === 'sending') {
    // Interrupt sending state
    db.updateCampaign(req.params.id, { status: 'failed' });
    return res.json({ message: 'Dispatch interrupted and campaign aborted' });
  }

  // Remove campaign from dataset of logs
  db.updateCampaign(req.params.id, { status: 'failed' }); // Soft cancels
  return res.json({ message: 'Campaign cancelled' });
});

// ----------------------------------------------------
// Templates Management CRUD API
// ----------------------------------------------------
app.get('/api/mail/templates', authenticateToken, (req: Request, res: Response) => {
  return res.json(db.getTemplates());
});

app.post('/api/mail/templates', authenticateToken, (req: Request, res: Response) => {
  const { name, subject, body } = req.body;

  if (!name || !subject || !body) {
    return res.status(400).json({ error: 'Template name, subject, and body content are required' });
  }

  const newTemplate: EmailTemplate = {
    id: `temp-${Math.random().toString(36).substring(2, 9)}`,
    name,
    subject,
    body,
    createdAt: new Date().toISOString(),
  };

  db.addTemplate(newTemplate);
  return res.status(201).json(newTemplate);
});

app.put('/api/mail/templates/:id', authenticateToken, (req: Request, res: Response) => {
  const { name, subject, body } = req.body;
  const template = db.getTemplateById(req.params.id);

  if (!template) {
    return res.status(404).json({ error: 'Template not found' });
  }

  db.updateTemplate(req.params.id, { name, subject, body });
  return res.json({ message: 'Template modified status ok' });
});

app.delete('/api/mail/templates/:id', authenticateToken, (req: Request, res: Response) => {
  const template = db.getTemplateById(req.params.id);
  if (!template) {
    return res.status(404).json({ error: 'Template not found' });
  }

  db.deleteTemplate(req.params.id);
  return res.json({ message: 'Template deleted index ok' });
});

// ----------------------------------------------------
// SMTP Provider Custom Configuration API
// ----------------------------------------------------
app.get('/api/settings/smtp', authenticateToken, (req: Request, res: Response) => {
  const settings = db.getSmtpSettings();
  if (!settings) {
    return res.json({
      host: process.env.SMTP_HOST || '',
      port: parseInt(process.env.SMTP_PORT || '587'),
      user: process.env.SMTP_USER || '',
      from: process.env.SMTP_FROM || 'no-reply@mailsender.local',
      hasPass: !!process.env.SMTP_PASS,
      isUsingEnv: true
    });
  }
  return res.json({
    host: settings.host,
    port: settings.port,
    user: settings.user,
    from: settings.from,
    hasPass: !!settings.pass,
    isUsingEnv: false
  });
});

app.post('/api/settings/smtp', authenticateToken, (req: Request, res: Response) => {
  const { host, port, user, pass, from } = req.body;

  if (!host || !port || !user || !from) {
    return res.status(400).json({ error: 'Host, Port, User, and Sender From address are required' });
  }

  const existing = db.getSmtpSettings();
  let finalPass = pass;
  if ((!pass || pass === '••••••••' || pass === '********') && existing?.pass) {
    finalPass = existing.pass;
  } else if ((!pass || pass === '••••••••' || pass === '********') && !existing?.pass && process.env.SMTP_PASS) {
    finalPass = process.env.SMTP_PASS;
  }

  db.updateSmtpSettings({
    host: String(host).trim(),
    port: parseInt(String(port)) || 587,
    user: String(user).trim(),
    pass: finalPass || '',
    from: String(from).trim(),
  });

  return res.json({ message: 'SMTP credentials stored securely!' });
});

app.post('/api/settings/smtp/test', authenticateToken, async (req: Request, res: Response) => {
  const { host, port, user, pass } = req.body;

  if (!host || !port || !user) {
    return res.status(400).json({ error: 'SMTP Host, Port, and User are required to initiate testing.' });
  }

  const existing = db.getSmtpSettings();
  let finalPass = pass;
  if ((!pass || pass === '••••••••' || pass === '********') && existing?.pass) {
    finalPass = existing.pass;
  } else if ((!pass || pass === '••••••••' || pass === '********') && process.env.SMTP_PASS) {
    finalPass = process.env.SMTP_PASS;
  }

  try {
    const tester = nodemailer.createTransport({
      host: String(host).trim(),
      port: parseInt(String(port)) || 587,
      secure: parseInt(String(port)) === 465,
      auth: {
        user: String(user).trim(),
        pass: finalPass || '',
      },
      connectionTimeout: 5000,
    });

    await tester.verify();
    return res.json({ success: true, message: 'SMTP Handshake verified successfully! Connection established.' });
  } catch (err: any) {
    console.error('SMTP test handshake failure:', err);
    return res.status(400).json({
      success: false,
      error: err.message || 'SMTP connection failed. Verify address, port, and security credentials.'
    });
  }
});

app.post('/api/settings/smtp/reset', authenticateToken, (req: Request, res: Response) => {
  db.clearSmtpSettings();
  return res.json({ message: 'Dynamic settings cleared. Reverted to Default Env variables / Sandbox mode.' });
});

// ----------------------------------------------------
// MongoDB Custom Configuration API
// ----------------------------------------------------
app.get('/api/settings/mongodb', authenticateToken, async (req: Request, res: Response) => {
  let status = db.getMongoStatus();
  if (!status.isConnected && status.uri) {
    // Attempt to automatically connect if the user previously added IP whitelist or updated credentials
    try {
      await db.connectToMongo(status.uri);
      status = db.getMongoStatus();
    } catch (e) {}
  }
  // Safe regex to mask credentials in connection URI
  let maskedUri = '';
  if (status.uri) {
    maskedUri = status.uri.replace(/\/\/([^:]+):([^@]+)@/, '//••••••••:••••••••@');
  }
  return res.json({
    isConnected: status.isConnected,
    uri: maskedUri,
    rawUriExists: !!status.uri,
    error: status.error
  });
});

app.post('/api/settings/mongodb', authenticateToken, async (req: Request, res: Response) => {
  const { uri } = req.body;

  if (!uri) {
    return res.status(400).json({ error: 'MongoDB connection URI is required.' });
  }

  let finalUri = String(uri).trim();
  const status = db.getMongoStatus();
  if ((finalUri === '••••••••' || finalUri.includes('••••••••')) && status.uri) {
    finalUri = status.uri; // keep original if masked was submitted
  }

  const connectResult = await db.saveMongodbUri(finalUri);

  if (connectResult.success) {
    return res.json({ message: 'MongoDB connection established and dynamic data synchronised!' });
  } else {
    return res.status(400).json({ error: connectResult.error || 'Connection failed. Verify cluster address, port, and security credentials.' });
  }
});

app.post('/api/settings/mongodb/test', authenticateToken, async (req: Request, res: Response) => {
  const { uri } = req.body;

  if (!uri) {
    return res.status(400).json({ error: 'MongoDB connection URI is required to test.' });
  }

  let finalUri = String(uri).trim();
  const status = db.getMongoStatus();
  if ((finalUri === '••••••••' || finalUri.includes('••••••••')) && status.uri) {
    finalUri = status.uri;
  }

  try {
    const { MongoClient } = await import('mongodb');
    const tester = new MongoClient(finalUri, {
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
    });
    await tester.connect();
    
    const dbName = finalUri.split('/').pop()?.split('?')[0] || 'bulkmail';
    const mDb = tester.db(dbName);
    await mDb.command({ ping: 1 });
    await tester.close();

    return res.json({ success: true, message: 'MongoDB Cluster pinged successfully! Database connection verified.' });
  } catch (err: any) {
    console.error('MongoDB test connection failed:', err);
    let errMsg = err.message || 'MongoDB connection failed. Check host routing and cluster credentials.';
    if (
      errMsg.includes('tlsv1 alert internal error') ||
      errMsg.includes('SSL routines') ||
      errMsg.includes('SSL alert number 80') ||
      errMsg.includes('ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR')
    ) {
      errMsg = "MongoDB Atlas IP Whitelist Block. Your Atlas cluster rejected the connection because this app's dynamically allocated cloud server IP is not whitelisted. To fix this: Log in to your MongoDB Atlas dashboard, navigate to 'Network Access' under Security (left sidebar), click 'Add IP Address', and add '0.0.0.0/0' (Allow access from anywhere).";
    }
    return res.status(400).json({
      success: false,
      error: errMsg
    });
  }
});

app.post('/api/settings/mongodb/reset', authenticateToken, async (req: Request, res: Response) => {
  await db.clearMongodbUri();
  return res.json({ message: 'Dynamic MongoDB settings cleared. Reverted back to safe local JSON database.' });
});

// ----------------------------------------------------
// Sandbox virtual testing endpoints (Legendary Local Previewer)
// ----------------------------------------------------
app.get('/api/mail/sandbox', authenticateToken, (req: Request, res: Response) => {
  return res.json(db.getSandboxEmails());
});

app.delete('/api/mail/sandbox', authenticateToken, (req: Request, res: Response) => {
  db.clearSandbox();
  return res.json({ message: 'Sandbox inbox cleared successfully' });
});

// ----------------------------------------------------
// CRON: Checking scheduled dispatches
// Runs every 10 seconds asynchronously
// ----------------------------------------------------
setInterval(() => {
  processScheduledCampaigns().catch((err) => {
    console.error('Error during automatic scheduled campaigns cron process', err);
  });
}, 10000);

// ----------------------------------------------------
// Serving Front-End static index or Vite development pipeline
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`=================================================`);
    console.log(`Server started successfully on port ${PORT}`);
    console.log(`App environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Default login: admin@mailsender.local / admin123`);
    console.log(`=================================================`);
  });
}

startServer();
