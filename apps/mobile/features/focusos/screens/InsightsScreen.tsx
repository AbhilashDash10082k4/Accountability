import React, { useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTaskStore } from "@/features/calendar/store/calendar-store";
import { useFocusOSData } from "../hooks/useFocusOSData";

export default function InsightsScreen(){
 const legacy=useTaskStore(s=>s.tasks);
 const {tasks,goals,projects}=useFocusOSData();
 const today=new Date().toISOString().slice(0,10);
 const todayLegacy=legacy.filter(t=>t.date===today);
 const todayFocus=tasks.filter(t=>t.scheduledDate===today);
 const completedLegacy=todayLegacy.filter(t=>t.status==="COMPLETED").length;
 const completedFocus=todayFocus.filter(t=>t.status==="completed").length;
 const completedTotal=completedLegacy+completedFocus;
 const total=todayLegacy.length+todayFocus.length;
 const open=tasks.filter(t=>t.status!=="completed").length+legacy.filter(t=>t.status!=="COMPLETED").length;
 const focusMinutes=useMemo(()=>tasks.reduce((sum,t)=>sum+(t.status==="completed"?t.plannedMinutes:0),0),[tasks]);
 const stats=[{label:"Today's tasks",value:total,icon:"calendar-outline" as const},{label:"Completed today",value:completedTotal,icon:"checkmark-circle-outline" as const},{label:"Open tasks",value:open,icon:"hourglass-outline" as const},{label:"Tracked planned time",value:`${focusMinutes} min`,icon:"time-outline" as const}];
 return <View className="flex-1 bg-[#051424]"><ScrollView contentContainerStyle={{padding:20,paddingBottom:100}}>
  <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">PERFORMANCE</Text><Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">Insights</Text><Text className="mt-1 text-xs text-white/45">A snapshot of your execution and long-term progress.</Text>
  <View className="mt-5 flex-row flex-wrap gap-3">{stats.map(item=><View key={item.label} className="w-[48%] rounded-2xl border border-white/10 bg-[#0b1c2e] p-4"><Ionicons name={item.icon} size={18} color="#44e2cd"/><Text className="mt-3 text-xs text-white/50">{item.label}</Text><Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">{item.value}</Text></View>)}</View>
  <View className="mt-5 rounded-2xl border border-white/10 bg-[#0b1c2e] p-4"><Text className="text-base font-bold text-[#d4e4fa]">Today's completion</Text><View className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><View className="h-full bg-[#44e2cd]" style={{width:`${total?completedTotal/total*100:0}%`}}/></View><Text className="mt-2 text-xs text-white/45">{total?Math.round(completedTotal/total*100):0}% complete · {completedTotal} of {total} scheduled tasks</Text></View>
  <Text className="mb-3 mt-6 text-base font-bold text-[#d4e4fa]">Long-term progress</Text>
  {goals.map(goal=>{const linkedProjects=projects.filter(p=>p.goalId===goal.id);const linkedTasks=tasks.filter(t=>t.goalId===goal.id||linkedProjects.some(p=>p.id===t.projectId));const pct=linkedTasks.length?Math.round(linkedTasks.filter(t=>t.status==="completed").length/linkedTasks.length*100):goal.progressPercent;return <View key={goal.id} className="mb-3 rounded-xl border border-white/10 bg-[#0b1c2e] p-4"><Text className="font-semibold text-[#d4e4fa]">{goal.title}</Text><View className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><View className="h-full bg-[#44e2cd]" style={{width:`${pct}%`}}/></View><Text className="mt-2 text-[11px] text-white/45">{pct}% · {linkedProjects.length} projects · {linkedTasks.length} tasks</Text></View>})}
  <View className="mt-2 rounded-xl border border-white/10 bg-[#0b1c2e] p-4"><Text className="text-xs leading-5 text-white/45">These metrics use locally stored task and project records. Focus time is not yet calculated from session records, so planned minutes are shown separately and are not represented as measured focus time.</Text></View>
 </ScrollView></View>;
}
