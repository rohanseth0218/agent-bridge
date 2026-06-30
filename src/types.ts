export type SourceType = "stdin" | "slack" | "webhook";
export type SinkType = "stdout" | "slack" | "webhook";
export type RunnerType = "shell" | "codex" | "claude";

export interface BridgeConfig {
  agentsDir: string;
  dataDir: string;
  timeZone?: string;
  prompt?: {
    memoryFiles?: string[];
    maxReplyChars?: number;
    systemFooter?: string;
  };
  runner: RunnerConfig;
  sources: SourceConfig[];
  sinks?: {
    default?: SinkConfig;
  };
  reminders?: {
    enabled?: boolean;
    pollMs?: number;
  };
  recovery?: {
    enabled?: boolean;
    retryMinutes?: number;
  };
}

export type RunnerConfig =
  | {
      type: "shell" | "codex";
      command: string;
      args?: string[];
      timeoutMs?: number;
      env?: Record<string, string>;
    }
  | {
      type: "claude";
      command?: string;
      args?: string[];
      model?: string;
      timeoutMs?: number;
      env?: Record<string, string>;
    };

export type SourceConfig =
  | {
      type: "stdin";
      agent?: string;
    }
  | {
      type: "webhook";
      port?: number;
      path?: string;
      agentField?: string;
    }
  | {
      type: "slack";
      tokenEnv?: string;
      pollMs?: number;
      channelPattern?: string;
      includePrivate?: boolean;
    };

export type SinkConfig =
  | {
      type: "stdout";
    }
  | {
      type: "slack";
      tokenEnv?: string;
    }
  | {
      type: "webhook";
      url: string;
      headers?: Record<string, string>;
    };

export interface BridgeEvent {
  id: string;
  source: SourceType | "reminder" | "recovery";
  agent: string;
  text: string;
  user?: string;
  channelId?: string;
  threadTs?: string;
  ts?: string;
  raw?: unknown;
  sink?: SinkTarget;
}

export type SinkTarget =
  | {
      type: "stdout";
    }
  | {
      type: "slack";
      channelId: string;
      threadTs?: string;
    }
  | {
      type: "webhook";
      url: string;
      headers?: Record<string, string>;
    };

export interface RunnerResult {
  text: string;
  sessionId?: string;
}

export interface AgentState {
  sessionId?: string;
  sink?: SinkTarget;
  lastEventId?: string;
  updatedAt?: string;
}

export interface Reminder {
  id: string;
  prompt: string;
  enabled?: boolean;
  everyMinutes?: number;
  dailyAt?: string;
  lastRun?: string | null;
  sink?: SinkTarget;
}
