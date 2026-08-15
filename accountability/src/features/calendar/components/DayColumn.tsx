import { DayColumnProps } from "@/lib/interfaces";
import React from "react";
import { Pressable, View } from "react-native";
import { useDayColumnGestures } from "../hooks/use-day-column-gestures";
import { DraftOverlay } from "./DraftOverlay";
import DraggableEvent from "./DraggableEvent";

/** DayColumn — 24-hour event grid.
 * - Single TAP on hour row → creates 2-hour draft block
 * - LONG-PRESS + bidirectional pan → drag to define custom size
 * - Draft top/bottom handle → resize start/end
 * - Draft body → move entire block
 * - DraggableEvent → move saved tasks */
export default function DayColumn({
  selectedDate,
  tasks,
  hourHeight,
  setScrollEnabled,
  onDraftCreate,
  draftStart,
  draftEnd,
  onDraftMove,
  onDragToggle,
  onEventMove,
}: DayColumnProps) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const {
    gridPanResponder,
    topPanResponder,
    bottomPanResponder,
    bodyPanResponder,
    handleGridLongPress,
    handleHourTap,
  } = useDayColumnGestures({
    hourHeight,
    setScrollEnabled,
    onDraftCreate,
    draftStart,
    draftEnd,
    onDraftMove,
    onDragToggle,
  });

  const now = new Date();
  const isToday =
    selectedDate.getDate() === now.getDate() &&
    selectedDate.getMonth() === now.getMonth() &&
    selectedDate.getFullYear() === now.getFullYear();
  const nowTop = (now.getHours() + now.getMinutes() / 60) * hourHeight;

  return (
    <Pressable
      style={{ height: 24 * hourHeight }}
      className="relative"
      {...gridPanResponder?.panHandlers}
      onLongPress={handleGridLongPress}
      delayLongPress={400}
      android_ripple={null}
    >
      {/* Hour row grid lines — each row is tappable */}
      {hours.map((h) => (
        <Pressable
          key={h}
          onPress={() => handleHourTap(h)}
          style={{ height: hourHeight }}
          className="border-b border-white/5"
          android_ripple={{ color: "rgba(68,226,205,0.06)" }}
        />
      ))}

      {/* Events + Draft overlay */}
      <View className="absolute inset-0" pointerEvents="box-none">
        {/* Saved task events */}
        {tasks.map((evt) => (
          <DraggableEvent
            key={evt.id}
            event={evt}
            hourHeight={hourHeight}
            onDragToggle={(dragging) => {
              setScrollEnabled(!dragging);
              onDragToggle(dragging);
            }}
            onDragEnd={onEventMove}
          />
        ))}

        {/* Draft creation block */}
        {draftStart !== null && draftEnd !== null && (
          <DraftOverlay
            draftStart={draftStart}
            draftEnd={draftEnd}
            hourHeight={hourHeight}
            bodyPanResponder={bodyPanResponder}
            topPanResponder={topPanResponder}
            bottomPanResponder={bottomPanResponder}
          />
        )}

        {/* Current time indicator */}
        {isToday && (
          <View
            style={{ top: nowTop }}
            className="absolute left-0 right-0 flex-row items-center z-30 pointer-events-none"
          >
            <View className="w-2.5 h-2.5 rounded-full bg-[#44e2cd] -ml-[5px]" />
            <View className="h-[1.5px] flex-1 bg-[#44e2cd] opacity-70" />
          </View>
        )}
      </View>
    </Pressable>
  );
}
