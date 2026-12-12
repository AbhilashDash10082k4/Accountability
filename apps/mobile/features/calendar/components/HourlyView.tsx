import React, { memo, useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, Animated, Pressable, Modal, TextInput } from "react-native";
import { HourlyViewProps } from "@/lib/interfaces";
import { days } from "@/constants/months";
import { toDateKey, formatHourLabel } from "../utils/date-utils";
import DayColumn from "./DayColumn";


/** HourlyView — single ScrollView: time-label column + event grid side by side.
 * Both scroll together — no sync needed. DayColumn handles tap/drag. */
function HourlyView({
  selectedDate,
  tasks,
  carriedForwardTasks = [],
  onAddTask,
  onMoveTask,
  onDeleteTask,
  draftStart,
  setDraftStart,
  draftEnd,
  setDraftEnd,
  isDragging,
  setIsDragging,
}: HourlyViewProps) {
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const hourHeight = 80;
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const showPopup = draftStart !== null && draftEnd !== null;

  const timelinePaddingBottom = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(timelinePaddingBottom, {
      toValue: showPopup && !isDragging ? 280 : 0,
      useNativeDriver: false,
      damping: 20,
      stiffness: 200,
    }).start();
  }, [showPopup, isDragging]);

  const dayName = days[selectedDate.getDay()];
  const dateNum = selectedDate.getDate();

  const handleDraftMove = (start: number, end: number) => {
    setDraftStart(start);
    setDraftEnd(end);
  };

  const handleClose = () => {
    setDraftStart(null);
    setDraftEnd(null);
  };

  const handleSave = (
    title: string,
    description: string,
    startHour: number,
    endHour: number,
  ) => {
    onAddTask({
      title,
      description,
      startTime: startHour,
      endTime: endHour,
      date: toDateKey(selectedDate),
      type: "task",
      status: "PENDING",
    });
    handleClose();
  };

  const handleDraftCreate = (start: number, end: number) => {
    setDraftStart(start);
    setDraftEnd(end);
  };

  return (
    <View className="flex-1 bg-[#051424]">
      {carriedForwardTasks.length > 0 && (
        <View className="px-4 pt-3 pb-1 border-b border-rose-400/15">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[11px] font-bold uppercase tracking-wider text-rose-400">Carried forward · High priority</Text>
            <Text className="text-[10px] text-white/45">{carriedForwardTasks.length} open</Text>
          </View>
          {carriedForwardTasks.map((task) => (
            <View key={task.id} className="mb-2 flex-row items-center justify-between rounded-xl border border-rose-400/20 bg-rose-400/5 px-3 py-2">
              <View className="flex-1 pr-2">
                <Text numberOfLines={1} className="text-sm font-semibold text-[#d4e4fa]">{task.title}</Text>
                <Text className="text-[10px] text-rose-300">High priority · carried from {task.date}</Text>
              </View>
              <Text className="text-[10px] text-white/50">{task.status.replace("_", " ")}</Text>
            </View>
          ))}
        </View>
      )}
      {/* Date chip header */}
      <View className="flex-row items-center px-4 py-2.5 border-b border-white/5 bg-[#051424]">
        <Text className="text-xs font-semibold text-white/60 uppercase mr-2.5 tracking-wider">
          {dayName}
        </Text>
        <View className="w-8 h-8 rounded-full bg-[#44e2cd] items-center justify-center">
          <Text className="text-sm font-bold text-[#00201c]">
            {dateNum}
          </Text>
        </View>
      </View>

      {/* Single ScrollView — time labels + grid together */}
      <Animated.View style={{ flex: 1, marginBottom: timelinePaddingBottom }}>
        <ScrollView
          scrollEnabled={scrollEnabled}
          showsVerticalScrollIndicator={false}
          className="flex-1 bg-[#051424]"
          contentContainerStyle={{ height: 24 * hourHeight }}
        >
          <View style={{ height: 24 * hourHeight }} className="flex-row">

            {/* Time label column — fixed 56px width */}
            <View className="w-14 border-r border-white/5">
              {hours.map((h) => (
                <View
                  key={h}
                  style={{ height: hourHeight }}
                  className="justify-start pt-1.5 px-2"
                >
                  <Text className="text-[10px] font-semibold text-white/45">
                    {formatHourLabel(h)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Event grid column — fills remaining width */}
            <View className="flex-1">
              <DayColumn
                selectedDate={selectedDate}
                tasks={tasks}
                hourHeight={hourHeight}
                scrollEnabled={scrollEnabled}
                setScrollEnabled={setScrollEnabled}
                draftStart={draftStart}
                draftEnd={draftEnd}
                onDraftMove={handleDraftMove}
                onDraftCreate={handleDraftCreate}
                onDragToggle={(dragging) => {
                  setScrollEnabled(!dragging);
                  setIsDragging(dragging);
                }}
                onEventMove={(id, s, e) => onMoveTask(id, s, e)}
              />
            </View>

          </View>
        </ScrollView>
      </Animated.View>

      {/* Standard task editor. AddTaskPopup remains available as legacy source only. */}
      <Modal visible={showPopup} transparent animationType="slide" onRequestClose={handleClose}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl border-t border-white/10 bg-[#0d1f33] px-5 pt-5 pb-8">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="text-lg font-bold text-[#d4e4fa]">New task</Text>
                <Text className="mt-1 text-xs text-white/55">{days[selectedDate.getDay()]}, {selectedDate.toLocaleDateString()}</Text>
              </View>
              <Pressable onPress={handleClose} className="rounded-full bg-white/10 px-3 py-2"><Text className="text-white">Close</Text></Pressable>
            </View>
            <TextInput value={draftTitle} onChangeText={setDraftTitle} placeholder="Task title" placeholderTextColor="#8190a4" className="mb-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-[#d4e4fa]" />
            <TextInput value={draftDescription} onChangeText={setDraftDescription} placeholder="Description (optional)" placeholderTextColor="#8190a4" multiline className="mb-4 min-h-20 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-[#d4e4fa]" />
            <View className="mb-4 flex-row justify-between">
              <Text className="text-xs text-white/65">Start: {formatHourLabel(draftStart ?? 8)}</Text>
              <Text className="text-xs text-white/65">End: {formatHourLabel(draftEnd ?? 10)}</Text>
            </View>
            <Pressable disabled={!draftTitle.trim()} onPress={() => { onAddTask({ title: draftTitle.trim(), description: draftDescription.trim(), startTime: draftStart ?? 8, endTime: draftEnd ?? 10, date: toDateKey(selectedDate), type: "task", status: "PENDING" }); setDraftTitle(""); setDraftDescription(""); handleClose(); }} className={`items-center rounded-xl py-3 ${draftTitle.trim() ? "bg-[#5b8def]" : "bg-white/10"}`}>
              <Text className="text-sm font-bold text-white">Save task</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default memo(HourlyView);
