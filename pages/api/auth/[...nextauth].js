import { readSignupTouch, SIGNUP_TOUCH_COOKIE } from '../../../lib/signupAttribution.mjs';
// pages/api/auth/[...nextauth].js

import axios from 'axios';
import Cookies from 'js-cookie'; // Importing js-cookie to manage cookies
import jwt from 'jsonwebtoken';
import NextAuth from 'next-auth';
import AppleProvider from 'next-auth/providers/apple';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import { recoveryUrl } from '../../../lib/authRecovery';

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:9000';

function generateAppleClientSecret() {
  if (!process.env.APPLE_PRIVATE_KEY) return '';
  const privateKey = process.env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n');
  return jwt.sign({}, privateKey, {
    algorithm: 'ES256',
    expiresIn: '180d',
    audience: 'https://appleid.apple.com',
    issuer: process.env.APPLE_TEAM_ID,
    subject: process.env.APPLE_WEB_SERVICE_ID,
    keyid: process.env.APPLE_KEY_ID,
  });
}

export default function auth(req, res) {
  const signupAttribution = readSignupTouch(req.cookies?.[SIGNUP_TOUCH_COOKIE]);
  return NextAuth(req, res, {
    providers: [
      GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        authorization: {
          params: {
            scope: 'openid email profile',
          },
        },
        profile: async (profile, tokens) => {
          try {
            const response = await axios.post(`${baseUrl}/api/auth/google-auth`, {
              tokenId: tokens.id_token,
              signupAttribution,
            });

            const jwtToken = response.data;

            return {
              id: profile.sub,
              email: profile.email,
              name: profile.name,
              image: profile.picture,
              jwtToken: jwtToken,
            };
          } catch (error) {
            console.error('Error during Google authentication:', error);
            if (error.response?.data?.code === 'AUTH_PROVIDER_MISMATCH') {
              return {
                id: profile.sub,
                email: profile.email,
                authRecoveryProvider: error.response.data.expectedProvider,
              };
            }
            throw new Error('Failed to authenticate with Google.');
          }
        },
      }),
      AppleProvider({
        clientId: process.env.APPLE_WEB_SERVICE_ID,
        clientSecret: generateAppleClientSecret(),
        checks: ['state'],
        profile: async (profile, tokens) => {
          try {
            const response = await axios.post(`${baseUrl}/api/auth/apple-auth`, {
              identityToken: tokens.id_token,
              signupAttribution,
              email: profile.email || null,
              fullName: profile.name
                ? `${profile.name.firstName || ''} ${profile.name.lastName || ''}`.trim()
                : null,
            });

            const jwtToken = response.data;

            return {
              id: profile.sub,
              email: profile.email,
              name: profile.name
                ? `${profile.name.firstName || ''} ${profile.name.lastName || ''}`.trim()
                : null,
              jwtToken: jwtToken,
            };
          } catch (error) {
            console.error('Error during Apple authentication:', error);
            if (error.response?.data?.code === 'AUTH_PROVIDER_MISMATCH') {
              return {
                id: profile.sub,
                email: profile.email,
                authRecoveryProvider: error.response.data.expectedProvider,
              };
            }
            throw new Error('Failed to authenticate with Apple.');
          }
        },
      }),
      CredentialsProvider({
        name: 'Credentials',
        credentials: {
          email: { label: 'Email', type: 'email' },
          password: { label: 'Password', type: 'password' },
        },
        async authorize(credentials) {
          // console.log("Authorize function called with credentials:", credentials);

          try {
            const response = await axios.post(`${baseUrl}/api/auth`, {
              email: credentials.email,
              password: credentials.password,
            });

            const jwtToken = response.data;
            // console.log("User hasJWT token:", jwtToken);
            // Set the JWT token as a cookie
            Cookies.set('token', jwtToken);

            return {
              email: credentials.email,
              jwtToken: jwtToken,
            };
          } catch (error) {
            console.error('Error in authorize function:', error.response?.data || error.message);
            const recovery = error.response?.data;
            if (recovery?.code === 'AUTH_PROVIDER_MISMATCH') {
              throw new Error(`AUTH_PROVIDER_MISMATCH:${recovery.expectedProvider}`);
            }
            if (recovery?.code === 'AUTH_RECOVERY_REQUIRED') {
              throw new Error('AUTH_RECOVERY_REQUIRED');
            }
            throw new Error('Invalid email or password');
          }
        },
      }),
    ],
    callbacks: {
      async signIn({ user }) {
        if (user?.authRecoveryProvider) return recoveryUrl(user.authRecoveryProvider);
        return true;
      },
      async jwt({ token, user }) {
        if (user) {
          token.id = user.id;
          token.email = user.email;
          token.jwtToken = user.jwtToken; // Store the JWT token in the token object
        }
        return token;
      },
      async session({ session, token }) {
        // console.log("token from async session == ", token);
        // session.user.id = token.id;
        session.user.email = token.email;
        session.user.jwtToken = token.jwtToken; // Include the JWT token in the session object

        // Set the JWT token as a cookie
        Cookies.set('token', token.jwtToken);

        return session;
      },
    },
    cookies: {
      state: {
        name: '__Secure-next-auth.state',
        options: {
          httpOnly: true,
          sameSite: 'none',
          path: '/',
          secure: true,
        },
      },
    },
    secret: process.env.NEXTAUTH_SECRET,
    pages: {
      signIn: '/login',
    },
  });
}
