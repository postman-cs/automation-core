import { describe, expect, it } from 'vitest';

import {
  DEFAULT_POSTMAN_BIFROST_BASE_URL,
  EMULATOR_PROFILE_ENV,
  EMULATOR_PROFILE_NAME,
  POSTMAN_ENDPOINTS,
  applyEmulatorEndpointOverrides,
  parsePostmanRegion,
  parsePostmanStack,
  resolvePostmanCliInstallUrl,
  resolvePostmanEndpoints,
  type PostmanEndpoints
} from '../src/index.js';

function armed(overrides: Record<string, string | undefined>): Record<string, string | undefined> {
  return { [EMULATOR_PROFILE_ENV]: EMULATOR_PROFILE_NAME, ...overrides };
}

interface BootstrapProfile {
  apiBaseUrl: string;
  bifrostBaseUrl: string;
  appVersionBaseUrl: string;
  fallbackBaseUrl: string;
  cliInstallUrl: string;
  cliWindowsInstallUrl: string;
  gatewayBaseUrl: string;
  iapubBaseUrl: string;
  webBaseUrl: string;
}

interface RepoSyncProfile {
  apiBaseUrl: string;
  bifrostBaseUrl: string;
  fallbackBaseUrl: string;
  gatewayBaseUrl: string;
  iapubBaseUrl: string;
  webBaseUrl: string;
  workerBaseUrl: string;
  cliInstallUrl: string;
  cliWindowsInstallUrl: string;
}

interface SmokeOverridable {
  apiBaseUrl: string;
  bifrostBaseUrl: string;
  iapubBaseUrl: string;
}

const REPO_SYNC_ENV = {
  apiBaseUrl: 'POSTMAN_TEST_API_BASE_URL',
  bifrostBaseUrl: 'POSTMAN_TEST_BIFROST_BASE_URL',
  fallbackBaseUrl: 'POSTMAN_TEST_FALLBACK_BASE_URL',
  gatewayBaseUrl: 'POSTMAN_TEST_GATEWAY_BASE_URL',
  iapubBaseUrl: 'POSTMAN_TEST_IAPUB_BASE_URL'
} as const;

const BOOTSTRAP_ENV = {
  apiBaseUrl: 'POSTMAN_TEST_API_BASE_URL',
  bifrostBaseUrl: 'POSTMAN_TEST_BIFROST_BASE_URL',
  gatewayBaseUrl: 'POSTMAN_TEST_GATEWAY_BASE_URL',
  iapubBaseUrl: 'POSTMAN_TEST_IAPUB_BASE_URL',
  appVersionBaseUrl: 'POSTMAN_TEST_APP_VERSION_BASE_URL'
} as const;

const SMOKE_ENV = {
  apiBaseUrl: 'POSTMAN_TEST_API_BASE_URL',
  bifrostBaseUrl: 'POSTMAN_TEST_BIFROST_BASE_URL',
  iapubBaseUrl: 'POSTMAN_TEST_IAPUB_BASE_URL'
} as const;

const COMPLETE_SMOKE_OVERRIDES = {
  [SMOKE_ENV.apiBaseUrl]: 'http://127.0.0.1:8081/api',
  [SMOKE_ENV.bifrostBaseUrl]: 'http://127.0.0.1:8082/bifrost',
  [SMOKE_ENV.iapubBaseUrl]: 'http://127.0.0.1:8083/iapub'
};

describe('POSTMAN_ENDPOINTS and resolvePostmanEndpoints', () => {
  it('resolves exact canonical profiles for prod+us, beta+us, and prod+eu', () => {
    expect(resolvePostmanEndpoints('prod', 'us')).toEqual({
      apiBaseUrl: 'https://api.getpostman.com',
      iapubBaseUrl: 'https://iapub.postman.co',
      bifrostBaseUrl: 'https://bifrost-premium-https-v4.gw.postman.com',
      fallbackBaseUrl: 'https://go.postman.co/_api',
      gatewayBaseUrl: 'https://gateway.postman.com',
      webBaseUrl: 'https://go.postman.co',
      observabilityBaseUrl: 'https://api.observability.postman.com',
      observabilityEnv: 'production',
      cliInstallUrl: 'https://dl-cli.pstmn.io/install/unix.sh',
      cliWindowsInstallUrl: 'https://dl-cli.pstmn.io/install/win64.ps1',
      appVersionBaseUrl: 'https://dl.pstmn.io'
    });

    expect(resolvePostmanEndpoints('beta', 'us')).toEqual({
      apiBaseUrl: 'https://api.getpostman-beta.com',
      iapubBaseUrl: 'https://iapub.postman.co',
      bifrostBaseUrl: 'https://bifrost-https-v4.gw.postman-beta.com',
      fallbackBaseUrl: 'https://go.postman-beta.co/_api',
      gatewayBaseUrl: 'https://gateway.postman-beta.com',
      webBaseUrl: 'https://go.postman-beta.co',
      observabilityBaseUrl: 'https://api.observability.postman-beta.com',
      observabilityEnv: 'beta',
      cliInstallUrl: 'https://dl-cli.pstmn-beta.io/install/unix.sh',
      cliWindowsInstallUrl: 'https://dl-cli.pstmn-beta.io/install/win64.ps1',
      appVersionBaseUrl: 'https://dl.pstmn.io'
    });

    expect(resolvePostmanEndpoints('prod', 'eu')).toEqual({
      apiBaseUrl: 'https://api.eu.postman.com',
      iapubBaseUrl: 'https://iapub.eu.postman.co',
      bifrostBaseUrl: 'https://bifrost-premium-https.gw.eu.postman.com',
      fallbackBaseUrl: 'https://go.eu.postman.co/_api',
      gatewayBaseUrl: 'https://gateway.eu.postman.com',
      webBaseUrl: 'https://go.eu.postman.co',
      observabilityBaseUrl: 'https://api.observability.eu.postman.com',
      observabilityEnv: 'production',
      cliInstallUrl: 'https://dl-cli.pstmn.io/install/unix.sh',
      cliWindowsInstallUrl: 'https://dl-cli.pstmn.io/install/win64.ps1',
      appVersionBaseUrl: 'https://dl.pstmn.io'
    });

    expect(DEFAULT_POSTMAN_BIFROST_BASE_URL).toBe(POSTMAN_ENDPOINTS.prod.us.bifrostBaseUrl);
  });

  it('keeps every regional EU host distinct from US prod', () => {
    const us = resolvePostmanEndpoints('prod', 'us');
    const eu = resolvePostmanEndpoints('prod', 'eu');
    for (const key of [
      'apiBaseUrl',
      'iapubBaseUrl',
      'bifrostBaseUrl',
      'fallbackBaseUrl',
      'gatewayBaseUrl',
      'webBaseUrl',
      'observabilityBaseUrl'
    ] as const) {
      expect(eu[key], key).not.toBe(us[key]);
    }
  });

  it('deep-freezes POSTMAN_ENDPOINTS and returns isolated copies', () => {
    expect(Object.isFrozen(POSTMAN_ENDPOINTS)).toBe(true);
    expect(Object.isFrozen(POSTMAN_ENDPOINTS.prod)).toBe(true);
    expect(Object.isFrozen(POSTMAN_ENDPOINTS.beta)).toBe(true);
    expect(Object.isFrozen(POSTMAN_ENDPOINTS.prod.us)).toBe(true);
    expect(Object.isFrozen(POSTMAN_ENDPOINTS.prod.eu)).toBe(true);
    expect(Object.isFrozen(POSTMAN_ENDPOINTS.beta.us)).toBe(true);

    const copy = resolvePostmanEndpoints('prod', 'eu');
    copy.apiBaseUrl = 'https://mutated.example';
    expect(resolvePostmanEndpoints('prod', 'eu').apiBaseUrl).toBe('https://api.eu.postman.com');
  });

  it('rejects beta+eu and invalid runtime stack/region inputs', () => {
    expect(() => resolvePostmanEndpoints('beta', 'eu')).toThrow(
      'postman-region=eu is only supported with postman-stack=prod'
    );
    expect(() => resolvePostmanEndpoints('stage' as never, 'us')).toThrow(
      /Unsupported postman-stack "stage"\. Supported values: prod, beta/
    );
    expect(() => resolvePostmanEndpoints('prod', 'ap' as never)).toThrow(
      /Unsupported postman-region "ap"\. Supported values: us, eu/
    );
  });
});

describe('parsePostmanRegion, parsePostmanStack, and resolvePostmanCliInstallUrl', () => {
  it('normalizes defaults, casing, and whitespace', () => {
    expect(parsePostmanRegion(undefined)).toBe('us');
    expect(parsePostmanRegion('')).toBe('us');
    expect(parsePostmanRegion('  EU  ')).toBe('eu');
    expect(parsePostmanStack(undefined)).toBe('prod');
    expect(parsePostmanStack('')).toBe('prod');
    expect(parsePostmanStack('  BETA ')).toBe('beta');
  });

  it('sanitizes control characters in invalid region and stack errors', () => {
    expect(() => parsePostmanRegion('eu\ninjected\rline')).toThrow(
      'Unsupported postman-region "eu injected line". Supported values: us, eu'
    );
    expect(() => parsePostmanStack('prod\nforged')).toThrow(
      'Unsupported postman-stack "prod forged". Supported values: prod, beta'
    );
  });

  it('selects platform-specific CLI installer URLs', () => {
    const prod = resolvePostmanEndpoints('prod', 'us');
    expect(resolvePostmanCliInstallUrl(prod, 'linux')).toBe(
      'https://dl-cli.pstmn.io/install/unix.sh'
    );
    expect(resolvePostmanCliInstallUrl(prod, 'win32')).toBe(
      'https://dl-cli.pstmn.io/install/win64.ps1'
    );
    expect(resolvePostmanCliInstallUrl({ cliInstallUrl: prod.cliInstallUrl }, 'win32')).toBe(
      prod.cliInstallUrl
    );
  });
});

describe('applyEmulatorEndpointOverrides', () => {
  it('returns live interface-typed profiles untouched when unarmed', () => {
    const live: SmokeOverridable = {
      apiBaseUrl: POSTMAN_ENDPOINTS.prod.eu.apiBaseUrl,
      bifrostBaseUrl: POSTMAN_ENDPOINTS.prod.eu.bifrostBaseUrl,
      iapubBaseUrl: POSTMAN_ENDPOINTS.prod.eu.iapubBaseUrl
    };
    expect(applyEmulatorEndpointOverrides(live, SMOKE_ENV, {})).toBe(live);

    const inheritedEnv = Object.create({
      [SMOKE_ENV.apiBaseUrl]: 'http://127.0.0.1:9999'
    }) as Record<string, string | undefined>;
    expect(applyEmulatorEndpointOverrides(live, SMOKE_ENV, inheritedEnv)).toBe(live);
  });

  it('applies loopback overrides, strips trailing slashes, and resolves aliases only when armed', () => {
    const liveEndpoints: PostmanEndpoints = resolvePostmanEndpoints('prod', 'eu');
    const bootstrapLive: BootstrapProfile = {
      apiBaseUrl: liveEndpoints.apiBaseUrl,
      bifrostBaseUrl: liveEndpoints.bifrostBaseUrl,
      appVersionBaseUrl: liveEndpoints.appVersionBaseUrl,
      fallbackBaseUrl: liveEndpoints.fallbackBaseUrl,
      cliInstallUrl: liveEndpoints.cliInstallUrl,
      cliWindowsInstallUrl: liveEndpoints.cliWindowsInstallUrl,
      gatewayBaseUrl: liveEndpoints.gatewayBaseUrl,
      iapubBaseUrl: liveEndpoints.iapubBaseUrl,
      webBaseUrl: liveEndpoints.webBaseUrl
    };

    const unarmed = applyEmulatorEndpointOverrides(bootstrapLive, BOOTSTRAP_ENV, {}, {
      aliases: { fallbackBaseUrl: 'bifrostBaseUrl' }
    });
    expect(unarmed.fallbackBaseUrl).toBe('https://go.eu.postman.co/_api');

    const overridden: BootstrapProfile = applyEmulatorEndpointOverrides(
      bootstrapLive,
      BOOTSTRAP_ENV,
      armed({
        [BOOTSTRAP_ENV.apiBaseUrl]: 'http://localhost:8081/api///',
        [BOOTSTRAP_ENV.bifrostBaseUrl]: 'http://127.0.0.2:8082/bifrost/',
        [BOOTSTRAP_ENV.gatewayBaseUrl]: 'https://[::1]:8443/gateway',
        [BOOTSTRAP_ENV.iapubBaseUrl]: 'http://127.1:8083/iapub',
        [BOOTSTRAP_ENV.appVersionBaseUrl]: 'http://[0:0:0:0:0:0:0:1]:8084/app'
      }),
      { aliases: { fallbackBaseUrl: 'bifrostBaseUrl' } }
    );

    expect(overridden).toMatchObject({
      apiBaseUrl: 'http://localhost:8081/api',
      bifrostBaseUrl: 'http://127.0.0.2:8082/bifrost',
      fallbackBaseUrl: 'http://127.0.0.2:8082/bifrost',
      gatewayBaseUrl: 'https://[::1]:8443/gateway',
      iapubBaseUrl: 'http://127.0.0.1:8083/iapub',
      appVersionBaseUrl: 'http://[::1]:8084/app',
      webBaseUrl: 'https://go.eu.postman.co'
    });

    const repoSyncLive: RepoSyncProfile = {
      apiBaseUrl: liveEndpoints.apiBaseUrl,
      bifrostBaseUrl: liveEndpoints.bifrostBaseUrl,
      fallbackBaseUrl: liveEndpoints.fallbackBaseUrl,
      gatewayBaseUrl: liveEndpoints.gatewayBaseUrl,
      iapubBaseUrl: liveEndpoints.iapubBaseUrl,
      webBaseUrl: liveEndpoints.webBaseUrl,
      workerBaseUrl: 'https://catalog-admin.postman-account2009.workers.dev',
      cliInstallUrl: liveEndpoints.cliInstallUrl,
      cliWindowsInstallUrl: liveEndpoints.cliWindowsInstallUrl
    };
    const repoSyncOverridden: RepoSyncProfile = applyEmulatorEndpointOverrides(
      repoSyncLive,
      REPO_SYNC_ENV,
      armed({
        [REPO_SYNC_ENV.apiBaseUrl]: 'http://127.0.0.1:9001/api',
        [REPO_SYNC_ENV.bifrostBaseUrl]: 'http://127.0.0.1:9002/bifrost',
        [REPO_SYNC_ENV.fallbackBaseUrl]: 'http://127.0.0.1:9003/fallback',
        [REPO_SYNC_ENV.gatewayBaseUrl]: 'http://127.0.0.1:9004/gateway',
        [REPO_SYNC_ENV.iapubBaseUrl]: 'http://127.0.0.1:9005/iapub'
      })
    );
    expect(repoSyncOverridden.fallbackBaseUrl).toBe('http://127.0.0.1:9003/fallback');
    expect(repoSyncOverridden.workerBaseUrl).toBe(
      'https://catalog-admin.postman-account2009.workers.dev'
    );

    expect(() =>
      applyEmulatorEndpointOverrides(
        bootstrapLive,
        BOOTSTRAP_ENV,
        armed({
          [BOOTSTRAP_ENV.apiBaseUrl]: 'http://127.0.0.1:8081/api',
          [BOOTSTRAP_ENV.bifrostBaseUrl]: 'http://127.0.0.1:8082/bifrost',
          [BOOTSTRAP_ENV.gatewayBaseUrl]: 'http://127.0.0.1:8083/gateway',
          [BOOTSTRAP_ENV.iapubBaseUrl]: 'http://127.0.0.1:8084/iapub',
          [BOOTSTRAP_ENV.appVersionBaseUrl]: 'http://127.0.0.1:8085/app'
        }),
        { aliases: { fallbackBaseUrl: 'notInEnvMap' as never } }
      )
    ).toThrow('ENDPOINT_PROFILE_ALIAS_INVALID');
  });

  it('rejects unarmed own override keys (including empty and undefined) and unknown profiles', () => {
    const live: SmokeOverridable = {
      apiBaseUrl: POSTMAN_ENDPOINTS.prod.us.apiBaseUrl,
      bifrostBaseUrl: POSTMAN_ENDPOINTS.prod.us.bifrostBaseUrl,
      iapubBaseUrl: POSTMAN_ENDPOINTS.prod.us.iapubBaseUrl
    };

    for (const value of ['http://127.0.0.1:8081', '', '   ', undefined]) {
      expect(() =>
        applyEmulatorEndpointOverrides(live, SMOKE_ENV, { [SMOKE_ENV.apiBaseUrl]: value })
      ).toThrow('ENDPOINT_PROFILE_NOT_ARMED');
    }

    expect(() =>
      applyEmulatorEndpointOverrides(live, SMOKE_ENV, {
        [EMULATOR_PROFILE_ENV]: '  ',
        [SMOKE_ENV.apiBaseUrl]: 'http://127.0.0.1:8081'
      })
    ).toThrow('ENDPOINT_PROFILE_NOT_ARMED');

    expect(() =>
      applyEmulatorEndpointOverrides(live, SMOKE_ENV, { [EMULATOR_PROFILE_ENV]: 'Emulator' })
    ).toThrow('ENDPOINT_PROFILE_UNKNOWN');
  });

  it('rejects missing, malformed, and non-loopback overrides with configurable error code', () => {
    const live: SmokeOverridable = {
      apiBaseUrl: POSTMAN_ENDPOINTS.prod.us.apiBaseUrl,
      bifrostBaseUrl: POSTMAN_ENDPOINTS.prod.us.bifrostBaseUrl,
      iapubBaseUrl: POSTMAN_ENDPOINTS.prod.us.iapubBaseUrl
    };

    const missing = armed({ ...COMPLETE_SMOKE_OVERRIDES });
    delete missing[SMOKE_ENV.iapubBaseUrl];
    expect(() => applyEmulatorEndpointOverrides(live, SMOKE_ENV, missing)).toThrow(
      `ENDPOINT_PROFILE_OVERRIDE_MISSING: ${SMOKE_ENV.iapubBaseUrl}`
    );

    for (const bad of [
      'relative/path',
      'ftp://127.0.0.1:8081',
      'http://user:pass@127.0.0.1:8081',
      'http://127.0.0.1:8081?team=1',
      'http://127.0.0.1:8081#frag',
      'http://127.999.0.1:8081'
    ]) {
      expect(() =>
        applyEmulatorEndpointOverrides(
          live,
          SMOKE_ENV,
          armed({ ...COMPLETE_SMOKE_OVERRIDES, [SMOKE_ENV.apiBaseUrl]: bad })
        )
      ).toThrow('ENDPOINT_PROFILE_OVERRIDE_INVALID');
    }

    for (const remote of [
      'https://api.getpostman.com',
      'http://169.254.169.254/latest',
      'http://10.0.0.8/api',
      'http://0.0.0.0:8081',
      'http://[::ffff:127.0.0.1]:8081',
      'http://localhost.:8081'
    ]) {
      expect(() =>
        applyEmulatorEndpointOverrides(
          live,
          SMOKE_ENV,
          armed({ ...COMPLETE_SMOKE_OVERRIDES, [SMOKE_ENV.apiBaseUrl]: remote })
        )
      ).toThrow(/ENDPOINT_PROFILE_OVERRIDE_INVALID.*loopback/);

      expect(() =>
        applyEmulatorEndpointOverrides(
          live,
          SMOKE_ENV,
          armed({ ...COMPLETE_SMOKE_OVERRIDES, [SMOKE_ENV.apiBaseUrl]: remote }),
          { nonLoopbackErrorCode: 'ENDPOINT_PROFILE_HOST_FORBIDDEN' }
        )
      ).toThrow(/ENDPOINT_PROFILE_HOST_FORBIDDEN.*loopback/);
    }
  });
});
