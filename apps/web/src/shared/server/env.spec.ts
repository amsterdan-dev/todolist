import { describe, expect, it } from 'vite-plus/test';
import { loadServerEnv } from './env';

describe('loadServerEnv', () => {
  it('applies safe development defaults when env vars are unset', () => {
    const env = loadServerEnv({});
    expect(env).toEqual({
      appEnv: 'development',
      appUrl: 'http://localhost:3000',
      appOrigin: 'http://localhost:3000',
      apiInternalUrl: 'http://api:8080',
      apiBaseOrigin: 'http://api:8080',
      trustEdgeProxy: false,
      cloudRunIamAuth: false,
      firebase: {
        apiKey: '',
        authDomain: '',
        projectId: '',
        emulatorUrl: null,
      },
    });
  });

  it('parses staging/production HTTPS env vars, booleans, and strips trailing slashes', () => {
    const staging = loadServerEnv({
      APP_ENV: ' STAGING ',
      APP_URL: '  https://staging.example.com/  ',
      API_INTERNAL_URL: '  https://api-staging.run.app/  ',
      TRUST_EDGE_PROXY: ' TRUE ',
      CLOUD_RUN_IAM_AUTH: 'true',
      FIREBASE_PUBLIC_API_KEY: ' key-1 ',
      FIREBASE_PUBLIC_AUTH_DOMAIN: ' demo.firebaseapp.com ',
      FIREBASE_PUBLIC_PROJECT_ID: ' demo-proj ',
      FIREBASE_AUTH_EMULATOR_PUBLIC_URL: ' http://localhost:9099 ',
    });

    expect(staging.appEnv).toBe('staging');
    expect(staging.appUrl).toBe('https://staging.example.com');
    expect(staging.appOrigin).toBe('https://staging.example.com');
    expect(staging.apiInternalUrl).toBe('https://api-staging.run.app');
    expect(staging.apiBaseOrigin).toBe('https://api-staging.run.app');
    expect(staging.trustEdgeProxy).toBe(true);
    expect(staging.cloudRunIamAuth).toBe(true);
    expect(staging.firebase).toEqual({
      apiKey: 'key-1',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo-proj',
      emulatorUrl: 'http://localhost:9099',
    });

    const prod = loadServerEnv({
      APP_ENV: 'production',
      APP_URL: 'https://app.example.com',
      API_INTERNAL_URL: 'https://api.run.app',
      TRUST_EDGE_PROXY: 'false',
      CLOUD_RUN_IAM_AUTH: 'FALSE',
      FIREBASE_AUTH_EMULATOR_PUBLIC_URL: '   ',
    });
    expect(prod.appEnv).toBe('production');
    expect(prod.trustEdgeProxy).toBe(false);
    expect(prod.cloudRunIamAuth).toBe(false);
    expect(prod.firebase.emulatorUrl).toBeNull();
  });

  it('fails fast on invalid APP_ENV, invalid URLs, HTTP outside dev, or emulator in production', () => {
    expect(() => loadServerEnv({ APP_ENV: 'qa' })).toThrow('Invalid APP_ENV value');
    expect(() => loadServerEnv({ APP_URL: 'not-a-url' })).toThrow('Invalid APP_URL URL');
    expect(() => loadServerEnv({ API_INTERNAL_URL: '://bad' })).toThrow(
      'Invalid API_INTERNAL_URL URL',
    );
    expect(() =>
      loadServerEnv({ APP_ENV: 'staging', APP_URL: 'http://staging.example.com' }),
    ).toThrow('APP_URL must use https:// outside development');
    expect(() =>
      loadServerEnv({ APP_ENV: 'production', APP_URL: 'http://prod.example.com' }),
    ).toThrow('APP_URL must use https:// outside development');
    expect(() =>
      loadServerEnv({
        APP_ENV: 'production',
        APP_URL: 'https://prod.example.com',
        FIREBASE_AUTH_EMULATOR_PUBLIC_URL: 'http://localhost:9099',
      }),
    ).toThrow('FIREBASE_AUTH_EMULATOR_PUBLIC_URL is forbidden in production');
  });
});
