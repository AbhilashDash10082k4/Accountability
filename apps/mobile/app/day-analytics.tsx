import React, { useMemo } from "react";
import { ScrollView, View, Text, Pressable } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTaskStore } from "@/features/calendar/store/calendar-store";
import { TaskCard } from "@/features/tasks/components";
import { useFocusOSData } from "@/features/focusos/hooks/useFocusOSData";

export default function DayAnalyticsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = typeof params.date === "string" ? params.date : "";
  const tasks = useTaskStore((state) => state.tasks);
  const { tasks: focusTasks, projects } = useFocusOSData();
  const scheduledFocusTasks = useMemo(() => focusTasks.filter((task) => task.scheduledDate === date), [focusTasks, date]);
  const scheduledProjects = useMemo(() => projects.filter((project) => project.targetDate === date), [projects, date]);
  const updateTask = useTaskStore((state) => state.updateTask);
  const submitProof = useTaskStore((state) => state.submitProof);

  const dayTasks = useMemo(() => tasks.filter((task) => task.date === date), [tasks, date]);
  const completed = dayTasks.filter((task) => task.status === "COMPLETED").length;
  const inProgress = dayTasks.filter((task) => task.status === "IN_PROGRESS").length;
  const awaitingProof = dayTasks.filter((task) =>
    task.status === "PROOF_PENDING" || task.status === "VERIFICATION_PENDING",
  ).length;
  const pending = dayTasks.filter((task) => task.status === "PENDING").length;
  const totalMinutes = dayTasks.reduce((sum, task) => sum + Math.max(0, (task.endTime - task.startTime) * 60), 0) + scheduledFocusTasks.reduce((sum, task) => sum + task.plannedMinutes, 0);

  const title = date
    ? new Date(date + "T00:00:00").toLocaleDateString(undefined, {
        weekday: "long", month: "long", day: "numeric", year: "numeric",
      })
    : "Day analytics";

  return (
    <SafeAreaView className="flex-1 bg-[#051424]" edges={["top", "bottom"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-row items-center px-5 py-4 border-b border-white/10">
        <Pressable onPress={() => router.back()} className="mr-4 p-2 rounded-xl bg-white/5">
          <Ionicons name="arrow-back" size={20} color="#d4e4fa" />
        </Pressable>
        <View className="flex-1">
          <Text className="text-[10px] uppercase tracking-[2px] font-bold text-[#44e2cd]">Calendar analytics</Text>
          <Text className="mt-1 text-base font-bold text-[#d4e4fa]">{title}</Text>
        </View>
      </View>
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View className="flex-row flex-wrap gap-3 mb-6">
          {[
            ["Scheduled", dayTasks.length + scheduledFocusTasks.length, "#60a5fa"],
            ["Completed", completed, "#34d399"],
            ["In progress", inProgress, "#fbbf24"],
            ["Pending", pending, "#94a3b8"],
            ["Proof review", awaitingProof, "#22d3ee"],
            ["Planned time", `${Math.round(totalMinutes)} min`, "#c4b5fd"],
          ].map(([label, value, color]) => (
            <View key={String(label)} className="w-[47%] rounded-2xl border border-white/10 bg-[#0b1c2e] p-4">
              <Text className="text-[11px] text-white/55">{label}</Text>
              <Text style={{ color: String(color) }} className="mt-2 text-2xl font-bold">{value}</Text>
            </View>
          ))}
        </View>
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-base font-bold text-[#d4e4fa]">Tasks and proof status</Text>
          <Text className="text-xs text-white/45">{dayTasks.length} tasks</Text>
        </View>
        {dayTasks.length ? dayTasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onStart={(id) => updateTask(id, { status: "IN_PROGRESS" })}
            onSubmitProof={(id, type, data) => submitProof(id, type, data)}
          />
        )) : (
          <View className="items-center rounded-2xl border border-dashed border-white/15 py-12 px-6">
            <Ionicons name="calendar-outline" size={36} color="#64748b" />
            <Text className="mt-3 text-sm font-semibold text-[#d4e4fa]">No tasks scheduled</Text>
            <Text className="mt-1 text-center text-xs text-white/45">There are no task records for this date.</Text>
          </View>
        )}
        {scheduledProjects.length > 0 && (
          <View className="mt-6">
            <Text className="mb-3 text-base font-bold text-[#d4e4fa]">Scheduled projects</Text>
            {scheduledProjects.map((project) => (
              <View key={project.id} className="mb-2 rounded-xl border border-violet-300/15 bg-violet-300/5 p-4">
                <Text className="font-semibold text-[#d4e4fa]">{project.name}</Text>
                <Text className="mt-1 text-xs capitalize text-white/45">{project.status} · target date</Text>
              </View>
            ))}
          </View>
        )}
        {scheduledFocusTasks.length > 0 && (
          <View className="mt-6">
            <Text className="mb-3 text-base font-bold text-[#d4e4fa]">FocusOS scheduled tasks</Text>
            {scheduledFocusTasks.map((task) => (
              <View key={task.id} className="mb-2 rounded-xl border border-white/10 bg-[#0b1c2e] p-4">
                <Text className="font-semibold text-[#d4e4fa]">{task.title}</Text>
                <Text className="mt-1 text-xs capitalize text-white/45">{task.status} · {task.priority} · {task.plannedMinutes} min</Text>
              </View>
            ))}
          </View>
        )}
        <Text className="mt-4 text-[10px] leading-4 text-white/40">
          Completion is based on the existing task/proof status. A task is not counted as complete until its proof workflow marks it completed.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
