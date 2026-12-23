// File: server/grpc_server.ts

import path from "path";
import { eventBusService, LogLevel, AgentActivityState, BusEvent, Command, LogEntry, AgentStatusNotification } from "./event_bus_service";

/**
 * Standard gRPC Server implementation for Quantix Brain EventBus.
 * Can be loaded with `@grpc/grpc-js` and `@grpc/proto-loader`.
 */
export class GrpcEventBusServer {
  private port: number;

  constructor(port: number = 50051) {
    this.port = port;
  }

  /**
   * Returns standard gRPC service handler mapping.
   */
  public getServiceHandlers() {
    return {
      // RPC: PublishEvent(Event) returns (Ack)
      PublishEvent: async (call: any, callback: any) => {
        try {
          const req = call.request;
          const ack = await eventBusService.publishEvent({
            id: req.id,
            type: req.type,
            source_agent: req.source_agent,
            payload: req.payload,
            timestamp: req.timestamp ? Number(req.timestamp) : Date.now(),
            metadata: req.metadata,
          });
          callback(null, ack);
        } catch (err: any) {
          callback({
            code: 13, // INTERNAL
            message: err.message || "Failed to publish event",
          });
        }
      },

      // RPC: SubscribeEvents(SubscriptionRequest) returns (stream Event)
      SubscribeEvents: (call: any) => {
        const req = call.request || {};
        const agentFilter: string[] = req.agent_filter || [];
        const eventTypes: string[] = req.event_types || [];

        const onEvent = (event: BusEvent) => {
          // Check filters
          if (agentFilter.length > 0 && !agentFilter.includes(event.source_agent)) {
            return;
          }
          if (eventTypes.length > 0 && !eventTypes.includes(event.type)) {
            return;
          }

          call.write({
            id: event.id,
            type: event.type,
            source_agent: event.source_agent,
            payload: event.payload,
            timestamp: event.timestamp,
            metadata: event.metadata || {},
          });
        };

        eventBusService.on("event", onEvent);

        call.on("cancelled", () => {
          eventBusService.off("event", onEvent);
        });

        call.on("end", () => {
          eventBusService.off("event", onEvent);
          call.end();
        });
      },

      // RPC: ExecuteCommand(Command) returns (CommandResult)
      ExecuteCommand: async (call: any, callback: any) => {
        try {
          const req = call.request;
          const cmd: Command = {
            command_id: req.command_id || `cmd-${Date.now()}`,
            target_agent: req.target_agent,
            action: req.action,
            params: req.params || {},
            timeout_ms: req.timeout_ms ? Number(req.timeout_ms) : 10000,
            timestamp: req.timestamp ? Number(req.timestamp) : Date.now(),
          };

          const result = await eventBusService.executeCommand(cmd);
          callback(null, result);
        } catch (err: any) {
          callback({
            code: 13,
            message: err.message || "Failed to execute agent command",
          });
        }
      },

      // RPC: SubscribeLogs(LogSubscriptionRequest) returns (stream LogEntry)
      SubscribeLogs: (call: any) => {
        const req = call.request || {};
        const targetAgent = req.target_agent;

        const onLog = (entry: LogEntry) => {
          if (targetAgent && entry.source_agent.toLowerCase() !== targetAgent.toLowerCase()) {
            return;
          }

          call.write({
            entry_id: entry.entry_id,
            level: entry.level,
            message: entry.message,
            tokens: entry.tokens,
            time: entry.time,
            source_agent: entry.source_agent,
            raw_token: entry.raw_token || "",
          });
        };

        eventBusService.on("log", onLog);

        call.on("cancelled", () => {
          eventBusService.off("log", onLog);
        });

        call.on("end", () => {
          eventBusService.off("log", onLog);
          call.end();
        });
      },

      // RPC: SubscribeAgentStatus(SubscriptionRequest) returns (stream AgentStatusNotification)
      SubscribeAgentStatus: (call: any) => {
        const onStatus = (notification: AgentStatusNotification) => {
          call.write(notification);
        };

        eventBusService.on("agent_status", onStatus);

        call.on("cancelled", () => {
          eventBusService.off("agent_status", onStatus);
        });

        call.on("end", () => {
          eventBusService.off("agent_status", onStatus);
          call.end();
        });
      },
    };
  }
}
