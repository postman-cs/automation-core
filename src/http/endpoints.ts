import { toOneLine } from './http-error.js';

export type PostmanStack = 'prod' | 'beta';
export type PostmanRegion = 'us' | 'eu';
export type PostmanObservabilityEnv = 'production' | 'beta';
export type EndpointEnvironment = Record<string, string | undefined>;
export type StringKeys<T> = {
  [P in keyof T]: T[P] extends string ? P : never;
}[keyof T] &
  string;

export interface PostmanEndpoints {
  apiBaseUrl: string;
  iapubBaseUrl: string;
  bifrostBaseUrl: string;
  fallbackBaseUrl: string;
  gatewayBaseUrl: string;
  webBaseUrl: string;
  observabilityBaseUrl: string;
  observabilityEnv: PostmanObservabilityEnv;
  cliInstallUrl: string;
  cliWindowsInstallUrl: string;
  appVersionBaseUrl: string;
}

const PROD_US_ENDPOINTS: Readonly<PostmanEndpoints> = Object.freeze({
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

const PROD_EU_ENDPOINTS: Readonly<PostmanEndpoints> = Object.freeze({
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

const BETA_US_ENDPOINTS: Readonly<PostmanEndpoints> = Object.freeze({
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

export const POSTMAN_ENDPOINTS: Readonly<{
  prod: Readonly<Record<PostmanRegion, Readonly<PostmanEndpoints>>>;
  beta: Readonly<{ us: Readonly<PostmanEndpoints> }>;
}> = Object.freeze({
  prod: Object.freeze({
    us: PROD_US_ENDPOINTS,
    eu: PROD_EU_ENDPOINTS
  }),
  beta: Object.freeze({
    us: BETA_US_ENDPOINTS
  })
});

export const EMULATOR_PROFILE_ENV = 'POSTMAN_TEST_EMULATOR_PROFILE';
export const EMULATOR_PROFILE_NAME = 'emulator';

export interface EmulatorOverrideOptions<T extends object, K extends StringKeys<T>> {
  nonLoopbackErrorCode?: 'ENDPOINT_PROFILE_OVERRIDE_INVALID' | 'ENDPOINT_PROFILE_HOST_FORBIDDEN';
  aliases?: Readonly<Partial<Record<Exclude<StringKeys<T>, K>, K>>>;
}

export function parsePostmanRegion(value: string | undefined): PostmanRegion {
  const normalized = String(value || 'us').trim().toLowerCase();
  if (normalized === 'us' || normalized === 'eu') {
    return normalized;
  }
  throw new Error(
    `Unsupported postman-region "${toOneLine(String(value ?? ''))}". Supported values: us, eu`
  );
}

export function parsePostmanStack(value: string | undefined): PostmanStack {
  const normalized = String(value || 'prod').trim().toLowerCase();
  if (normalized === 'prod' || normalized === 'beta') {
    return normalized;
  }
  throw new Error(
    `Unsupported postman-stack "${toOneLine(String(value ?? ''))}". Supported values: prod, beta`
  );
}

export function resolvePostmanEndpoints(
  stack: PostmanStack = 'prod',
  region: PostmanRegion = 'us'
): PostmanEndpoints {
  const normalizedStack = parsePostmanStack(stack);
  const normalizedRegion = parsePostmanRegion(region);
  if (normalizedStack === 'beta' && normalizedRegion !== 'us') {
    throw new Error('postman-region=eu is only supported with postman-stack=prod');
  }
  const entry =
    normalizedStack === 'beta'
      ? POSTMAN_ENDPOINTS.beta.us
      : POSTMAN_ENDPOINTS.prod[normalizedRegion];
  return { ...entry };
}

export function resolvePostmanCliInstallUrl(
  profile: Pick<PostmanEndpoints, 'cliInstallUrl'> & { cliWindowsInstallUrl?: string },
  platform: NodeJS.Platform = process.platform
): string {
  return platform === 'win32'
    ? profile.cliWindowsInstallUrl || profile.cliInstallUrl
    : profile.cliInstallUrl;
}

function readEndpointEnv(env: EndpointEnvironment, name: string): string {
  return String(env[name] ?? '').trim();
}

function isLoopbackHost(rawHostname: string): boolean {
  const hostname = rawHostname.toLowerCase().replace(/^\[/, '').replace(/\]$/, '');
  return (
    hostname === 'localhost' ||
    hostname === '::1' ||
    /^127(?:\.\d{1,3}){3}$/.test(hostname)
  );
}

function normalizeEndpointOverride(
  envName: string,
  raw: string,
  nonLoopbackErrorCode: 'ENDPOINT_PROFILE_OVERRIDE_INVALID' | 'ENDPOINT_PROFILE_HOST_FORBIDDEN'
): string {
  const invalid = (reason: string): Error =>
    new Error(`ENDPOINT_PROFILE_OVERRIDE_INVALID: ${envName} ${reason}`);
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw invalid('must be an absolute http(s) URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw invalid(`must use http or https, got "${parsed.protocol}"`);
  }
  if (parsed.username || parsed.password) {
    throw invalid('must not embed credentials');
  }
  if (parsed.search || parsed.hash) {
    throw invalid('must not carry a query string or fragment');
  }
  if (!isLoopbackHost(parsed.hostname)) {
    throw new Error(
      `${nonLoopbackErrorCode}: ${envName} must target a loopback host ` +
        `(localhost, 127.0.0.0/8, or ::1), got "${parsed.hostname}"; the emulator profile ` +
        'cannot redirect credential-bearing traffic to a remote host.'
    );
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

export function applyEmulatorEndpointOverrides<T extends object, K extends StringKeys<T>>(
  live: T,
  envMap: Readonly<Record<K, string>>,
  env: EndpointEnvironment = process.env,
  options?: EmulatorOverrideOptions<T, K>
): T {
  const fields = Object.keys(envMap) as K[];
  const profileName = readEndpointEnv(env, EMULATOR_PROFILE_ENV);
  if (!profileName) {
    const set = fields
      .map((field) => envMap[field])
      .filter((name) => Object.hasOwn(env, name));
    if (set.length > 0) {
      throw new Error(
        `ENDPOINT_PROFILE_NOT_ARMED: ${set.join(', ')} set without ` +
          `${EMULATOR_PROFILE_ENV}=${EMULATOR_PROFILE_NAME}; endpoint overrides are ignored ` +
          'unless the emulator profile is armed, so this would have hit live hosts.'
      );
    }
    return live;
  }
  if (profileName !== EMULATOR_PROFILE_NAME) {
    throw new Error(
      `ENDPOINT_PROFILE_UNKNOWN: ${EMULATOR_PROFILE_ENV}="${toOneLine(profileName)}"; ` +
        `supported values: ${EMULATOR_PROFILE_NAME}`
    );
  }

  const nonLoopbackCode = options?.nonLoopbackErrorCode ?? 'ENDPOINT_PROFILE_OVERRIDE_INVALID';
  const resolved = {} as Record<K, string>;
  for (const field of fields) {
    const envName = envMap[field];
    const raw = readEndpointEnv(env, envName);
    if (!raw) {
      throw new Error(
        `ENDPOINT_PROFILE_OVERRIDE_MISSING: ${envName} is required when ` +
          `${EMULATOR_PROFILE_ENV}=${EMULATOR_PROFILE_NAME}; the emulator profile never ` +
          'falls back to a live host.'
      );
    }
    resolved[field] = normalizeEndpointOverride(envName, raw, nonLoopbackCode);
  }

  const aliased: Partial<Record<StringKeys<T>, string>> = {};
  if (options?.aliases) {
    for (const [aliasKey, sourceKey] of Object.entries(options.aliases) as Array<
      [StringKeys<T>, K | undefined]
    >) {
      if (sourceKey === undefined) continue;
      if (!Object.hasOwn(resolved, sourceKey)) {
        throw new Error(
          `ENDPOINT_PROFILE_ALIAS_INVALID: alias "${aliasKey}" references unknown override key "${String(sourceKey)}"`
        );
      }
      aliased[aliasKey] = resolved[sourceKey];
    }
  }

  return { ...live, ...resolved, ...aliased };
}
