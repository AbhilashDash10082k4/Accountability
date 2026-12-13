import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { toDateKey } from "@/features/calendar/utils/date-utils";
import { useFocusOSData } from "../hooks/useFocusOSData";

export default function PlannerScreen() {
  const {tasks,projects,updateTask,updateTaskStatus,createTask}=useFocusOSData();
  const [date,setDate]=useState(toDateKey(new Date()));
  const [showAdd,setShowAdd]=useState(false);
  const move=(delta:number)=>{const d=new Date(date+"T00:00:00");d.setDate(d.getDate()+delta);setDate(toDateKey(d));};
  const dayTasks=useMemo(()=>tasks.filter(t=>t.scheduledDate===date).sort((a,b)=>(a.scheduledStart??"99:99").localeCompare(b.scheduledStart??"99:99")),[tasks,date]);
  const carryForward=useMemo(()=>tasks.filter(t=>t.status!=="completed"&&t.scheduledDate!==null&&t.scheduledDate<date),[tasks,date]);
  const dayProjects=useMemo(()=>projects.filter(p=>p.targetDate===date),[projects,date]);
  const changeSchedule=async(task:(typeof tasks)[number],scheduledDate:string|null)=>{
    try{await updateTask(task,{scheduledDate});}catch(e){Alert.alert("Reschedule failed",e instanceof Error?e.message:"Try again.");}
  };
  const dateLabel=new Date(date+"T00:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  return <View className="flex-1 bg-[#051424]"><ScrollView contentContainerStyle={{padding:20,paddingBottom:100}}>
    <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">SCHEDULE</Text><Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">Planner</Text>
    <View className="mb-5 mt-5 flex-row items-center justify-between rounded-2xl border border-white/10 bg-[#0b1c2e] p-3"><Pressable onPress={()=>move(-1)} className="p-2"><Ionicons name="chevron-back" size={22} color="#d4e4fa"/></Pressable><View className="items-center"><Text className="font-bold text-[#d4e4fa]">{dateLabel}</Text><Pressable onPress={()=>setDate(toDateKey(new Date()))}><Text className="mt-1 text-[11px] font-semibold text-[#44e2cd]">Jump to today</Text></Pressable></View><Pressable onPress={()=>move(1)} className="p-2"><Ionicons name="chevron-forward" size={22} color="#d4e4fa"/></Pressable></View>
    <View className="mb-3 flex-row items-center justify-between"><Text className="text-xs font-bold uppercase tracking-wider text-white/50">Scheduled tasks</Text><Pressable onPress={()=>setShowAdd(true)}><Text className="text-xs font-semibold text-[#44e2cd]">+ Add task</Text></Pressable></View>
    {dayTasks.map(task=><View key={task.id} className="mb-2 rounded-xl border border-white/10 bg-[#0b1c2e] p-4"><View className="flex-row items-center"><Pressable onPress={()=>void updateTaskStatus(task,task.status==="completed"?"todo":"completed")}><Ionicons name={task.status==="completed"?"checkmark-circle":"ellipse-outline"} size={20} color={task.status==="completed"?"#44e2cd":"#8ca0b8"}/></Pressable><View className="ml-3 flex-1"><Text className="font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{task.scheduledStart??"No start"}{task.scheduledEnd?" – "+task.scheduledEnd:""} · {task.status} · {task.plannedMinutes} min</Text></View><Pressable onPress={()=>void changeSchedule(task,null)} className="p-2"><Ionicons name="calendar-clear-outline" size={17} color="#fb7185"/></Pressable><Pressable onPress={()=>void changeSchedule(task,(()=>{const d=new Date(date+"T00:00:00");d.setDate(d.getDate()+1);return toDateKey(d)})())} className="p-2"><Ionicons name="arrow-forward-circle-outline" size={19} color="#44e2cd"/></Pressable></View></View>)}
    {dayTasks.length===0&&<Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-white/45">No scheduled tasks for this day.</Text>}
    <Text className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-amber-300/80">Carried-forward · overdue scheduled tasks</Text>
    {carryForward.length?carryForward.map(task=><View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-amber-300/15 bg-amber-300/5 p-3"><View className="flex-1"><Text className="font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-[11px] text-white/40">Previously scheduled {task.scheduledDate}</Text></View><Pressable onPress={()=>void changeSchedule(task,date)} className="rounded-lg bg-[#44e2cd]/15 px-3 py-2"><Text className="text-xs font-semibold text-[#44e2cd]">Move here</Text></Pressable></View>):<Text className="text-xs text-white/35">No earlier unfinished scheduled tasks.</Text>}
    <Text className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-white/50">Scheduled projects</Text>
    {dayProjects.length?dayProjects.map(project=><View key={project.id} className="mb-2 rounded-xl border border-violet-300/15 bg-violet-300/5 p-4"><View className="flex-row items-center gap-2"><Ionicons name="folder-outline" size={16} color="#bdc2ff"/><Text className="font-semibold text-[#d4e4fa]">{project.name}</Text></View><Text className="mt-1 text-xs capitalize text-white/45">{project.status} · target date</Text></View>):<Text className="text-xs text-white/35">No projects target this day.</Text>}
  </ScrollView>
  {showAdd?<View className="absolute inset-0 justify-center bg-black/70 px-5"><View className="rounded-2xl border border-white/10 bg-[#0b1c2e] p-5"><Text className="text-lg font-bold text-[#d4e4fa]">Create task for {date}</Text><Text className="mt-2 text-xs text-white/45">Use Today to set exact start and end times. This creates an unscheduled task assigned to the selected date.</Text><Pressable onPress={()=>{setShowAdd(false);void createTask("New task",null,null,date).catch(e=>Alert.alert("Create failed",String(e)));}} className="mt-4 items-center rounded-xl bg-[#44e2cd] p-3"><Text className="font-bold text-[#051424]">Create task</Text></Pressable><Pressable onPress={()=>setShowAdd(false)} className="mt-2 items-center p-3"><Text className="text-sm text-white/60">Cancel</Text></Pressable></View></View>:null}
  </View>;
}
