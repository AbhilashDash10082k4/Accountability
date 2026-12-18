export interface AllocationTask {
  id: string;
  durationMinutes: number;
}

export interface TimeInterval {
  startMinute: number;
  endMinute: number;
}

export interface Allocation {
  taskId: string;
  startMinute: number;
  endMinute: number;
}

/**
 * Deterministic port of desktop src-tauri/src/scheduler.rs.
 * Input task order is significant: callers sort by priority/due date first.
 * Locked intervals are reserved before allocating tasks.
 */
export function allocateTimeBlocks(
  tasks: readonly AllocationTask[],
  lockedIntervals: readonly TimeInterval[],
  dayStartMinute: number,
  dayEndMinute: number,
  dailyTargetMinutes: number,
  breakMinutes: number,
): Allocation[] {
  if (dayEndMinute <= dayStartMinute || dailyTargetMinutes <= 0) return [];

  const occupied = lockedIntervals
    .map(({ startMinute, endMinute }) => ({
      startMinute: Math.max(startMinute, dayStartMinute),
      endMinute: Math.min(endMinute, dayEndMinute),
    }))
    .filter(({ startMinute, endMinute }) => endMinute > startMinute)
    .sort((a, b) => a.startMinute - b.startMinute);

  let allocatedMinutes = occupied.reduce(
    (total, interval) => total + interval.endMinute - interval.startMinute,
    0,
  );
  let cursor = dayStartMinute;
  const allocations: Allocation[] = [];

  for (const task of tasks) {
    const duration = task.durationMinutes;
    if (duration <= 0 || allocatedMinutes + duration > dailyTargetMinutes) continue;

    while (true) {
      const collision = occupied.find(
        (interval) => interval.startMinute < cursor + duration && interval.endMinute > cursor,
      );
      if (!collision) break;
      cursor = collision.endMinute;
    }

    if (cursor + duration > dayEndMinute) continue;

    const allocation = {
      taskId: task.id,
      startMinute: cursor,
      endMinute: cursor + duration,
    };
    occupied.push({ startMinute: allocation.startMinute, endMinute: allocation.endMinute });
    occupied.sort((a, b) => a.startMinute - b.startMinute);
    allocatedMinutes += duration;
    cursor = allocation.endMinute + Math.max(0, breakMinutes);
    allocations.push(allocation);
  }

  return allocations;
}
