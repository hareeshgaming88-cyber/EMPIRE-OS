// File: core/vision/mcp_runtime_interface.ts
/**
 * Empire OS // Vision Architecture: Model Context Protocol (MCP) Runtime Interfaces
 * 
 * Provides production-ready type contracts for MCP client-server topology,
 * dynamic tool registration, context schema definition, and server capability negotiation.
 */

export interface McpServerCapabilities {
  prompts?: { listChanged?: boolean };
  resources?: { subscribe?: boolean; listChanged?: boolean };
  tools?: { listChanged?: boolean };
  logging?: Record<string, any>;
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema: {
    type: "object";
    properties?: Record<string, any>;
    required?: string[];
  };
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpClientSession {
  sessionId: string;
  serverName: string;
  serverVersion: string;
  capabilities: McpServerCapabilities;
  status: "CONNECTED" | "AUTHENTICATING" | "DISCONNECTED" | "ERROR";
  connectedAt: number;
  lastPingAt: number;
}

export interface IMcpRuntimeService {
  connectServer(endpoint: string, transport: "stdio" | "sse" | "websocket"): Promise<McpClientSession>;
  disconnectServer(sessionId: string): Promise<boolean>;
  listTools(sessionId?: string): Promise<McpToolDefinition[]>;
  callTool(name: string, argumentsObj: Record<string, any>, sessionId?: string): Promise<{ content: any[]; isError?: boolean }>;
  listResources(sessionId?: string): Promise<McpResourceDefinition[]>;
  readResource(uri: string, sessionId?: string): Promise<{ contents: Array<{ uri: string; mimeType?: string; text?: string; blob?: string }> }>;
}
