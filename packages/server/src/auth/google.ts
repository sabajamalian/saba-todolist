import passport from 'passport';
import { Strategy as GoogleStrategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

const OAUTH_CLIENT_ID = process.env.OAUTH_CLIENT_ID!;
const OAUTH_CLIENT_SECRET = process.env.OAUTH_CLIENT_SECRET!;
const OAUTH_REDIRECT_URI = process.env.OAUTH_REDIRECT_URI || 'http://localhost:3000/api/auth/google/callback';

export function configureGoogleAuth() {
  if (!OAUTH_CLIENT_ID || !OAUTH_CLIENT_SECRET) {
    console.warn('⚠️  OAUTH_CLIENT_ID and OAUTH_CLIENT_SECRET not set. Google OAuth is disabled.');
    console.warn('⚠️  Set these environment variables to enable authentication.');
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: OAUTH_CLIENT_ID,
        clientSecret: OAUTH_CLIENT_SECRET,
        callbackURL: OAUTH_REDIRECT_URI,
      },
      async (accessToken: string, refreshToken: string, profile: Profile, done: VerifyCallback) => {
        try {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error('No email found in Google profile'));
          }

          // Upsert user
          let [user] = await db.select().from(users).where(eq(users.email, email));
          
          if (!user) {
            const newUser = {
              id: uuidv4(),
              email,
              name: profile.displayName || email,
              avatarUrl: profile.photos?.[0]?.value || null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            await db.insert(users).values(newUser);
            user = newUser;
          } else {
            // Update user info on login
            const updatedUser = {
              name: profile.displayName || user.name,
              avatarUrl: profile.photos?.[0]?.value || user.avatarUrl,
              updatedAt: new Date(),
            };
            await db.update(users)
              .set(updatedUser)
              .where(eq(users.id, user.id));
            user = { ...user, ...updatedUser };
          }

          done(null, user);
        } catch (error) {
          done(error as Error);
        }
      }
    )
  );

  // Serialize user to session
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: string, done) => {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      done(null, user || null);
    } catch (error) {
      done(error);
    }
  });
}
