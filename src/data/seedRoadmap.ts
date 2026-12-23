import { RoadmapState } from '../types/roadmap';

export function createInitialRoadmapState(): RoadmapState {
  return {
    profile: {
      ownerId: 'local',
      streakCount: 0,
      lastStudyDate: '',
      dailyGoalMinutes: 45,
      dailyGoalNodes: 1,
      theme: 'system',
    },
    branches: [],
    nodes: [],
    resources: [],
    projects: [],
    dailyLogs: [],
  };
}
