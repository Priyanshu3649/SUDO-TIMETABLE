import { useState } from "react";

import { DataGrid } from "@/components/data-grid/DataGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useResourceMutations,
  useScheduleResources,
  useSchedules,
} from "@/features/schedules/schedule-hooks";
import { downloadTextFile } from "@/features/schedules/schedule-import-export";

export const RoomsPage = () => {
  const [roomNumber, setRoomNumber] = useState("");
  const [building, setBuilding] = useState("");
  const [capacity, setCapacity] = useState("40");
  const [maxConcurrentClasses, setMaxConcurrentClasses] = useState("1");
  const [newRoomType, setNewRoomType] = useState("");
  const resources = useScheduleResources();
  const mutations = useResourceMutations();
  const schedules = useSchedules({ status: "Published" });
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const rooms = resources.rooms.data ?? [];
  const todaySchedules = schedules.data?.filter((schedule) => schedule.dayOfWeek === today) ?? [];
  const roomTypes = [...new Set(rooms.map((room) => room.roomType))].sort();

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-normal">Classroom Availability</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Occupied rooms, available rooms, current class, and next available status.
        </p>
      </section>

      <form
        className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-[1fr_1fr_120px_120px_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          mutations.createRoom.mutate(
            {
              building,
              capacity: Number(capacity),
              maxConcurrentClasses: Number(maxConcurrentClasses) || 1,
              roomNumber,
              roomType: newRoomType,
            },
            {
              onSuccess: () => {
                setBuilding("");
                setCapacity("40");
                setMaxConcurrentClasses("1");
                setNewRoomType("");
                setRoomNumber("");
              },
            },
          );
        }}
      >
        <Input onChange={(event) => setRoomNumber(event.target.value)} placeholder="Room name" value={roomNumber} />
        <Input onChange={(event) => setBuilding(event.target.value)} placeholder="Building" value={building} />
        <Input onChange={(event) => setCapacity(event.target.value)} min={1} type="number" value={capacity} />
        <Input
          aria-label="Max concurrent classes"
          onChange={(event) => setMaxConcurrentClasses(event.target.value)}
          min={1}
          type="number"
          value={maxConcurrentClasses}
        />
        <Input onChange={(event) => setNewRoomType(event.target.value)} placeholder="Room type" value={newRoomType} />
        <Button disabled={!roomNumber || !building || !newRoomType || mutations.createRoom.isPending} type="submit">
          Add
        </Button>
      </form>
      <div className="flex justify-end">
        <Button
          onClick={() =>
            downloadTextFile({
              content: ["Room,Building,Capacity,Concurrent classes,Type", ...rooms.map((room) => `${room.roomNumber},${room.building},${room.capacity},${room.maxConcurrentClasses ?? 1},${room.roomType}`)].join("\n"),
              fileName: "rooms.csv",
              mimeType: "text/csv;charset=utf-8",
            })
          }
          type="button"
          variant="secondary"
        >
          Export CSV
        </Button>
      </div>

      <DataGrid
        title="Rooms"
        columns={[
          { key: "roomNumber", header: "Room" },
          { key: "building", header: "Building" },
          { key: "roomType", header: "Type", filterType: "select", filterOptions: roomTypes },
          { key: "capacity", header: "Capacity" },
          {
            key: "maxConcurrentClasses",
            header: "Concurrent",
            render: (row) => (
              <input
                aria-label={`Concurrent classes for ${row.roomNumber}`}
                className="w-16 border border-[#B8C4CC] bg-[#F8F7C9] px-2 py-0.5 text-xs text-center focus:outline-none focus:border-[#2454D7]"
                defaultValue={row.maxConcurrentClasses}
                min={1}
                type="number"
                onBlur={(event) => {
                  const value = Number(event.target.value) || 1;
                  if (value !== Number(row.maxConcurrentClasses)) {
                    mutations.updateRoom.mutate({
                      roomId: row.id,
                      values: { maxConcurrentClasses: value },
                    });
                  }
                }}
              />
            ),
          },
          { key: "status", header: "Today" },
          {
            key: "actions",
            header: "Actions",
            render: (row) => (
              <div onClick={(event) => event.stopPropagation()}>
                <Button
                  onClick={() => mutations.deleteRoom.mutate(row.id)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
        rows={rooms.map((room) => {
          const occupants = todaySchedules.filter((schedule) => schedule.roomId === room.id);
          const current = occupants[0];
          const concurrentCap = room.maxConcurrentClasses ?? 1;
          const peakOccupancy = Math.max(
            0,
            ...[...new Set(occupants.map((schedule) => schedule.timeSlotId))].map(
              (timeSlotId) =>
                new Set(
                  occupants
                    .filter((schedule) => schedule.timeSlotId === timeSlotId)
                    .map((schedule) => schedule.classId),
                ).size,
            ),
          );
          return {
            id: room.id,
            roomNumber: room.roomNumber,
            building: room.building,
            roomType: room.roomType,
            capacity: String(room.capacity),
            maxConcurrentClasses: String(concurrentCap),
            status: current
              ? `Occupied · ${current.subject.name} (${current.class.name}) · peak ${peakOccupancy}/${concurrentCap}`
              : `Available · cap ${concurrentCap}`,
            actions: "",
          };
        })}
      />
    </div>
  );
};
