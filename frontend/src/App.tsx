import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  Calendar,
  CalendarCheck,
  ChevronRight,
  Clock,
  Database,
  Download,
  FileInput,
  FileText,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  Sun,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import { formatAvg, getGradeShortLabel, GRADE_TYPES } from './lib/grades';
import {
  calcWeightedSubjectAverage,
  evaluateRegulationStatus,
  getKippeInfo,
  getRoundedDisplay,
  getScaleColorClass,
  isBigGrade,
  loadProfiles,
  pointsToAbiGrade,
  saveProfiles,
  SCHOOL_TYPES,
} from './lib/schoolSystems';
import {
  BAVARIA_HOLIDAYS,
  fetchAndMergeProfileFeeds,
  getNextBavariaHoliday,
} from './lib/portals';
import {
  CalendarEvent,
  Grade,
  GradeType,
  PortalId,
  ProfileCalendarFeed,
  SchoolProfile,
  SemesterFilter,
  Subject,
  User,
} from './types';
import { AuthView } from './components/AuthView';
import { SubjectModal } from './components/SubjectModal';
import { GradeModal } from './components/GradeModal';
import { CalendarSettingsModal } from './components/CalendarSettingsModal';
import { ScannerModal } from './components/ScannerModal';
import { SettingsModal } from './components/SettingsModal';
import { FeedbackFooter } from './components/FeedbackFooter';
import { SimulatorModal } from './components/SimulatorModal';
import { StatsModal } from './components/StatsModal';
import { ProfileModal } from './components/ProfileModal';
import { TextImportModal } from './components/TextImportModal';
import { OnboardingTour } from './components/OnboardingTour';
import { HelpCenterModal, HelpTab } from './components/HelpCenterModal';
import { ImportHubModal } from './components/ImportHubModal';
import { SubjectDetailModal } from './components/SubjectDetailModal';
import { PlannerView, loadLocalTasks } from './components/PlannerView';
import { TaskItem } from './components/TasksModal';
import { CookieBanner } from './components/CookieBanner';
import { ExamCalcModal } from './components/ExamCalcModal';
import { CloudSyncModal, SyncStatus } from './components/CloudSyncModal';
import { OAuthSetupModal } from './components/OAuthSetupModal';
import { ParentShareModal } from './components/ParentShareModal';
import { ScansModal } from './components/ScansModal';
import { LandingPage } from './pages/LandingPage';
import { ParentView } from './pages/ParentView';
import { SchulmanagerImportModal } from './components/SchulmanagerImportModal';
import { ParsedSchulmanagerExam } from './lib/schulmanagerParser';
import { AppImportModal, AppImportMode } from './components/AppImportModal';
import { ImportedGradeRow } from './lib/appImportParser';
import { SharePage } from './pages/SharePage';

export const App: React.FC = () => {
  // Public share link (/share/:token)
  const shareMatch = window.location.pathname.match(/^\/share\/([^/]+)$/);
  if (shareMatch) {
    return <SharePage token={shareMatch[1]} />;
  }

  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(false);
  const resolveRouteView = (): 'landing' | 'app' | 'parent' => {
    const p = window.location.pathname;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('role') === 'parent' || qs.get('parentCode')) return 'parent';
    if (
      p === '/' &&
      !qs.has('sync_connected') &&
      !qs.has('sync_error') &&
      !qs.has('oauth_setup') &&
      !window.location.hostname.startsWith('app.')
    ) {
      return 'landing';
    }
    return 'app';
  };
  const [routeView, setRouteView] = useState<'landing' | 'app' | 'parent'>(resolveRouteView);

  useEffect(() => {
    const onPopState = () => setRouteView(resolveRouteView());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [parentShareOpen, setParentShareOpen] = useState(false);
  const [scansModal, setScansModal] = useState<{ open: boolean; gradeId?: number }>({ open: false });
  const [scanGradeIds, setScanGradeIds] = useState<Set<number>>(new Set());
  const [authChecked, setAuthChecked] = useState(false);
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinSplashDone(true), 1150);
    return () => clearTimeout(t);
  }, []);

  // School Profiles (all Bavarian school types, backward-compatible localStorage)
  const [{ profiles, activeId }, setProfileState] = useState(() => loadProfiles());
  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeId) || profiles[0],
    [profiles, activeId]
  );
  const schoolCfg = SCHOOL_TYPES[activeProfile.schoolType];
  const scale = activeProfile.gradingScale;

  // Data
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [simGrades, setSimGrades] = useState<Grade[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [proxyEvents, setProxyEvents] = useState<CalendarEvent[]>([]);
  const [feedOutdatedNotices, setFeedOutdatedNotices] = useState<string[]>([]);

  // UI Controls
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('rsnm_theme') === 'dark' ? 'dark' : 'light'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<'overview' | 'subjects' | 'calendar' | 'planner' | 'analytics'>('overview');
  const [plannerTab, setPlannerTab] = useState<'timetable' | 'tasks'>('timetable');
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xlarge'>(() => {
    const saved = localStorage.getItem('rsnm_a11y_font');
    return saved === 'large' || saved === 'xlarge' ? saved : 'normal';
  });
  const [highContrast, setHighContrast] = useState<boolean>(() => localStorage.getItem('rsnm_a11y_contrast') === 'high');
  const [cloudSyncOpen, setCloudSyncOpen] = useState(false);
  const [oauthSetupOpen, setOauthSetupOpen] = useState<boolean>(() =>
    window.location.search.includes('oauth_setup=1')
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    authenticated: false,
    providers: { discord: false, google: false },
    data: null,
    updated_at: null,
  });
  const [semester, setSemester] = useState<SemesterFilter>('all');
  const [simMode, setSimMode] = useState(false);
  const [onlyPromotion, setOnlyPromotion] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'all' | 'promo' | 'graded' | 'risk'>('all');
  const [subjectSort, setSubjectSort] = useState<'default' | 'worst' | 'best' | 'az'>('default');
  const [showLegend, setShowLegend] = useState(false);

  // Inline Quick-Add state
  const [quickAddSubjectId, setQuickAddSubjectId] = useState<number | null>(null);
  const [qaValue, setQaValue] = useState<string>('');
  const [qaType, setQaType] = useState<GradeType>('Schulaufgabe');
  const [qaWeight, setQaWeight] = useState<string>('2');
  const [qaNote, setQaNote] = useState<string>('');
  const [qaSaving, setQaSaving] = useState(false);

  // Modals & Tour
  const [tourOpen, setTourOpen] = useState(false);
  const [tourInitialPhase, setTourInitialPhase] = useState<'portal' | 'tour'>('portal');
  const [helpCenter, setHelpCenter] = useState<{ open: boolean; tab: HelpTab }>({ open: false, tab: 'guide' });
  const [importHubOpen, setImportHubOpen] = useState(false);
  const [subjectDetail, setSubjectDetail] = useState<Subject | null>(null);
  const [openTasksCount, setOpenTasksCount] = useState(() => loadLocalTasks().filter((t) => !t.done).length);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [textImportOpen, setTextImportOpen] = useState(false);
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; subject: Subject | null }>({
    open: false,
    subject: null,
  });
  const [gradeModal, setGradeModal] = useState<{
    open: boolean;
    grade: Grade | null;
    defaultSubjectId?: number;
    defaultDate?: string;
    defaultNote?: string;
    defaultType?: GradeType;
    calendarEventUid?: string | null;
  }>({ open: false, grade: null });
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [simulatorModal, setSimulatorModal] = useState<{ open: boolean; subjectId?: number }>({
    open: false,
  });
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [examCalcOpen, setExamCalcOpen] = useState(false);
  const [manualExamOpen, setManualExamOpen] = useState(false);
  const [schulmanagerImportOpen, setSchulmanagerImportOpen] = useState(false);
  const [appImportOpen, setAppImportOpen] = useState<boolean>(() =>
    window.location.search.includes('import=1')
  );
  const [meSubject, setMeSubject] = useState('');
  const [meTitle, setMeTitle] = useState('');
  const [meDate, setMeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    tab: 'profile' | 'push' | 'backup' | 'share';
  }>({ open: false, tab: 'profile' });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rsnm_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontScale);
    localStorage.setItem('rsnm_a11y_font', fontScale);
  }, [fontScale]);

  const refreshSyncStatus = useCallback(async () => {
    try {
      const st = await api<SyncStatus>('/sync');
      setSyncStatus(st);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    refreshSyncStatus();
    if (window.location.search.includes('sync_connected=')) {
      setCloudSyncOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (window.location.search.includes('oauth_setup=1')) {
      setOauthSetupOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [refreshSyncStatus]);

  // Debounced auto-sync (1.5s) when OAuth Cloud-Sync is connected
  useEffect(() => {
    if (!syncStatus.authenticated) return;
    const t = setTimeout(() => {
      api('/sync', {
        method: 'PUT',
        body: JSON.stringify({ data: { profiles, activeId } }),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [profiles, activeId, syncStatus.authenticated]);

  useEffect(() => {
    document.documentElement.setAttribute('data-contrast', highContrast ? 'high' : 'normal');
    localStorage.setItem('rsnm_a11y_contrast', highContrast ? 'high' : 'normal');
  }, [highContrast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSidebarOpen(false);
      setTourOpen(false);
      setHelpCenter((h) => ({ ...h, open: false }));
      setImportHubOpen(false);
      setSubjectDetail(null);
      setProfileModalOpen(false);
      setTextImportOpen(false);
      setSubjectModal({ open: false, subject: null });
      setGradeModal({ open: false, grade: null });
      setCalendarModalOpen(false);
      setSchulmanagerImportOpen(false);
      setAppImportOpen(false);
      setScannerModalOpen(false);
      setSimulatorModal({ open: false });
      setStatsModalOpen(false);
      setExamCalcOpen(false);
      setCloudSyncOpen(false);
      setParentShareOpen(false);
      setScansModal({ open: false });
      setSettingsModal((s) => ({ ...s, open: false }));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [subjRes, evRes, taskRes, scansRes] = await Promise.all([
      api<{ subjects: Subject[]; grades: Grade[] }>('/subjects'),
      api<{ events: CalendarEvent[] }>('/calendar/events'),
      api<{ tasks: TaskItem[] }>('/planner/tasks').catch(() => ({ tasks: [] })),
      api<{ scans: Array<{ grade_id: number }> }>('/scans').catch(() => ({ scans: [] })),
    ]);
    setSubjects(subjRes.subjects);
    setGrades(subjRes.grades);
    setEvents(evRes.events);
    setOpenTasksCount(taskRes.tasks.filter((t) => !t.done).length);
    setScanGradeIds(new Set(scansRes.scans.map((s) => s.grade_id)));
  }, [user]);

  useEffect(() => {
    if (user) {
      loadData().catch(() => {});
      if (!localStorage.getItem('notenmanager_tour_done')) {
        setTimeout(() => setTourOpen(true), 450);
      }
    }
  }, [user, loadData]);

  const handleSaveProfiles = (nextProfiles: SchoolProfile[], nextActiveId: string) => {
    saveProfiles(nextProfiles, nextActiveId);
    setProfileState({ profiles: nextProfiles, activeId: nextActiveId });
  };

  const handleSelectProfile = (p: SchoolProfile) => {
    if (user) {
      api('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: user.name,
          school_class: user.school_class,
          school_year: user.school_year,
          school_type: p.schoolType,
          grading_scale: p.gradingScale,
          branch: p.branch || '',
        }),
      }).catch(() => {});
    }
  };

  const loadProfileFeeds = useCallback(
    async (refresh = false) => {
      const pFeeds = activeProfile.calendarFeeds || [];
      if (pFeeds.length === 0) {
        setProxyEvents([]);
        setFeedOutdatedNotices([]);
        return;
      }
      const res = await fetchAndMergeProfileFeeds(pFeeds, refresh);
      setProxyEvents(res.events);
      setFeedOutdatedNotices(res.outdatedMessages);
    },
    [activeProfile.calendarFeeds]
  );

  useEffect(() => {
    loadProfileFeeds(false).catch(() => {});
  }, [loadProfileFeeds]);

  const handleUpdateProfileCalendar = (portal: PortalId, calendarFeeds: ProfileCalendarFeed[]) => {
    const nextProfiles = profiles.map((p) =>
      p.id === activeProfile.id ? { ...p, calendarPortal: portal, calendarFeeds } : p
    );
    saveProfiles(nextProfiles, activeId);
    setProfileState({ profiles: nextProfiles, activeId });
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      if (user) {
        await api('/calendar/sync', { method: 'POST' }).catch(() => {});
        await loadData();
      }
      await loadProfileFeeds(true);
    } finally {
      setSyncing(false);
    }
  };

  const handleLoadDemoData = () => {
    const daysAgo = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const demoSubjects: Subject[] = [
      { id: 1, short_name: 'D', full_name: 'Deutsch', teacher: 'Fr. Weber', is_promotion_subject: 1, weighting_mode: '2:1' },
      { id: 2, short_name: 'E', full_name: 'Englisch', teacher: 'Hr. Fischer', is_promotion_subject: 1, weighting_mode: '2:1' },
      { id: 3, short_name: 'M', full_name: 'Mathematik', teacher: 'Hr. Bauer', is_promotion_subject: 1, weighting_mode: '2:1' },
      { id: 4, short_name: 'Ph', full_name: 'Physik', teacher: 'Hr. Klein', is_promotion_subject: 1, weighting_mode: '2:1' },
      { id: 5, short_name: 'C', full_name: 'Chemie', teacher: 'Fr. Braun', is_promotion_subject: 1, weighting_mode: '1:1' },
      { id: 6, short_name: 'G', full_name: 'Geschichte', teacher: 'Hr. Huber', is_promotion_subject: 1, weighting_mode: '1:1' },
      { id: 7, short_name: 'IT', full_name: 'Informationstechnologie', teacher: 'Fr. Lang', is_promotion_subject: 1, weighting_mode: '1:1' },
      { id: 8, short_name: 'Sm', full_name: 'Sport', teacher: 'Hr. Wolf', is_promotion_subject: 0, weighting_mode: '1:1' },
    ];
    const demoGrades: Grade[] = [
      { id: 101, subject_id: 1, value: 2, weight: 2, type: 'Schulaufgabe', date: daysAgo(45), note: '1. Schulaufgabe Erörterung', semester: '1' },
      { id: 102, subject_id: 1, value: 3, weight: 1, type: 'Stegreifaufgabe (Ex)', date: daysAgo(32), note: 'Grammatik', semester: '1' },
      { id: 103, subject_id: 2, value: 2, weight: 2, type: 'Schulaufgabe', date: daysAgo(39), note: 'Unit 1–2', semester: '1' },
      { id: 104, subject_id: 2, value: 1, weight: 1, type: 'Speaking Test', date: daysAgo(18), note: 'Dialog', semester: '1' },
      { id: 105, subject_id: 3, value: 5, weight: 2, type: 'Schulaufgabe', date: daysAgo(28), note: 'Quadratische Funktionen', semester: '1' },
      { id: 106, subject_id: 3, value: 4, weight: 1, type: 'Stegreifaufgabe (Ex)', date: daysAgo(12), note: 'Parabeln', semester: '1' },
      { id: 107, subject_id: 4, value: 3, weight: 2, type: 'Schulaufgabe', date: daysAgo(24), note: 'Elektrizitätslehre', semester: '1' },
      { id: 108, subject_id: 5, value: 2, weight: 1, type: 'Kurzarbeit', date: daysAgo(15), note: 'Säuren & Basen', semester: '1' },
      { id: 109, subject_id: 6, value: 2, weight: 1, type: 'Abfrage / Mündlich', date: daysAgo(9), note: 'Weimarer Republik', semester: '1' },
      { id: 110, subject_id: 7, value: 1, weight: 1, type: 'Projekt / Präsentation', date: daysAgo(5), note: 'Datenbanken', semester: '1' },
      { id: 111, subject_id: 8, value: 2, weight: 1, type: 'Mitarbeit / Praktisch', date: daysAgo(2), note: 'Leichtathletik', semester: '1' },
    ];
    setSubjects(demoSubjects);
    setGrades(demoGrades);
  };

  const handleSeedDefaults = async () => {
    if (!user && guestMode) {
      const localDefaults: Subject[] = [
        { id: 1, short_name: 'D', full_name: 'Deutsch', teacher: '', is_promotion_subject: 1, weighting_mode: '2:1' },
        { id: 2, short_name: 'E', full_name: 'Englisch', teacher: '', is_promotion_subject: 1, weighting_mode: '2:1' },
        { id: 3, short_name: 'M', full_name: 'Mathematik', teacher: '', is_promotion_subject: 1, weighting_mode: '2:1' },
        { id: 4, short_name: 'Ph', full_name: 'Physik', teacher: '', is_promotion_subject: 1, weighting_mode: '2:1' },
        { id: 5, short_name: 'C', full_name: 'Chemie', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 6, short_name: 'B', full_name: 'Biologie', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 7, short_name: 'G', full_name: 'Geschichte', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 8, short_name: 'Ek', full_name: 'Geographie (Erdkunde)', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 9, short_name: 'PuG', full_name: 'Politik und Gesellschaft', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 10, short_name: 'IT', full_name: 'Informationstechnologie', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 11, short_name: 'Mu', full_name: 'Musik', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 12, short_name: 'Ku', full_name: 'Kunst', teacher: '', is_promotion_subject: 1, weighting_mode: '1:1' },
        { id: 13, short_name: 'Sm', full_name: 'Sport', teacher: '', is_promotion_subject: 0, weighting_mode: '1:1' },
      ];
      setSubjects(localDefaults);
      return;
    }
    await api('/subjects/seed-defaults', {
      method: 'POST',
      body: JSON.stringify({
        school_type: activeProfile.schoolType,
        branch: activeProfile.branch || 'I',
      }),
    });
    await loadData();
  };

  const handleExportCsv = () => {
    const header = ['Kuerzel', 'Fach', 'Vorrueckung', 'Gewichtung', 'Noten', 'Schnitt', 'Zeugnisnote'];
    const rows = subjects.map((s) => {
      const subGrades = effectiveGrades.filter((g) => g.subject_id === s.id);
      const avg = calcWeightedSubjectAverage(subGrades, s.weighting_mode || '2:1');
      const gStr = subGrades.map((g) => `${g.value}(${getGradeShortLabel(g.type)}x${g.weight})`).join(' ');
      return [
        s.short_name,
        `"${s.full_name}"`,
        s.is_promotion_subject ? 'X' : '',
        s.weighting_mode || '2:1',
        `"${gStr}"`,
        formatAvg(avg),
        getRoundedDisplay(avg, scale),
      ].join(';');
    });
    const csv = '\uFEFF' + [header.join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noten-${activeProfile.schoolType}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = async () => {
    if (guestMode) {
      localStorage.removeItem('rsnm_guest_mode');
      setGuestMode(false);
      return;
    }
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    setSubjects([]);
    setGrades([]);
    setSimGrades([]);
    setEvents([]);
  };

  const openQuickAdd = (subjectId: number) => {
    if (quickAddSubjectId === subjectId) {
      setQuickAddSubjectId(null);
      return;
    }
    setQuickAddSubjectId(subjectId);
    setQaValue(scale === '0-15' ? '10' : '2');
    setQaType('Schulaufgabe');
    setQaWeight('2');
    setQaNote('');
  };

  const handleQuickAddSubmit = async (e: React.FormEvent, subjectId: number) => {
    e.preventDefault();
    const numVal = Number(qaValue.replace(',', '.'));
    const numW = Number(qaWeight.replace(',', '.'));
    const minVal = scale === '0-15' ? 0 : 1;
    const maxVal = scale === '0-15' ? 15 : 6;
    if (Number.isNaN(numVal) || numVal < minVal || numVal > maxVal || Number.isNaN(numW) || numW <= 0) {
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const activeSem: '1' | '2' = semester === '2' ? '2' : '1';

    if (simMode) {
      setSimGrades((prev) => [
        ...prev,
        {
          id: -Date.now(),
          subject_id: subjectId,
          value: numVal,
          weight: numW,
          type: qaType,
          date: today,
          note: qaNote.trim() || 'Simulation',
          semester: activeSem,
          isSim: true,
        },
      ]);
      setQuickAddSubjectId(null);
      return;
    }

    if (!user && guestMode) {
      const nextGrade: Grade = {
        id: Date.now(),
        subject_id: subjectId,
        value: numVal,
        weight: numW,
        type: qaType,
        date: today,
        note: qaNote.trim(),
        semester: activeSem,
      };
      const nextList = [nextGrade, ...grades];
      setGrades(nextList);
      setQuickAddSubjectId(null);
      return;
    }

    setQaSaving(true);
    try {
      await api('/grades', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: subjectId,
          value: numVal,
          weight: numW,
          type: qaType,
          date: today,
          note: qaNote.trim(),
          semester: activeSem,
        }),
      });
      setQuickAddSubjectId(null);
      await loadData();
    } finally {
      setQaSaving(false);
    }
  };

  // Combine real + simulation grades and filter by semester
  const effectiveGrades = useMemo(() => {
    const all = simMode ? [...grades, ...simGrades] : grades;
    if (semester === 'all') return all;
    return all.filter((g) => (g.semester || '1') === semester);
  }, [grades, simGrades, simMode, semester]);

  // Deduplicated upcoming iCal events, exams & recent past exams (local Europe/Berlin date)
  const { upcomingEvents, upcomingExams, allUpcomingEvents, allUpcomingExams, recentPastExams } =
    useMemo(() => {
      const todayLocal = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Berlin',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      const seenEvents = new Set<string>();
      const seenExams = new Set<string>();
      const evList: CalendarEvent[] = [];
      const exList: CalendarEvent[] = [];
      const pastExList: CalendarEvent[] = [];

      const combinedEvents = [...events, ...proxyEvents].sort((a, b) =>
        a.start_date.localeCompare(b.start_date)
      );

      for (const ev of combinedEvents) {
        const evDay = ev.start_date.slice(0, 10);
        if (evDay < todayLocal) {
          if (ev.is_exam && !ev.has_grade) {
            pastExList.push(ev);
          }
          continue;
        }

        if (ev.is_exam) {
          const examKey = `${evDay}|${(ev.subject_hint || ev.title).trim().toLowerCase()}`;
          if (seenExams.has(examKey)) continue;
          seenExams.add(examKey);
          exList.push(ev);
        } else {
          const evKey = `${evDay}|${ev.title.trim().toLowerCase()}`;
          if (seenEvents.has(evKey)) continue;
          seenEvents.add(evKey);
          evList.push(ev);
        }
      }

      return {
        upcomingEvents: evList.slice(0, 5),
        upcomingExams: exList.slice(0, 5),
        allUpcomingEvents: evList,
        allUpcomingExams: exList,
        recentPastExams: pastExList.reverse().slice(0, 8),
      };
    }, [events, proxyEvents]);

  if (routeView === 'landing') {
    return (
      <LandingPage
        hasExistingData={Boolean(user || grades.length > 0)}
        onOpenApp={(role) => {
          if (role === 'parent') {
            window.history.pushState({}, '', '/app?role=parent');
            setRouteView('parent');
          } else {
            window.history.pushState({}, '', '/app');
            setRouteView('app');
          }
        }}
      />
    );
  }

  if (routeView === 'parent') {
    const initialCode = new URLSearchParams(window.location.search).get('parentCode') || undefined;
    return (
      <ParentView
        initialCode={initialCode}
        onSwitchToStudent={() => {
          window.history.pushState({}, '', '/app');
          setRouteView('app');
        }}
      />
    );
  }

  if (!authChecked || !minSplashDone) {
    return (
      <div className="splash-screen">
        <div className="splash-card">
          <div className="splash-logo-box">
            <img src="/logo.png" alt="Bayerischer Notenmanager" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)' }}>
              Bayerischer Notenmanager
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
              Portal wird geladen...
            </div>
          </div>
          <div className="splash-bar">
            <div className="splash-bar-fill" />
          </div>
        </div>
      </div>
    );
  }

  if (!user && !guestMode) {
    return (
      <AuthView
        onAuth={(u) => {
          setGuestMode(false);
          setUser(u);
          if (window.location.pathname === '/login' || window.location.pathname === '/registrieren') {
            window.history.replaceState({}, '', '/app');
          }
          if (u.school_type && u.grading_scale) {
            const matched = profiles.find((p) => p.schoolType === u.school_type && p.gradingScale === u.grading_scale);
            if (matched && matched.id !== activeId) {
              handleSaveProfiles(profiles, matched.id);
            }
          }
        }}
        onLocalGuest={() => {
          setGuestMode(true);
        }}
        onOpenParent={() => {
          window.history.pushState({}, '', '/app?role=parent');
          setRouteView('parent');
        }}
        onOpenLanding={() => {
          window.history.pushState({}, '', '/');
          setRouteView('landing');
        }}
      />
    );
  }

  const effectiveUser: User = user || {
    id: 0,
    email: 'lokal@browser',
    name: 'Lokal-Modus',
    school_class: '',
    school_year: '2026/2027',
    share_token: null,
    notify_3d: 0,
    notify_1d: 0,
    notify_day_of: 0,
  };

  // Overall average & regulation status
  const targetSubjects = onlyPromotion
    ? subjects.filter((s) => Boolean(s.is_promotion_subject))
    : subjects;
  const subAvgs = targetSubjects
    .map((s) =>
      calcWeightedSubjectAverage(
        effectiveGrades.filter((g) => g.subject_id === s.id),
        s.weighting_mode || '2:1'
      )
    )
    .filter((v): v is number => v !== null);
  const overallAvg = subAvgs.length > 0 ? subAvgs.reduce((a, b) => a + b, 0) / subAvgs.length : null;
  const regStatus = evaluateRegulationStatus(activeProfile.schoolType, scale, subjects, effectiveGrades);

  // Konkreter Handlungstipp mit 1-Klick-Simulations-Vorschau für das schwächste gefährdete Fach
  let riskTip: { subjectId: number; subjectName: string; simValue: number; text: string } | null = null;
  if (scale === '1-6') {
    let worst: { s: Subject; avg: number; grades: Grade[] } | null = null;
    for (const s of subjects) {
      if (!s.is_promotion_subject) continue;
      const sg = effectiveGrades.filter((g) => g.subject_id === s.id);
      const a = calcWeightedSubjectAverage(sg, s.weighting_mode || '2:1');
      if (a !== null && a >= 4.5 && (!worst || a > worst.avg)) {
        worst = { s, avg: a, grades: sg };
      }
    }
    if (worst) {
      const simNext = calcWeightedSubjectAverage(
        [...worst.grades, { id: -1, subject_id: worst.s.id, value: 3, weight: 2, type: 'Schulaufgabe', date: '', note: '' }],
        worst.s.weighting_mode || '2:1'
      );
      riskTip = {
        subjectId: worst.s.id,
        subjectName: worst.s.full_name,
        simValue: 3,
        text: `${worst.s.full_name} steht gerade bei ${formatAvg(worst.avg)} — mit einer 3 in der nächsten Schulaufgabe wärst du schon bei ca. ${formatAvg(simNext)}.`,
      };
    }
  } else {
    let worst: { s: Subject; avg: number; grades: Grade[] } | null = null;
    for (const s of subjects) {
      if (!s.is_promotion_subject) continue;
      const sg = effectiveGrades.filter((g) => g.subject_id === s.id);
      const a = calcWeightedSubjectAverage(sg, s.weighting_mode || '2:1');
      if (a !== null && a < 5 && (!worst || a < worst.avg)) {
        worst = { s, avg: a, grades: sg };
      }
    }
    if (worst) {
      const simNext = calcWeightedSubjectAverage(
        [...worst.grades, { id: -1, subject_id: worst.s.id, value: 10, weight: 2, type: 'Schulaufgabe', date: '', note: '' }],
        worst.s.weighting_mode || '2:1'
      );
      riskTip = {
        subjectId: worst.s.id,
        subjectName: worst.s.full_name,
        simValue: 10,
        text: `${worst.s.full_name} liegt unter 5 Punkten (${formatAvg(worst.avg)} Pkt.) — mit 10 Pkt. in der nächsten Schulaufgabe wärst du bei ca. ${formatAvg(simNext)} Pkt.`,
      };
    }
  }

  // Grade distribution & best/weakest subject insights
  const subjectSnapshots = subjects.map((s) => {
    const sg = effectiveGrades.filter((g) => g.subject_id === s.id);
    const avg = calcWeightedSubjectAverage(sg, s.weighting_mode || '2:1');
    return { subject: s, grades: sg, avg };
  });
  const gradedSnapshots = subjectSnapshots.filter((x): x is { subject: Subject; grades: Grade[]; avg: number } => x.avg !== null);
  const sortedByPerf = [...gradedSnapshots].sort((a, b) =>
    scale === '0-15' ? b.avg - a.avg : a.avg - b.avg
  );
  const bestSubject = sortedByPerf[0] || null;
  const worstSubject = sortedByPerf.length > 1 ? sortedByPerf[sortedByPerf.length - 1] : null;
  const kipptCount = gradedSnapshots.filter((x) => getKippeInfo(x.avg, scale).isKippe).length;

  const gradeCounts = effectiveGrades.reduce(
    (acc, g) => {
      if (scale === '0-15') {
        if (g.value >= 10) acc.strong += 1;
        else if (g.value >= 5) acc.solid += 1;
        else acc.risk += 1;
      } else {
        if (g.value <= 2.4) acc.strong += 1;
        else if (g.value <= 4.4) acc.solid += 1;
        else acc.risk += 1;
      }
      return acc;
    },
    { strong: 0, solid: 0, risk: 0 }
  );

  // Filter & Sort subjects
  const visibleSubjects = subjects
    .filter((s) => {
      if (subjectFilter === 'promo' && !s.is_promotion_subject) return false;
      const subGrades = effectiveGrades.filter((g) => g.subject_id === s.id);
      const avg = calcWeightedSubjectAverage(subGrades, s.weighting_mode || '2:1');
      if (subjectFilter === 'graded' && subGrades.length === 0) return false;
      if (subjectFilter === 'risk') {
        if (avg === null) return false;
        if (scale === '0-15' ? avg >= 5 : avg < 4.5) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.short_name.toLowerCase().includes(q) ||
          s.full_name.toLowerCase().includes(q) ||
          s.teacher.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (subjectSort === 'az') return a.full_name.localeCompare(b.full_name, 'de');
      if (subjectSort === 'worst' || subjectSort === 'best') {
        const avgA = calcWeightedSubjectAverage(
          effectiveGrades.filter((g) => g.subject_id === a.id),
          a.weighting_mode || '2:1'
        );
        const avgB = calcWeightedSubjectAverage(
          effectiveGrades.filter((g) => g.subject_id === b.id),
          b.weighting_mode || '2:1'
        );
        if (avgA === null && avgB === null) return 0;
        if (avgA === null) return 1;
        if (avgB === null) return -1;
        const isWorstFirst = subjectSort === 'worst';
        if (scale === '0-15') return isWorstFirst ? avgA - avgB : avgB - avgA;
        return isWorstFirst ? avgB - avgA : avgA - avgB;
      }
      return 0;
    });

  const closeSidebar = () => setSidebarOpen(false);

  const semesterLabel =
    semester === '1' ? '1. Halbjahr' : semester === '2' ? '2. Halbjahr' : 'Ganzes Schuljahr';

  const hour = new Date().getHours();
  const timeGreeting = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend';
  const firstName =
    effectiveUser.name && effectiveUser.name !== 'Lokal-Modus'
      ? effectiveUser.name.split(/\s+/)[0]
      : '';
  const greetingHeadline = firstName ? `${timeGreeting}, ${firstName}!` : `${timeGreeting}!`;

  const nextHoliday = getNextBavariaHoliday();
  const nextExam = upcomingExams[0] || null;

  const getExamCountdown = (dateIso: string): { label: string; urgent: boolean } => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateIso.slice(0, 10) + 'T00:00:00');
    const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 0) return { label: 'Heute', urgent: true };
    if (diff === 1) return { label: 'Morgen', urgent: true };
    if (diff <= 4) return { label: `In ${diff} Tagen`, urgent: true };
    return { label: `In ${diff} T.`, urgent: false };
  };

  let humanSummaryText = 'Leg deine Fächer an oder importiere bestehende Noten in Sekunden.';
  if (effectiveGrades.length > 0) {
    if (regStatus.level === 'good') {
      humanSummaryText = nextExam
        ? `Dein Schnitt steht stabil — als Nächstes wartet ${nextExam.subject_hint ? `${nextExam.subject_hint}: ` : ''}${nextExam.title}.`
        : 'Sieht richtig stark aus — alle Fächer sind auf Kurs.';
    } else if (regStatus.level === 'warn') {
      humanSummaryText = 'Fast alles im grünen Bereich — ein kurzes Auge auf die knappen Fächer lohnt sich.';
    } else {
      humanSummaryText = 'Kopf hoch: Mit ein paar gezielten Noten holst du dir den Schnitt wieder rein.';
    }
  }

  const handleSimulateSuggestedGrade = () => {
    if (!riskTip) return;
    setSimMode(true);
    const today = new Date().toISOString().slice(0, 10);
    setSimGrades((prev) => [
      ...prev,
      {
        id: -Date.now(),
        subject_id: riskTip.subjectId,
        value: riskTip.simValue,
        weight: 2,
        type: 'Schulaufgabe',
        date: today,
        note: 'Tipp-Simulation',
        semester: semester === '2' ? '2' : '1',
        isSim: true,
      },
    ]);
  };

  const handleEnterGradeFromExam = (ev: CalendarEvent) => {
    const hint = (ev.subject_hint || '').trim().toLowerCase();
    const matchedSubj =
      subjects.find(
        (s) => s.short_name.toLowerCase() === hint || s.full_name.toLowerCase().includes(hint)
      ) || subjects[0];
    let defaultType: GradeType = 'Schulaufgabe';
    if (/kurzarbeit|\bka\b/i.test(ev.title)) defaultType = 'Kurzarbeit';
    else if (/stegreif|\bex\b/i.test(ev.title)) defaultType = 'Stegreifaufgabe (Ex)';
    else if (/mündlich|referat/i.test(ev.title)) defaultType = 'Abfrage / Mündlich';

    setGradeModal({
      open: true,
      grade: null,
      defaultSubjectId: matchedSubj?.id,
      defaultDate: ev.start_date.slice(0, 10),
      defaultNote: ev.title,
      defaultType,
      calendarEventUid: ev.uid,
    });
  };

  const handleDeleteExam = async (ev: CalendarEvent) => {
    if (ev.id <= 0) return;
    if (user) {
      await api(`/calendar/events/${ev.id}`, { method: 'DELETE' }).catch(() => {});
      await loadData();
    } else {
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Zum Hauptinhalt springen
      </a>

      {/* Schulmanager-Style Topbar (#15528d) */}
      <header className="sm-topbar" data-tour="topbar">
        <div className="sm-topbar-left">
          <button
            type="button"
            className="sm-menu-btn"
            aria-label={sidebarOpen ? 'Navigation schließen' : 'Navigation öffnen'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((v) => !v)}
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div className="brand">
            <span className="sm-logo-box">
              <img src="/logo.png" alt="Bayerischer Notenmanager" />
            </span>
            <span className="sm-brand-text">Bayerischer Notenmanager</span>
          </div>

          {effectiveUser.is_admin && (
            <span className="topbar-btn active hide-mobile" style={{ fontSize: 10.5, padding: '2px 6px' }}>
              ADMIN
            </span>
          )}

          <button
            type="button"
            className="sm-school-pill"
            onClick={() => setProfileModalOpen(true)}
            title="Schulart & Profil wechseln"
          >
            <GraduationCap size={13} />
            <span>{activeProfile.label}</span>
          </button>
        </div>

        <div className="topbar-actions">
          <div className="seg-group" title="Halbjahr umschalten">
            {(
              [
                ['1', '1. HJ'],
                ['2', '2. HJ'],
                ['all', 'Jahr'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={semester === val ? 'active' : ''}
                onClick={() => setSemester(val)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-accent btn-sm"
            disabled={subjects.length === 0}
            onClick={() =>
              setGradeModal({ open: true, grade: null, defaultSubjectId: subjects[0]?.id })
            }
            title="Neue Note eintragen"
          >
            <Plus size={13} />
            <span className="hide-mobile">Note eintragen</span>
          </button>

          <span className="sm-user-chip" title={effectiveUser.email}>
            <UserIcon size={12} />
            <span>{effectiveUser.name}</span>
          </span>

          <button
            type="button"
            className="topbar-btn"
            onClick={() => setHelpCenter({ open: true, tab: 'guide' })}
            title="Hilfe & Erklärungen zu allen Funktionen"
            aria-label="Hilfe & Erklärungen"
          >
            <HelpCircle size={14} />
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Hell-Modus aktivieren' : 'Dark-Mode aktivieren'}
            aria-label="Design umschalten"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={() => (user ? setSettingsModal({ open: true, tab: 'profile' }) : setCloudSyncOpen(true))}
            title="Einstellungen & Konto"
            aria-label="Einstellungen"
          >
            <Settings size={14} />
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={handleLogout}
            title={guestMode && !user ? 'Demo verlassen / Anmelden' : 'Abmelden'}
            aria-label="Abmelden"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Zweite Navy-Kontextleiste wie auf der Hauptseite (#0e3b68) */}
      <div className="sm-subbar">
        <div className="sm-subbar-left">
          <span className="sm-subbar-greeting">{greetingHeadline}</span>
          <span className="sm-subbar-pill">
            {overallAvg !== null
              ? scale === '0-15'
                ? `Schnitt: ${formatAvg(overallAvg)} Pkt.`
                : `Schnitt: Ø ${formatAvg(overallAvg)}`
              : 'Noch keine Noten'}
          </span>
          <span className="sm-subbar-pill hide-mobile">
            {subjects.length} Fächer · {effectiveGrades.length} Noten
          </span>
        </div>

        <div className="sm-subbar-actions">
          <button
            type="button"
            className={`sm-subbar-btn${simMode ? ' sim-on' : ''}`}
            onClick={() => setSimMode((v) => !v)}
            title="Test-Noten risikofrei ausprobieren, ohne echte Daten zu ändern"
          >
            <FlaskConical size={12} />
            <span>{simMode ? `Simulation aktiv (${simGrades.length})` : 'Was-wäre-wenn'}</span>
          </button>
          <button
            type="button"
            className="sm-subbar-btn"
            aria-label="Import-Center öffnen"
            title="Noten, Prüfungen, CSV, Zeugnis-Foto oder Schulkalender importieren"
            onClick={() => setImportHubOpen(true)}
          >
            <Database size={12} />
            <span className="hide-mobile">Import-Center</span>
          </button>
          <button
            type="button"
            className="sm-subbar-btn hide-mobile"
            onClick={() => {
              window.history.pushState({}, '', '/');
              setRouteView('landing');
            }}
          >
            <span>Startseite</span>
          </button>
        </div>
      </div>

      {/* Schulmanager Workspace: Linke Modul-Sidebar + Hauptbereich */}
      <div className="sm-workspace">
        {sidebarOpen && (
          <div className="sm-sidebar-backdrop" onClick={closeSidebar} aria-hidden="true" />
        )}

        <aside className={`sm-sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Modul-Navigation">
          <nav className="sm-sidebar-nav">
            <div className="sm-sidebar-group">
              <div className="sm-sidebar-label">Mein Bereich</div>
              <button
                type="button"
                className={`sm-nav-item${workspaceView === 'overview' ? ' active' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setWorkspaceView('overview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <LayoutDashboard size={15} strokeWidth={1.75} />
                <span>Übersicht</span>
              </button>
              <button
                type="button"
                className={`sm-nav-item${workspaceView === 'subjects' ? ' active' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setWorkspaceView('subjects');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <BookOpen size={15} strokeWidth={1.75} />
                <span>Meine Noten</span>
                {subjects.length > 0 && <span className="sm-nav-badge">{subjects.length}</span>}
              </button>
              <button
                type="button"
                className={`sm-nav-item${workspaceView === 'calendar' ? ' active' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setWorkspaceView('calendar');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <CalendarCheck size={15} strokeWidth={1.75} />
                <span>Termine &amp; Ferien</span>
                {allUpcomingExams.length > 0 && (
                  <span className="sm-nav-badge warn">{allUpcomingExams.length}</span>
                )}
              </button>
              <button
                type="button"
                className={`sm-nav-item${workspaceView === 'planner' ? ' active' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setWorkspaceView('planner');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <Clock size={15} strokeWidth={1.75} />
                <span>Stundenplan &amp; Aufgaben</span>
                {openTasksCount > 0 && <span className="sm-nav-badge">{openTasksCount}</span>}
              </button>
              <button
                type="button"
                className={`sm-nav-item${workspaceView === 'analytics' ? ' active' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setWorkspaceView('analytics');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <BarChart3 size={15} strokeWidth={1.75} />
                <span>Notenanalyse</span>
              </button>
            </div>

            <div className="sm-sidebar-group" data-tour="import-backup">
              <div className="sm-sidebar-label">Werkzeuge</div>
              <button
                type="button"
                data-tour="sim-toggle"
                className={`sm-nav-item${simMode ? ' sim-on' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setSimMode((v) => !v);
                }}
                title="Testnoten ausprobieren, ohne echte Daten zu ändern"
              >
                <FlaskConical size={15} strokeWidth={1.75} />
                <span>Was-wäre-wenn</span>
                {simMode && <span className="sm-nav-badge warn">{simGrades.length}</span>}
              </button>
              <button
                type="button"
                className="sm-nav-item"
                disabled={subjects.length === 0}
                onClick={() => {
                  closeSidebar();
                  setSimulatorModal({ open: true });
                }}
              >
                <Calculator size={15} strokeWidth={1.75} />
                <span>Wunschnoten-Rechner</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setExamCalcOpen(true);
                }}
              >
                <Award size={15} strokeWidth={1.75} />
                <span>Abschluss-Rechner</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setImportHubOpen(true);
                }}
              >
                <Database size={15} strokeWidth={1.75} />
                <span>Import-Center</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setScansModal({ open: true });
                }}
              >
                <FileText size={15} strokeWidth={1.75} />
                <span>Prüfungs-Scans</span>
              </button>
            </div>

            <div className="sm-sidebar-group">
              <div className="sm-sidebar-label">Konto &amp; Hilfe</div>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setParentShareOpen(true);
                }}
              >
                <Users size={15} strokeWidth={1.75} />
                <span>Eltern &amp; Freigabe</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setProfileModalOpen(true);
                }}
              >
                <GraduationCap size={15} strokeWidth={1.75} />
                <span>Schulart &amp; Profile</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  if (user) setSettingsModal({ open: true, tab: 'profile' });
                  else setCloudSyncOpen(true);
                }}
              >
                <Settings size={15} strokeWidth={1.75} />
                <span>Einstellungen &amp; Sync</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setHelpCenter({ open: true, tab: 'guide' });
                }}
              >
                <HelpCircle size={15} strokeWidth={1.75} />
                <span>Hilfe &amp; Erklärungen</span>
              </button>
            </div>
          </nav>

          <div className="sm-sidebar-footer">
            <button
              type="button"
              onClick={() =>
                setFontScale((v) => (v === 'normal' ? 'large' : v === 'large' ? 'xlarge' : 'normal'))
              }
              title="Schriftgröße umschalten"
            >
              {fontScale === 'normal' ? 'A+' : fontScale === 'large' ? 'A++' : 'A'}
            </button>
            <button
              type="button"
              onClick={() => setHighContrast((v) => !v)}
              title="Hohen Kontrast umschalten"
            >
              Kontrast: {highContrast ? 'An' : 'Aus'}
            </button>
            <button type="button" onClick={() => window.print()} title="Notenblatt drucken / PDF">
              <Printer size={12} /> PDF
            </button>
          </div>
        </aside>

        <div className="sm-content-col">
          <main id="main-content" className="container fade-in">
            {/* Persönlicher Page Header */}
            <div className="sm-page-head">
              <div>
                <h1 className="sm-page-title">
                  {workspaceView === 'overview' && 'Deine Übersicht'}
                  {workspaceView === 'subjects' && 'Meine Noten & Fächer'}
                  {workspaceView === 'calendar' && 'Termine, Prüfungen & Ferien'}
                  {workspaceView === 'planner' && 'Stundenplan & Aufgaben'}
                  {workspaceView === 'analytics' && 'Notenanalyse & Verlauf'}
                </h1>
                <p className="sm-page-sub">
                  {workspaceView === 'overview'
                    ? `${humanSummaryText} (${schoolCfg.shortName} · ${effectiveUser.school_year} · ${semesterLabel})`
                    : `${schoolCfg.name}${effectiveUser.school_class ? ` · Klasse ${effectiveUser.school_class}` : ''} · ${effectiveUser.school_year} · ${semesterLabel}`}
                </p>
              </div>
              <div className="sm-page-actions">
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => setHelpCenter({ open: true, tab: 'guide' })}
                >
                  <HelpCircle size={13} /> Kurz erklärt
                </button>
                {workspaceView !== 'planner' && (
                  <button
                    type="button"
                    className="btn-sm"
                    onClick={() => setImportHubOpen(true)}
                  >
                    <Database size={13} /> Import-Center
                  </button>
                )}
              </div>
            </div>

            {guestMode && !user && (
              <div
                className="alert alert-warn"
                style={{
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  <strong>Demo-Modus:</strong> Du testest gerade unverbindlich im Browser. Wenn du deine Noten behalten möchtest, leg dir einfach einen kostenlosen Account an.
                </span>
                <button type="button" className="btn-sm btn-primary" onClick={handleLogout}>
                  Account erstellen / Anmelden
                </button>
              </div>
            )}

            {simMode && (
              <div
                className="alert alert-warn"
                style={{
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  <strong>Was-wäre-wenn aktiv:</strong> Neue Noten über &bdquo;+&ldquo; sind gestrichelt markiert und verändern nichts an deinen echten Daten.
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {simGrades.length > 0 && (
                    <button type="button" className="btn-sm" onClick={() => setSimGrades([])}>
                      Testnoten löschen ({simGrades.length})
                    </button>
                  )}
                  <button type="button" className="btn-sm" onClick={() => setSimMode(false)}>
                    Beenden
                  </button>
                </div>
              </div>
            )}

            {/* ANSICHT: ÜBERSICHT (3 Kacheln) */}
            {workspaceView === 'overview' && (
              <section className="dash-cards" aria-label="Startseiten-Kacheln">
                {/* 1. Kachel: Dein aktueller Stand */}
                <div data-tour="status-card" className={`dash-card accent-${regStatus.level}`}>
                  <div className="dash-card-header">
                    <span className="sm-tile-title">
                      <GraduationCap size={15} strokeWidth={1.9} />
                      <span>Dein aktueller Stand</span>
                      <span className="badge">{schoolCfg.regulation}</span>
                      <button
                        type="button"
                        className="sm-info-dot-btn"
                        title={`Was bedeutet ${schoolCfg.regulation} und Vorrückung (X)?`}
                        aria-label="Regeln erklären"
                        onClick={() => setHelpCenter({ open: true, tab: 'symbols' })}
                      >
                        ?
                      </button>
                    </span>
                    <button
                      type="button"
                      className="btn-sm num"
                      title="Umschalten zwischen Vorrückungsfächern (X) und allen Fächern"
                      onClick={() => setOnlyPromotion((v) => !v)}
                    >
                      {onlyPromotion ? 'Nur Vorrückung (X)' : 'Alle Fächer'}
                    </button>
                  </div>
                  <div className="dash-card-body">
                    <div className="sm-kpi-row">
                      <div>
                        <div
                          className={`sm-kpi-number ${overallAvg !== null ? getScaleColorClass(overallAvg, scale) : ''}`}
                        >
                          {overallAvg !== null
                            ? scale === '0-15'
                              ? `${formatAvg(overallAvg)} Pkt.`
                              : `Ø ${formatAvg(overallAvg)}`
                            : '–'}
                        </div>
                        {scale === '0-15' && overallAvg !== null && (
                          <span className="badge badge-primary num" style={{ marginTop: 4 }}>
                            ≈ Note {pointsToAbiGrade(overallAvg).toFixed(1).replace('.', ',')}
                          </span>
                        )}
                      </div>
                      <span className={`sm-status-pill level-${regStatus.level}`}>
                        {regStatus.headline}
                      </span>
                    </div>

                    {overallAvg !== null && (
                      <div className="sm-overall-meter" aria-hidden="true">
                        <div
                          className={`sm-meter-fill ${getScaleColorClass(overallAvg, scale)}`}
                          style={{
                            width: `${
                              scale === '0-15'
                                ? Math.max(8, Math.min(100, Math.round((overallAvg / 15) * 100)))
                                : Math.max(12, Math.min(100, Math.round(((6 - overallAvg) / 5) * 100)))
                            }%`,
                          }}
                        />
                      </div>
                    )}

                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {regStatus.detail}
                    </div>

                    {effectiveGrades.length > 0 && (
                      <div className="sm-dist-strip">
                        <span className="sm-dist-dot" style={{ color: 'var(--good)' }}>
                          {gradeCounts.strong}× stark
                        </span>
                        <span>·</span>
                        <span className="sm-dist-dot" style={{ color: 'var(--text-body)' }}>
                          {gradeCounts.solid}× solide
                        </span>
                        {gradeCounts.risk > 0 && (
                          <>
                            <span>·</span>
                            <span className="sm-dist-dot" style={{ color: 'var(--bad)' }}>
                              {gradeCounts.risk}× aufpassen
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {riskTip && (
                      <div className="sm-tip-box">
                        <span>{riskTip.text}</span>
                        <button
                          type="button"
                          className="sm-inline-sim-btn"
                          onClick={handleSimulateSuggestedGrade}
                        >
                          <FlaskConical size={12} /> In Simulation testen
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Kachel: Nächste Prüfungen (mit 1-Klick-Note & Import) */}
                <div className="dash-card accent-exam">
                  <div className="dash-card-header">
                    <span className="sm-tile-title">
                      <CalendarCheck size={15} strokeWidth={1.9} />
                      <span>Nächste Prüfungen</span>
                      <span className="badge badge-exam num">{upcomingExams.length}</span>
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        type="button"
                        className="btn-sm"
                        title="Prüfungen aus Portalen, Screenshots oder Text importieren"
                        onClick={() => setSchulmanagerImportOpen(true)}
                      >
                        Import
                      </button>
                      <button
                        type="button"
                        className="btn-sm"
                        title="Prüfung manuell eintragen"
                        onClick={() => {
                          setManualExamOpen((v) => !v);
                          if (!meSubject && subjects[0]) setMeSubject(subjects[0].short_name);
                        }}
                      >
                        <Plus size={11} /> Neu
                      </button>
                    </div>
                  </div>
                  <div className="dash-card-body">
                    {manualExamOpen && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!meTitle.trim() || !meDate) return;
                          if (user) {
                            await api('/calendar/manual-exam', {
                              method: 'POST',
                              body: JSON.stringify({
                                subject_hint: meSubject,
                                title: meTitle,
                                date: meDate,
                              }),
                            });
                            await loadData();
                          } else {
                            setEvents((prev) => [
                              ...prev,
                              {
                                id: Date.now(),
                                feed_id: 0,
                                uid: `manual-local-${Date.now()}`,
                                title: meTitle.trim(),
                                description: '',
                                location: '',
                                start_date: `${meDate}T08:00:00`,
                                end_date: null,
                                all_day: 1,
                                category: 'Manuell',
                                color: '#dc2626',
                                is_exam: 1,
                                subject_hint: meSubject,
                                has_grade: 0,
                              },
                            ]);
                          }
                          setMeTitle('');
                          setManualExamOpen(false);
                        }}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: 8,
                          background: 'var(--surface-alt)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <div style={{ display: 'flex', gap: 4 }}>
                          <select value={meSubject} onChange={(e) => setMeSubject(e.target.value)} style={{ width: 74 }}>
                            <option value="">Fach</option>
                            {subjects.map((s) => (
                              <option key={s.id} value={s.short_name}>
                                {s.short_name}
                              </option>
                            ))}
                          </select>
                          <input
                            required
                            value={meTitle}
                            onChange={(e) => setMeTitle(e.target.value)}
                            placeholder="z. B. 2. Schulaufgabe"
                            style={{ flex: 1, minWidth: 100 }}
                          />
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <input
                            type="date"
                            required
                            className="num"
                            value={meDate}
                            onChange={(e) => setMeDate(e.target.value)}
                            style={{ flex: 1 }}
                          />
                          <button type="submit" className="btn-sm btn-primary">
                            Speichern
                          </button>
                        </div>
                      </form>
                    )}

                    {upcomingExams.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        Gerade stehen keine Prüfungen an. Du kannst Termine aus WebUntis, Schulmanager, Eltern-Portal, bycs oder einfach per Text importieren.
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => {
                              setManualExamOpen(true);
                              if (!meSubject && subjects[0]) setMeSubject(subjects[0].short_name);
                            }}
                          >
                            <Plus size={12} /> Prüfung eintragen
                          </button>
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => setSchulmanagerImportOpen(true)}
                          >
                            <FileInput size={12} /> Importieren
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mini-event-list">
                        {upcomingExams.map((ev) => {
                          const d = new Date(ev.start_date);
                          const dateStr = d.toLocaleDateString('de-DE', {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                          });
                          const countdown = getExamCountdown(ev.start_date);
                          return (
                            <div key={ev.id} className="mini-event">
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {ev.subject_hint && (
                                  <strong style={{ color: 'var(--primary)', marginRight: 5 }}>
                                    {ev.subject_hint}
                                  </strong>
                                )}
                                <span>{ev.title}</span>
                                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>
                                  ({countdown.label})
                                </span>
                              </span>
                              <div className="sm-exam-row-actions">
                                <span
                                  className={`sm-date-badge${countdown.urgent ? ' exam' : ''}`}
                                  title={countdown.label}
                                >
                                  {dateStr}
                                </span>
                                <button
                                  type="button"
                                  className="sm-icon-btn"
                                  title="Note zu dieser Prüfung eintragen"
                                  onClick={() => handleEnterGradeFromExam(ev)}
                                >
                                  <Plus size={11} />
                                </button>
                                {ev.id > 0 && (
                                  <button
                                    type="button"
                                    className="sm-icon-btn"
                                    title="Prüfung entfernen"
                                    onClick={() => handleDeleteExam(ev)}
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Kachel: Schulkalender & Ferien-Countdown */}
                <div className="dash-card accent-blue">
                  <div className="dash-card-header">
                    <span className="sm-tile-title">
                      <Calendar size={15} strokeWidth={1.9} />
                      <span>Termine &amp; Ferien</span>
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={handleSync}
                        disabled={syncing}
                        title="Kalender jetzt synchronisieren"
                      >
                        <RefreshCw size={12} className={syncing ? 'spin' : ''} />
                      </button>
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => setCalendarModalOpen(true)}
                        title="Kalender & Portale verbinden"
                      >
                        Portale
                      </button>
                    </div>
                  </div>
                  <div className="dash-card-body">
                    {feedOutdatedNotices.length > 0 && upcomingEvents.length === 0 && (
                      <div className="alert alert-warn" style={{ marginBottom: 4, fontSize: 12 }}>
                        {feedOutdatedNotices[0]}
                      </div>
                    )}
                    {upcomingEvents.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        {feedOutdatedNotices.length === 0 &&
                          'Verbinde deinen Schulkalender (WebUntis, Eltern-Portal, bycs, IServ, Schulmanager oder Google/Apple), dann erscheinen Termine hier automatisch.'}
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => setCalendarModalOpen(true)}
                          >
                            <Calendar size={12} /> Kalender verbinden
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mini-event-list">
                        {upcomingEvents.map((ev) => (
                          <div key={ev.id} className="mini-event">
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ev.title}
                            </span>
                            <span className="sm-date-badge">
                              {new Date(ev.start_date).toLocaleDateString('de-DE', {
                                day: '2-digit',
                                month: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {nextHoliday && (
                      <div className="sm-holiday-box">
                        <span>
                          {nextHoliday.isOngoing ? (
                            <>
                              <strong>{nextHoliday.holiday.name}</strong> laufen gerade
                            </>
                          ) : (
                            <>
                              Noch <strong>{nextHoliday.daysUntil} {nextHoliday.daysUntil === 1 ? 'Tag' : 'Tage'}</strong> bis {nextHoliday.holiday.name}
                            </>
                          )}
                        </span>
                        <span className="num" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                          {nextHoliday.holiday.rangeLabel.split(' ')[0]}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* ANSICHT: MEINE NOTEN (Fokus-KPIs) */}
            {workspaceView === 'subjects' && (
              <section className="sm-focus-kpis" aria-label="Noten-Kennzahlen">
                <div className="sm-focus-kpi">
                  <div className="sm-focus-kpi-label">Gesamtschnitt</div>
                  <div className="sm-focus-kpi-value">
                    {overallAvg !== null
                      ? scale === '0-15'
                        ? `${formatAvg(overallAvg)} Pkt.`
                        : `Ø ${formatAvg(overallAvg)}`
                      : '–'}
                  </div>
                  <div className="sm-focus-kpi-sub">{regStatus.headline}</div>
                </div>
                <div className="sm-focus-kpi" style={{ borderTopColor: 'var(--good)' }}>
                  <div className="sm-focus-kpi-label">Stärkstes Fach</div>
                  <div className="sm-focus-kpi-value">
                    {bestSubject ? bestSubject.subject.short_name : '–'}
                  </div>
                  <div className="sm-focus-kpi-sub">
                    {bestSubject ? `${bestSubject.subject.full_name} (Ø ${formatAvg(bestSubject.avg)})` : 'Noch keine Noten'}
                  </div>
                </div>
                <div className="sm-focus-kpi" style={{ borderTopColor: '#d97706' }}>
                  <div className="sm-focus-kpi-label">Aufhol-Fokus</div>
                  <div className="sm-focus-kpi-value">
                    {worstSubject ? worstSubject.subject.short_name : '–'}
                  </div>
                  <div className="sm-focus-kpi-sub">
                    {worstSubject ? `${worstSubject.subject.full_name} (Ø ${formatAvg(worstSubject.avg)})` : 'Alles ausgeglichen'}
                  </div>
                </div>
                <div className="sm-focus-kpi" style={{ borderTopColor: '#c2410c' }}>
                  <div className="sm-focus-kpi-label">Kipp-Fächer (,50)</div>
                  <div className="sm-focus-kpi-value">{kipptCount}</div>
                  <div className="sm-focus-kpi-sub">
                    {kipptCount === 0 ? 'Kein Fach auf der Kippe' : 'Mit kleiner Note leicht drehbar'}
                  </div>
                </div>
              </section>
            )}

            {/* ANSICHT: TERMINE & FERIEN */}
            {workspaceView === 'calendar' && (
              <div className="sm-analytics-grid">
                <section className="panel">
                  <div className="panel-header">
                    <span className="panel-title">
                      <CalendarCheck size={16} /> Anstehende Prüfungen ({allUpcomingExams.length})
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn-sm" onClick={() => setSchulmanagerImportOpen(true)}>
                        Importieren
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-primary"
                        onClick={() => {
                          setWorkspaceView('overview');
                          setManualExamOpen(true);
                        }}
                      >
                        <Plus size={12} /> Prüfung
                      </button>
                    </div>
                  </div>
                  <div className="panel-body">
                    {allUpcomingExams.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                        Noch keine kommenden Prüfungen hinterlegt. Importiere Termine per iCal-Link, Screenshot oder Text.
                      </div>
                    ) : (
                      <div className="mini-event-list">
                        {allUpcomingExams.map((ev) => {
                          const d = new Date(ev.start_date);
                          const cd = getExamCountdown(ev.start_date);
                          return (
                            <div key={ev.id} className="mini-event">
                              <div>
                                {ev.subject_hint && (
                                  <strong style={{ color: 'var(--primary)', marginRight: 6 }}>
                                    {ev.subject_hint}
                                  </strong>
                                )}
                                <span>{ev.title}</span>
                                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 8 }}>
                                  {cd.label}
                                </span>
                              </div>
                              <div className="sm-exam-row-actions">
                                <span className={`sm-date-badge${cd.urgent ? ' exam' : ''}`}>
                                  {d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                                </span>
                                <button
                                  type="button"
                                  className="sm-icon-btn"
                                  title="Note eintragen"
                                  onClick={() => handleEnterGradeFromExam(ev)}
                                >
                                  <Plus size={12} /> Note
                                </button>
                                {ev.id > 0 && (
                                  <button
                                    type="button"
                                    className="sm-icon-btn"
                                    title="Entfernen"
                                    onClick={() => handleDeleteExam(ev)}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {recentPastExams.length > 0 && (
                      <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                        <div className="form-label" style={{ marginBottom: 8 }}>
                          Geschriebene Prüfungen (Note nachtragen)
                        </div>
                        <div className="mini-event-list">
                          {recentPastExams.map((ev) => (
                            <div key={ev.id} className="mini-event">
                              <span>
                                {ev.subject_hint && (
                                  <strong style={{ color: 'var(--primary)', marginRight: 6 }}>
                                    {ev.subject_hint}
                                  </strong>
                                )}
                                {ev.title}
                              </span>
                              <button
                                type="button"
                                className="btn-sm btn-primary"
                                onClick={() => handleEnterGradeFromExam(ev)}
                              >
                                <Plus size={11} /> Note eintragen
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <span className="panel-title">
                      <Calendar size={16} /> Schultermine &amp; Ferien in Bayern
                    </span>
                    <button type="button" className="btn-sm" onClick={() => setCalendarModalOpen(true)}>
                      Portale &amp; iCal
                    </button>
                  </div>
                  <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {allUpcomingEvents.length > 0 && (
                      <div>
                        <div className="form-label" style={{ marginBottom: 6 }}>
                          Verbundene Kalender-Termine ({allUpcomingEvents.length})
                        </div>
                        <div className="mini-event-list">
                          {allUpcomingEvents.slice(0, 8).map((ev) => (
                            <div key={ev.id} className="mini-event">
                              <span>{ev.title}</span>
                              <span className="sm-date-badge">
                                {new Date(ev.start_date).toLocaleDateString('de-DE', {
                                  day: '2-digit',
                                  month: '2-digit',
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="form-label" style={{ marginBottom: 6 }}>
                        Ferienkalender Bayern 2026/2027
                      </div>
                      <div className="mini-event-list">
                        {BAVARIA_HOLIDAYS.map((h) => (
                          <div key={h.name} className="mini-event">
                            <span style={{ fontWeight: 600 }}>{h.name}</span>
                            <span className="sm-date-badge">{h.rangeLabel}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* ANSICHT: STUNDENPLAN & HAUSAUFGABEN */}
            {workspaceView === 'planner' && (
              <PlannerView
                isLoggedIn={Boolean(user)}
                subjects={subjects}
                initialTab={plannerTab}
                onTasksCountChanged={setOpenTasksCount}
              />
            )}

            {/* ANSICHT: NOTENANALYSE */}
            {workspaceView === 'analytics' && (() => {
              const bigOnly = effectiveGrades.filter(isBigGrade);
              const smallOnly = effectiveGrades.filter((g) => !isBigGrade(g));
              const bigAvgAll = calcWeightedSubjectAverage(bigOnly, '1:1');
              const smallAvgAll = calcWeightedSubjectAverage(smallOnly, '1:1');
              const chrono = [...effectiveGrades].sort((a, b) => a.date.localeCompare(b.date));
              const trendPts: Array<{ date: string; avg: number }> = [];
              let runSum = 0;
              let runW = 0;
              for (const g of chrono) {
                const w = g.weight > 0 ? g.weight : 1;
                runSum += g.value * w;
                runW += w;
                trendPts.push({ date: g.date, avg: runSum / runW });
              }
              const svgW = 680;
              const svgH = 128;
              const padL = 42;
              const padR = 16;
              const padY = 16;
              const minY = scale === '0-15' ? 0 : 1;
              const maxY = scale === '0-15' ? 15 : 6;
              const coords = trendPts.map((p, idx) => {
                const x = padL + (idx / Math.max(1, trendPts.length - 1)) * (svgW - padL - padR);
                const norm = (p.avg - minY) / Math.max(0.5, maxY - minY);
                const y =
                  scale === '0-15'
                    ? svgH - padY - norm * (svgH - padY * 2)
                    : padY + norm * (svgH - padY * 2);
                return { x, y, p };
              });
              const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <section className="sm-focus-kpis" aria-label="Analyse-Kennzahlen">
                    <div className="sm-focus-kpi" style={{ borderTopColor: 'var(--good)' }}>
                      <div className="sm-focus-kpi-label">Stärkstes Fach</div>
                      <div className="sm-focus-kpi-value">{bestSubject ? bestSubject.subject.short_name : '–'}</div>
                      <div className="sm-focus-kpi-sub">
                        {bestSubject
                          ? `${bestSubject.subject.full_name} (${scale === '0-15' ? `${formatAvg(bestSubject.avg)} Pkt.` : `Ø ${formatAvg(bestSubject.avg)}`})`
                          : 'Noch keine Noten'}
                      </div>
                    </div>
                    <div className="sm-focus-kpi" style={{ borderTopColor: '#d97706' }}>
                      <div className="sm-focus-kpi-label">Aufhol-Fokus</div>
                      <div className="sm-focus-kpi-value">{worstSubject ? worstSubject.subject.short_name : '–'}</div>
                      <div className="sm-focus-kpi-sub">
                        {worstSubject
                          ? `${worstSubject.subject.full_name} (${scale === '0-15' ? `${formatAvg(worstSubject.avg)} Pkt.` : `Ø ${formatAvg(worstSubject.avg)}`})`
                          : 'Alles ausgeglichen'}
                      </div>
                    </div>
                    <div className="sm-focus-kpi">
                      <div className="sm-focus-kpi-label">Ø {schoolCfg.bigLabel} ({bigOnly.length})</div>
                      <div className={`sm-focus-kpi-value ${bigAvgAll !== null ? getScaleColorClass(bigAvgAll, scale) : ''}`}>
                        {formatAvg(bigAvgAll)}
                      </div>
                      <div className="sm-focus-kpi-sub">Zählen bei 2:1 doppelt</div>
                    </div>
                    <div className="sm-focus-kpi">
                      <div className="sm-focus-kpi-label">Ø {schoolCfg.smallLabel} ({smallOnly.length})</div>
                      <div className={`sm-focus-kpi-value ${smallAvgAll !== null ? getScaleColorClass(smallAvgAll, scale) : ''}`}>
                        {formatAvg(smallAvgAll)}
                      </div>
                      <div className="sm-focus-kpi-sub">Zählen bei 2:1 einfach</div>
                    </div>
                  </section>

                  {trendPts.length >= 2 && (
                    <section className="panel">
                      <div className="panel-header">
                        <span className="panel-title">
                          <BarChart3 size={16} /> Schnitt-Verlauf ({trendPts[0].date || 'Start'} → {trendPts[trendPts.length - 1].date || 'Aktuell'})
                        </span>
                      </div>
                      <div className="panel-body">
                        <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 128, display: 'block' }}>
                          <text x="4" y={padY + 4} fontSize="10.5" fill="var(--text-muted)">
                            {scale === '0-15' ? '15 Pkt.' : 'Note 1'}
                          </text>
                          <text x="4" y={svgH / 2 + 4} fontSize="10.5" fill="var(--text-muted)">
                            {scale === '0-15' ? '7,5 P.' : 'Note 3,5'}
                          </text>
                          <text x="4" y={svgH - padY + 4} fontSize="10.5" fill="var(--text-muted)">
                            {scale === '0-15' ? '0 Pkt.' : 'Note 6'}
                          </text>
                          <line x1={padL} y1={padY} x2={svgW - padR} y2={padY} stroke="var(--border)" />
                          <line x1={padL} y1={svgH / 2} x2={svgW - padR} y2={svgH / 2} stroke="var(--border-strong)" strokeDasharray="3 3" />
                          <line x1={padL} y1={svgH - padY} x2={svgW - padR} y2={svgH - padY} stroke="var(--border)" />
                          <polyline fill="none" stroke="var(--primary)" strokeWidth="2.5" points={poly} />
                          {coords.map((c, idx) => (
                            <circle key={idx} cx={c.x} cy={c.y} r="3.2" fill="var(--primary)" stroke="var(--surface)" strokeWidth="1.2">
                              <title>{`${c.p.date || 'Datum'}: Ø ${formatAvg(c.p.avg)}`}</title>
                            </circle>
                          ))}
                        </svg>
                      </div>
                    </section>
                  )}

                  <div className="sm-analytics-grid">
                    <section className="panel">
                      <div className="panel-header">
                        <span className="panel-title">
                          <BarChart3 size={16} /> Notenverteilung ({effectiveGrades.length} Noten)
                        </span>
                      </div>
                      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                        {effectiveGrades.length === 0 ? (
                          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                            Sobald du erste Noten eingetragen hast, siehst du hier deine Verteilung.
                          </div>
                        ) : scale === '1-6' ? (
                          [1, 2, 3, 4, 5, 6].map((n) => {
                            const count = effectiveGrades.filter((g) => Math.round(g.value) === n).length;
                            const pct = Math.round((count / effectiveGrades.length) * 100);
                            const cls = n <= 2 ? 'good' : n <= 4 ? 'mid' : 'bad';
                            return (
                              <div key={n} className="sm-bar-row">
                                <span className="num" style={{ fontWeight: 600 }}>Note {n}</span>
                                <div className="sm-bar-track">
                                  <div className={`sm-bar-fill ${cls}`} style={{ width: `${pct}%` }} />
                                </div>
                                <span className="num" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                                  {count}×
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          [
                            { label: '13–15 Pkt.', min: 13, max: 15, cls: 'good' },
                            { label: '10–12 Pkt.', min: 10, max: 12, cls: 'good' },
                            { label: '7–9 Pkt.', min: 7, max: 9, cls: 'mid' },
                            { label: '5–6 Pkt.', min: 5, max: 6, cls: 'mid' },
                            { label: '0–4 Pkt.', min: 0, max: 4, cls: 'bad' },
                          ].map((bucket) => {
                            const count = effectiveGrades.filter(
                              (g) => g.value >= bucket.min && g.value <= bucket.max
                            ).length;
                            const pct = Math.round((count / effectiveGrades.length) * 100);
                            return (
                              <div key={bucket.label} className="sm-bar-row">
                                <span className="num" style={{ fontWeight: 600 }}>{bucket.label}</span>
                                <div className="sm-bar-track">
                                  <div className={`sm-bar-fill ${bucket.cls}`} style={{ width: `${pct}%` }} />
                                </div>
                                <span className="num" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                                  {count}×
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </section>

                    <section className="panel">
                      <div className="panel-header">
                        <span className="panel-title">
                          <GraduationCap size={16} /> Ranking nach Fächern (Klick für Rechenweg)
                        </span>
                      </div>
                      <div className="panel-body">
                        {sortedByPerf.length === 0 ? (
                          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                            Noch keine Fächer mit Noten vorhanden.
                          </div>
                        ) : (
                          <div className="mini-event-list">
                            {sortedByPerf.map(({ subject, avg, grades: sg }) => (
                              <div key={subject.id} className="mini-event">
                                <button
                                  type="button"
                                  className="sm-subject-link"
                                  onClick={() => setSubjectDetail(subject)}
                                >
                                  <strong style={{ color: 'var(--primary)' }}>{subject.short_name}</strong>
                                  <span>{subject.full_name}</span>
                                  <span style={{ color: 'var(--text-muted)', fontSize: 11.5, fontWeight: 400 }}>
                                    ({sg.length} {sg.length === 1 ? 'Note' : 'Noten'})
                                  </span>
                                </button>
                                <span className={`num ${getScaleColorClass(avg, scale)}`} style={{ fontWeight: 700 }}>
                                  {scale === '0-15' ? `${formatAvg(avg)} Pkt.` : `Ø ${formatAvg(avg)}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              );
            })()}

            {/* Kompakte Schulmanager-Fächerübersicht (sichtbar bei Übersicht & Meine Noten) */}
            {(workspaceView === 'overview' || workspaceView === 'subjects') && (
              <section id="faecher-panel" className="panel" data-tour="subject-table">
                <div className="panel-header">
                  <div className="panel-title">
                    <BookOpen size={16} strokeWidth={1.9} />
                    <span>Fächerübersicht — {schoolCfg.shortName}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-sm"
                      title="Notenübersicht als Excel-CSV herunterladen"
                      onClick={handleExportCsv}
                      disabled={subjects.length === 0}
                    >
                      <Download size={12} /> CSV
                    </button>
                    {subjects.length <= 3 && (
                      <button type="button" className="btn-sm" onClick={handleSeedDefaults}>
                        Standardfächer laden
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-sm"
                      onClick={() => setSubjectModal({ open: true, subject: null })}
                    >
                      <Plus size={13} /> Fach
                    </button>
                    <button
                      type="button"
                      className="btn-sm btn-primary"
                      disabled={subjects.length === 0}
                      onClick={() =>
                        setGradeModal({ open: true, grade: null, defaultSubjectId: subjects[0]?.id })
                      }
                    >
                      <Plus size={13} /> Note
                    </button>
                  </div>
                </div>

                {subjects.length > 0 && (
                  <div className="filter-bar">
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Fach oder Lehrkraft suchen..."
                      style={{ flex: '1 1 180px' }}
                    />
                    <select
                      value={subjectFilter}
                      onChange={(e) => setSubjectFilter(e.target.value as 'all' | 'promo' | 'graded' | 'risk')}
                    >
                      <option value="all">Alle Fächer</option>
                      <option value="promo">Nur Vorrückung (X)</option>
                      <option value="graded">Nur mit Noten</option>
                      <option value="risk">
                        {scale === '0-15' ? 'Unterpunktet (< 5 Pkt.)' : 'Gefährdet (≥ 4,5)'}
                      </option>
                    </select>
                    <select
                      value={subjectSort}
                      onChange={(e) => setSubjectSort(e.target.value as 'default' | 'worst' | 'best' | 'az')}
                    >
                      <option value="default">Sortierung: Standard</option>
                      <option value="worst">Schlechteste zuerst</option>
                      <option value="best">Beste zuerst</option>
                      <option value="az">Alphabetisch A–Z</option>
                    </select>
                    <button
                      type="button"
                      className={`btn-sm ${showLegend ? 'btn-primary' : ''}`}
                      onClick={() => setShowLegend((v) => !v)}
                      title="Bedeutung von X, 2:1, KIPPT und Klick-Funktionen anzeigen"
                    >
                      <HelpCircle size={12} /> Legende
                    </button>
                  </div>
                )}

                {showLegend && (
                  <div className="sm-legend-strip">
                    <span>
                      <span className="badge badge-primary">X</span> = Vorrückungsfach (zählt für Versetzung)
                    </span>
                    <span>
                      <strong>2:1</strong> = Schulaufgaben doppelt vs. kleine Noten · <strong>1-fach</strong> = alle gleich
                    </span>
                    <span>
                      <span className="kippe-tag" style={{ marginLeft: 0 }}>KIPPT</span> = Schnitt bei ,45–,55 (Lehrkraft entscheidet)
                    </span>
                    <span>
                      <strong>Tipp:</strong> Klick auf einen Fachnamen zeigt den genauen Rechenweg!
                    </span>
                  </div>
                )}

                {effectiveGrades.length === 0 && (
                  <div
                    style={{
                      padding: '10px 16px',
                      borderBottom: '1px solid var(--border)',
                      background: 'var(--primary-soft)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--primary)' }}>
                      So bist du direkt startklar:
                    </div>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5 }}>
                      <span style={{ color: subjects.length > 0 ? 'var(--good)' : 'var(--text)' }}>
                        {subjects.length > 0 ? '✓' : '1.'} Fächer anlegen oder importieren
                      </span>
                      <span style={{ color: effectiveGrades.length > 0 ? 'var(--good)' : 'var(--text)' }}>
                        {effectiveGrades.length > 0 ? '✓' : '2.'} Erste Note über „+“ eintragen
                      </span>
                      <span style={{ color: overallAvg !== null ? 'var(--good)' : 'var(--text)' }}>
                        {overallAvg !== null ? '✓' : '3.'} Schnitt &amp; Tipps oben verfolgen
                      </span>
                    </div>
                    {guestMode && effectiveGrades.length === 0 && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-sm btn-primary" onClick={handleLoadDemoData}>
                          Mit Beispieldaten starten (Demo)
                        </button>
                        <button type="button" className="btn-sm" onClick={handleSeedDefaults}>
                          Nur leere Standardfächer laden
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {subjects.length === 0 ? (
                  <div className="sm-empty-state">
                    <span className="sm-empty-icon" aria-hidden="true">
                      <BookOpen size={24} strokeWidth={1.7} />
                    </span>
                    <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ color: 'var(--text-body)', fontSize: 13.5 }}>
                        Noch keine Fächer eingetragen. Lade die bayerischen Standardfächer oder hol deine Noten direkt im Import-Center aus CSV, Screenshot oder Text rüber.
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn-primary" onClick={handleSeedDefaults}>
                          Bayerische Standardfächer anlegen
                        </button>
                        <button type="button" onClick={() => setImportHubOpen(true)}>
                          <Database size={13} /> Import-Center öffnen
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="subject-table sm-subjects-card-table">
                        <thead>
                          <tr>
                            <th style={{ width: 240 }}>Fach</th>
                            <th>{schoolCfg.bigLabel}</th>
                            <th>{schoolCfg.smallLabel}</th>
                            <th style={{ textAlign: 'right', width: 112 }}>Schnitt</th>
                            <th style={{ textAlign: 'center', width: 72 }}>Zeugnis</th>
                            <th style={{ textAlign: 'right', width: 112 }}>Aktionen</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleSubjects.map((s, rowIdx) => {
                            const subGrades = effectiveGrades.filter((g) => g.subject_id === s.id);
                            const bigGrades = subGrades.filter(isBigGrade);
                            const smallGrades = subGrades.filter((g) => !isBigGrade(g));
                            const avg = calcWeightedSubjectAverage(subGrades, s.weighting_mode || '2:1');
                            const kippe = getKippeInfo(avg, scale);
                            const roundedStr = getRoundedDisplay(avg, scale);
                            const colorClass = avg !== null ? getScaleColorClass(avg, scale) : '';
                            const latestGrade = subGrades[0];
                            const trend =
                              avg !== null && subGrades.length >= 2 && latestGrade
                                ? scale === '0-15'
                                  ? latestGrade.value > avg + 0.5
                                    ? { symbol: '↗', cls: 'text-good', tip: 'Aufwärtstrend' }
                                    : latestGrade.value < avg - 0.5
                                    ? { symbol: '↘', cls: 'text-bad', tip: 'Abwärtstrend' }
                                    : { symbol: '→', cls: '', tip: 'Stabil' }
                                  : latestGrade.value < avg - 0.3
                                  ? { symbol: '↗', cls: 'text-good', tip: 'Verbessert' }
                                  : latestGrade.value > avg + 0.3
                                  ? { symbol: '↘', cls: 'text-bad', tip: 'Verschlechtert' }
                                  : { symbol: '→', cls: '', tip: 'Stabil' }
                                : null;

                            return (
                              <React.Fragment key={s.id}>
                                <tr>
                                  <td>
                                    <div className="sm-subject-cell">
                                      <span className="sm-subject-code">{s.short_name}</span>
                                      <div style={{ minWidth: 0 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                          <button
                                            type="button"
                                            className="sm-subject-link"
                                            title="Klicken für Rechenweg, alle Noten & Prüfungen dieses Fachs"
                                            onClick={() => setSubjectDetail(s)}
                                          >
                                            <span>{s.full_name}</span>
                                            <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
                                          </button>
                                          {Boolean(s.is_promotion_subject) && (
                                            <span
                                              className="badge badge-primary"
                                              title="Vorrückungsfach — zählt für die Versetzung"
                                            >
                                              X
                                            </span>
                                          )}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: 11,
                                            color: 'var(--text-muted)',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                          }}
                                          title={
                                            s.weighting_mode === '1:1'
                                              ? 'Alle kleinen Leistungsnachweise zählen einfach'
                                              : '2:1 Gewichtung: Große Leistungsnachweise zählen doppelt'
                                          }
                                        >
                                          {s.weighting_mode === '1:1' ? '1-fach' : '2:1'}
                                          {s.teacher ? ` · ${s.teacher}` : ''}
                                        </div>
                                      </div>
                                    </div>
                                  </td>

                          {/* Große Leistungsnachweise */}
                          <td>
                            <div className="grade-list">
                              {bigGrades.length === 0 ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>–</span>
                              ) : (
                                bigGrades.map((g) => (
                                  <button
                                    key={g.id}
                                    type="button"
                                    className={`grade-chip num ${getScaleColorClass(g.value, scale)} ${
                                      g.isSim ? 'grade-sim' : ''
                                    }`}
                                    title={`${g.type} (${g.weight}×) am ${g.date}${g.note ? ` — ${g.note}` : ''}${
                                      g.isSim ? ' [Simulation – Klick zum Entfernen]' : ''
                                    }`}
                                    onClick={() => {
                                      if (g.isSim) {
                                        setSimGrades((prev) => prev.filter((x) => x.id !== g.id));
                                      } else {
                                        setGradeModal({ open: true, grade: g });
                                      }
                                    }}
                                  >
                                    <span>
                                      {g.value}
                                      {g.tendency || ''}
                                    </span>
                                    <span className="grade-meta">{g.weight}×</span>
                                    {scanGradeIds.has(g.id) && <FileText size={10} />}
                                  </button>
                                ))
                              )}
                            </div>
                          </td>

                          {/* Kleine Leistungsnachweise */}
                          <td>
                            <div className="grade-list">
                              {smallGrades.length === 0 ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>–</span>
                              ) : (
                                smallGrades.map((g) => (
                                  <button
                                    key={g.id}
                                    type="button"
                                    className={`grade-chip num ${getScaleColorClass(g.value, scale)} ${
                                      g.isSim ? 'grade-sim' : ''
                                    }`}
                                    title={`${g.type} (${g.weight}×) am ${g.date}${g.note ? ` — ${g.note}` : ''}${
                                      g.isSim ? ' [Simulation – Klick zum Entfernen]' : ''
                                    }`}
                                    onClick={() => {
                                      if (g.isSim) {
                                        setSimGrades((prev) => prev.filter((x) => x.id !== g.id));
                                      } else {
                                        setGradeModal({ open: true, grade: g });
                                      }
                                    }}
                                  >
                                    <span>
                                      {g.value}
                                      {g.tendency || ''}
                                    </span>
                                    <span className="grade-meta">
                                      {getGradeShortLabel(g.type)}
                                      {g.weight !== 1 ? ` ${g.weight}×` : ''}
                                    </span>
                                    {scanGradeIds.has(g.id) && <FileText size={10} />}
                                  </button>
                                ))
                              )}
                            </div>
                          </td>

                          {/* Exakter Schnitt + Trend + KIPPT + Fortschrittsbalken */}
                          <td className={`num ${colorClass}`} style={{ textAlign: 'right', fontWeight: 700 }}>
                            <div>
                              {trend && (
                                <span
                                  className={trend.cls}
                                  title={trend.tip}
                                  style={{ marginRight: 4, fontSize: 12 }}
                                >
                                  {trend.symbol}
                                </span>
                              )}
                              {formatAvg(avg)}
                              {kippe.isKippe && (
                                <button
                                  type="button"
                                  className="kippe-tag"
                                  title={`${kippe.hint} — Klick für Wunschnoten-Rechner`}
                                  onClick={() => setSimulatorModal({ open: true, subjectId: s.id })}
                                >
                                  KIPPT
                                </button>
                              )}
                            </div>
                            {avg !== null && (
                              <div className="sm-subj-meter" aria-hidden="true">
                                <div
                                  className={`sm-meter-fill ${colorClass}`}
                                  style={{
                                    width: `${
                                      scale === '0-15'
                                        ? Math.max(8, Math.min(100, Math.round((avg / 15) * 100)))
                                        : Math.max(12, Math.min(100, Math.round(((6 - avg) / 5) * 100)))
                                    }%`,
                                  }}
                                />
                              </div>
                            )}
                          </td>

                          {/* Gerundete Zeugnisnote */}
                          <td style={{ textAlign: 'center' }}>
                            <span className={`zeugnis-box num ${colorClass}`}>{roundedStr}</span>
                          </td>

                          {/* Aktionen */}
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: 4 }}>
                              <button
                                type="button"
                                data-tour={rowIdx === 0 ? 'quick-add' : undefined}
                                className={`btn-sm ${quickAddSubjectId === s.id ? 'btn-primary' : ''}`}
                                title="Schnell-Eingabe direkt darunter öffnen"
                                onClick={() => openQuickAdd(s.id)}
                              >
                                <Plus size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-sm"
                                title="Fach bearbeiten"
                                onClick={() => setSubjectModal({ open: true, subject: s })}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-sm"
                                title="Wunsch-Noten-Rechner"
                                onClick={() => setSimulatorModal({ open: true, subjectId: s.id })}
                              >
                                <Calculator size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Inline Quick-Add Bar */}
                        {quickAddSubjectId === s.id && (
                          <tr className="quick-add-row">
                            <td colSpan={6}>
                              <form
                                className="quick-add-form"
                                onSubmit={(e) => handleQuickAddSubmit(e, s.id)}
                              >
                                <strong style={{ fontSize: 12, color: 'var(--primary)' }}>
                                  {simMode ? `Test-Note (${s.short_name}):` : `Schnell-Eingabe (${s.short_name}):`}
                                </strong>
                                <input
                                  autoFocus
                                  className="num"
                                  type="text"
                                  inputMode="decimal"
                                  style={{ width: 64 }}
                                  value={qaValue}
                                  onChange={(e) => setQaValue(e.target.value)}
                                  placeholder={scale === '0-15' ? '0–15' : '1–6'}
                                />
                                <select
                                  value={qaType}
                                  onChange={(e) => {
                                    const next = e.target.value as GradeType;
                                    setQaType(next);
                                    setQaWeight(next === 'Schulaufgabe' ? '2' : '1');
                                  }}
                                >
                                  {GRADE_TYPES.map((t) => (
                                    <option key={t.type} value={t.type}>
                                      {t.type}
                                    </option>
                                  ))}
                                </select>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <input
                                    className="num"
                                    type="text"
                                    inputMode="decimal"
                                    style={{ width: 58 }}
                                    value={qaWeight}
                                    onChange={(e) => setQaWeight(e.target.value)}
                                    placeholder="Gew."
                                    title="Freie Gewichtung (z. B. 0,5 / 1 / 1,5 / 2)"
                                  />
                                  {['1', '1.5', '2'].map((w) => (
                                    <button
                                      key={w}
                                      type="button"
                                      className={`btn-sm num ${qaWeight.replace(',', '.') === w ? 'btn-primary' : ''}`}
                                      onClick={() => setQaWeight(w.replace('.', ','))}
                                    >
                                      {w.replace('.', ',')}×
                                    </button>
                                  ))}
                                </div>
                                <input
                                  value={qaNote}
                                  onChange={(e) => setQaNote(e.target.value)}
                                  placeholder="Thema / Details (optional)"
                                  style={{ flex: '1 1 160px' }}
                                />
                                <button type="submit" className="btn-sm btn-primary" disabled={qaSaving}>
                                  {qaSaving ? '...' : simMode ? 'Simulieren (Enter)' : 'Speichern (Enter)'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-sm"
                                  onClick={() => setQuickAddSubjectId(null)}
                                >
                                  Abbrechen
                                </button>
                              </form>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="sm-table-foot">
              <span>
                <strong>Rechenregel:</strong> Große Leistungsnachweise zählen bei <strong>2:1</strong> doppelt gegenüber kleinen. <strong>Zeugnis</strong> = gerundete Einschätzung.
              </span>
              <span>Klick auf ein Fach = Rechenweg &amp; Details · Klick auf „+“ = Schnell-Eingabe.</span>
            </div>
                  </>
                )}
              </section>
            )}
            </main>

            <FeedbackFooter isAdmin={Boolean(effectiveUser.is_admin)} />
          </div>
        </div>
        <CookieBanner />

      {/* Modals */}
      <OnboardingTour
        open={tourOpen}
        scale={scale}
        schoolCfg={schoolCfg}
        activeProfile={activeProfile}
        initialPhase={tourInitialPhase}
        onUpdateProfileCalendar={handleUpdateProfileCalendar}
        onClose={() => {
          setTourOpen(false);
          setTourInitialPhase('portal');
        }}
      />

      {helpCenter.open && (
        <HelpCenterModal
          schoolCfg={schoolCfg}
          initialTab={helpCenter.tab}
          onStartTour={() => {
            setWorkspaceView('overview');
            setTourInitialPhase('tour');
            setTourOpen(true);
          }}
          onOpenImportHub={() => setImportHubOpen(true)}
          onClose={() => setHelpCenter((h) => ({ ...h, open: false }))}
        />
      )}

      {importHubOpen && (
        <ImportHubModal
          isLoggedIn={Boolean(user)}
          onOpenExamImport={() => setSchulmanagerImportOpen(true)}
          onOpenAppImport={() => setAppImportOpen(true)}
          onOpenScanner={() => setScannerModalOpen(true)}
          onOpenTextImport={() => setTextImportOpen(true)}
          onOpenCalendarSettings={() => setCalendarModalOpen(true)}
          onOpenBackup={
            user ? () => setSettingsModal({ open: true, tab: 'backup' }) : undefined
          }
          onClose={() => setImportHubOpen(false)}
        />
      )}

      {subjectDetail && (
        <SubjectDetailModal
          subject={subjectDetail}
          grades={effectiveGrades.filter((g) => g.subject_id === subjectDetail.id)}
          exams={allUpcomingExams.filter((ev) => {
            const hint = (ev.subject_hint || '').trim().toLowerCase();
            return (
              hint === subjectDetail.short_name.toLowerCase() ||
              ev.title.toLowerCase().includes(subjectDetail.full_name.toLowerCase())
            );
          })}
          scanGradeIds={scanGradeIds}
          scale={scale}
          schoolCfg={schoolCfg}
          onAddGrade={() =>
            setGradeModal({ open: true, grade: null, defaultSubjectId: subjectDetail.id })
          }
          onEditGrade={(g) => setGradeModal({ open: true, grade: g })}
          onRemoveSimGrade={(id) =>
            setSimGrades((prev) => prev.filter((item) => item.id !== id))
          }
          onOpenScans={(gradeId) => setScansModal({ open: true, gradeId })}
          onEditSubject={() => setSubjectModal({ open: true, subject: subjectDetail })}
          onOpenSimulator={() =>
            setSimulatorModal({ open: true, subjectId: subjectDetail.id })
          }
          onClose={() => setSubjectDetail(null)}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          profiles={profiles}
          activeProfile={activeProfile}
          onSelectProfile={handleSelectProfile}
          onSaveProfiles={handleSaveProfiles}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {textImportOpen && (
        <TextImportModal
          scale={scale}
          onClose={() => setTextImportOpen(false)}
          onImported={loadData}
        />
      )}

      {subjectModal.open && (
        <SubjectModal
          subject={subjectModal.subject}
          onClose={() => setSubjectModal({ open: false, subject: null })}
          onSaved={loadData}
        />
      )}

      {gradeModal.open && (
        <GradeModal
          subjects={subjects}
          grade={gradeModal.grade}
          scale={scale}
          defaultSubjectId={gradeModal.defaultSubjectId}
          defaultDate={gradeModal.defaultDate}
          defaultNote={gradeModal.defaultNote}
          defaultType={gradeModal.defaultType}
          defaultSemester={semester === '2' ? '2' : '1'}
          calendarEventUid={gradeModal.calendarEventUid}
          onClose={() => setGradeModal({ open: false, grade: null })}
          onSaved={loadData}
        />
      )}

      {calendarModalOpen && (
        <CalendarSettingsModal
          activeProfile={activeProfile}
          isAuthenticated={Boolean(user)}
          onUpdateProfileCalendar={handleUpdateProfileCalendar}
          onClose={() => setCalendarModalOpen(false)}
          onChanged={() => {
            loadData().catch(() => {});
            loadProfileFeeds(true).catch(() => {});
          }}
        />
      )}

      {schulmanagerImportOpen && (
        <SchulmanagerImportModal
          subjects={subjects}
          onClose={() => setSchulmanagerImportOpen(false)}
          onImport={async (items: ParsedSchulmanagerExam[]) => {
            if (user) {
              for (const item of items) {
                const title = item.lesson ? `${item.examType} (${item.lesson})` : item.examType;
                await api('/calendar/manual-exam', {
                  method: 'POST',
                  body: JSON.stringify({
                    title,
                    date: item.date,
                    subject_hint: item.subjectHint,
                  }),
                });
              }
              await loadData();
            } else {
              const nowId = Date.now();
              const newLocalEvents: CalendarEvent[] = items.map((item, idx) => ({
                id: nowId + idx,
                feed_id: 0,
                uid: `sm-local-${nowId}-${idx}`,
                title: item.lesson ? `${item.examType} (${item.lesson})` : item.examType,
                description: item.lesson || '',
                location: '',
                start_date: `${item.date}T08:00:00`,
                end_date: null,
                all_day: 1,
                category: 'Schulmanager',
                color: '#dc2626',
                is_exam: 1,
                subject_hint: item.subjectHint,
                has_grade: 0,
              }));
              setEvents((prev) => [...prev, ...newLocalEvents]);
            }
          }}
        />
      )}

      {appImportOpen && (
        <AppImportModal
          subjects={subjects}
          scale={scale}
          onClose={() => setAppImportOpen(false)}
          onImport={async (rows: ImportedGradeRow[], mode: AppImportMode) => {
            if (user) {
              if (mode === 'replace') {
                for (const g of grades) {
                  await api(`/grades/${g.id}`, { method: 'DELETE' }).catch(() => {});
                }
              }
              const existingMap = new Map<string, number>();
              for (const s of subjects) {
                existingMap.set(s.short_name.toLowerCase(), s.id);
                existingMap.set(s.full_name.toLowerCase(), s.id);
              }
              for (const r of rows) {
                let subjId =
                  existingMap.get(r.subjectShort.toLowerCase()) ||
                  existingMap.get(r.subjectName.toLowerCase());
                if (!subjId) {
                  const created = await api<{ subject: Subject }>('/subjects', {
                    method: 'POST',
                    body: JSON.stringify({
                      short_name: r.subjectShort || r.subjectName.slice(0, 8),
                      full_name: r.subjectName,
                      teacher: '',
                      is_promotion_subject: true,
                      weighting_mode: '2:1',
                    }),
                  });
                  subjId = created.subject.id;
                  existingMap.set(created.subject.short_name.toLowerCase(), subjId);
                  existingMap.set(created.subject.full_name.toLowerCase(), subjId);
                }
                await api('/grades', {
                  method: 'POST',
                  body: JSON.stringify({
                    subject_id: subjId,
                    value: r.value,
                    weight: r.weight,
                    type: r.type,
                    date: r.date,
                    note: r.note,
                    semester: semester === '2' ? '2' : '1',
                  }),
                });
              }
              await loadData();
            } else {
              const baseSubjects = [...subjects];
              const existingMap = new Map<string, number>();
              for (const s of baseSubjects) {
                existingMap.set(s.short_name.toLowerCase(), s.id);
                existingMap.set(s.full_name.toLowerCase(), s.id);
              }
              let nextSubjId = Math.max(100, ...baseSubjects.map((s) => s.id)) + 1;
              let nextGradeId = Date.now();
              const newGrades: Grade[] = [];
              for (const r of rows) {
                let subjId =
                  existingMap.get(r.subjectShort.toLowerCase()) ||
                  existingMap.get(r.subjectName.toLowerCase());
                if (!subjId) {
                  subjId = nextSubjId++;
                  const newSubj: Subject = {
                    id: subjId,
                    short_name: r.subjectShort || r.subjectName.slice(0, 8),
                    full_name: r.subjectName,
                    teacher: '',
                    is_promotion_subject: 1,
                    weighting_mode: '2:1',
                  };
                  baseSubjects.push(newSubj);
                  existingMap.set(newSubj.short_name.toLowerCase(), subjId);
                  existingMap.set(newSubj.full_name.toLowerCase(), subjId);
                }
                newGrades.push({
                  id: nextGradeId++,
                  subject_id: subjId,
                  value: r.value,
                  weight: r.weight,
                  type: r.type,
                  date: r.date,
                  note: r.note,
                  semester: semester === '2' ? '2' : '1',
                });
              }
              setSubjects(baseSubjects);
              setGrades(mode === 'replace' ? newGrades : [...grades, ...newGrades]);
            }
          }}
        />
      )}

      {scannerModalOpen && (
        <ScannerModal
          onClose={() => setScannerModalOpen(false)}
          onImported={loadData}
        />
      )}

      {settingsModal.open && user && (
        <SettingsModal
          user={user}
          subjects={subjects}
          grades={grades}
          initialTab={settingsModal.tab}
          onClose={() => setSettingsModal((s) => ({ ...s, open: false }))}
          onUserUpdated={setUser}
          onDataChanged={loadData}
        />
      )}

      {simulatorModal.open && (
        <SimulatorModal
          subjects={subjects}
          grades={effectiveGrades}
          scale={scale}
          initialSubjectId={simulatorModal.subjectId}
          onOpenExamCalc={() => setExamCalcOpen(true)}
          onClose={() => setSimulatorModal({ open: false })}
        />
      )}

      {statsModalOpen && (
        <StatsModal
          subjects={subjects}
          grades={effectiveGrades}
          scale={scale}
          onClose={() => setStatsModalOpen(false)}
        />
      )}

      {examCalcOpen && (
        <ExamCalcModal
          scale={scale}
          schoolCfg={schoolCfg}
          onClose={() => setExamCalcOpen(false)}
        />
      )}

      {oauthSetupOpen && user && (
        <OAuthSetupModal
          user={user}
          onCompleted={(updatedUser, newProf) => {
            setUser(updatedUser);
            handleSaveProfiles([newProf, ...profiles.filter((p) => p.id !== 'realschule-default')], newProf.id);
            setOauthSetupOpen(false);
            loadData();
          }}
        />
      )}

      {parentShareOpen && (
        <ParentShareModal
          isLoggedIn={Boolean(user)}
          onOpenParentView={() => {
            window.history.pushState({}, '', '/app?role=parent');
            setRouteView('parent');
          }}
          onCreateAccount={handleLogout}
          onClose={() => setParentShareOpen(false)}
        />
      )}

      {scansModal.open && (
        <ScansModal
          isLoggedIn={Boolean(user)}
          subjects={subjects}
          grades={grades}
          initialGradeId={scansModal.gradeId}
          onClose={() => setScansModal({ open: false })}
          onChanged={loadData}
        />
      )}

      {cloudSyncOpen && (
        <CloudSyncModal
          syncStatus={syncStatus}
          onUploadLocal={async () => {
            await api('/sync', {
              method: 'PUT',
              body: JSON.stringify({ data: { profiles, activeId } }),
            });
          }}
          onApplyCloud={(cloudData) => {
            const p = cloudData.profiles as SchoolProfile[] | undefined;
            const aid = cloudData.activeId as string | undefined;
            if (Array.isArray(p) && p.length > 0) {
              handleSaveProfiles(p, aid || p[0].id);
            }
          }}
          onRefreshStatus={refreshSyncStatus}
          onClose={() => setCloudSyncOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
