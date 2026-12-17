import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusOSData } from "../hooks/useFocusOSData";
import CreateItemModal from "../components/CreateItemModal";
import CreateProjectModal from "../components/CreateProjectModal";
import type { FocusGoal } from "@repo/types";

export default function GoalsScreen() {
  const router = useRouter();
  const {goals,projects,tasks,loading,error,createGoal,updateGoal,deleteGoal,createProject,createTask,updateTask,updateTaskStatus,deleteTask} = useFocusOSData();
  const [selected,setSelected] = useState<FocusGoal|null>(null);
  const [showGoalModal,setShowGoalModal] = useState(false);
  const [showProjectModal,setShowProjectModal] = useState(false);
  const [showTaskModal,setShowTaskModal] = useState(false);
  const [editVisible,setEditVisible] = useState(false);
  const [goalTitle,setGoalTitle] = useState("");
  const [editingTask,setEditingTask] = useState<(typeof tasks)[number]|null>(null);
  const [taskName,setTaskName] = useState("");
  const [taskEditVisible,setTaskEditVisible] = useState(false);
  const editTask=(task:(typeof tasks)[number])=>{setEditingTask(task);setTaskName(task.title);setTaskEditVisible(true);};
  const saveTaskEdit=async()=>{if(!editingTask||!taskName.trim())return;try{await updateTask(editingTask,{title:taskName.trim()});setTaskEditVisible(false);}catch(e){Alert.alert("Task update failed",String(e));}};
  const confirmDeleteTask=(task:(typeof tasks)[number])=>Alert.alert("Delete task?", "This task will be removed from the goal.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>{void deleteTask(task).catch(e=>Alert.alert("Delete failed",String(e)));}}]);
  const openEdit=()=>{if(selected){setGoalTitle(selected.title);setEditVisible(true);}};
  const saveEdit=async()=>{if(!selected||!goalTitle.trim())return;try{await updateGoal(selected,{title:goalTitle.trim()});setSelected({...selected,title:goalTitle.trim()});setEditVisible(false);}catch(e){Alert.alert("Update failed",e instanceof Error?e.message:"Try again.");}};
  const removeGoal=()=>{if(!selected)return;Alert.alert("Delete goal?", "Its projects and tasks will be kept but unlinked from this goal.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>{void deleteGoal(selected).then(()=>setSelected(null)).catch(e=>Alert.alert("Delete failed",String(e)));}}]);};
  const linkedProjects = useMemo(()=>selected ? projects.filter(p=>p.goalId===selected.id):[],[selected,projects]);
  const linkedTasks = useMemo(()=>selected ? tasks.filter(t=>t.goalId===selected.id || linkedProjects.some(p=>p.id===t.projectId)) : [],[selected,tasks,linkedProjects]);
  if(loading)return <View className="flex-1 items-center justify-center bg-[#0b1018]"><ActivityIndicator color="#5b91e8"/></View>;
  return <View className="flex-1 bg-[#0b1018]"><ScrollView contentContainerStyle={{padding:20,paddingBottom:100}}>
    <View className="mb-6 flex-row items-center justify-between"><View><Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#5b91e8]">LONG-TERM</Text><Text className="mt-1 text-2xl font-bold text-[#e9edf5]">{selected?.title ?? "Goals"}</Text><Text className="mt-1 text-xs text-white/45">{selected ? "Goal dashboard" : "Turn long-term outcomes into projects and tasks."}</Text></View><Pressable onPress={()=>selected?setShowProjectModal(true):setShowGoalModal(true)} className="h-11 w-11 items-center justify-center rounded-2xl bg-[#5b91e8]"><Ionicons name="add" size={24} color="#0b1018"/></Pressable></View>
    {error?<Text className="mb-3 text-sm text-rose-400">{error}</Text>:null}
    {selected ? <>
      <Pressable onPress={()=>setSelected(null)} className="mb-4 flex-row items-center gap-2"><Ionicons name="arrow-back" size={16} color="#5b91e8"/><Text className="text-sm font-semibold text-[#5b91e8]">All goals</Text></Pressable>
      <View className="mb-3 flex-row justify-end gap-4"><Pressable onPress={openEdit}><Text className="text-xs font-semibold text-[#5b91e8]">Edit goal</Text></Pressable><Pressable onPress={removeGoal}><Text className="text-xs font-semibold text-rose-400">Delete goal</Text></Pressable></View><View className="mb-4 rounded-2xl border border-white/10 bg-[#111a27] p-4">
        <View className="flex-row items-center justify-between"><Text className="text-xs font-semibold uppercase text-white/50">Goal progress</Text><Text className="text-2xl font-bold text-[#5b91e8]">{linkedTasks.length?Math.round(linkedTasks.filter(t=>t.status==="completed").length/linkedTasks.length*100):0}%</Text></View>
        <View className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><View className="h-full rounded-full bg-[#5b91e8]" style={{width:`${linkedTasks.length?linkedTasks.filter(t=>t.status==="completed").length/linkedTasks.length*100:0}%`}}/></View>
        <View className="mt-4 flex-row gap-2"><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Projects</Text><Text className="mt-1 text-xl font-bold text-[#e9edf5]">{linkedProjects.length}</Text></View><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Tasks</Text><Text className="mt-1 text-xl font-bold text-[#e9edf5]">{linkedTasks.length}</Text></View><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Completed</Text><Text className="mt-1 text-xl font-bold text-[#5b91e8]">{linkedTasks.filter(t=>t.status==="completed").length}</Text></View></View>
      </View>
      <View className="mb-3 flex-row items-center justify-between"><Text className="text-base font-bold text-[#e9edf5]">Related projects</Text><Pressable onPress={()=>setShowProjectModal(true)}><Text className="text-xs font-semibold text-[#5b91e8]">+ Add project</Text></Pressable></View>
      {linkedProjects.map(project=><Pressable key={project.id} onPress={()=>router.push({pathname:"/(tabs)/projects",params:{projectId:project.id}})} className="mb-2 flex-row items-center justify-between rounded-xl border border-white/10 bg-[#111a27] p-4"><View><Text className="font-semibold text-[#e9edf5]">{project.name}</Text><Text className="mt-1 text-xs capitalize text-white/45">{project.status} · {tasks.filter(t=>t.projectId===project.id).length} tasks</Text></View><Ionicons name="chevron-forward" size={18} color="#5b91e8"/></Pressable>)}
      <View className="mb-3 mt-5 flex-row items-center justify-between"><Text className="text-base font-bold text-[#e9edf5]">Goal tasks</Text><Pressable onPress={()=>setShowTaskModal(true)}><Text className="text-xs font-semibold text-[#5b91e8]">+ Add task</Text></Pressable></View>
      {linkedTasks.map(task=><View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#111a27] p-4"><Pressable onPress={()=>void updateTaskStatus(task,task.status==="completed"?"todo":"completed")} className="flex-1"><Text className="font-semibold text-[#e9edf5]">{task.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{task.status} · {task.priority}</Text></Pressable><Pressable onPress={()=>editTask(task)} className="ml-2 p-2"><Ionicons name="create-outline" size={17} color="#5b91e8"/></Pressable><Pressable onPress={()=>confirmDeleteTask(task)} className="ml-2 p-2"><Ionicons name="trash-outline" size={17} color="#fb7185"/></Pressable></View>)}
    </>: goals.length?goals.map(goal=>{
      const goalProjects=projects.filter(p=>p.goalId===goal.id);
      const goalTasks=tasks.filter(t=>t.goalId===goal.id || goalProjects.some(p=>p.id===t.projectId));
      const progress=goalTasks.length?Math.round(goalTasks.filter(t=>t.status==="completed").length/goalTasks.length*100):goal.progressPercent;
      return <Pressable key={goal.id} onPress={()=>setSelected(goal)} className="mb-3 rounded-2xl border border-white/10 bg-[#111a27] p-4"><View className="flex-row items-start justify-between"><View className="flex-1 pr-3"><Text className="text-base font-bold text-[#e9edf5]">{goal.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{goal.category} · {goal.status}</Text></View><Ionicons name="chevron-forward" size={18} color="#5b91e8"/></View><View className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"><View className="h-full bg-[#5b91e8]" style={{width:`${progress}%`}}/></View><Text className="mt-2 text-[11px] text-white/45">{progress}% · {goalProjects.length} projects · {goalTasks.length} tasks</Text></Pressable>;
    }):<View className="items-center rounded-2xl border border-dashed border-white/15 px-6 py-12"><Ionicons name="flag-outline" size={34} color="#64748b"/><Text className="mt-3 font-semibold text-[#e9edf5]">No long-term goals</Text><Text className="mt-1 text-center text-xs text-white/45">Create a goal, then connect projects and tasks to it.</Text></View>}
  </ScrollView>
  <Modal visible={taskEditVisible} transparent animationType="fade" onRequestClose={()=>setTaskEditVisible(false)}><View className="flex-1 justify-center bg-black/70 px-5"><View className="rounded-2xl bg-[#111a27] p-5"><Text className="text-lg font-bold text-[#e9edf5]">Edit task</Text><TextInput value={taskName} onChangeText={setTaskName} placeholder="Task title" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white"/><Pressable onPress={()=>void saveTaskEdit()} className="mt-4 items-center rounded-xl bg-[#5b91e8] p-3"><Text className="font-bold text-[#0b1018]">Save</Text></Pressable><Pressable onPress={()=>setTaskEditVisible(false)} className="mt-2 items-center p-3"><Text className="text-white/60">Cancel</Text></Pressable></View></View></Modal>
  <Modal visible={editVisible} transparent animationType="fade" onRequestClose={()=>setEditVisible(false)}><View className="flex-1 justify-center bg-black/70 px-5"><View className="rounded-2xl bg-[#111a27] p-5"><Text className="text-lg font-bold text-[#e9edf5]">Edit goal</Text><TextInput value={goalTitle} onChangeText={setGoalTitle} placeholder="Goal title" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white"/><Pressable onPress={()=>void saveEdit()} className="mt-4 items-center rounded-xl bg-[#5b91e8] p-3"><Text className="font-bold text-[#0b1018]">Save</Text></Pressable><Pressable onPress={()=>setEditVisible(false)} className="mt-2 items-center p-3"><Text className="text-white/60">Cancel</Text></Pressable></View></View></Modal>
  <CreateItemModal visible={showGoalModal} title="Create long-term goal" placeholder="Goal title" onClose={()=>setShowGoalModal(false)} onSave={createGoal}/>
  <CreateProjectModal visible={showProjectModal} title="Create project for goal" onClose={()=>setShowProjectModal(false)} onSave={(name,date)=>createProject(name,selected?.id??null,date)}/>
  <CreateItemModal visible={showTaskModal} title="Add goal task" placeholder="Task title" onClose={()=>setShowTaskModal(false)} onSave={(name)=>createTask(name,null,selected?.id??null,new Date().toISOString().slice(0,10))}/>
  </View>;
}
