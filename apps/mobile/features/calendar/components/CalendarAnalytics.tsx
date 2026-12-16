import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOSData } from "@/features/focusos/hooks/useFocusOSData";

const keyOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const dateFromKey = (key: string) => new Date(key + "T00:00:00");
const shiftMonth = (date: Date, amount: number) => new Date(date.getFullYear(), date.getMonth()+amount, 1);
const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds/60);
  return minutes >= 60 ? `${Math.floor(minutes/60)}h ${minutes%60}m` : `${minutes}m`;
};

export default function CalendarAnalytics() {
  const { tasks, sessions, loading, error } = useFocusOSData();
  const [month, setMonth] = useState(() => { const now=new Date(); return new Date(now.getFullYear(),now.getMonth(),1); });
  const [selected, setSelected] = useState(keyOf(new Date()));
  const monthLabel = month.toLocaleDateString(undefined,{month:"long",year:"numeric"});
  const cells = useMemo(() => {
    const offset=(month.getDay()+6)%7;
    const count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    const values:(Date|null)[]=[...Array.from({length:offset},()=>null),...Array.from({length:count},(_,i)=>new Date(month.getFullYear(),month.getMonth(),i+1))];
    while(values.length%7) values.push(null);
    return values;
  },[month]);
  const selectedTasks = tasks.filter(t=>t.scheduledDate===selected || t.dueDate===selected);
  const selectedSessions = sessions.filter(s=>keyOf(new Date(s.startedAt))===selected);
  const plannedMinutes=selectedTasks.filter(t=>t.scheduledDate===selected).reduce((sum,t)=>sum+(t.plannedMinutes||t.estimatedMinutes||0),0);
  const recordedSeconds=selectedSessions.reduce((sum,s)=>sum+s.elapsedSeconds,0);
  const completedOnDay=tasks.filter(t=>t.status==="completed"&&t.completedAt&&keyOf(new Date(t.completedAt))===selected);
  const summaryFor=(key:string)=>{
    const scheduled=tasks.filter(t=>t.scheduledDate===key).length;
    const completed=tasks.filter(t=>t.status==="completed"&&t.completedAt&&keyOf(new Date(t.completedAt))===key).length;
    const due=tasks.filter(t=>t.dueDate===key).length;
    const hasSessions=sessions.some(s=>keyOf(new Date(s.startedAt))===key);
    return {scheduled,completed,due,hasSessions};
  };
  const goToday=()=>{const now=new Date();setMonth(new Date(now.getFullYear(),now.getMonth(),1));setSelected(keyOf(now));};
  return <View className="flex-1 bg-[#051424]">
    <ScrollView contentContainerStyle={{padding:18,paddingBottom:110}}>
      <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">TIME AND PROGRESS</Text>
      <Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">Calendar analytics</Text>
      <Text className="mt-1 text-xs text-white/45">Scheduled work, deadlines, completions and recorded session time.</Text>
      {error?<Text className="mt-3 text-xs text-rose-400">{error}</Text>:null}
      <View className="mt-5 rounded-2xl border border-white/10 bg-[#0b1c2e] p-3">
        <View className="mb-4 flex-row items-center justify-between">
          <Pressable onPress={()=>setMonth(m=>shiftMonth(m,-1))} className="p-2"><Ionicons name="chevron-back" size={20} color="#d4e4fa"/></Pressable>
          <View className="items-center"><Text className="font-bold text-[#d4e4fa]">{monthLabel}</Text><Pressable onPress={goToday}><Text className="mt-1 text-[11px] font-semibold text-[#44e2cd]">Today</Text></Pressable></View>
          <Pressable onPress={()=>setMonth(m=>shiftMonth(m,1))} className="p-2"><Ionicons name="chevron-forward" size={20} color="#d4e4fa"/></Pressable>
        </View>
        <View className="mb-2 flex-row">{["M","T","W","T","F","S","S"].map((d,i)=><Text key={i} className="flex-1 text-center text-[10px] font-semibold text-white/40">{d}</Text>)}</View>
        {Array.from({length:cells.length/7},(_,row)=><View key={row} className="mb-1 flex-row">{cells.slice(row*7,row*7+7).map((date,i)=>{
          if(!date)return <View key={i} className="flex-1 aspect-square"/>;
          const key=keyOf(date),summary=summaryFor(key),active=key===selected,isToday=key===keyOf(new Date());
          return <Pressable key={key} onPress={()=>setSelected(key)} className={`m-[2px] flex-1 aspect-square items-center justify-center rounded-xl ${active?"bg-[#44e2cd]":isToday?"border border-[#44e2cd]/50":"bg-white/[0.03]"}`}>
            <Text className={`text-xs font-semibold ${active?"text-[#051424]":date.getMonth()===month.getMonth()?"text-[#d4e4fa]":"text-white/25"}`}>{date.getDate()}</Text>
            <View className="mt-1 flex-row gap-[2px]">{summary.scheduled>0?<View className={`h-1 w-1 rounded-full ${active?"bg-[#051424]":"bg-[#44e2cd]"}`}/>:null}{summary.completed>0?<View className={`h-1 w-1 rounded-full ${active?"bg-[#051424]":"bg-emerald-400"}`}/>:null}{summary.due>0?<View className={`h-1 w-1 rounded-full ${active?"bg-[#051424]":"bg-amber-400"}`}/>:null}{summary.hasSessions?<View className={`h-1 w-1 rounded-full ${active?"bg-[#051424]":"bg-violet-400"}`}/>:null}</View>
          </Pressable>;
        })}</View>)}
        <View className="mt-3 flex-row flex-wrap gap-x-4 gap-y-2 border-t border-white/10 pt-3">
          {[["#44e2cd","Scheduled"],["#34d399","Completed"],["#fbbf24","Deadline"],["#a78bfa","Recorded session"]].map(([color,label])=><View key={label} className="flex-row items-center gap-1.5"><View className="h-1.5 w-1.5 rounded-full" style={{backgroundColor:color}}/><Text className="text-[10px] text-white/45">{label}</Text></View>)}
        </View>
      </View>
      <View className="mb-3 mt-5"><Text className="text-[10px] font-bold uppercase tracking-wider text-white/40">SELECTED DAY</Text><Text className="mt-1 text-lg font-bold text-[#d4e4fa]">{dateFromKey(selected).toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"})}</Text></View>
      <View className="flex-row flex-wrap gap-2">
        {[
          {label:"Scheduled",value:selectedTasks.filter(t=>t.scheduledDate===selected).length,sub:`${plannedMinutes} min planned`,icon:"calendar-outline" as const},
          {label:"Completed",value:completedOnDay.length,sub:"Completed on this date",icon:"checkmark-circle-outline" as const},
          {label:"Recorded time",value:formatDuration(recordedSeconds),sub:`${selectedSessions.length} sessions`,icon:"time-outline" as const},
          {label:"Deadlines",value:selectedTasks.filter(t=>t.dueDate===selected).length,sub:"Tasks due this day",icon:"flag-outline" as const},
        ].map(item=><View key={item.label} className="w-[48%] rounded-xl border border-white/10 bg-[#0b1c2e] p-3"><View className="flex-row items-center gap-2"><Ionicons name={item.icon} size={14} color="#44e2cd"/><Text className="text-[10px] text-white/50">{item.label}</Text></View><Text className="mt-2 text-xl font-bold text-[#d4e4fa]">{item.value}</Text><Text className="mt-1 text-[10px] text-white/40">{item.sub}</Text></View>)}
      </View>
      <Text className="mb-3 mt-6 text-base font-bold text-[#d4e4fa]">Tasks and sessions</Text>
      {loading?<Text className="text-xs text-white/40">Loading local productivity data…</Text>:selectedTasks.length||selectedSessions.length||completedOnDay.length?<>
        {selectedTasks.map(task=><View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#0b1c2e] p-3"><View className="mr-3 h-2 w-2 rounded-full" style={{backgroundColor:task.status==="completed"?"#34d399":task.priority==="P1"?"#fb7185":"#44e2cd"}}/><View className="flex-1"><Text className="text-sm font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-[10px] capitalize text-white/40">{task.scheduledDate===selected?"Scheduled":""}{task.dueDate===selected?" · Deadline":""} · {task.status.replace("_"," ")}</Text></View><Text className="text-[10px] text-white/40">{task.plannedMinutes||task.estimatedMinutes||0}m</Text></View>)}
        {selectedSessions.map(session=><View key={session.id} className="mb-2 flex-row items-center justify-between rounded-xl border border-white/10 bg-[#0b1c2e] p-3"><View className="flex-1"><Text className="text-sm font-semibold text-[#d4e4fa]">{tasks.find(t=>t.id===session.taskId)?.title??"Task session"}</Text><Text className="mt-1 text-[10px] text-white/40">Session started {new Date(session.startedAt).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})}</Text></View><Text className="text-xs font-semibold text-[#44e2cd]">{formatDuration(session.elapsedSeconds)}</Text></View>)}
        {completedOnDay.filter(t=>!selectedTasks.some(x=>x.id===t.id)).map(task=><View key={task.id} className="mb-2 rounded-xl border border-white/10 bg-[#0b1c2e] p-3"><Text className="text-sm font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-[10px] text-emerald-400">Completed on this date</Text></View>)}
      </>:<Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-white/40">No scheduled tasks, deadlines, completions or recorded sessions for this date.</Text>}
      <Text className="mt-4 text-[10px] leading-4 text-white/35">Recorded time is based on saved task sessions and their start dates. Active session time is not included in this historical summary.</Text>
    </ScrollView>
  </View>;
}
