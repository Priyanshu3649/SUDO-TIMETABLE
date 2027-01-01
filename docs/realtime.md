# Real-Time Updates

> Status verified against code: 2026-12-29

Socket.IO is attached to the Express HTTP server at startup. Authenticated clients connect after session restoration and listen for workflow events. The server publishes events through the `emitRealtimeEvent` helper (`server/src/utils/realtime.ts`), which wraps `getSocketServer().emit(...)`.

## Events

- `schedule.updated`: published schedule changed after admin approval or direct admin edit.
- `request.created`: teacher submitted a schedule request.
- `request.updated`: request was updated, approved, rejected, or cancelled.
- `notification.created`: user notification was created.

## Client Behavior

The React `RealtimeProvider` invalidates TanStack Query caches when events arrive:

- `schedules`
- `schedule-requests`
- `notifications`
- `audit-logs`

This keeps calendars, approval queues, notification counts, and admin widgets current without manual refresh.

```mermaid
sequenceDiagram
  participant Admin
  participant API
  participant Socket
  participant Client

  Admin->>API: Approve request
  API->>API: Update Schedule
  API->>Socket: emit schedule.updated
  Socket-->>Client: schedule.updated
  Client->>Client: Invalidate schedule queries
  Client->>API: Refetch latest schedules
```

## Notes

The current implementation broadcasts workflow events globally using the default single-node Socket.IO server. There is **no Redis adapter**, so events are not fanned out across multiple server instances. User-specific filtering still happens at the API level when clients refetch their notifications and requests. Future hardening can add a Redis adapter and authenticated Socket.IO rooms per user and role.
