export interface RecipientStatus {
  email: string;
  status: 'pending' | 'success' | 'failed';
  error?: string;
  sentAt?: string;
}

export interface Campaign {
  id: string;
  subject: string;
  body: string;
  recipients: RecipientStatus[];
  totalRecipients: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  status: 'pending' | 'sending' | 'completed' | 'failed' | 'scheduled';
  timestamp: string;
  scheduledFor?: string;
  templateId?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface SandboxEmail {
  id: string;
  campaignId: string;
  subject: string;
  body: string;
  recipient: string;
  sentAt: string;
  status: 'success' | 'failed';
}

export interface AnalyticsStats {
  totalCampaigns: number;
  totalSent: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  successPercentage: number;
}

export interface TimelineDataPoint {
  date: string;
  sent: number;
  success: number;
  failed: number;
}

export interface AuthState {
  token: string | null;
  user: {
    id: string;
    email: string;
  } | null;
  loading: boolean;
}

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass?: string;
  from: string;
  hasPass?: boolean;
  isUsingEnv?: boolean;
}
