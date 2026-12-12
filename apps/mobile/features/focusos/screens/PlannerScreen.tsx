import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTaskStore } from "@/features/calendar/store/calendar-store";
import { TaskCard } from "@/features/tasks/components";
import { toDateKey } from "@/features/calendar/utils/date-utils";
import { useFocusOSData } from "../hooks/useFocusOSData";

export default function PlannerScreen() {
  const router=useRouter();
  const legacyTasks=useTaskStore(s=>s.tasks);
  const updateTask=useTaskStore(s=>s.updateTask);
  const submitProof=useTaskStore(s=>s.submitProof);
  const {tasks,projects}=useFocusOSData();
  const [date,setDate]=useState(toDateKey(new Date()));
  const move=(delta:number)=>{const d=new Date(date+"T00:00:00");d.setDate(d.getDate()+delta);setDate(toDateKey(d));};
  const dayLegacy=useMemo(()=>legacyTasks.filter(t=>t.date===date).sort((a,b)=>a.startTime-b.startTime),[legacyTasks,date]);
  const dayFocus=useMemo(()=>tasks.filter(t=>t.scheduledDate===date),[tasks,date]);
  const dayProjects=useMemo(()=>projects.filter(p=>p.targetDate===date),[projects,date]);
  const carried=useMemo(()=>legacyTasks.filter(t=>t.date<date&&t.status!=="COMPLETED").sort((a,b)=>a.date.localeCompare(b.date)||a.startTime-b.startTime),[legacyTasks,date]);
  return <View className="flex-1 bg-[#051424]"><ScrollView contentContainerStyle={{padding:20,paddingBottom:100}}>
    <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">SCHEDULE</Text><Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">Planner</Text>
    <View className="mt-5 mb-5 flex-row items-center justify-between rounded-2xl border border-white/10 bg-[#0b1c2e] p-3"><Pressable onPress={()=>move(-1)} className="p-2"><Ionicons name="chevron-back" size={22} color="#d4e4fa"/></Pressable><View className="items-center"><Text className="font-bold text-[#d4e4fa]">{new Date(date+"T00:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</Text><Pressable onPress={()=>setDate(toDateKey(new Date()))}><Text className="mt-1 text-[11px] font-semibold text-[#44e2cd]">Jump to today</Text></Pressable></View><Pressable onPress={()=>move(1)} className="p-2"><Ionicons name="chevron-forward" size={22} color="#d4e4fa"/></Pressable></View>
    <Pressable onPress={()=>router.push({pathname:"/day-analytics",params:{date}})} className="mb-5 flex-row items-center justify-between rounded-xl border border-[#44e2cd]/20 bg-[#44e2cd]/5 p-4"><View><Text className="font-semibold text-[#44e2cd]">Open day analytics</Text><Text className="mt-1 text-xs text-white/45">Review tasks, completion and proof status</Text></View><Ionicons name="arrow-forward" size={18} color="#44e2cd"/></Pressable>
    {carried.length>0&&<><Text className="mb-3 text-xs font-bold uppercase tracking-wider text-rose-400">Carried forward · High priority</Text>{carried.map(task=><TaskCard key={task.id} task={task} isCarriedForward onStart={id=>updateTask(id,{status:"IN_PROGRESS"})} onSubmitProof={(id,type,data)=>submitProof(id,type,data)}/>)}</>}
    <Text className="mb-3 mt-2 text-xs font-bold uppercase tracking-wider text-white/50">Scheduled tasks</Text>
    {dayLegacy.map(task=><TaskCard key={task.id} task={task} onStart={id=>updateTask(id,{status:"IN_PROGRESS"})} onSubmitProof={(id,type,data)=>submitProof(id,type,data)}/>)}
    {dayFocus.map(task=><View key={task.id} className="mb-2 rounded-xl border border-white/10 bg-[#0b1c2e] p-4"><Text className="font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{task.status} · {task.priority} · {task.plannedMinutes} min</Text></View>)}
    {dayLegacy.length+dayFocus.length===0&&<Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-white/45">No scheduled tasks for this day.</Text>}
    <Text className="mb-3 mt-5 text-xs font-bold uppercase tracking-wider text-white/50">Scheduled projects</Text>
    {dayProjects.length?dayProjects.map(project=><View key={project.id} className="mb-2 rounded-xl border border-violet-300/15 bg-violet-300/5 p-4"><View className="flex-row items-center gap-2"><Ionicons name="folder-outline" size={16} color="#bdc2ff"/><Text className="font-semibold text-[#d4e4fa]">{project.name}</Text></View><Text className="mt-1 text-xs capitalize text-white/45">{project.status} · target date</Text></View>):<Text className="text-xs text-white/35">No projects target this day.</Text>}
  </ScrollView></View>;
}
