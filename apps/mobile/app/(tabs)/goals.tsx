import React from "react";
import { Stack } from "expo-router";
import GoalsScreen from "@/features/focusos/screens/GoalsScreen";
export default function GoalsTab(){return <><Stack.Screen options={{headerShown:false}}/><GoalsScreen/></>;}
