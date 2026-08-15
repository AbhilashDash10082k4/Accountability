import React from "react";
import { PanResponderInstance, View } from "react-native";

interface DraftOverlayProps {
  draftStart: number;
  draftEnd: number;
  hourHeight: number;
  bodyPanResponder: PanResponderInstance | null;
  topPanResponder: PanResponderInstance | null;
  bottomPanResponder: PanResponderInstance | null;
}

export function DraftOverlay({
  draftStart,
  draftEnd,
  hourHeight,
  bodyPanResponder,
  topPanResponder,
  bottomPanResponder,
}: DraftOverlayProps) {
  return (
    <>
      {/* Body — drag to move */}
      <View
        {...bodyPanResponder?.panHandlers}
        style={{
          top: draftStart * hourHeight,
          height: Math.max((draftEnd - draftStart) * hourHeight, 20),
        }}
        className="absolute left-1 right-1 border-2 border-[#44e2cd] rounded-xl bg-[#44e2cd]/10 z-50"
      />
      {/* Top resize handle */}
      <View
        {...topPanResponder?.panHandlers}
        style={{
          top: draftStart * hourHeight - 22,
        }}
        className="absolute left-[-5px] w-11 h-11 items-center justify-center z-[60]"
      >
        <View className="w-[18px] h-[18px] rounded-full bg-[#44e2cd] border-2 border-white" />
      </View>
      {/* Bottom resize handle */}
      <View
        {...bottomPanResponder?.panHandlers}
        style={{
          top: draftEnd * hourHeight - 22,
        }}
        className="absolute right-[-5px] w-11 h-11 items-center justify-center z-[60]"
      >
        <View className="w-[18px] h-[18px] rounded-full bg-[#44e2cd] border-2 border-white" />
      </View>
    </>
  );
}
