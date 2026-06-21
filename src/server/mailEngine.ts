import nodemailer from 'nodemailer';
import { db, Campaign, RecipientStatus } from './db.js';

// Simple email regex validation
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Global map to hold current sending tasks if we want to cancel or check memory status
const activeSendingJobs = new Set<string>();

/**
 * Validates a single email syntax
 */
export function validateEmailString(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

/**
 * Configure Nodemailer transport.
 * Falls back to local simulated sandbox if SMTP credentials are not configured.
 */
function getTransporter() {
  const dbSettings = db.getSmtpSettings();
  const host = dbSettings?.host || process.env.SMTP_HOST;
  const port = parseInt(String(dbSettings?.port || process.env.SMTP_PORT || '587'));
  const user = dbSettings?.user || process.env.SMTP_USER;
  const pass = dbSettings?.pass || process.env.SMTP_PASS;
  const from = dbSettings?.from || process.env.SMTP_FROM || 'no-reply@mailsender.local';

  if (host && user && pass) {
    return {
      real: true,
      from,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      }),
    };
  }

  return {
    real: false,
    from,
    transporter: null,
  };
}

/**
 * Non-blocking async runner to stream emails in the background with progress updating
 */
export async function sendBulkMailCampaign(campaignId: string) {
  if (activeSendingJobs.has(campaignId)) {
    return;
  }

  activeSendingJobs.add(campaignId);
  const campaign = db.getCampaignById(campaignId);
  if (!campaign) {
    activeSendingJobs.delete(campaignId);
    return;
  }

  // Update status to sending
  db.updateCampaign(campaignId, { status: 'sending' });

  // Get transporter
  const setup = getTransporter();

  // Run async dispatch loop
  const recipients = [...campaign.recipients];
  let successfulDeliveries = campaign.successfulDeliveries;
  let failedDeliveries = campaign.failedDeliveries;

  // Process item by item
  for (let i = 0; i < recipients.length; i++) {
    const r = recipients[i];

    // If it was already completed (e.g. from previous run and this is a retry), skip
    if (r.status === 'success') {
      continue;
    }

    // Step delay to simulate realistic dispatch throughput and avoid network locks
    await new Promise((resolve) => setTimeout(resolve, setup.real ? 150 : 250));

    // double check campaign still exists or status hasn't been force cancelled
    const verifiedCamp = db.getCampaignById(campaignId);
    if (!verifiedCamp || verifiedCamp.status !== 'sending') {
      break;
    }

    if (!validateEmailString(r.email)) {
      r.status = 'failed';
      r.error = 'Invalid email syntax format';
      r.sentAt = new Date().toISOString();
      failedDeliveries++;
    } else {
      if (setup.real && setup.transporter) {
        try {
          await setup.transporter.sendMail({
            from: setup.from,
            to: r.email,
            subject: campaign.subject,
            html: campaign.body,
          });

          r.status = 'success';
          r.sentAt = new Date().toISOString();
          successfulDeliveries++;
        } catch (error: any) {
          r.status = 'failed';
          r.error = error.message || 'SMTP delivery server error';
          r.sentAt = new Date().toISOString();
          failedDeliveries++;
        }
      } else {
        // Simulated sending (local sandbox mode)
        // Introduce small random failure rate to simulate realistic network outages for demonstration
        const mockFailed = r.email.toLowerCase().includes('fail') || Math.random() < 0.05;

        if (mockFailed) {
          r.status = 'failed';
          r.error = r.email.toLowerCase().includes('fail')
            ? 'Blocked by recipient firewall filter'
            : 'Simulated mailbox unreachable exception';
          r.sentAt = new Date().toISOString();
          failedDeliveries++;
        } else {
          r.status = 'success';
          r.sentAt = new Date().toISOString();
          successfulDeliveries++;

          // In local preview, append copy to sandbox inbox
          db.addSandboxEmail({
            id: `box-${Math.random().toString(36).substring(2, 9)}`,
            campaignId: campaignId,
            subject: campaign.subject,
            body: campaign.body,
            recipient: r.email,
            sentAt: r.sentAt,
            status: 'success',
          });
        }
      }
    }

    // Incremental progress database save, so UI can poll live percentage stats cleanly
    db.updateCampaign(campaignId, {
      recipients,
      successfulDeliveries,
      failedDeliveries,
    });
  }

  // Update final overall campaign state
  db.updateCampaign(campaignId, {
    status: 'completed',
  });

  activeSendingJobs.delete(campaignId);
}

/**
 * Processes scheduled campaigns that are ready
 */
export async function processScheduledCampaigns() {
  const campaigns = db.getCampaigns();
  const now = new Date();

  const dueCampaigns = campaigns.filter(
    (c) => c.status === 'scheduled' && c.scheduledFor && new Date(c.scheduledFor) <= now
  );

  for (const campaign of dueCampaigns) {
    // Start background mail sender
    sendBulkMailCampaign(campaign.id);
  }
}
