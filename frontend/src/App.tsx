import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ClipboardPaste,
  Clock,
  Cloud,
  Database,
  Download,
  FileInput,
  FileScan,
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
import { fetchAndMergeProfileFeeds } from './lib/portals';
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
import { InfoModal } from './components/InfoModal';
import { TimetableModal } from './components/TimetableModal';
import { TasksModal, TaskItem } from './components/TasksModal';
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

  // Inline Quick-Add state
  const [quickAddSubjectId, setQuickAddSubjectId] = useState<number | null>(null);
  const [qaValue, setQaValue] = useState<string>('');
  const [qaType, setQaType] = useState<GradeType>('Schulaufgabe');
  const [qaWeight, setQaWeight] = useState<string>('2');
  const [qaNote, setQaNote] = useState<string>('');
  const [qaSaving, setQaSaving] = useState(false);

  // Modals & Tour
  const [tourOpen, setTourOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [timetableOpen, setTimetableOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [openTasksCount, setOpenTasksCount] = useState(0);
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
    const today = new Date().toISOString().slice(0, 10);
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
      { id: 101, subject_id: 1, value: 2, weight: 2, type: 'Schulaufgabe', date: today, note: '1. Schulaufgabe Erörterung', semester: '1' },
      { id: 102, subject_id: 1, value: 3, weight: 1, type: 'Stegreifaufgabe (Ex)', date: today, note: 'Grammatik', semester: '1' },
      { id: 103, subject_id: 2, value: 2, weight: 2, type: 'Schulaufgabe', date: today, note: 'Unit 1–2', semester: '1' },
      { id: 104, subject_id: 2, value: 1, weight: 1, type: 'Speaking Test', date: today, note: 'Dialog', semester: '1' },
      { id: 105, subject_id: 3, value: 5, weight: 2, type: 'Schulaufgabe', date: today, note: 'Quadratische Funktionen', semester: '1' },
      { id: 106, subject_id: 3, value: 4, weight: 1, type: 'Stegreifaufgabe (Ex)', date: today, note: 'Parabeln', semester: '1' },
      { id: 107, subject_id: 4, value: 3, weight: 2, type: 'Schulaufgabe', date: today, note: 'Elektrizitätslehre', semester: '1' },
      { id: 108, subject_id: 5, value: 2, weight: 1, type: 'Kurzarbeit', date: today, note: 'Säuren & Basen', semester: '1' },
      { id: 109, subject_id: 6, value: 2, weight: 1, type: 'Abfrage / Mündlich', date: today, note: 'Weimarer Republik', semester: '1' },
      { id: 110, subject_id: 7, value: 1, weight: 1, type: 'Projekt / Präsentation', date: today, note: 'Datenbanken', semester: '1' },
      { id: 111, subject_id: 8, value: 2, weight: 1, type: 'Mitarbeit / Praktisch', date: today, note: 'Leichtathletik', semester: '1' },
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

  // Deduplicated upcoming iCal events & exams (local Europe/Berlin date >= today 00:00)
  const { upcomingEvents, upcomingExams } = useMemo(() => {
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

    const combinedEvents = [...events, ...proxyEvents].sort((a, b) =>
      a.start_date.localeCompare(b.start_date)
    );

    for (const ev of combinedEvents) {
      const evDay = ev.start_date.slice(0, 10);
      if (evDay < todayLocal) continue;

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
      upcomingEvents: evList.slice(0, 6),
      upcomingExams: exList.slice(0, 6),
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

  // Konkreter Handlungstipp für das schwächste gefährdete Vorrückungsfach
  let riskTip = '';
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
      riskTip = `Tipp: ${worst.s.full_name} liegt bei ${formatAvg(worst.avg)} — mit einer 3 in der nächsten Schulaufgabe (2×) verbesserst du dich auf ca. ${formatAvg(simNext)}.`;
    }
  }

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
            <span className="hide-mobile">Note</span>
          </button>

          <span className="sm-user-chip" title={effectiveUser.email}>
            <UserIcon size={12} />
            <span>{effectiveUser.name}</span>
          </span>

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

      {/* Schulmanager Workspace: Linke Modul-Sidebar + Hauptbereich */}
      <div className="sm-workspace">
        {sidebarOpen && (
          <div className="sm-sidebar-backdrop" onClick={closeSidebar} aria-hidden="true" />
        )}

        <aside className={`sm-sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Modul-Navigation">
          <nav className="sm-sidebar-nav">
            <div className="sm-sidebar-group">
              <div className="sm-sidebar-label">Startseite</div>
              <button
                type="button"
                className="sm-nav-item active"
                onClick={() => {
                  closeSidebar();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <LayoutDashboard size={16} strokeWidth={1.75} />
                <span>Übersicht</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  document.getElementById('faecher-panel')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <BookOpen size={16} strokeWidth={1.75} />
                <span>Noten &amp; Fächer</span>
                {subjects.length > 0 && <span className="sm-nav-badge">{subjects.length}</span>}
              </button>
            </div>

            <div className="sm-sidebar-group">
              <div className="sm-sidebar-label">Schulalltag</div>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setTimetableOpen(true);
                }}
              >
                <Clock size={16} strokeWidth={1.75} />
                <span>Stundenplan</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setTasksOpen(true);
                }}
              >
                <CheckSquare size={16} strokeWidth={1.75} />
                <span>Hausaufgaben</span>
                {openTasksCount > 0 && <span className="sm-nav-badge">{openTasksCount}</span>}
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setCalendarModalOpen(true);
                }}
              >
                <Calendar size={16} strokeWidth={1.75} />
                <span>Kalender (iCal)</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setSchulmanagerImportOpen(true);
                }}
              >
                <FileInput size={16} strokeWidth={1.75} />
                <span>Schulmanager-Import</span>
              </button>
            </div>

            <div className="sm-sidebar-group" data-tour="import-backup">
              <div className="sm-sidebar-label">Noten &amp; Rechner</div>
              <button
                type="button"
                data-tour="sim-toggle"
                className={`sm-nav-item${simMode ? ' sim-on' : ''}`}
                onClick={() => {
                  closeSidebar();
                  setSimMode((v) => !v);
                }}
              >
                <FlaskConical size={16} strokeWidth={1.75} />
                <span>Simulation</span>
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
                <Calculator size={16} strokeWidth={1.75} />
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
                <Award size={16} strokeWidth={1.75} />
                <span>Abschluss-Rechner</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setStatsModalOpen(true);
                }}
              >
                <BarChart3 size={16} strokeWidth={1.75} />
                <span>Notenentwicklung</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setScansModal({ open: true });
                }}
              >
                <FileText size={16} strokeWidth={1.75} />
                <span>Prüfungs-Scans</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setScannerModalOpen(true);
                }}
              >
                <FileScan size={16} strokeWidth={1.75} />
                <span>Zeugnis-Scanner (OCR)</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setTextImportOpen(true);
                }}
              >
                <ClipboardPaste size={16} strokeWidth={1.75} />
                <span>Smart Text-Import</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setAppImportOpen(true);
                }}
              >
                <Database size={16} strokeWidth={1.75} />
                <span>App-Import (CSV/OCR)</span>
              </button>
            </div>

            <div className="sm-sidebar-group">
              <div className="sm-sidebar-label">Eltern &amp; Portal</div>
              {user && (
                <button
                  type="button"
                  className="sm-nav-item"
                  onClick={() => {
                    closeSidebar();
                    setParentShareOpen(true);
                  }}
                >
                  <Users size={16} strokeWidth={1.75} />
                  <span>Mit Eltern teilen</span>
                </button>
              )}
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  window.history.pushState({}, '', '/app?role=parent');
                  setRouteView('parent');
                }}
              >
                <Users size={16} strokeWidth={1.75} />
                <span>Eltern-Ansicht</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setProfileModalOpen(true);
                }}
              >
                <GraduationCap size={16} strokeWidth={1.75} />
                <span>Schulart &amp; Profile</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setCloudSyncOpen(true);
                }}
              >
                <Cloud size={16} strokeWidth={1.75} />
                <span>Cloud-Sync</span>
              </button>
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setInfoModalOpen(true);
                }}
              >
                <BookOpen size={16} strokeWidth={1.75} />
                <span>Bayern-Guide &amp; Ferien</span>
              </button>
              {user && (
                <button
                  type="button"
                  className="sm-nav-item"
                  onClick={() => {
                    closeSidebar();
                    setSettingsModal({ open: true, tab: 'backup' });
                  }}
                >
                  <Database size={16} strokeWidth={1.75} />
                  <span>Backup (JSON)</span>
                </button>
              )}
              <button
                type="button"
                className="sm-nav-item"
                onClick={() => {
                  closeSidebar();
                  setTourOpen(true);
                }}
              >
                <HelpCircle size={16} strokeWidth={1.75} />
                <span>Einführungstour</span>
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
            {/* Schulmanager Page Header */}
            <div className="sm-page-head">
              <div>
                <h1 className="sm-page-title">Übersicht</h1>
                <p className="sm-page-sub">
                  {effectiveUser.name}
                  {effectiveUser.school_class ? ` · Klasse ${effectiveUser.school_class}` : ''} ·{' '}
                  {schoolCfg.name} · Schuljahr {effectiveUser.school_year} · {semesterLabel}
                </p>
              </div>
              <div className="sm-page-actions">
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => setSubjectModal({ open: true, subject: null })}
                >
                  <Plus size={13} /> Fach anlegen
                </button>
                <button
                  type="button"
                  className="btn-sm btn-primary"
                  disabled={subjects.length === 0}
                  onClick={() =>
                    setGradeModal({ open: true, grade: null, defaultSubjectId: subjects[0]?.id })
                  }
                >
                  <Plus size={13} /> Note eintragen
                </button>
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
                  <strong>Demo-Modus:</strong> Eingaben werden hier nicht dauerhaft gespeichert. Erstelle einen kostenlosen Account für sichere Speicherung.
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
                  <strong>Simulations-Modus aktiv:</strong> Neue Noten über &bdquo;+&ldquo; werden nur temporär (gestrichelt) getestet und nicht gespeichert.
                </span>
                {simGrades.length > 0 && (
                  <button type="button" className="btn-sm" onClick={() => setSimGrades([])}>
                    Simulation zurücksetzen ({simGrades.length})
                  </button>
                )}
              </div>
            )}

            {/* 3 Schulmanager-Startseiten-Kacheln */}
            <section className="dash-cards" aria-label="Startseiten-Kacheln">
              {/* 1. Kachel: Notenstand & Vorrückung */}
              <div data-tour="status-card" className={`dash-card accent-${regStatus.level}`}>
                <div className="dash-card-header">
                  <span className="sm-tile-title">
                    <GraduationCap size={15} strokeWidth={1.9} />
                    <span>Notenstand ({schoolCfg.regulation})</span>
                  </span>
                  <button
                    type="button"
                    className="btn-sm num"
                    onClick={() => setOnlyPromotion((v) => !v)}
                  >
                    {onlyPromotion ? 'Vorrückung (X)' : 'Alle Fächer'}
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
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {regStatus.detail}
                  </div>
                  {riskTip && <div className="sm-tip-box">{riskTip}</div>}
                </div>
              </div>

              {/* 2. Kachel: Klassenarbeiten (im klassischen Schulmanager-Kachel-Stil) */}
              <div className="dash-card accent-exam">
                <div className="dash-card-header">
                  <span className="sm-tile-title">
                    <CalendarCheck size={15} strokeWidth={1.9} />
                    <span>Klassenarbeiten</span>
                    <span className="badge badge-exam num">{upcomingExams.length}</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      className="btn-sm"
                      title="Klassenarbeiten aus Schulmanager (Screenshot oder Text) importieren"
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
                        await api('/calendar/manual-exam', {
                          method: 'POST',
                          body: JSON.stringify({
                            subject_hint: meSubject,
                            title: meTitle,
                            date: meDate,
                          }),
                        });
                        setMeTitle('');
                        setManualExamOpen(false);
                        await loadData();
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
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Keine anstehenden Klassenarbeiten eingetragen. Nutze <strong>Import</strong> (Schulmanager-Screenshot/Text) oder <strong>+ Neu</strong>.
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
                        const timeStr = ev.all_day
                          ? ''
                          : ` · ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
                        return (
                          <div key={ev.id} className="mini-event">
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ev.subject_hint && (
                                <strong style={{ color: 'var(--primary)', marginRight: 5 }}>
                                  {ev.subject_hint}
                                </strong>
                              )}
                              <span>{ev.title}</span>
                            </span>
                            <span className="sm-date-badge exam">
                              {dateStr}
                              {timeStr}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Kachel: Termine (iCal) */}
              <div className="dash-card accent-blue">
                <div className="dash-card-header">
                  <span className="sm-tile-title">
                    <Calendar size={15} strokeWidth={1.9} />
                    <span>Termine (iCal)</span>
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
                      title="Kalender & Schulportale einrichten"
                    >
                      Einrichten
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
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {feedOutdatedNotices.length === 0 && 'Keine anstehenden Termine im Kalender. '}
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => setCalendarModalOpen(true)}
                        >
                          <Calendar size={12} /> iCal-Feed verbinden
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
                </div>
              </div>
            </section>

            {/* Kompakte Schulmanager-Fächerübersicht */}
            <section id="faecher-panel" className="panel" data-tour="subject-table">
              <div className="panel-header">
                <div className="panel-title">
                  <BookOpen size={16} strokeWidth={1.9} />
                  <span>Fächerübersicht — {schoolCfg.shortName}</span>
                  <span className="badge num">{subjects.length} Fächer</span>
                  <span className="badge num">{effectiveGrades.length} Noten</span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-sm"
                    onClick={handleExportCsv}
                    disabled={subjects.length === 0}
                  >
                    <Download size={12} /> CSV
                  </button>
                  <button type="button" className="btn-sm" onClick={handleSeedDefaults}>
                    Standardfächer
                  </button>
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
                  {user && (
                    <button
                      type="button"
                      className="btn-sm"
                      onClick={() => setSettingsModal({ open: true, tab: 'push' })}
                    >
                      <Bell size={12} /> Push
                    </button>
                  )}
                </div>
              )}

              {(guestMode || effectiveGrades.length === 0) && (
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
                    Schnellstart in 3 Schritten:
                  </div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5 }}>
                    <span style={{ color: subjects.length > 0 ? 'var(--good)' : 'var(--text)' }}>
                      {subjects.length > 0 ? '✓' : '1.'} Fächer anlegen
                    </span>
                    <span style={{ color: effectiveGrades.length > 0 ? 'var(--good)' : 'var(--text)' }}>
                      {effectiveGrades.length > 0 ? '✓' : '2.'} Erste Note über „+“ eintragen
                    </span>
                    <span style={{ color: overallAvg !== null ? 'var(--good)' : 'var(--text)' }}>
                      {overallAvg !== null ? '✓' : '3.'} Schnitt &amp; Vorrückungsstatus oben prüfen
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

              {subjects.length > 0 && (
                <div
                  style={{
                    padding: '7px 16px',
                    borderBottom: '1px solid var(--border)',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    background: 'var(--surface)',
                  }}
                >
                  <strong>Rechenregel:</strong> {schoolCfg.bigLabel} zählen doppelt (2:1) gegenüber{' '}
                  {schoolCfg.smallLabel} (1×). Die Spalte <strong>Zgn.</strong> zeigt die gerundete Zeugnis-Schätzung.
                </div>
              )}

              {subjects.length === 0 ? (
                <div className="sm-empty-state">
                  <span className="sm-empty-icon" aria-hidden="true">
                    <BookOpen size={24} strokeWidth={1.7} />
                  </span>
                  <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ color: 'var(--text-body)', fontSize: 13.5 }}>
                      Noch keine Fächer vorhanden. Lade die bayerischen Standardfächer oder importiere deine Noten per Text-Import / Zeugnis-Scanner.
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn-primary" onClick={handleSeedDefaults}>
                        Bayerische Standardfächer anlegen
                      </button>
                      <button type="button" onClick={() => setTextImportOpen(true)}>
                        <ClipboardPaste size={13} /> Smart Text-Import
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
            <div className="table-wrap">
              <table className="subject-table">
                <thead>
                  <tr>
                    <th style={{ width: 170 }}>Fach</th>
                    <th>{schoolCfg.bigLabel}</th>
                    <th>{schoolCfg.smallLabel}</th>
                    <th style={{ textAlign: 'right', width: 105 }}>Ø Schnitt</th>
                    <th style={{ textAlign: 'center', width: 64 }}>Zgn.</th>
                    <th style={{ textAlign: 'right', width: 108 }}>Aktionen</th>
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <strong className="num" style={{ color: 'var(--primary)' }}>
                                {s.short_name}
                              </strong>
                              <span style={{ fontWeight: 600 }}>{s.full_name}</span>
                              {Boolean(s.is_promotion_subject) && (
                                <span className="badge badge-primary" title="Vorrückungsfach">
                                  X
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {s.weighting_mode === '1:1' ? 'Alle 1-fach' : '2:1'}
                              {s.teacher ? ` · ${s.teacher}` : ''}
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
                                  </button>
                                ))
                              )}
                            </div>
                          </td>

                          {/* Exakter Schnitt + Trend + KIPPT */}
                          <td className={`num ${colorClass}`} style={{ textAlign: 'right', fontWeight: 700 }}>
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
                              <span className="kippe-tag" title={kippe.hint}>
                                KIPPT
                              </span>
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
          )}
              </section>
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
        onUpdateProfileCalendar={handleUpdateProfileCalendar}
        onClose={() => setTourOpen(false)}
      />

      {infoModalOpen && (
        <InfoModal schoolCfg={schoolCfg} onClose={() => setInfoModalOpen(false)} />
      )}

      {timetableOpen && (
        <TimetableModal subjects={subjects} onClose={() => setTimetableOpen(false)} />
      )}

      {tasksOpen && (
        <TasksModal
          subjects={subjects}
          onClose={() => setTasksOpen(false)}
          onChanged={loadData}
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
          initialSubjectId={simulatorModal.subjectId}
          onClose={() => setSimulatorModal({ open: false })}
        />
      )}

      {statsModalOpen && (
        <StatsModal
          subjects={subjects}
          grades={effectiveGrades}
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

      {parentShareOpen && <ParentShareModal onClose={() => setParentShareOpen(false)} />}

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
