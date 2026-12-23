import { useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { DatabaseView } from './components/DatabaseView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NodeDetailSheet } from './components/NodeDetailSheet';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectsView } from './components/ProjectsView';
import { SkillTreeMap } from './components/SkillTreeMap';
import { ActiveTimerBanner, TaskTimerSetupModal } from './components/TaskTimerPanel';
import { TopBarAndStats } from './components/TopBarAndStats';
import { useRoadmapStore } from './hooks/useRoadmapStore';
import { AppTab } from './types/roadmap';
import {
  computeLevelInfo,
  computeXP,
  getLocalDateStr,
  getMotivationalMessage,
} from './utils/gamification';

function RoadmapApp() {
  const {
    state,
    activeTimer,
    user,
    syncing,
    syncError,
    signInWithGoogle,
    signOutUser,
    cycleTheme,
    addBranch,
    updateBranch,
    deleteBranch,
    addNode,
    updateNodeStatus,
    toggleNodeStar,
    updateNodeNotes,
    updateNodeMeta,
    deleteNode,
    addResource,
    toggleResourceWatched,
    deleteResource,
    addProject,
    updateProject,
    logProjectMinutes,
    deleteProject,
    markStudiedToday,
    logExtraStudyMinutesToday,
    updateDailyGoals,
    addDatabaseRow,
    addSkillSeconds,
    startTaskTimer,
    pauseTaskTimer,
    resumeTaskTimer,
    finishTaskTimer,
    cancelTaskTimer,
    resetAllData,
  } = useRoadmapStore();

  const [activeTab, setActiveTab] = useState<AppTab>('mapa');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [timerInitialNodeId, setTimerInitialNodeId] = useState<string | null>(null);

  const today = getLocalDateStr();
  const studiedToday = state.profile.lastStudyDate === today;

  const xpSummary = computeXP(state.nodes, state.projects);
  const levelInfo = computeLevelInfo(xpSummary.totalXP);
  const motivationalMessage = getMotivationalMessage({
    totalXP: xpSummary.totalXP,
    completedNodes: xpSummary.completedNodes,
    totalNodes: state.nodes.length,
    streakCount: state.profile.streakCount,
    studiedToday,
    completedProjects: xpSummary.completedProjects,
  });

  const selectedNode = state.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedBranch = selectedNode
    ? state.branches.find((b) => b.id === selectedNode.branchId) ?? null
    : null;
  const selectedBranchNodes = selectedBranch
    ? state.nodes.filter((n) => n.branchId === selectedBranch.id)
    : [];
  const selectedBranchProjects = selectedBranch
    ? state.projects.filter((p) => p.branchId === selectedBranch.id)
    : [];

  const openTimerForNode = (nodeId: string | null = null) => {
    setTimerInitialNodeId(nodeId);
    setTimerModalOpen(true);
  };

  return (
    <div className="min-h-screen constellation-sky safe-x flex flex-col">
      <TopBarAndStats
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        syncing={syncing}
        onSignIn={signInWithGoogle}
        onSignOut={signOutUser}
        onToggleTheme={cycleTheme}
        totalXP={xpSummary.totalXP}
        levelNumber={levelInfo.levelNumber}
        levelName={levelInfo.levelName}
        xpInLevel={levelInfo.xpInLevel}
        progressPercent={levelInfo.progressPercent}
        totalStars={xpSummary.totalStars}
        streakCount={state.profile.streakCount}
        studiedToday={studiedToday}
        onMarkStudiedToday={() => markStudiedToday()}
        hasActiveTimer={Boolean(activeTimer)}
        onOpenTimer={() => openTimerForNode(null)}
        motivationalMessage={motivationalMessage}
      />

      {activeTimer && (
        <ActiveTimerBanner
          activeTimer={activeTimer}
          branches={state.branches}
          nodes={state.nodes}
          resources={state.resources}
          onPause={pauseTaskTimer}
          onResume={resumeTaskTimer}
          onFinish={finishTaskTimer}
          onCancel={cancelTaskTimer}
        />
      )}

      {syncError && (
        <div
          role="alert"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4"
        >
          <div className="rounded-xl px-4 py-2.5 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-200">
            Aviso de sincronización: {syncError}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'mapa' && (
          <SkillTreeMap
            branches={state.branches}
            nodes={state.nodes}
            resources={state.resources}
            onSelectNode={setSelectedNodeId}
            onAddBranch={addBranch}
            onUpdateBranch={updateBranch}
            onDeleteBranch={deleteBranch}
            onAddNode={addNode}
            onResetAll={resetAllData}
          />
        )}

        {activeTab === 'proyectos' && (
          <ProjectsView
            projects={state.projects}
            branches={state.branches}
            onAddProject={addProject}
            onUpdateProject={updateProject}
            onLogMinutes={logProjectMinutes}
            onDeleteProject={deleteProject}
          />
        )}

        {activeTab === 'database' && (
          <DatabaseView
            branches={state.branches}
            nodes={state.nodes}
            resources={state.resources}
            onAddRow={addDatabaseRow}
            onUpdateNodeStatus={updateNodeStatus}
            onAddResource={addResource}
            onDeleteNode={deleteNode}
            onOpenNodeInSheet={setSelectedNodeId}
            onOpenTimerForNode={(nodeId) => openTimerForNode(nodeId)}
          />
        )}

        {activeTab === 'analitica' && (
          <AnalyticsView
            profile={state.profile}
            branches={state.branches}
            nodes={state.nodes}
            projects={state.projects}
            dailyLogs={state.dailyLogs}
            studiedToday={studiedToday}
            onMarkStudiedToday={markStudiedToday}
            onLogExtraMinutesToday={logExtraStudyMinutesToday}
            onUpdateDailyGoals={updateDailyGoals}
            onLogProjectMinutes={logProjectMinutes}
          />
        )}
      </main>

      <NodeDetailSheet
        node={selectedNode}
        branch={selectedBranch}
        branchNodes={selectedBranchNodes}
        resources={state.resources}
        branchProjects={selectedBranchProjects}
        onClose={() => setSelectedNodeId(null)}
        onUpdateStatus={updateNodeStatus}
        onToggleStar={toggleNodeStar}
        onUpdateNotes={updateNodeNotes}
        onRenameNode={(nodeId, name) => updateNodeMeta(nodeId, { name })}
        onDeleteNode={deleteNode}
        onAddResource={addResource}
        onToggleResourceWatched={toggleResourceWatched}
        onDeleteResource={deleteResource}
        onStartTimer={(nodeId, taskLabel, resourceId) =>
          startTaskTimer(nodeId, taskLabel, resourceId ?? null)
        }
        onAddSkillSeconds={addSkillSeconds}
      />

      <TaskTimerSetupModal
        isOpen={timerModalOpen}
        branches={state.branches}
        nodes={state.nodes}
        resources={state.resources}
        initialNodeId={timerInitialNodeId}
        onClose={() => setTimerModalOpen(false)}
        onStart={startTaskTimer}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RoadmapApp />
    </ErrorBoundary>
  );
}
