// Content schemas. The zod schemas describe the YAML authors write; the
// Gen* interfaces describe src/generated/content.json after the build step
// (Markdown already converted to sanitized HTML).

import { z } from 'zod';

export const TAGS = ['scan', 'banner', 'anon', 'login', 'user-enum', 'download', 'upload', 'brute', 'config'] as const;
export const AUTH_MODES = ['anon', 'creds', 'hash'] as const;
export const CATEGORIES = ['file', 'remote', 'mail', 'db', 'network', 'dir', 'web', 'internal'] as const;
export const WARNING_TYPES = ['oscp', 'lockout', 'destructive', 'noisy', 'info'] as const;
/** Service-level tags shown in the service header ([anon] [rce] …). */
export const SERVICE_TAGS = [...TAGS, 'rce', 'info'] as const;

export type Tag = (typeof TAGS)[number];

/** defaultPort of a service that has no port of its own. Sorts after every real port. */
export const NO_PORT = 65536;
export type AuthMode = (typeof AUTH_MODES)[number];
export type Category = (typeof CATEGORIES)[number];
export type WarningType = (typeof WARNING_TYPES)[number];

const md = z.string().min(1);

const TableSchema = z.strictObject({
  title: z.string().optional(),
  columns: z.array(z.string()).min(1),
  rows: z.array(z.array(z.string())).min(1),
});

const CommandSchema = z.strictObject({
  cmd: z.string().min(1),
  note: z.string().optional(),
  /** Typed inside a client session: shown as-is, never exported as executable. */
  interactive: z.boolean().optional(),
  /** Prompt shown before each interactive line, e.g. "smb: \\>". */
  prompt: z.string().optional(),
  /** This command accepts a CIDR range as target. */
  cidr: z.boolean().optional(),
  /** Reason this command is not OSCP-safe (hidden when the toggle is on). */
  oscp: z.string().optional(),
});

const ToolBlockSchema = z.strictObject({
  tool: z.string().min(1),
  commands: z.array(CommandSchema).min(1),
});

const NextSchema = z
  .strictObject({
    text: z.string().min(1),
    /** "service#step" anchor to jump to. */
    step: z.string().regex(/^[a-z0-9-]+#[a-z0-9-]+$/).optional(),
    /** Service id to add to the selection. */
    service: z.string().optional(),
  });

export const StepSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  why: md,
  details: md.optional(),
  tags: z.array(z.enum(TAGS)).min(1),
  machine: z.enum(['attacker', 'target']).default('attacker'),
  when: z.array(z.enum(AUTH_MODES)).min(1).optional(),
  tools: z.array(ToolBlockSchema).min(1),
  output: z.string().optional(),
  read_output: z.array(z.string()).optional(),
  tables: z.array(TableSchema).optional(),
  warnings: z.array(z.strictObject({ type: z.enum(WARNING_TYPES), text: md })).optional(),
  next: z.array(NextSchema).optional(),
});

export const ServiceSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  button: z.string().min(1),
  ports: z
    .array(z.strictObject({ port: z.number().int().min(1).max(65535), proto: z.enum(['tcp', 'udp']), default: z.boolean().optional(), note: z.string().optional() })),
  aliases: z.array(z.string()).default([]),
  category: z.enum(CATEGORIES),
  os: z.array(z.string()).default([]),
  tags: z.array(z.enum(SERVICE_TAGS)).default([]),
  summary: z.string().min(1),
  about: md,
  how_it_works: md.optional(),
  auth_modes: z.array(z.enum(AUTH_MODES)).min(1),
  steps: z.array(StepSchema).min(1),
  reference: z.array(TableSchema).optional(),
  troubleshooting: z.array(z.strictObject({ symptom: z.string(), cause: z.string(), fix: z.string() })).optional(),
  config_review: z
    .strictObject({
      file: z.string(),
      read: z.string(),
      intro: md.optional(),
      rows: z.array(z.strictObject({ setting: z.string(), why: z.string() })).min(1),
    })
    .optional(),
  report: z.strictObject({ findings: z.array(z.string()).min(1), remediation: md }).optional(),
  see_also: z.array(z.string()).default([]),
  sources: z.array(z.strictObject({ title: z.string(), url: z.string().url() })).default([]),
  /** Search result title and description for the service's static page (/services/<id>/). */
  seo: z.strictObject({
    title: z.string().min(30).max(65),
    description: z.string().min(110).max(160),
  }),
});

export const ToolSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  install: z.string(),
  /** ok = fine on the OSCP; restricted = Metasploit-style limit; banned = not allowed. */
  oscp: z.enum(['ok', 'restricted', 'banned']),
  oscp_note: z.string().optional(),
  aliases: z.array(z.string()).default([]),
});

export const ToolsFileSchema = z.array(ToolSchema).min(1);
export const TipsFileSchema = z.array(z.string().min(1)).min(1);

export type ServiceSrc = z.infer<typeof ServiceSchema>;
export type StepSrc = z.infer<typeof StepSchema>;
export type ToolSrc = z.infer<typeof ToolSchema>;

// ── Generated (built) content ────────────────────────────────────────────────
// Fields ending in Html are sanitized HTML. Everything else is plain text.

export interface GenTable {
  title?: string;
  columns: string[];
  /** Cells as inline HTML. */
  rows: string[][];
}

export interface GenCommand {
  cmd: string;
  note?: string;
  interactive?: boolean;
  prompt?: string;
  cidr?: boolean;
  oscp?: string;
}

export interface GenStep {
  id: string;
  title: string;
  whyHtml: string;
  detailsHtml?: string;
  tags: Tag[];
  machine: 'attacker' | 'target';
  when?: AuthMode[];
  tools: { tool: string; commands: GenCommand[] }[];
  output?: string;
  readOutputHtml?: string[];
  tables?: GenTable[];
  warnings?: { type: WarningType; html: string }[];
  next?: { html: string; step?: string; service?: string }[];
}

/** A piece of "How it works": either HTML or a shared explainer to embed. */
export type HowPart = { html: string } | { explainer: string };

export interface GenService {
  id: string;
  name: string;
  button: string;
  ports: { port: number; proto: 'tcp' | 'udp'; default?: boolean; note?: string }[];
  /** The default port; NO_PORT for services without one (internal services), which sort last. */
  defaultPort: number;
  aliases: string[];
  category: Category;
  os: string[];
  tags: string[];
  summary: string;
  aboutHtml: string;
  howItWorks?: HowPart[];
  auth_modes: AuthMode[];
  steps: GenStep[];
  reference?: GenTable[];
  /** Cells are inline HTML. */
  troubleshooting?: { symptom: string; cause: string; fix: string }[];
  /** setting is plain text (shown as code); why is inline HTML. */
  config_review?: { file: string; read: string; introHtml?: string; rows: { setting: string; why: string }[] };
  /** findings are inline HTML. */
  report?: { findings: string[]; remediationHtml: string };
  see_also: string[];
  sources: { title: string; url: string }[];
  seo: { title: string; description: string };
}

export interface GenTool {
  id: string;
  name: string;
  description: string;
  install: string;
  oscp: 'ok' | 'restricted' | 'banned';
  oscp_note?: string;
  aliases: string[];
}

export interface Content {
  services: GenService[];
  tools: Record<string, GenTool>;
  explainers: Record<string, { title: string; html: string }>;
  tips: string[];
  builtAt: string;
}
