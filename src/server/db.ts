import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { MongoClient, Db } from 'mongodb';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mail_sender_db.json');

// Interface structures
export interface User {
  id: string;
  email: string;
  passwordHash: string;
}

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
  scheduledFor?: string; // ISO String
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

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

interface DatabaseSchema {
  users: User[];
  campaigns: Campaign[];
  templates: EmailTemplate[];
  sandboxEmails: SandboxEmail[];
  smtpSettings?: SmtpSettings;
  mongodbUri?: string;
}

class LocalDB {
  private data: DatabaseSchema = {
    users: [],
    campaigns: [],
    templates: [],
    sandboxEmails: [],
  };

  private mongoClient: MongoClient | null = null;
  private mongoDb: Db | null = null;
  private mongoUri: string | null = null;
  private isMongoConnected = false;
  private mongoError: string | null = null;

  constructor() {
    this.init();
  }

  private init() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(raw);
      } catch (err) {
        console.error('Error reading DB_FILE. Initializing empty DB.', err);
        this.write();
      }
    } else {
      // Seed default admin user
      const adminPasswordHash = bcrypt.hashSync('admin123', 10);
      this.data.users = [
        {
          id: 'admin-id',
          email: 'admin@mailsender.local',
          passwordHash: adminPasswordHash,
        },
      ];

      // Seed a few sample items to populate the dashboard instantly!
      this.data.campaigns = [
        {
          id: 'camp-sample',
          subject: 'Welcome to our Cloud Newsletter! 🚀',
          body: '<h2>Hello There!</h2><p>This is a beautiful HTML campaign dispatched to announce our system rollout. Take control of your email deliveries.</p>',
          recipients: [
            { email: 'user1@example.com', status: 'success', sentAt: new Date(Date.now() - 3600000 * 2).toISOString() },
            { email: 'user2@example.com', status: 'success', sentAt: new Date(Date.now() - 3600000 * 2).toISOString() },
            { email: 'erroneous-email@invalid', status: 'failed', error: 'Invalid email address syntax', sentAt: new Date(Date.now() - 3650000 * 2).toISOString() }
          ],
          totalRecipients: 3,
          successfulDeliveries: 2,
          failedDeliveries: 1,
          status: 'completed',
          timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        }
      ];

      this.data.templates = [
        {
          id: 'temp-welcome',
          name: 'Welcome Onboarding',
          subject: 'Welcome aboard, {{name}}! 🌟',
          body: '<h1>Welcome aboard!</h1><p>We are absolutely thrilled to have you join our newsletter list.</p><p>Best regards,<br/>The Marketing Team</p>',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'temp-promo',
          name: 'Product Update Survey',
          subject: 'Help us improve our app!',
          body: '<h2>Your opinion counts</h2><p>Hi there,</p><p>We would love to get your thoughts on your latest bulk email campaign run.</p>',
          createdAt: new Date().toISOString(),
        }
      ];

      this.write();
    }

    const activeUri = this.data.mongodbUri || process.env.MONGODB_URI;
    if (activeUri) {
      this.connectToMongo(activeUri).catch((err) => {
        console.error('BG MongoDB connect handshake went wrong:', err);
      });
    }
  }

  private write() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error writing DB_FILE.', err);
    }
  }

  // Auth Operations
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserByEmail(email: string): User | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  public addUser(user: User) {
    this.data.users.push(user);
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('users').updateOne(
        { id: user.id },
        { $set: { id: user.id, email: user.email, passwordHash: user.passwordHash } },
        { upsert: true }
      );
    });
  }

  // Campaign Operations
  public getCampaigns(): Campaign[] {
    return this.data.campaigns;
  }

  public getCampaignById(id: string): Campaign | undefined {
    return this.data.campaigns.find((c) => c.id === id);
  }

  public addCampaign(campaign: Campaign) {
    this.data.campaigns.push(campaign);
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('campaigns').updateOne(
        { id: campaign.id },
        { $set: campaign },
        { upsert: true }
      );
    });
  }

  public updateCampaign(id: string, updates: Partial<Campaign>) {
    const idx = this.data.campaigns.findIndex((c) => c.id === id);
    if (idx !== -1) {
      this.data.campaigns[idx] = { ...this.data.campaigns[idx], ...updates };
      this.write();
      this.executeMongo(async (mdb) => {
        await mdb.collection('campaigns').updateOne({ id }, { $set: updates });
      });
    }
  }

  // Template Operations
  public getTemplates(): EmailTemplate[] {
    return this.data.templates;
  }

  public getTemplateById(id: string): EmailTemplate | undefined {
    return this.data.templates.find((t) => t.id === id);
  }

  public addTemplate(template: EmailTemplate) {
    this.data.templates.push(template);
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('templates').updateOne(
        { id: template.id },
        { $set: template },
        { upsert: true }
      );
    });
  }

  public updateTemplate(id: string, updates: Partial<EmailTemplate>) {
    const idx = this.data.templates.findIndex((t) => t.id === id);
    if (idx !== -1) {
      this.data.templates[idx] = { ...this.data.templates[idx], ...updates };
      this.write();
      this.executeMongo(async (mdb) => {
        await mdb.collection('templates').updateOne({ id }, { $set: updates });
      });
    }
  }

  public deleteTemplate(id: string) {
    this.data.templates = this.data.templates.filter((t) => t.id !== id);
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('templates').deleteOne({ id });
    });
  }

  // Sandbox Email intercepts (for local preview testing!)
  public getSandboxEmails(): SandboxEmail[] {
    return this.data.sandboxEmails;
  }

  public addSandboxEmail(email: SandboxEmail) {
    this.data.sandboxEmails.unshift(email); // Keep newest on top
    if (this.data.sandboxEmails.length > 200) {
      this.data.sandboxEmails.pop(); // Caps sandbox emails log
    }
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('sandboxEmails').updateOne(
        { id: email.id },
        { $set: email },
        { upsert: true }
      );
    });
  }

  public clearSandbox() {
    this.data.sandboxEmails = [];
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('sandboxEmails').deleteMany({});
    });
  }

  // SMTP Configuration Customizers
  public getSmtpSettings(): SmtpSettings | undefined {
    return this.data.smtpSettings;
  }

  public updateSmtpSettings(settings: SmtpSettings) {
    this.data.smtpSettings = settings;
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('settings').updateOne(
        { key: 'smtpSettings' },
        { $set: { value: settings } },
        { upsert: true }
      );
    });
  }

  public clearSmtpSettings() {
    delete this.data.smtpSettings;
    this.write();
    this.executeMongo(async (mdb) => {
      await mdb.collection('settings').deleteOne({ key: 'smtpSettings' });
    });
  }

  // MongoDB Dynamic Setup & Operations
  public async connectToMongo(uri: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('Initiating connection to MongoDB Cluster...');
      const client = new MongoClient(uri, {
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000,
      });
      await client.connect();

      const dbName = uri.split('/').pop()?.split('?')[0] || 'bulkmail';
      const mDb = client.db(dbName);
      await mDb.command({ ping: 1 });

      this.mongoClient = client;
      this.mongoDb = mDb;
      this.mongoUri = uri;
      this.isMongoConnected = true;
      this.mongoError = null;

      console.log('MongoDB connection verified! Live custom database is now connected.');
      await this.syncFromMongo();
      return { success: true };
    } catch (err: any) {
      console.error('MongoDB connection failed:', err);
      this.isMongoConnected = false;
      this.mongoClient = null;
      this.mongoDb = null;

      let errMsg = err.message || 'Connection handshake failed.';
      // Check if it is a TLS handshake/security block error from Atlas
      if (
        errMsg.includes('tlsv1 alert internal error') ||
        errMsg.includes('SSL routines') ||
        errMsg.includes('SSL alert number 80') ||
        errMsg.includes('ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR')
      ) {
        errMsg = "MongoDB Atlas IP Whitelist Block. Your Atlas cluster rejected the connection because this app's dynamically allocated cloud server IP is not whitelisted. To fix this: Log in to your MongoDB Atlas dashboard, navigate to 'Network Access' under Security (left sidebar), click 'Add IP Address', and add '0.0.0.0/0' (Allow access from anywhere).";
      }

      this.mongoError = errMsg;
      return { success: false, error: errMsg };
    }
  }

  private async syncFromMongo() {
    if (!this.mongoDb) return;
    try {
      // 1. Synchronize Users
      const usersColl = this.mongoDb.collection<User>('users');
      const mongoUsers = await usersColl.find({}).toArray();
      if (mongoUsers.length === 0) {
        console.log('Seeding MongoDB users collection from local database...');
        const cleanedUsers = this.data.users.map(({ id, email, passwordHash }) => ({ id, email, passwordHash }));
        if (cleanedUsers.length > 0) {
          await usersColl.insertMany(cleanedUsers as any[]);
        }
      } else {
        this.data.users = mongoUsers.map(u => ({ id: u.id, email: u.email, passwordHash: u.passwordHash }));
      }

      // 2. Synchronize Campaigns
      const campaignsColl = this.mongoDb.collection<Campaign>('campaigns');
      const mongoCampaigns = await campaignsColl.find({}).toArray();
      if (mongoCampaigns.length === 0) {
        console.log('Seeding MongoDB campaigns collection...');
        const cleanedCampaigns = this.data.campaigns.map(c => {
          const { _id, ...rest } = c as any;
          return rest;
        });
        if (cleanedCampaigns.length > 0) {
          await campaignsColl.insertMany(cleanedCampaigns as any[]);
        }
      } else {
        this.data.campaigns = mongoCampaigns.map(c => {
          const { _id, ...rest } = c as any;
          return rest as Campaign;
        });
      }

      // 3. Synchronize Templates
      const templatesColl = this.mongoDb.collection<EmailTemplate>('templates');
      const mongoTemplates = await templatesColl.find({}).toArray();
      if (mongoTemplates.length === 0) {
        console.log('Seeding MongoDB templates collection...');
        const cleanedTemplates = this.data.templates.map(t => {
          const { _id, ...rest } = t as any;
          return rest;
        });
        if (cleanedTemplates.length > 0) {
          await templatesColl.insertMany(cleanedTemplates as any[]);
        }
      } else {
        this.data.templates = mongoTemplates.map(t => {
          const { _id, ...rest } = t as any;
          return rest as EmailTemplate;
        });
      }

      // 4. Synchronize SandboxEmails
      const sandboxColl = this.mongoDb.collection<SandboxEmail>('sandboxEmails');
      const mongoSandbox = await sandboxColl.find({}).sort({ sentAt: -1 }).limit(200).toArray();
      if (mongoSandbox.length === 0) {
        console.log('Seeding MongoDB sandbox emails collection...');
        const cleanedSandbox = this.data.sandboxEmails.map(s => {
          const { _id, ...rest } = s as any;
          return rest;
        });
        if (cleanedSandbox.length > 0) {
          await sandboxColl.insertMany(cleanedSandbox as any[]);
        }
      } else {
        this.data.sandboxEmails = mongoSandbox.map(s => {
          const { _id, ...rest } = s as any;
          return rest as SandboxEmail;
        });
      }

      // 5. Synchronize SMTP metadata
      const settingsColl = this.mongoDb.collection('settings');
      const smtpDoc = await settingsColl.findOne({ key: 'smtpSettings' });
      if (smtpDoc) {
        this.data.smtpSettings = smtpDoc.value as SmtpSettings;
      } else if (this.data.smtpSettings) {
        console.log('Seeding MongoDB settings collection with SMTP settings...');
        await settingsColl.updateOne(
          { key: 'smtpSettings' },
          { $set: { value: this.data.smtpSettings } },
          { upsert: true }
        );
      }

      console.log('MongoDB synchronization complete!');
      this.write();
    } catch (err) {
      console.error('Error in syncFromMongo:', err);
    }
  }

  private async executeMongo(op: (db: Db) => Promise<any>): Promise<void> {
    if (this.isMongoConnected && this.mongoDb) {
      try {
        await op(this.mongoDb);
      } catch (err) {
        console.error('Background MongoDB operation failed:', err);
      }
    }
  }

  public getMongodbUri(): string | undefined {
    return this.data.mongodbUri || process.env.MONGODB_URI;
  }

  public async saveMongodbUri(uri: string): Promise<{ success: boolean; error?: string }> {
    this.data.mongodbUri = uri;
    this.write();
    return await this.connectToMongo(uri);
  }

  public async clearMongodbUri(): Promise<void> {
    if (this.mongoClient) {
      try {
        await this.mongoClient.close();
      } catch {}
    }
    this.mongoClient = null;
    this.mongoDb = null;
    this.mongoUri = null;
    this.isMongoConnected = false;
    this.mongoError = null;
    delete this.data.mongodbUri;
    this.write();
  }

  public getMongoStatus() {
    return {
      isConnected: this.isMongoConnected,
      uri: this.getMongodbUri(),
      error: this.mongoError,
    };
  }
}

export const db = new LocalDB();
