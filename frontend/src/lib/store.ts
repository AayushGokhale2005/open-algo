'use client';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { defaults, emptyProfile, type Controls, type LearningPath, type Profile } from './api';
import type { Strategy } from './api';
interface State {
  profile: Profile;
  controls: Controls;
  preset: string;
  strategy: Strategy;
  setStrategy: (strategy: Strategy) => void;
  customPresets: Record<string, Controls>;
  paths: LearningPath[];
  theme: 'dark' | 'light';
  setProfile: (p: Profile) => void;
  setControls: (p: Partial<Controls>) => void;
  applyPreset: (name: string, p: Controls) => void;
  savePreset: (name: string) => void;
  toggleSave: (id: string) => void;
  createCollection: (name: string) => void;
  removeCollection: (name: string) => void;
  toggleCollection: (name: string, id: string) => void;
  toggleTopic: (name: string) => void;
  savePath: (p: LearningPath) => void;
  updatePath: (p: LearningPath) => void;
  deletePath: (id: string) => void;
  reset: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
}
export const useStore = create<State>()(
  persist(
    (set) => ({
      profile: structuredClone(emptyProfile),
      controls: { ...defaults },
      preset: 'Balanced',
      strategy: 'diverse',
      setStrategy: (strategy) => set({ strategy }),
      customPresets: {},
      paths: [],
      theme: 'dark',
      setProfile: (profile) => set({ profile }),
      setControls: (p) =>
        set((s) => ({
          controls: { ...s.controls, ...p },
          preset: 'Custom',
          strategy: ['hybrid', 'diverse'].includes(s.strategy) ? s.strategy : 'diverse',
        })),
      applyPreset: (preset, controls) => set({ preset, controls, strategy: 'diverse' }),
      savePreset: (name) =>
        set((s) => ({
          customPresets: { ...s.customPresets, [name]: { ...s.controls } },
          preset: name,
        })),
      toggleSave: (id) =>
        set((s) => ({
          profile: {
            ...s.profile,
            saved: s.profile.saved.includes(id)
              ? s.profile.saved.filter((v) => v !== id)
              : [...s.profile.saved, id].slice(-1000),
          },
        })),
      createCollection: (name) =>
        set((s) => ({
          profile: {
            ...s.profile,
            collections: { ...s.profile.collections, [name]: s.profile.collections?.[name] ?? [] },
          },
        })),
      removeCollection: (name) =>
        set((s) => ({
          profile: {
            ...s.profile,
            collections: Object.fromEntries(
              Object.entries(s.profile.collections ?? {}).filter(([key]) => key !== name),
            ),
          },
        })),
      toggleCollection: (name, id) =>
        set((s) => {
          const ids = s.profile.collections?.[name] ?? [];
          return {
            profile: {
              ...s.profile,
              saved: s.profile.saved.includes(id) ? s.profile.saved : [...s.profile.saved, id],
              collections: {
                ...s.profile.collections,
                [name]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
              },
            },
          };
        }),
      toggleTopic: (name) =>
        set((s) => {
          const topics = { ...s.profile.topics };
          if (topics[name] > 0) delete topics[name];
          else topics[name] = 0.8;
          return { profile: { ...s.profile, topics } };
        }),
      savePath: (p) =>
        set((s) => ({ paths: [p, ...s.paths.filter((x) => x.id !== p.id)].slice(0, 50) })),
      updatePath: (p) => set((s) => ({ paths: s.paths.map((x) => (x.id === p.id ? p : x)) })),
      deletePath: (id) => set((s) => ({ paths: s.paths.filter((p) => p.id !== id) })),
      reset: () =>
        set({
          profile: structuredClone(emptyProfile),
          controls: { ...defaults },
          preset: 'Balanced',
          strategy: 'diverse',
          paths: [],
          customPresets: {},
        }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'open-algo-local-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: ({ profile, controls, preset, customPresets, paths, theme, strategy }) => ({
        profile,
        strategy,
        controls,
        preset,
        customPresets,
        paths,
        theme,
      }),
    },
  ),
);
