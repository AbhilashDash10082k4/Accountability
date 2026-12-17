import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { toDateKey } from "@/features/calendar/utils/date-utils";
import { useFocusOSData } from "../hooks/useFocusOSData";

export default function PlannerScreen() {
  const { tasks, projects, loading, error, updateTask, updateTaskStatus, createTask } = useFocusOSData();
  const [date, setDate] = useState(toDateKey(new Date()));
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<(typeof tasks)[number] | null>(null);
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");

  const openCreate = () => { setEditing(null); setTitle(""); setStart("09:00"); setEnd("10:00"); setShowAdd(true); };
  const openEdit = (task: (typeof tasks)[number]) => { setEditing(task); setTitle(task.title); setStart(task.scheduledStart ?? "09:00"); setEnd(task.scheduledEnd ?? "10:00"); setShowAdd(true); };
  const saveTask = async () => {
    const valid = (v: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
    if (!title.trim()) { Alert.alert("Title required", "Enter a task title."); return; }
    if (!valid(start) || !valid(end) || end <= start) { Alert.alert("Invalid time", "Use 24-hour HH:mm and make end later than start."); return; }
    const duration = (Number(end.slice(0, 2)) * 60 + Number(end.slice(3))) - (Number(start.slice(0, 2)) * 60 + Number(start.slice(3)));
    try {
      if (editing) await updateTask(editing, { title: title.trim(), scheduledDate: date, scheduledStart: start, scheduledEnd: end, plannedMinutes: duration, estimatedMinutes: duration });
      else await createTask(title.trim(), null, null, date, start, end);
      setShowAdd(false); setEditing(null);
    } catch (e) { Alert.alert("Save failed", e instanceof Error ? e.message : "Try again."); }
  };

  const move = (delta: number) => { const d = new Date(date + "T00:00:00"); d.setDate(d.getDate() + delta); setDate(toDateKey(d)); };
  const dayTasks = useMemo(() => tasks.filter(t => t.scheduledDate === date).sort((a, b) => (a.scheduledStart ?? "99:99").localeCompare(b.scheduledStart ?? "99:99")), [tasks, date]);
  const carryForward = useMemo(() => tasks.filter(t => t.status !== "completed" && t.scheduledDate !== null && t.scheduledDate < date), [tasks, date]);
  const unscheduledTasks = useMemo(() => tasks.filter(t => !t.scheduledDate && t.status !== "completed"), [tasks]);
  const dayProjects = useMemo(() => projects.filter(p => p.targetDate === date), [projects, date]);
  const changeSchedule = async (task: (typeof tasks)[number], scheduledDate: string | null) => {
    try { await updateTask(task, { scheduledDate }); }
    catch (e) { Alert.alert("Reschedule failed", e instanceof Error ? e.message : "Try again."); }
  };
  const dateLabel = new Date(date + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  if (loading) return <View className="flex-1 items-center justify-center bg-[#0b1018]"><ActivityIndicator color="#5b91e8" /></View>;

  return (
    <View className="flex-1 bg-[#0b1018]">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#5b91e8]">PLAN & ORGANIZE</Text>
        <Text className="mt-1 text-2xl font-bold text-[#e9edf5]">Planner</Text>
        <Text className="mt-1 text-xs text-white/45">Schedule your work and manage every open task.</Text>
        {error ? <Text className="mt-3 text-sm text-rose-400">{error}</Text> : null}

        <View className="mb-5 mt-5 flex-row items-center justify-between rounded-2xl border border-white/10 bg-[#111a27] p-3">
          <Pressable onPress={() => move(-1)} className="p-2"><Ionicons name="chevron-back" size={22} color="#e9edf5" /></Pressable>
          <View className="items-center"><Text className="font-bold text-[#e9edf5]">{dateLabel}</Text><Pressable onPress={() => setDate(toDateKey(new Date()))}><Text className="mt-1 text-[11px] font-semibold text-[#5b91e8]">Jump to today</Text></Pressable></View>
          <Pressable onPress={() => move(1)} className="p-2"><Ionicons name="chevron-forward" size={22} color="#e9edf5" /></Pressable>
        </View>

        <View className="mb-3 flex-row items-center justify-between"><Text className="text-xs font-bold uppercase tracking-wider text-white/50">Scheduled tasks · {dayTasks.length}</Text><Pressable onPress={openCreate}><Text className="text-xs font-semibold text-[#5b91e8]">+ Add task</Text></Pressable></View>
        {dayTasks.map(task => (
          <View key={task.id} className="mb-2 rounded-xl border border-white/10 bg-[#111a27] p-4">
            <View className="flex-row items-center">
              <Pressable onPress={() => void updateTaskStatus(task, task.status === "completed" ? "todo" : "completed")}><Ionicons name={task.status === "completed" ? "checkmark-circle" : "ellipse-outline"} size={20} color={task.status === "completed" ? "#5b91e8" : "#8ca0b8"} /></Pressable>
              <View className="ml-3 flex-1"><Text className="font-semibold text-[#e9edf5]">{task.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{task.scheduledStart ?? "No start"}{task.scheduledEnd ? " – " + task.scheduledEnd : ""} · {task.status} · {task.plannedMinutes} min</Text></View>
              <Pressable onPress={() => openEdit(task)} className="p-2"><Ionicons name="create-outline" size={17} color="#5b91e8" /></Pressable>
              <Pressable onPress={() => void changeSchedule(task, null)} className="p-2"><Ionicons name="calendar-clear-outline" size={17} color="#fb7185" /></Pressable>
              <Pressable onPress={() => { const d = new Date(date + "T00:00:00"); d.setDate(d.getDate() + 1); void changeSchedule(task, toDateKey(d)); }} className="p-2"><Ionicons name="arrow-forward-circle-outline" size={19} color="#5b91e8" /></Pressable>
            </View>
          </View>
        ))}
        {dayTasks.length === 0 && <Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-white/45">Nothing scheduled for this day. Add a task or schedule one below.</Text>}

        <Text className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-amber-300/80">Carried forward · {carryForward.length}</Text>
        {carryForward.length ? carryForward.map(task => (
          <View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-amber-300/15 bg-amber-300/5 p-3">
            <View className="flex-1"><Text className="font-semibold text-[#e9edf5]">{task.title}</Text><Text className="mt-1 text-[11px] text-white/40">Previously scheduled {task.scheduledDate}</Text></View>
            <Pressable onPress={() => void changeSchedule(task, date)} className="rounded-lg bg-[#5b91e8]/15 px-3 py-2"><Text className="text-xs font-semibold text-[#5b91e8]">Move here</Text></Pressable>
          </View>
        )) : <Text className="text-xs text-white/35">No overdue scheduled tasks.</Text>}

        <Text className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-white/55">Unscheduled tasks · {unscheduledTasks.length}</Text>
        {unscheduledTasks.length ? unscheduledTasks.map(task => (
          <View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#111a27] p-3">
            <Pressable onPress={() => void updateTaskStatus(task, "completed")} className="mr-3"><Ionicons name="ellipse-outline" size={20} color="#8ca0b8" /></Pressable>
            <View className="flex-1"><Text className="font-semibold text-[#e9edf5]">{task.title}</Text><Text className="mt-1 text-[11px] capitalize text-white/40">{task.priority} · {task.estimatedMinutes} min</Text></View>
            <Pressable onPress={() => void changeSchedule(task, date)} className="rounded-lg bg-[#5b91e8]/15 px-3 py-2"><Text className="text-xs font-semibold text-[#5b91e8]">Schedule</Text></Pressable>
          </View>
        )) : <Text className="text-xs text-white/35">All open tasks have a scheduled date.</Text>}

        <Text className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-white/50">Projects due this day</Text>
        {dayProjects.length ? dayProjects.map(project => <View key={project.id} className="mb-2 rounded-xl border border-violet-300/15 bg-violet-300/5 p-4"><View className="flex-row items-center gap-2"><Ionicons name="folder-outline" size={16} color="#bdc2ff" /><Text className="font-semibold text-[#e9edf5]">{project.name}</Text></View><Text className="mt-1 text-xs capitalize text-white/45">{project.status} · target date</Text></View>) : <Text className="text-xs text-white/35">No projects target this day.</Text>}
      </ScrollView>

      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <View className="flex-1 justify-center bg-black/70 px-5"><View className="rounded-2xl border border-white/10 bg-[#111a27] p-5">
          <Text className="text-lg font-bold text-[#e9edf5]">{editing ? "Edit task" : "Add task"} · {date}</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="Task title" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white" />
          <View className="mt-3 flex-row gap-3">
            <View className="flex-1"><Text className="mb-1 text-xs text-white/50">Start</Text><TextInput value={start} onChangeText={setStart} placeholder="09:00" placeholderTextColor="#64748b" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white" /></View>
            <View className="flex-1"><Text className="mb-1 text-xs text-white/50">End</Text><TextInput value={end} onChangeText={setEnd} placeholder="10:00" placeholderTextColor="#64748b" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white" /></View>
          </View>
          <Pressable onPress={() => void saveTask()} className="mt-4 items-center rounded-xl bg-[#5b91e8] p-3"><Text className="font-bold text-[#0b1018]">Save task</Text></Pressable>
          <Pressable onPress={() => setShowAdd(false)} className="mt-2 items-center p-3"><Text className="text-sm text-white/60">Cancel</Text></Pressable>
        </View></View>
      </Modal>
    </View>
  );
}
