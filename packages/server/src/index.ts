import express from 'express';
import cors from 'cors';
import session from 'express-session';
import passport from 'passport';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { runMigrations } from './db/migrate.js';
import { configureGoogleAuth } from './auth/google.js';
import authRoutes from './routes/auth.js';
import listRoutes from './routes/lists.js';
import itemRoutes from './routes/items.js';
import sharingRoutes from './routes/sharing.js';
import templateRoutes from './routes/templates.js';
import mcpRoutes from './routes/mcp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-secret-change-in-production';
const NODE_ENV = process.env.NODE_ENV || 'development';

// Run database migrations on startup
try {
  runMigrations();
} catch (error) {
  console.error('Failed to run migrations:', error);
  process.exit(1);
}

// Configure session
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: NODE_ENV === 'production', // HTTPS only in production
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// Configure CORS
app.use(cors({
  origin: NODE_ENV === 'production' ? false : 'http://localhost:5173', // Vite dev server
  credentials: true,
}));

app.use(express.json());

// Initialize Passport
configureGoogleAuth();
app.use(passport.initialize());
app.use(passport.session());

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/lists', listRoutes);
app.use('/api/lists', sharingRoutes); // Sharing routes for /lists/:id/share
app.use('/api', itemRoutes); // Item routes include both /lists/:id/items and /items/:id paths
app.use('/api/templates', templateRoutes);
app.use('/api', templateRoutes); // Template item routes for /template-items/:id
app.use('/mcp', mcpRoutes); // MCP endpoint for ChatGPT and other MCP clients

// In production, serve the built web app
if (NODE_ENV === 'production') {
  const webDistPath = path.join(__dirname, '../../web/dist');
  app.use(express.static(webDistPath));
  
  // SPA fallback - serve index.html for all non-API routes
  app.get('*', (_req, res) => {
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
}

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📦 Environment: ${NODE_ENV}`);
});

export default app;
