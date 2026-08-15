import { DayColumnProps } from "@/lib/interfaces";
import { useEffect, useRef, useState } from "react";
import {
  GestureResponderEvent,
  Keyboard,
  PanResponder,
  PanResponderInstance,
} from "react-native";

export function useDayColumnGestures({
  hourHeight,
  setScrollEnabled,
  onDraftCreate,
  draftStart,
  draftEnd,
  onDraftMove,
  onDragToggle,
}: Pick<
  DayColumnProps,
  | "hourHeight"
  | "setScrollEnabled"
  | "onDraftCreate"
  | "draftStart"
  | "draftEnd"
  | "onDraftMove"
  | "onDragToggle"
>) {
  // Callback refs to avoid stale closures inside PanResponder callbacks
  const draftStartRef = useRef(draftStart);
  const draftEndRef = useRef(draftEnd);
  const dragStartRef = useRef(0);
  const dragTimeRef = useRef(0);
  const hourHeightRef = useRef(hourHeight);
  const onDraftMoveRef = useRef(onDraftMove);
  const onDraftCreateRef = useRef(onDraftCreate);
  const onDragToggleRef = useRef(onDragToggle);
  const setScrollEnabledRef = useRef(setScrollEnabled);

  useEffect(() => {
    draftStartRef.current = draftStart;
    draftEndRef.current = draftEnd;
    hourHeightRef.current = hourHeight;
    onDraftMoveRef.current = onDraftMove;
    onDraftCreateRef.current = onDraftCreate;
    onDragToggleRef.current = onDragToggle;
    setScrollEnabledRef.current = setScrollEnabled;
  }, [
    draftStart,
    draftEnd,
    hourHeight,
    onDraftMove,
    onDraftCreate,
    onDragToggle,
    setScrollEnabled,
  ]);

  const anchorHourRef = useRef(0);
  const isCreatingRef = useRef(false);

  const [gridPanResponder, setGridPanResponder] =
    useState<PanResponderInstance | null>(null);
  const [topPanResponder, setTopPanResponder] =
    useState<PanResponderInstance | null>(null);
  const [bottomPanResponder, setBottomPanResponder] =
    useState<PanResponderInstance | null>(null);
  const [bodyPanResponder, setBodyPanResponder] =
    useState<PanResponderInstance | null>(null);

  useEffect(() => {
    setGridPanResponder(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: () => isCreatingRef.current,
        onPanResponderMove: (_evt, gs) => {
          if (!isCreatingRef.current) return;
          const delta = gs.dy / hourHeightRef.current;
          const anchor = anchorHourRef.current;

          let newStart: number;
          let newEnd: number;

          if (gs.dy >= 0) {
            newEnd = Math.min(
              24,
              Math.round((anchor + Math.max(0.25, delta)) * 4) / 4,
            );
            newStart = anchor;
          } else {
            newStart = Math.max(
              0,
              Math.round((anchor + Math.min(-0.25, delta)) * 4) / 4,
            );
            newEnd = Math.max(newStart + 0.25, anchor);
          }

          onDraftMoveRef.current(newStart, newEnd);
        },
        onPanResponderRelease: () => {
          if (!isCreatingRef.current) return;
          isCreatingRef.current = false;
          setScrollEnabledRef.current(true);
          onDragToggleRef.current(false);
        },
        onPanResponderTerminate: () => {
          isCreatingRef.current = false;
          setScrollEnabledRef.current(true);
          onDragToggleRef.current(false);
        },
      }),
    );

    setTopPanResponder(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          Keyboard.dismiss();
          setScrollEnabledRef.current(false);
          onDragToggleRef.current(true);
          dragStartRef.current = draftStartRef.current ?? 0;
        },
        onPanResponderMove: (_evt, gs) => {
          const delta = gs.dy / hourHeightRef.current;
          const currentEnd = draftEndRef.current ?? 2;
          let newStart = Math.max(
            0,
            Math.min(currentEnd - 0.25, dragStartRef.current + delta),
          );
          newStart = Math.round(newStart * 4) / 4;
          onDraftMoveRef.current(newStart, currentEnd);
        },
        onPanResponderRelease: () => {
          setScrollEnabledRef.current(true);
          onDragToggleRef.current(false);
        },
      }),
    );

    setBottomPanResponder(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          Keyboard.dismiss();
          setScrollEnabledRef.current(false);
          onDragToggleRef.current(true);
          dragStartRef.current = draftEndRef.current ?? 2;
        },
        onPanResponderMove: (_evt, gs) => {
          const delta = gs.dy / hourHeightRef.current;
          const currentStart = draftStartRef.current ?? 0;
          let newEnd = Math.max(
            currentStart + 0.25,
            Math.min(24, dragStartRef.current + delta),
          );
          newEnd = Math.round(newEnd * 4) / 4;
          onDraftMoveRef.current(currentStart, newEnd);
        },
        onPanResponderRelease: () => {
          setScrollEnabledRef.current(true);
          onDragToggleRef.current(false);
        },
      }),
    );

    setBodyPanResponder(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          Keyboard.dismiss();
          setScrollEnabledRef.current(false);
          onDragToggleRef.current(true);
          dragStartRef.current = draftStartRef.current ?? 0;
          dragTimeRef.current =
            (draftEndRef.current ?? 2) - (draftStartRef.current ?? 0);
        },
        onPanResponderMove: (_evt, gs) => {
          const delta = gs.dy / hourHeightRef.current;
          const duration = dragTimeRef.current;
          let newStart = Math.max(
            0,
            Math.min(24 - duration, dragStartRef.current + delta),
          );
          newStart = Math.round(newStart * 4) / 4;
          onDraftMoveRef.current(newStart, newStart + duration);
        },
        onPanResponderRelease: (_evt, gs) => {
          setScrollEnabledRef.current(true);
          onDragToggleRef.current(false);
          const isTap = Math.abs(gs.dx) < 5 && Math.abs(gs.dy) < 5;
          if (
            isTap &&
            draftStartRef.current !== null &&
            draftEndRef.current !== null
          ) {
            onDraftCreateRef.current(
              draftStartRef.current,
              draftEndRef.current,
            );
          }
        },
      }),
    );
  }, []);

  const handleGridLongPress = (evt: GestureResponderEvent) => {
    Keyboard.dismiss();
    const y = evt.nativeEvent.locationY;
    const hour = Math.max(0, Math.min(23, Math.floor(y / hourHeight)));
    anchorHourRef.current = hour;
    isCreatingRef.current = true;
    setScrollEnabled(false);
    onDragToggle(true);
    onDraftMove(hour, Math.min(24, hour + 1));
  };

  const handleHourTap = (hour: number) => {
    Keyboard.dismiss();
    if (isCreatingRef.current) return;
    const start = hour;
    const end = Math.min(24, hour + 2);
    onDraftMove(start, end);
  };

  return {
    gridPanResponder,
    topPanResponder,
    bottomPanResponder,
    bodyPanResponder,
    handleGridLongPress,
    handleHourTap,
  };
}
