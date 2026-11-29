import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { ObjectId } from "mongodb";

import { mongoClientPromise } from "@/lib/mongodb.server";
import { getCollections } from "@/lib/collections";
import { DB_NAME, G_CLIENT_ID, G_CLIENT_SECRET } from "@/lib/constants";

const getAuthDb = async () => {
  const client = await mongoClientPromise;
  return client.db(DB_NAME);
};

export const auth = betterAuth({
  baseURL: {
    allowedHosts: [
      "localhost:3000",
      "second-cerebro.vercel.app",
      "*.vercel.app", // covers all preview deployments
    ],
    protocol: process.env.NODE_ENV === "development" ? "http" : "https",
  },
  secret: process.env.BETTER_AUTH_SECRET,
  // Lazy database adapter so importing auth.ts does not await MongoDB at module load time
  database: mongodbAdapter(await getAuthDb(), {
    //TODO: debugLogs:false,
    //TODO: transaction:true -> Whether to execute multiple operations in a transaction.
    // Recommendation: keeping this false unless converted MongoDB deployment into a Replica Set. Standard standalone MongoDB instances do not support multi-document transactions and will throw an error if this is enabled.
  }),

  //TODO: Use a dedicated secret in production
  // secret: process.env.BETTER_AUTH_SECRET,

  // debug mode on when in development
  debug: process.env.NODE_ENV === "development",

  // defining one change to default field and adding additional field
  user: {
    modelName: "users",
    fields: {
      name: "name",
    },
    additionalFields: {
      username: {
        type: "string",
        required: true,
        input: true,
      },
      dateOfBirth: {
        type: "date",
        required: false,
      },
      gender: {
        type: "string",
        required: false,
      },
      preferences: {
        type: "string", // Store as a JSON string or object depending on DB setup
        required: false,
      },
    },
    deleteUser: {
      enabled: true,
      // Requires the user to provide a password for the delete call
      requirePassword: true,
      // Delete notes belonging to the user before removing the account
      beforeDelete: async (user) => {
        if (!ObjectId.isValid(user.id)) {
          throw new Error(`Invalid user ID format: ${user.id}`);
        }

        const { notes } = await getCollections();
        try {
          await notes.deleteMany({
            userId: new ObjectId(user.id),
          });

          console.log(`Successfully deleted notes for user: ${user.id}`);
        } catch (e) {
          console.error("Failed to delete user notes: ", e);
          // Throwing an error to prevent the user deletion flow
          throw new Error("Could not clean up user data. Deletion aborted");
        }
      },
    },
  },

  // normal email pass auth flow
  emailAndPassword: {
    enabled: true,
    //TODO: requireEmailVerification: true, REQUIRES BETTER AUTH EMAIL VERIFICATION SERVICE I THINK
  },

  session: {
    // How long the session lasts if the user is COMPLETELY inactive
    expiresIn: 60 * 60 * 24 * 30, // 30 Days (for my needs)

    // How often to "reset" the expiration timer in the DB
    // If user starts the app today, their 30-day clock starts over.
    updateAge: 60 * 60 * 24, // 1 Day

    // How long before a "Fresh" check is required for sensitive actions
    // (e.g., deleting a workspace or exporting all notes)
    freshAge: 60 * 60, // 1 Hour
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // Caching session in memory/cookie for 5 mins
    },
  },

  // one click social auth provider (using google as of now)
  socialProviders: {
    google: {
      enabled: true,
      clientId: G_CLIENT_ID,
      clientSecret: G_CLIENT_SECRET,
      scope: ["openid", "profile", "email"],
      accessType: "offline",
      prompt: "consent",

      mapProfileToUser: (profile) => {
        // Takes the local part, lower-case it, strip everything that isn’t alphanumeric
        const base = profile.email
          .split("@")[0]
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
          .slice(0, 20); // keeps the readable part short

        // Appends a 5-digit zero-padded random suffix (100 000 possibilities)
        const suffix = Math.floor(Math.random() * 100_000)
          .toString()
          .padStart(5, "0");

        return {
          name: profile.name,
          username: `${base}_${suffix}`,
        };
      },
    },
  },

  // this makes Set-Cookie work in Server Actions & server flows
  plugins: [nextCookies()],

  // strict origin issues in development env
  advanced: {
    disableOriginCheck: process.env.NODE_ENV !== "production",
    disableCSRFCheck: process.env.NODE_ENV !== "production",
    defaultCookieAttributes: {
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      path: "/",
    },
    // secure cookie in production but send in local env
    useSecureCookies: process.env.NODE_ENV === "production",
  },

  // strict origins
  trustedOrigins: [
    "http://localhost:3000",
    "https://second-cerebro.vercel.app",
    "https://*.vercel.app",
    "https://second-cerebro-git-bugfix-aichat-mrro13ot.vercel.app/"
  ],
});