import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOSData } from "../hooks/useFocusOSData";
import CreateItemModal from "../components/CreateItemModal";
import CreateProjectModal from "../components/CreateProjectModal";
import type { FocusProject } from "@repo/types";

export default function ProjectsScreen() {
  const params = useLocalSearchParams<{projectId?:string}>();
  const { projects,goals,tasks,loading,error,createProject,updateProject,deleteProject,createTask,updateTask,updateTaskStatus,deleteTask } = useFocusOSData();
  const [selected,setSelected] = useState<FocusProject | null>(null);
  useEffect(()=>{ if(params.projectId){ const found=projects.find(p=>p.id===params.projectId); if(found)setSelected(found); } },[params.projectId,projects]);
  const [showProjectModal,setShowProjectModal] = useState(false);
  const [showTaskModal,setShowTaskModal] = useState(false);\n  const [editingProject,setEditingProject] = useState<FocusProject|null>(null);\n  const [projectName,setProjectName] = useState("");\n  const [editVisible,setEditVisible] = useState(false);\n  const [editingTask,setEditingTask] = useState<(typeof tasks)[number]|null>(null);\n  const [taskName,setTaskName] = useState("");\n  const [taskEditVisible,setTaskEditVisible] = useState(false);\n  const editTask=(task:(typeof tasks)[number])=>{setEditingTask(task);setTaskName(task.title);setTaskEditVisible(true);};\n  const saveTaskEdit=async()=>{if(!editingTask||!taskName.trim())return;try{await updateTask(editingTask,{title:taskName.trim()});setTaskEditVisible(false);}catch(e){Alert.alert("Task update failed",String(e));}};\n  const confirmDeleteTask=(task:(typeof tasks)[number])=>Alert.alert("Delete task?", "This task will be removed from the project.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>{void deleteTask(task).catch(e=>Alert.alert("Delete failed",String(e)));}}]);\n  const edit=(project:FocusProject)=>{setEditingProject(project);setProjectName(project.name);setEditVisible(true);};\n  const saveEdit=async()=>{if(!editingProject||!projectName.trim())return;try{await updateProject(editingProject,{name:projectName.trim()});setSelected({...editingProject,name:projectName.trim()});setEditVisible(false);}catch(e){Alert.alert("Update failed",e instanceof Error?e.message:"Try again.");}};\n  const removeProject=(project:FocusProject)=>Alert.alert("Delete project?", "Tasks will be kept and unlinked from this project.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>{void deleteProject(project).then(()=>{if(selected?.id===project.id)setSelected(null);}).catch(e=>Alert.alert("Delete failed",String(e)));}}]);
  const selectedTasks = useMemo(() => selected ? tasks.filter((task) => task.projectId === selected.id) : [],[selected,tasks]);
  if (loading) return <View className="flex-1 items-center justify-center bg-[#051424]"><ActivityIndicator color="#44e2cd" /></View>;
  return <View className="flex-1 bg-[#051424]">
    <ScrollView contentContainerStyle={{padding:20,paddingBottom:100}}>
      <View className="mb-6 flex-row items-center justify-between">
        <View><Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">FOCUSOS</Text><Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">{selected ? selected.name : "Projects"}</Text><Text className="mt-1 text-xs text-white/45">{selected ? "Project dashboard" : "Organize work into focused outcomes."}</Text></View>
        <Pressable onPress={() => selected ? setShowTaskModal(true) : setShowProjectModal(true)} className="h-11 w-11 items-center justify-center rounded-2xl bg-[#44e2cd]"><Ionicons name="add" size={24} color="#051424" /></Pressable>
      </View>
      {selected ? <>
        <Pressable onPress={() => setSelected(null)} className="mb-4 flex-row items-center gap-2"><Ionicons name="arrow-back" color="#44e2cd" size={16}/><Text className="text-sm font-semibold text-[#44e2cd]">All projects</Text></Pressable>
        <View className="mb-4 rounded-2xl border border-white/10 bg-[#0b1c2e] p-4">
          <View className="mb-3 flex-row justify-end gap-3"><Pressable onPress={()=>edit(selected)}><Text className="text-xs font-semibold text-[#44e2cd]">Edit project</Text></Pressable><Pressable onPress={()=>removeProject(selected)}><Text className="text-xs font-semibold text-rose-400">Delete</Text></Pressable></View><Text className="text-xs text-white/50">STATUS</Text><Text className="mt-1 text-base font-bold capitalize text-[#d4e4fa]">{selected.status}</Text>
          <Text className="mt-3 text-xs text-white/50">LINKED GOAL</Text><Text className="mt-1 text-sm text-[#d4e4fa]">{goals.find(g => g.id === selected.goalId)?.title ?? "No linked goal"}</Text>
          <View className="mt-4 flex-row gap-2"><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Tasks</Text><Text className="mt-1 text-xl font-bold text-[#d4e4fa]">{selectedTasks.length}</Text></View><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Completed</Text><Text className="mt-1 text-xl font-bold text-[#44e2cd]">{selectedTasks.filter(t=>t.status==="completed").length}</Text></View><View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-xs text-white/50">Remaining</Text><Text className="mt-1 text-xl font-bold text-[#d4e4fa]">{selectedTasks.filter(t=>t.status!=="completed").length}</Text></View></View>
        </View>
        <Text className="mb-3 text-base font-bold text-[#d4e4fa]">Project tasks</Text>
        {selectedTasks.length ? selectedTasks.map(task=><View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#0b1c2e] p-4"><Pressable onPress={()=>void updateTaskStatus(task,task.status==="completed"?"todo":"completed")} className="flex-1"><Text className="font-semibold text-[#d4e4fa]">{task.title}</Text><Text className="mt-1 text-xs capitalize text-white/45">{task.status} · {task.priority} · {task.estimatedMinutes} min</Text></Pressable><Pressable onPress={()=>editTask(task)} className="ml-2 p-2"><Ionicons name="create-outline" size={17} color="#44e2cd"/></Pressable><Pressable onPress={()=>confirmDeleteTask(task)} className="ml-2 p-2"><Ionicons name="trash-outline" size={17} color="#fb7185"/></Pressable></View>) : <Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-white/45">No tasks linked to this project yet.</Text>}
      </> : <>
        {error ? <Text className="mb-3 text-sm text-rose-400">{error}</Text> : null}
        {projects.length ? projects.map(project => {
          const linked = tasks.filter(t=>t.projectId===project.id);
          const completed = linked.filter(t=>t.status==="completed").length;
          const progress = linked.length ? Math.round(completed/linked.length*100) : 0;
          return <Pressable key={project.id} onPress={()=>setSelected(project)} className="mb-3 rounded-2xl border border-white/10 bg-[#0b1c2e] p-4">
            <View className="flex-row items-start justify-between"><View className="flex-1 pr-3"><Text className="text-base font-bold text-[#d4e4fa]">{project.name}</Text><Text className="mt-1 text-xs text-white/45">{goals.find(g=>g.id===project.goalId)?.title ?? "Independent project"}</Text></View><Ionicons name="chevron-forward" size={18} color="#44e2cd"/></View>
            <View className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"><View style={{width:`${progress}%`}} className="h-full rounded-full bg-[#44e2cd]"/></View>
            <Text className="mt-2 text-[11px] text-white/45">{completed}/{linked.length} tasks complete · {progress}%</Text>
          </Pressable>;
        }) : <View className="items-center rounded-2xl border border-dashed border-white/15 px-6 py-12"><Ionicons name="folder-open-outline" size={34} color="#64748b"/><Text className="mt-3 font-semibold text-[#d4e4fa]">No projects yet</Text><Text className="mt-1 text-center text-xs text-white/45">Create your first project to organize related tasks.</Text></View>}
      </>}
    </ScrollView>
    <Modal visible={taskEditVisible} transparent animationType="fade" onRequestClose={()=>setTaskEditVisible(false)}><View className="flex-1 justify-center bg-black/70 px-5"><View className="rounded-2xl bg-[#0b1c2e] p-5"><Text className="text-lg font-bold text-[#d4e4fa]">Edit task</Text><TextInput value={taskName} onChangeText={setTaskName} placeholder="Task title" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white"/><Pressable onPress={()=>void saveTaskEdit()} className="mt-4 items-center rounded-xl bg-[#44e2cd] p-3"><Text className="font-bold text-[#051424]">Save</Text></Pressable><Pressable onPress={()=>setTaskEditVisible(false)} className="mt-2 items-center p-3"><Text className="text-white/60">Cancel</Text></Pressable></View></View></Modal>\n    <Modal visible={editVisible} transparent animationType="fade" onRequestClose={()=>setEditVisible(false)}><View className="flex-1 justify-center bg-black/70 px-5"><View className="rounded-2xl bg-[#0b1c2e] p-5"><Text className="text-lg font-bold text-[#d4e4fa]">Edit project</Text><TextInput value={projectName} onChangeText={setProjectName} placeholder="Project name" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-white"/><Pressable onPress={()=>void saveEdit()} className="mt-4 items-center rounded-xl bg-[#44e2cd] p-3"><Text className="font-bold text-[#051424]">Save</Text></Pressable><Pressable onPress={()=>setEditVisible(false)} className="mt-2 items-center p-3"><Text className="text-white/60">Cancel</Text></Pressable></View></View></Modal>\n    <CreateProjectModal visible={showProjectModal} onClose={()=>setShowProjectModal(false)} onSave={(name,date)=>createProject(name,null,date)}/>
    <CreateItemModal visible={showTaskModal} title="Add project task" placeholder="Task title" onClose={()=>setShowTaskModal(false)} onSave={(title)=>createTask(title,selected?.id ?? null,selected?.goalId ?? null,new Date().toISOString().slice(0,10))}/>
  </View>;
}
