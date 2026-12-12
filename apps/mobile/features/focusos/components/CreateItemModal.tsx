import React, { useState } from "react";
import { Modal, View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform } from "react-native";

export default function CreateItemModal({ visible,title,placeholder,onClose,onSave }: {
  visible:boolean; title:string; placeholder:string; onClose:()=>void; onSave:(value:string)=>Promise<void>;
}) {
  const [value,setValue] = useState("");
  const [saving,setSaving] = useState(false);
  const close = () => { if (saving) return; setValue(""); onClose(); };
  const save = async () => {
    const clean = value.trim();
    if (!clean || saving) return;
    setSaving(true);
    try { await onSave(clean); setValue(""); onClose(); }
    finally { setSaving(false); }
  };
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 justify-end bg-black/60">
      <View className="rounded-t-3xl border-t border-white/10 bg-[#0b1c2e] p-5 pb-9">
        <Text className="mb-4 text-lg font-bold text-[#d4e4fa]">{title}</Text>
        <TextInput autoFocus value={value} onChangeText={setValue} placeholder={placeholder} placeholderTextColor="#718096" returnKeyType="done" onSubmitEditing={save} className="mb-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-[#d4e4fa]" />
        <View className="flex-row gap-3">
          <Pressable onPress={close} className="flex-1 items-center rounded-xl border border-white/10 py-3"><Text className="font-semibold text-white/70">Cancel</Text></Pressable>
          <Pressable disabled={!value.trim() || saving} onPress={save} className={`flex-1 items-center rounded-xl py-3 ${value.trim() && !saving ? "bg-[#44e2cd]" : "bg-white/10"}`}><Text className="font-bold text-[#051424]">{saving ? "Saving…" : "Create"}</Text></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
