import { TargetRole } from '../types';
import { API_BASE_URL, universalFetch } from '../config/api';

export interface UserTestRecord {
  id: string;
  testType: 'math' | 'multiplication' | 'kraepelin' | 'qc' | 'psychotest' | 'mechanical' | 'spatial' | 'arithmetic' | 'wartegg' | 'tryout' | 'interview';
  testName: string;
  score: number; // 0 - 100
  totalQuestions?: number;
  correctAnswers?: number;
  completedAt: string;
  details?: Record<string, any>;
}

export interface RegisteredUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  school: string;
  npsn?: string; // Nomor Pokok Sekolah Nasional (dari Dapodik)
  major: string;
  height?: number; // Tinggi Badan (cm)
  weight?: number; // Berat Badan (kg)
  gender?: 'Laki-laki' | 'Perempuan'; // Jenis Kelamin
  avatarUrl?: string; // URL atau Base64 Foto Profil
  address?: string; // Alamat Lengkap
  password?: string;
  targetRole: TargetRole;
  targetCompany: string;
  createdAt: string;
  kraepelinScore?: { panker: number; janker: number; grade: string };
  qcAccuracy?: number;
  mathScore?: number;
  multiplicationScore?: { completed: number; correct: number; accuracy: number };
  psychotestScore?: number;
  mechanicalScore?: number;
  spatialScore?: number;
  arithmeticScore?: number;
  interviewScore?: number;
  interviewRubric?: { starScore?: number; vocalScore?: number; ethicsScore?: number; jobFitScore?: number; [key: string]: any };
  interviewTokens?: number; // Saldo Kredit / Token Simulasi AI Interview
  cvProUnlocked?: boolean; // Status akses permanen CV Builder Pro HRD-Ready
  interviewCertUnlocked?: boolean; // Status akses unduh Sertifikat Resmi AI Interview
  averageAccuracy?: number;
  passingPrediction?: number;
  overallStatus: 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan';
  completedTestsCount: number;
  testHistory?: UserTestRecord[];
  lastActive: string;
  isAdmin?: boolean;
  streakDays?: number;
  lastPracticeDate?: string;
  practiceDates?: string[];
}

const STORAGE_USERS_KEY = 'siapkerja_users_database';
const STORAGE_CURRENT_USER_KEY = 'siapkerja_active_session';
const STORAGE_PENDING_REGISTRATION_KEY = 'siapkerja_pending_registration_otp';
const STORAGE_PENDING_RESET_KEY = 'siapkerja_pending_reset_otp';
// API_BASE_URL is imported from ../config/api

export const initialDefaultUsers: RegisteredUser[] = [
  {
    id: 'SMK-2026-0891',
    name: 'Ahmad Fauzi',
    phone: '081234567891',
    email: 'ahmad.fauzi@smk.id',
    school: 'SMKN 1 Karawang',
    major: 'Teknik Mesin',
    password: 'password123',
    targetRole: 'operator',
    targetCompany: 'PT Astra Daihatsu Motor',
    createdAt: '2026-08-28T10:00:00.000Z',
    kraepelinScore: { panker: 17.2, janker: 96.5, grade: 'Sangat Baik' },
    qcAccuracy: 94,
    mathScore: 88,
    multiplicationScore: { completed: 62, correct: 60, accuracy: 97 },
    interviewScore: 88,
    overallStatus: 'Lolos Unggul',
    completedTestsCount: 14,
    lastActive: '5 menit lalu',
    isAdmin: false,
    streakDays: 3,
    lastPracticeDate: '2026-09-12',
    practiceDates: ['2026-09-10', '2026-09-11', '2026-09-12']
  },
  {
    id: 'SMK-2026-0892',
    name: 'Siti Nurhaliza',
    phone: '081234567892',
    email: 'siti.nurhaliza@smk.id',
    school: 'SMKN 2 Cikarang',
    major: 'Elektronika Industri',
    password: 'password123',
    targetRole: 'qc',
    targetCompany: 'PT Epson Indonesia',
    createdAt: '2026-08-29T11:30:00.000Z',
    kraepelinScore: { panker: 15.8, janker: 98.0, grade: 'Sangat Baik' },
    qcAccuracy: 98,
    mathScore: 92,
    multiplicationScore: { completed: 70, correct: 68, accuracy: 97 },
    interviewScore: 91,
    overallStatus: 'Lolos Unggul',
    completedTestsCount: 18,
    lastActive: '12 menit lalu',
    isAdmin: false,
    streakDays: 5,
    lastPracticeDate: '2026-09-12',
    practiceDates: ['2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11', '2026-09-12']
  },
  {
    id: 'SMK-2026-0893',
    name: 'Rian Pratama',
    phone: '081234567893',
    email: 'rian.pratama@smk.id',
    school: 'SMK Taruna Karya 1',
    major: 'Teknik Otomotif',
    password: 'password123',
    targetRole: 'maintenance',
    targetCompany: 'PT Yamaha Motor Mfg',
    createdAt: '2026-08-29T14:15:00.000Z',
    kraepelinScore: { panker: 13.4, janker: 89.2, grade: 'Baik' },
    qcAccuracy: 86,
    mathScore: 78,
    multiplicationScore: { completed: 48, correct: 44, accuracy: 92 },
    interviewScore: 79,
    overallStatus: 'Lolos Standar',
    completedTestsCount: 9,
    lastActive: '28 menit lalu',
    isAdmin: false
  },
  {
    id: 'SMK-ADMIN-001',
    name: 'Super Administrator',
    phone: 'admin',
    email: 'admin@buatdigital.id',
    school: 'Management Pusat',
    major: 'Sistem Operasional',
    password: 'admin',
    targetRole: 'operator',
    targetCompany: 'HQ Siap Masuk Kerja',
    createdAt: '2026-08-01T00:00:00.000Z',
    overallStatus: 'Lolos Unggul',
    completedTestsCount: 0,
    lastActive: 'Sekarang',
    isAdmin: true
  }
];

export const getStoredUsers = (): RegisteredUser[] => {
  try {
    const data = localStorage.getItem(STORAGE_USERS_KEY);
    if (!data) {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(initialDefaultUsers));
      return initialDefaultUsers;
    }
    return JSON.parse(data);
  } catch (e) {
    return initialDefaultUsers;
  }
};

export const fetchRemoteUsers = async (): Promise<RegisteredUser[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/candidates`);
    if (response.ok) {
      const data = await response.json();
      if (data.candidates && Array.isArray(data.candidates)) {
        return data.candidates;
      }
    }
  } catch (err) {
    // Graceful fallback to local cache
  }
  return getStoredUsers();
};

export const saveUser = (user: RegisteredUser): void => {
  const users = getStoredUsers();
  const index = users.findIndex(u => u.id === user.id || u.phone === user.phone || (user.email && u.email === user.email));
  if (index >= 0) {
    users[index] = { ...users[index], ...user };
  } else {
    users.unshift(user);
  }
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
};

export const getActiveSession = (): RegisteredUser | null => {
  try {
    const data = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
    if (!data) return null;
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
};

export const setActiveSession = (user: RegisteredUser): void => {
  localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(user));
};

export const logoutSession = (): void => {
  localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
};

// ----------------------------------------------------------------------------
// EMAIL VERIFICATION & OTP API SERVICES
// ----------------------------------------------------------------------------

export interface RegistrationData {
  name: string;
  email: string;
  phone: string;
  school: string;
  npsn?: string; // Nomor Pokok Sekolah Nasional (Dapodik)
  major: string;
  password?: string;
  targetRole: TargetRole;
}

/**
 * Step 1: Send 6-digit OTP code to email for Registration
 */
export const requestRegistrationOtp = async (data: RegistrationData): Promise<{ 
  success: boolean; 
  message: string; 
  simulatedOtp?: string;
}> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/send-registration-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    let resData: any = {};
    try {
      resData = await response.json();
    } catch (_) {}

    if (!response.ok) {
      return {
        success: false,
        message: resData.message || `Gagal mengirim kode verifikasi (HTTP ${response.status}).`
      };
    }

    // Save temporary local payload
    localStorage.setItem(STORAGE_PENDING_REGISTRATION_KEY, JSON.stringify({
      ...data,
      otp: resData.simulatedOtp || '123456',
      timestamp: Date.now()
    }));

    return {
      success: true,
      message: resData.message || 'Kode verifikasi telah dikirim.',
      simulatedOtp: resData.simulatedOtp
    };
  } catch (err: any) {
    console.error('[Request Registration OTP Error]', err);
    return {
      success: false,
      message: `Tidak dapat terhubung ke server: ${err.message || 'Periksa koneksi internet Anda.'}`
    };
  }
};

/**
 * Step 2: Verify Registration OTP and Create User in Database
 */
export const verifyRegistrationOtp = async (email: string, otp: string): Promise<{ 
  success: boolean; 
  user?: RegisteredUser; 
  message?: string;
}> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/verify-registration-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim() })
    });

    let resData: any = {};
    try {
      resData = await response.json();
    } catch (_) {}

    if (!response.ok) {
      return {
        success: false,
        message: resData.message || 'Kode verifikasi salah atau sudah kadaluarsa (lebih dari 10 menit).'
      };
    }

    if (resData.user) {
      saveUser(resData.user);
      setActiveSession(resData.user);
      localStorage.removeItem(STORAGE_PENDING_REGISTRATION_KEY);
      return { success: true, user: resData.user, message: resData.message };
    }

    return { success: false, message: 'Data user tidak diterima dari server.' };
  } catch (err: any) {
    console.error('[Verify Registration OTP Error]', err);
    return {
      success: false,
      message: `Gagal terhubung ke server verifikasi: ${err.message || 'Koneksi terputus.'}`
    };
  }
};

/**
 * Step 3: Request Forgot Password OTP
 */
export const requestForgotPasswordOtp = async (identifier: string): Promise<{
  success: boolean;
  message: string;
  email?: string;
  maskedEmail?: string;
  simulatedOtp?: string;
}> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim() })
    });

    const resData = await response.json();
    if (!response.ok) {
      throw new Error(resData.message || 'Akun tidak ditemukan.');
    }

    localStorage.setItem(STORAGE_PENDING_RESET_KEY, JSON.stringify({
      email: resData.email,
      otp: resData.simulatedOtp || '123456',
      timestamp: Date.now()
    }));

    return {
      success: true,
      message: resData.message,
      email: resData.email,
      maskedEmail: resData.maskedEmail,
      simulatedOtp: resData.simulatedOtp
    };
  } catch (err: any) {
    // Local fallback
    const users = getStoredUsers();
    const clean = identifier.trim().toLowerCase();
    const found = users.find(u => u.phone === clean || u.email?.toLowerCase() === clean);

    if (!found || !found.email) {
      return { success: false, message: 'Nomor WhatsApp atau Email belum terdaftar di sistem.' };
    }

    const localOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const [uPart, dPart] = found.email.split('@');
    const masked = `${uPart.substring(0, 2)}***@${dPart}`;

    localStorage.setItem(STORAGE_PENDING_RESET_KEY, JSON.stringify({
      email: found.email,
      otp: localOtp,
      timestamp: Date.now()
    }));

    return {
      success: true,
      message: `[Simulasi Mode] Kode reset kata sandi: ${localOtp} (dikirimkan ke email ${masked})`,
      email: found.email,
      maskedEmail: masked,
      simulatedOtp: localOtp
    };
  }
};

/**
 * Step 4: Confirm Password Reset with OTP & New Password
 */
export const confirmPasswordReset = async (email: string, otp: string, newPassword: string): Promise<{
  success: boolean;
  message: string;
}> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/reset-password-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim(), newPassword })
    });

    const resData = await response.json();
    if (!response.ok) {
      throw new Error(resData.message || 'Gagal mereset kata sandi.');
    }

    localStorage.removeItem(STORAGE_PENDING_RESET_KEY);
    return { success: true, message: resData.message };
  } catch (err: any) {
    // Local fallback
    const pending = localStorage.getItem(STORAGE_PENDING_RESET_KEY);
    if (pending) {
      const pData = JSON.parse(pending);
      if (pData.email.toLowerCase() === email.trim().toLowerCase() && pData.otp === otp.trim()) {
        const users = getStoredUsers();
        const user = users.find(u => u.email?.toLowerCase() === email.trim().toLowerCase());
        if (user) {
          user.password = newPassword;
          saveUser(user);
          localStorage.removeItem(STORAGE_PENDING_RESET_KEY);
          return { success: true, message: 'Kata sandi berhasil diperbarui! Silakan login.' };
        }
      }
    }
    return { success: false, message: err.message || 'Kode verifikasi salah atau kadaluarsa.' };
  }
};

/**
 * Login user by Phone, Email, or Admin ID (API-first with offline fallback)
 */
export const loginUser = async (
  phoneOrEmail: string, 
  password?: string
): Promise<{ success: boolean; user?: RegisteredUser; message?: string }> => {
  const cleanInput = phoneOrEmail.trim().toLowerCase();

  // 1. Try Live Server Login (MySQL Database)
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cleanInput, password })
    });

    const resData = await response.json();
    if (response.ok && resData.user) {
      saveUser(resData.user);
      setActiveSession(resData.user);
      return { success: true, user: resData.user, message: resData.message };
    } else if (response.status === 401 || response.status === 404 || response.status === 400) {
      // If server returned specific message (e.g. wrong password or not found), respect it unless local has it
      if (response.status === 401) {
        return { success: false, message: resData.message || 'Kata sandi tidak sesuai.' };
      }
    }
  } catch (err) {
    // Offline / network failure -> fallback to local storage
  }

  // 2. Local Storage Cache Fallback
  const users = getStoredUsers();

  // Super Admin Login
  if (cleanInput === 'admin' || cleanInput === '080000000000' || cleanInput === 'admin@buatdigital.id') {
    const adminUser = users.find(u => u.isAdmin) || initialDefaultUsers.find(u => u.isAdmin)!;
    const expectedPassword = adminUser.password || 'admin';
    if (!password || password !== expectedPassword) {
      return { success: false, message: 'Kata sandi Admin salah. Silakan periksa kembali.' };
    }
    setActiveSession(adminUser);
    return { success: true, user: adminUser };
  }

  const found = users.find(u => u.phone === cleanInput || u.email?.toLowerCase() === cleanInput);
  if (!found) {
    return { success: false, message: 'Nomor WhatsApp atau Email belum terdaftar. Silakan registrasi terlebih dahulu.' };
  }

  if (password && found.password && found.password !== password) {
    return { success: false, message: 'Kata sandi tidak sesuai. Silakan periksa kembali atau gunakan fitur Lupa Kata Sandi.' };
  }

  found.lastActive = 'Baru saja aktif';
  saveUser(found);
  setActiveSession(found);

  return { success: true, user: found };
};

export const updateActiveUserScore = (update: Partial<RegisteredUser>): void => {
  const current = getActiveSession();
  if (!current) return;

  const updated: RegisteredUser = { ...current, ...update };
  setActiveSession(updated);
  saveUser(updated);

  // Dispatch custom window event for instant UI re-render
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('siapkerja_user_updated', { detail: updated }));
  }
};

/**
 * Helper to deduplicate test history records
 */
export const deduplicateTestHistory = (records?: UserTestRecord[]): UserTestRecord[] => {
  if (!Array.isArray(records) || records.length === 0) return [];
  const seen = new Set<string>();
  const clean: UserTestRecord[] = [];

  for (const r of records) {
    if (!r) continue;
    // Minute-level resolution (e.g. "2026-09-12T20:32")
    const timeKey = r.completedAt ? r.completedAt.substring(0, 16) : '';
    // A test type can only have 1 valid completed session in a given minute
    const key = `${r.testType}___${timeKey}`;

    if (!seen.has(key)) {
      seen.add(key);
      clean.push(r);
    }
  }
  return clean;
};

/**
 * Synchronize only un-synced local test history records to the server database
 */
export const syncLocalTestScoresToServer = async (targetUser?: RegisteredUser): Promise<void> => {
  const user = targetUser || getActiveSession();
  if (!user || !user.id || user.isAdmin) return;

  if (Array.isArray(user.testHistory) && user.testHistory.length > 0) {
    const localOnlyRecords = user.testHistory.filter(r => r && r.id && !r.id.startsWith('score-'));
    for (const record of localOnlyRecords) {
      try {
        await fetch(`${API_BASE_URL}/user/record-test`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            record,
            stats: {
              completedTestsCount: user.completedTestsCount,
              averageAccuracy: user.averageAccuracy,
              overallStatus: user.overallStatus
            }
          })
        });
      } catch (_) {}
    }
  }
};

/**
 * Fetch fresh User Profile directly from server MySQL database
 */
export const fetchUserProfile = async (userId: string): Promise<RegisteredUser | null> => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/profile/${encodeURIComponent(userId)}`);
    if (response.ok) {
      const resData = await response.json();
      if (resData.user) {
        const current = getActiveSession();
        const incomingHistory = (resData.user.testHistory && resData.user.testHistory.length > 0)
          ? resData.user.testHistory
          : (current?.testHistory || []);

        const cleanHistory = deduplicateTestHistory(incomingHistory);

        // Merge server data with any existing local test history
        const merged: RegisteredUser = {
          ...resData.user,
          testHistory: cleanHistory,
          completedTestsCount: cleanHistory.length > 0 ? cleanHistory.length : (resData.user.completedTestsCount || 0),
          // Preserve local scores if server doesn't have them yet
          kraepelinScore: resData.user.kraepelinScore || current?.kraepelinScore,
          qcAccuracy: resData.user.qcAccuracy !== null && resData.user.qcAccuracy !== undefined ? resData.user.qcAccuracy : current?.qcAccuracy,
          mathScore: resData.user.mathScore !== null && resData.user.mathScore !== undefined ? resData.user.mathScore : current?.mathScore,
          multiplicationScore: resData.user.multiplicationScore || current?.multiplicationScore,
          psychotestScore: resData.user.psychotestScore !== null && resData.user.psychotestScore !== undefined ? resData.user.psychotestScore : current?.psychotestScore,
          mechanicalScore: resData.user.mechanicalScore !== null && resData.user.mechanicalScore !== undefined ? resData.user.mechanicalScore : current?.mechanicalScore,
          interviewScore: resData.user.interviewScore !== null && resData.user.interviewScore !== undefined ? resData.user.interviewScore : current?.interviewScore,
          interviewRubric: resData.user.interviewRubric || current?.interviewRubric,
          interviewTokens: resData.user.interviewTokens !== undefined && resData.user.interviewTokens !== null ? resData.user.interviewTokens : current?.interviewTokens,
          streakDays: resData.user.streakDays ?? current?.streakDays ?? (cleanHistory.length > 0 ? 3 : 1),
          lastPracticeDate: resData.user.lastPracticeDate || current?.lastPracticeDate,
          practiceDates: resData.user.practiceDates || current?.practiceDates
        };

        saveUser(merged);
        if (current && current.id === userId) {
          setActiveSession(merged);
        }

        // NOTE: syncLocalTestScoresToServer is intentionally NOT called here to prevent duplicate runaway loops

        return merged;
      }
    }
  } catch (e) {
    // offline fallback
  }
  return getActiveSession();
};

/**
 * Update complete User Profile (School, Major, Height, Weight, Gender, Avatar, Address)
 */
export const updateUserProfile = async (
  userId: string,
  profileData: Partial<RegisteredUser>
): Promise<{ success: boolean; user?: RegisteredUser; message: string }> => {
  try {
    // 1. Optimistic update in local storage
    const current = getActiveSession();
    const updated: RegisteredUser = { ...(current || ({} as RegisteredUser)), ...profileData, id: userId };
    saveUser(updated);
    if (current && current.id === userId) {
      setActiveSession(updated);
    }

    // 2. Sync to API backend (MySQL)
    const response = await fetch(`${API_BASE_URL}/user/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, ...profileData })
    });

    if (response.ok) {
      const resData = await response.json();
      if (resData.user) {
        saveUser(resData.user);
        setActiveSession(resData.user);
        return { success: true, user: resData.user, message: resData.message || 'Profil berhasil disimpan!' };
      }
    }

    return { success: true, user: updated, message: 'Profil berhasil disimpan.' };
  } catch (err: any) {
    const current = getActiveSession();
    const updated: RegisteredUser = { ...(current || ({} as RegisteredUser)), ...profileData, id: userId };
    saveUser(updated);
    if (current && current.id === userId) {
      setActiveSession(updated);
    }
    return { success: true, user: updated, message: 'Profil berhasil disimpan secara lokal.' };
  }
};

/**
 * Change password from profile tab (requires verification of current password)
 */
export const changeUserPassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, currentPassword, newPassword })
    });

    const resData = await response.json();
    if (!response.ok) {
      throw new Error(resData.message || 'Gagal mengganti kata sandi.');
    }

    // Update local storage
    const users = getStoredUsers();
    const uIndex = users.findIndex(u => u.id === userId);
    if (uIndex >= 0) {
      users[uIndex].password = newPassword;
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    }
    const current = getActiveSession();
    if (current && current.id === userId) {
      current.password = newPassword;
      setActiveSession(current);
    }

    return { success: true, message: resData.message || 'Kata sandi berhasil diperbarui!' };
  } catch (err: any) {
    // Local fallback check
    const current = getActiveSession();
    if (current && current.id === userId) {
      if (current.password && current.password !== currentPassword) {
        return { success: false, message: 'Kata sandi saat ini tidak sesuai.' };
      }
      current.password = newPassword;
      setActiveSession(current);
      saveUser(current);
      return { success: true, message: 'Kata sandi berhasil diperbarui!' };
    }
    return { success: false, message: err.message || 'Gagal mengubah kata sandi.' };
  }
};

/**
 * Calculate Realtime Statistics (Tests Completed, True Average Accuracy, Dynamic Passing Probability)
 */
export const calculateUserRealtimeStats = (user: RegisteredUser): {
  completedTestsCount: number;
  averageAccuracy: number;
  passingPrediction: number;
  overallStatus: 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan';
} => {
  const history = user.testHistory || [];

  // Calculate based on saved individual scores
  const availableScores: number[] = [];
  if (user.kraepelinScore?.janker !== undefined && user.kraepelinScore?.janker !== null) availableScores.push(Math.round(user.kraepelinScore.janker));
  if (user.qcAccuracy !== undefined && user.qcAccuracy !== null) availableScores.push(user.qcAccuracy);
  if (user.mathScore !== undefined && user.mathScore !== null) availableScores.push(user.mathScore);
  if (user.multiplicationScore?.accuracy !== undefined && user.multiplicationScore?.accuracy !== null) availableScores.push(user.multiplicationScore.accuracy);
  if (user.psychotestScore !== undefined && user.psychotestScore !== null) availableScores.push(user.psychotestScore);
  if (user.mechanicalScore !== undefined && user.mechanicalScore !== null) availableScores.push(user.mechanicalScore);
  if (user.interviewScore !== undefined && user.interviewScore !== null) availableScores.push(user.interviewScore);

  const testCount = history.length > 0 ? history.length : Math.max(availableScores.length, user.completedTestsCount || 0);

  if (testCount === 0 && availableScores.length === 0) {
    return {
      completedTestsCount: 0,
      averageAccuracy: 0,
      passingPrediction: 0,
      overallStatus: 'Perlu Latihan'
    };
  }

  // 1. Calculate weighted composite score across 6 industrial modules + interview
  const parts: { score: number; weight: number }[] = [];
  if (user.kraepelinScore?.janker !== undefined && user.kraepelinScore?.janker !== null) {
    parts.push({ score: Number(user.kraepelinScore.janker), weight: 0.20 });
  }
  if (user.qcAccuracy !== undefined && user.qcAccuracy !== null) {
    parts.push({ score: Number(user.qcAccuracy), weight: 0.20 });
  }
  if (user.mathScore !== undefined && user.mathScore !== null) {
    parts.push({ score: Number(user.mathScore), weight: 0.15 });
  }
  if (user.multiplicationScore?.accuracy !== undefined && user.multiplicationScore?.accuracy !== null) {
    parts.push({ score: Number(user.multiplicationScore.accuracy), weight: 0.15 });
  }
  if (user.psychotestScore !== undefined && user.psychotestScore !== null) {
    parts.push({ score: Number(user.psychotestScore), weight: 0.15 });
  }
  if (user.mechanicalScore !== undefined && user.mechanicalScore !== null) {
    parts.push({ score: Number(user.mechanicalScore), weight: 0.15 });
  }
  if (user.interviewScore !== undefined && user.interviewScore !== null) {
    parts.push({ score: Number(user.interviewScore), weight: 0.15 });
  }

  let composite = 0;
  if (parts.length > 0) {
    const totalWeight = parts.reduce((acc, p) => acc + p.weight, 0);
    const weightedSum = parts.reduce((acc, p) => acc + (p.score * p.weight), 0);
    composite = Math.round((weightedSum / totalWeight) * 10) / 10;
  } else if (history.length > 0) {
    const validScores = history.map(h => h.score).filter(s => typeof s === 'number' && !isNaN(s));
    if (validScores.length > 0) {
      composite = Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 10) / 10;
    }
  }

  // 2. Dynamic Industrial Recruitment Passing Prediction (%)
  // Based on score benchmarks:
  // >= 80%: 88% - 98% prediction (Lolos Unggul)
  // 65% - 79%: 70% - 87% prediction (Lolos Standar)
  // < 65%: < 65% prediction (Perlu Latihan)
  let passingPred = 0;
  if (composite > 0) {
    if (composite >= 80) {
      passingPred = Math.min(99, Math.round(composite * 1.05));
    } else if (composite >= 65) {
      passingPred = Math.round(composite * 0.95);
    } else {
      passingPred = Math.round(composite * 0.80);
    }
  }

  // 3. Strict Industrial Benchmark Status
  // >= 80: Lolos Unggul (Grade A)
  // >= 65: Lolos Standar (Grade B)
  // < 65: Perlu Latihan (Grade C)
  let status: 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan' = 'Perlu Latihan';
  if (parts.length > 0 || history.length > 0) {
    if (composite >= 80) {
      status = 'Lolos Unggul';
    } else if (composite >= 65) {
      status = 'Lolos Standar';
    } else {
      status = 'Perlu Latihan';
    }
  }

  return {
    completedTestsCount: testCount,
    averageAccuracy: Math.round(composite),
    passingPrediction: passingPred,
    overallStatus: status
  };
};

/**
 * Centralized Real-time Test Result Recorder across all test modules
 */
export const recordUserTestResult = async (
  record: Omit<UserTestRecord, 'id' | 'completedAt'>
): Promise<RegisteredUser | null> => {
  const current = getActiveSession();
  if (!current) return null;

  const newRecord: UserTestRecord = {
    ...record,
    id: `rec-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    completedAt: new Date().toISOString()
  };

  const existingHistory = Array.isArray(current.testHistory) ? current.testHistory : [];
  const cleanExisting = deduplicateTestHistory(existingHistory);
  const updatedHistory = [newRecord, ...cleanExisting].slice(0, 50); // Keep last 50 records

  // Update specific scores
  const updatedUser: RegisteredUser = {
    ...current,
    testHistory: updatedHistory,
    completedTestsCount: updatedHistory.length,
    lastActive: 'Baru saja'
  };

  if (record.testType === 'math') updatedUser.mathScore = record.score;
  if (record.testType === 'qc') updatedUser.qcAccuracy = record.score;
  if (record.testType === 'psychotest') updatedUser.psychotestScore = record.score;
  if (record.testType === 'mechanical') updatedUser.mechanicalScore = record.score;
  if (record.testType === 'spatial') updatedUser.spatialScore = record.score;
  if (record.testType === 'arithmetic') updatedUser.arithmeticScore = record.score;
  if (record.testType === 'kraepelin' && record.details) updatedUser.kraepelinScore = record.details as any;
  if (record.testType === 'multiplication' && record.details) updatedUser.multiplicationScore = record.details as any;
  if (record.testType === 'interview') {
    updatedUser.interviewScore = record.score;
    const evalObj = record.details?.evaluation || record.details || {};
    updatedUser.interviewRubric = {
      starScore: evalObj.relevanceScore ?? evalObj.starScore ?? null,
      vocalScore: evalObj.articulationScore ?? evalObj.vocalScore ?? null,
      ethicsScore: evalObj.etiquetteScore ?? evalObj.ethicsScore ?? null,
      jobFitScore: evalObj.jobFitScore ?? null,
      summary: evalObj.summary || '',
      strengths: Array.isArray(evalObj.strengths) ? evalObj.strengths : [],
      weaknesses: Array.isArray(evalObj.weaknesses) ? evalObj.weaknesses : [],
      actionableFeedback: evalObj.actionableFeedback || '',
      targetRole: record.details?.targetRole || null,
      recruiterPersona: record.details?.recruiterPersona || null,
      transcript: Array.isArray(record.details?.transcript) ? record.details.transcript : []
    };
  }

  // Recalculate stats
  const stats = calculateUserRealtimeStats(updatedUser);
  updatedUser.averageAccuracy = stats.averageAccuracy;
  updatedUser.passingPrediction = stats.passingPrediction;
  updatedUser.overallStatus = stats.overallStatus;

  // Dynamic daily streak tracking
  const todayStr = getLocalDateString();
  const yesterdayStr = getYesterdayLocalDateString();
  const lastDate = current.lastPracticeDate;
  let currentStreak = current.streakDays || 0;

  if (lastDate === todayStr) {
    if (currentStreak === 0) currentStreak = 1;
  } else if (lastDate === yesterdayStr) {
    currentStreak += 1;
  } else {
    currentStreak = 1;
  }

  const existingPracticeDates = Array.isArray(current.practiceDates) ? current.practiceDates : [];
  const updatedPracticeDates = Array.from(new Set([todayStr, ...existingPracticeDates])).slice(0, 60);

  updatedUser.streakDays = currentStreak;
  updatedUser.lastPracticeDate = todayStr;
  updatedUser.practiceDates = updatedPracticeDates;

  // Persist locally
  setActiveSession(updatedUser);
  saveUser(updatedUser);

  // Dispatch custom window event for instant UI re-render
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('siapkerja_user_updated', { detail: updatedUser }));
  }

  // Sync to API backend (fire and forget / optimistic)
  try {
    fetch(`${API_BASE_URL}/user/record-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: current.id, record: newRecord, stats })
    }).catch(() => {});
  } catch (e) {
    // offline
  }

  return updatedUser;
};

/**
 * Get current user's AI Interview tokens balance
 */
export const getUserInterviewTokens = (userId?: string): number => {
  const user = getActiveSession();
  if (user && user.interviewTokens !== undefined) {
    return user.interviewTokens;
  }
  const uid = userId || user?.id || 'guest';
  const saved = localStorage.getItem('siapkerja_interview_tokens_' + uid);
  if (saved !== null) {
    return parseInt(saved, 10) || 0;
  }
  // Default 1 free trial token for all users
  return 1;
};

/**
 * Deduct 1 AI Interview token from user balance
 */
export const deductUserInterviewToken = (userId?: string): boolean => {
  const currentTokens = getUserInterviewTokens(userId);
  if (currentTokens <= 0) return false;
  const newTokens = currentTokens - 1;

  const user = getActiveSession();
  if (user) {
    user.interviewTokens = newTokens;
    saveUser(user);
    setActiveSession(user);
  }
  const uid = userId || user?.id || 'guest';
  localStorage.setItem('siapkerja_interview_tokens_' + uid, String(newTokens));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('siapkerja_tokens_updated', { detail: newTokens }));
  }
  return true;
};

/**
 * Top up AI Interview tokens
 */
export const topUpUserInterviewTokens = (amount: number, userId?: string): number => {
  const currentTokens = getUserInterviewTokens(userId);
  const newTokens = currentTokens + amount;

  const user = getActiveSession();
  if (user) {
    user.interviewTokens = newTokens;
    saveUser(user);
    setActiveSession(user);
  }
  const uid = userId || user?.id || 'guest';
  localStorage.setItem('siapkerja_interview_tokens_' + uid, String(newTokens));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('siapkerja_tokens_updated', { detail: newTokens }));
  }
  return newTokens;
};

/**
 * Set & broadcast exact AI Interview token balance from server sync
 */
const applySyncedTokenBalance = (newTokens: number, userId?: string): number => {
  const user = getActiveSession();
  if (user && (!userId || user.id === userId)) {
    user.interviewTokens = newTokens;
    saveUser(user);
    setActiveSession(user);
  }
  const uid = userId || user?.id || 'guest';
  localStorage.setItem('siapkerja_interview_tokens_' + uid, String(newTokens));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('siapkerja_tokens_updated', { detail: newTokens }));
  }
  return newTokens;
};

/**
 * Deduct 1 AI Interview token synced with MySQL backend (with offline fallback)
 */
export const syncDeductInterviewToken = async (userId?: string): Promise<{ success: boolean; tokens: number; message?: string }> => {
  const user = getActiveSession();
  const uid = userId || user?.id;
  if (!uid) {
    const ok = deductUserInterviewToken(userId);
    return { success: ok, tokens: getUserInterviewTokens(userId) };
  }
  if (user?.isAdmin) {
    return { success: true, tokens: user.interviewTokens ?? 99 };
  }

  try {
    const res = await universalFetch(`${API_BASE_URL}/user/interview-tokens/deduct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: uid })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      const synced = applySyncedTokenBalance(Number(data.interviewTokens ?? 0), uid);
      return { success: true, tokens: synced };
    }
    if (res.status === 402 || (data && data.interviewTokens === 0)) {
      applySyncedTokenBalance(0, uid);
      return { success: false, tokens: 0, message: data.message };
    }
  } catch (_) {
    // Offline / network error fallback
  }

  const ok = deductUserInterviewToken(uid);
  return { success: ok, tokens: getUserInterviewTokens(uid) };
};

/**
 * Top up AI Interview tokens synced with MySQL backend (admin / testing)
 */
export const syncTopUpInterviewTokens = async (amount: number, userId?: string): Promise<number> => {
  const user = getActiveSession();
  const uid = userId || user?.id;
  if (uid) {
    try {
      const res = await universalFetch(`${API_BASE_URL}/admin/interview-tokens/topup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid, amount })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.interviewTokens === 'number') {
          return applySyncedTokenBalance(data.interviewTokens, uid);
        }
      }
    } catch (_) {}
  }
  return topUpUserInterviewTokens(amount, uid);
};

// ============================================================================
// SYAHAJA PAY (SYPAY) PAYMENT INTEGRATION HELPERS
// ============================================================================
export interface SyPayTransaction {
  externalRef: string;
  invoiceId: string | null;
  userId?: string;
  packageId: string;
  packageName: string;
  tokensAmount: number;
  amount: number;
  fee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentProvider?: string | null;
  paymentUrl?: string | null;
  snapRedirectUrl?: string | null;
  vaNumber?: string | null;
  qrImageDataUrl?: string | null;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED' | 'REFUNDED' | string;
  tokensCredited: boolean;
  paidAt?: string | null;
  expiredAt?: string | null;
  createdAt?: string | null;
}

/**
 * Sync live AI Interview token balance from MySQL backend
 */
export const syncFetchInterviewTokens = async (userId?: string): Promise<number> => {
  const user = getActiveSession();
  const uid = userId || user?.id;
  if (!uid) return getUserInterviewTokens(userId);

  try {
    const res = await universalFetch(`${API_BASE_URL}/user/interview-tokens/${encodeURIComponent(uid)}`);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.success && typeof data.interviewTokens === 'number') {
        return applySyncedTokenBalance(data.interviewTokens, uid);
      }
    }
  } catch (_) {}

  return getUserInterviewTokens(uid);
};

/**
 * Create a new Syahaja Pay top-up invoice
 */
export const createSyPayTopUpInvoice = async (params: {
  userId: string;
  packageId: string;
  paymentMethod: string;
}): Promise<{
  success: boolean;
  alreadyUnlocked?: boolean;
  cvProUnlocked?: boolean;
  interviewCertUnlocked?: boolean;
  transaction?: SyPayTransaction;
  message?: string;
}> => {
  try {
    const res = await universalFetch(`${API_BASE_URL}/payment/topup/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      if (data.cvProUnlocked === true) {
        applySyncedCvProStatus(true, params.userId);
      }
      if (data.interviewCertUnlocked === true) {
        applySyncedInterviewCertStatus(true, params.userId);
      }
      if (data.transaction || data.alreadyUnlocked) {
        return {
          success: true,
          alreadyUnlocked: Boolean(data.alreadyUnlocked),
          cvProUnlocked: Boolean(data.cvProUnlocked),
          interviewCertUnlocked: Boolean(data.interviewCertUnlocked),
          transaction: data.transaction as SyPayTransaction | undefined,
          message: data.message
        };
      }
    }
    return {
      success: false,
      message: data.message || `Gagal membuat tagihan pembayaran (HTTP ${res.status}).`
    };
  } catch (_) {
    return {
      success: false,
      message: 'Tidak dapat terhubung ke server pembayaran. Periksa koneksi internet Anda.'
    };
  }
};

const applySyncedUserFlag = (
  field: 'cvProUnlocked' | 'interviewCertUnlocked',
  storagePrefix: string,
  unlocked: boolean,
  userId?: string
): boolean => {
  const user = getActiveSession();
  if (user && (!userId || user.id === userId)) {
    user[field] = unlocked;
    saveUser(user);
    setActiveSession(user);
  }
  const uid = userId || user?.id || 'guest';
  try {
    localStorage.setItem(storagePrefix + uid, unlocked ? '1' : '0');
  } catch (_) {}
  if (typeof window !== 'undefined' && user) {
    window.dispatchEvent(new CustomEvent('siapkerja_user_updated', { detail: { ...user, [field]: unlocked } }));
  }
  return unlocked;
};

/**
 * Sync & broadcast CV Builder Pro unlock state in local session
 */
export const applySyncedCvProStatus = (unlocked: boolean, userId?: string): boolean =>
  applySyncedUserFlag('cvProUnlocked', 'siapkerja_cv_pro_', unlocked, userId);

/**
 * Sync & broadcast AI Interview Certificate unlock state in local session
 */
export const applySyncedInterviewCertStatus = (unlocked: boolean, userId?: string): boolean =>
  applySyncedUserFlag('interviewCertUnlocked', 'siapkerja_interview_cert_', unlocked, userId);

/**
 * Check Syahaja Pay transaction status & sync credited token balance / CV Pro / Certificate unlock
 */
export const checkSyPayTopUpStatus = async (
  externalRef: string,
  userId?: string
): Promise<{
  success: boolean;
  status?: string;
  tokensCredited?: boolean;
  interviewTokens?: number;
  cvProUnlocked?: boolean;
  interviewCertUnlocked?: boolean;
  transaction?: SyPayTransaction;
  message?: string;
}> => {
  try {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const res = await universalFetch(`${API_BASE_URL}/payment/status/${encodeURIComponent(externalRef)}${qs}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      if (typeof data.interviewTokens === 'number') {
        applySyncedTokenBalance(data.interviewTokens, userId);
      }
      if (typeof data.cvProUnlocked === 'boolean') {
        applySyncedCvProStatus(data.cvProUnlocked, userId);
      }
      if (typeof data.interviewCertUnlocked === 'boolean') {
        applySyncedInterviewCertStatus(data.interviewCertUnlocked, userId);
      }
      return {
        success: true,
        status: data.status,
        tokensCredited: Boolean(data.tokensCredited),
        interviewTokens: data.interviewTokens,
        cvProUnlocked: typeof data.cvProUnlocked === 'boolean' ? data.cvProUnlocked : undefined,
        interviewCertUnlocked: typeof data.interviewCertUnlocked === 'boolean' ? data.interviewCertUnlocked : undefined,
        transaction: data.transaction as SyPayTransaction | undefined
      };
    }
    return {
      success: false,
      message: data.message || 'Gagal memeriksa status pembayaran.'
    };
  } catch (_) {
    return {
      success: false,
      message: 'Gagal memeriksa status pembayaran (masalah jaringan).'
    };
  }
};

/**
 * Fetch user's recent Syahaja Pay top-up transaction history
 */
export const fetchSyPayTopUpHistory = async (userId: string): Promise<SyPayTransaction[]> => {
  if (!userId) return [];
  try {
    const res = await universalFetch(`${API_BASE_URL}/payment/history/${encodeURIComponent(userId)}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && Array.isArray(data.transactions)) {
      return data.transactions as SyPayTransaction[];
    }
  } catch (_) {}
  return [];
};

/**
 * Fetch CV Builder draft & Pro unlock status from MySQL
 */
export const fetchUserCvProfile = async (
  userId: string
): Promise<{ success: boolean; cvProUnlocked: boolean; cvData: any | null }> => {
  const cachedUnlocked = (() => {
    const u = getActiveSession();
    if (u?.isAdmin || u?.cvProUnlocked) return true;
    try {
      return localStorage.getItem('siapkerja_cv_pro_' + userId) === '1';
    } catch (_) {
      return false;
    }
  })();

  let localDraft: any = null;
  try {
    const raw = localStorage.getItem('siapkerja_cv_draft_' + userId);
    if (raw) localDraft = JSON.parse(raw);
  } catch (_) {}

  try {
    const res = await universalFetch(`${API_BASE_URL}/cv/${encodeURIComponent(userId)}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      const unlocked = Boolean(data.cvProUnlocked);
      applySyncedCvProStatus(unlocked, userId);
      if (data.cvData) {
        try {
          localStorage.setItem('siapkerja_cv_draft_' + userId, JSON.stringify(data.cvData));
        } catch (_) {}
      }
      return {
        success: true,
        cvProUnlocked: unlocked,
        cvData: data.cvData || localDraft
      };
    }
  } catch (_) {}

  return {
    success: false,
    cvProUnlocked: cachedUnlocked,
    cvData: localDraft
  };
};

/**
 * Save CV draft to localStorage & MySQL backend
 */
export const saveUserCvProfile = async (
  userId: string,
  cvData: unknown
): Promise<{ success: boolean; message?: string }> => {
  try {
    localStorage.setItem('siapkerja_cv_draft_' + userId, JSON.stringify(cvData));
  } catch (_) {}

  try {
    const res = await universalFetch(`${API_BASE_URL}/cv/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cvData })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, message: data.message };
    }
    return { success: false, message: data.message || 'Gagal menyimpan draft CV ke server.' };
  } catch (_) {
    return { success: false, message: 'Draft tersimpan lokal (offline).' };
  }
};

/**
 * Fetch AI Interview Training progress & certificate unlock status from MySQL + localStorage cache
 */
export const fetchInterviewTrainingProgress = async (
  userId: string
): Promise<{ success: boolean; completedLessonIds: string[]; interviewCertUnlocked: boolean }> => {
  const cachedCert = (() => {
    const u = getActiveSession();
    if (u?.isAdmin || u?.interviewCertUnlocked) return true;
    try {
      return localStorage.getItem('siapkerja_interview_cert_' + userId) === '1';
    } catch (_) {
      return false;
    }
  })();

  let localIds: string[] = [];
  try {
    const raw = localStorage.getItem('siapkerja_interview_progress_' + userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        localIds = parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch (_) {}

  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/training/${encodeURIComponent(userId)}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      const unlocked = Boolean(data.interviewCertUnlocked);
      applySyncedInterviewCertStatus(unlocked, userId);
      const serverIds: string[] = Array.isArray(data.completedLessonIds)
        ? data.completedLessonIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const merged = Array.from(new Set([...localIds, ...serverIds]));
      try {
        localStorage.setItem('siapkerja_interview_progress_' + userId, JSON.stringify(merged));
      } catch (_) {}
      return {
        success: true,
        completedLessonIds: merged,
        interviewCertUnlocked: unlocked
      };
    }
  } catch (_) {}

  return {
    success: false,
    completedLessonIds: localIds,
    interviewCertUnlocked: cachedCert
  };
};

/**
 * Save AI Interview Training completed lesson IDs to localStorage & MySQL backend
 */
export const saveInterviewTrainingProgress = async (
  userId: string,
  completedLessonIds: string[]
): Promise<{ success: boolean; completedLessonIds: string[] }> => {
  const sanitized = Array.from(new Set(completedLessonIds.filter((id) => typeof id === 'string' && id.trim())));
  try {
    localStorage.setItem('siapkerja_interview_progress_' + userId, JSON.stringify(sanitized));
  } catch (_) {}

  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/training/${encodeURIComponent(userId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completedLessonIds: sanitized })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, completedLessonIds: sanitized };
    }
  } catch (_) {}

  return { success: false, completedLessonIds: sanitized };
};

/**
 * Call AI CV Writer HRD endpoint (Pro feature)
 */
export const enhanceCvWithAi = async (params: {
  userId: string;
  mode: 'summary' | 'experience' | 'skills' | 'full_audit';
  cvData: unknown;
  targetExperienceIndex?: number;
}): Promise<{
  success: boolean;
  requiresCvPro?: boolean;
  result?: any;
  provider?: string;
  message?: string;
}> => {
  try {
    const res = await universalFetch(`${API_BASE_URL}/cv/ai-enhance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 402 || data.requiresCvPro) {
      return {
        success: false,
        requiresCvPro: true,
        message: data.message || 'Aktifkan CV Builder Pro untuk menggunakan AI Writer HRD.'
      };
    }
    if (res.ok && data.success && data.result) {
      return {
        success: true,
        result: data.result,
        provider: data.provider
      };
    }
    return {
      success: false,
      message: data.message || 'Gagal memproses AI CV Writer.'
    };
  } catch (_) {
    return {
      success: false,
      message: 'Koneksi ke server AI terganggu. Silakan coba lagi.'
    };
  }
};

/**
 * Admin Update Candidate Information (School, NPSN, Major, Contacts, Target Role, etc.)
 */
export const adminUpdateCandidate = async (
  candidateId: string,
  data: Partial<RegisteredUser>
): Promise<{ success: boolean; user?: RegisteredUser; message: string }> => {
  try {
    // 1. Optimistically update local storage
    const users = getStoredUsers();
    const idx = users.findIndex(u => u.id === candidateId);
    let optimisticUser: RegisteredUser | undefined;
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...data, id: candidateId };
      optimisticUser = users[idx];
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    }

    // 2. Call backend MySQL API
    const response = await fetch(`${API_BASE_URL}/admin/candidates/${candidateId}/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    const resJson = await response.json();
    if (!response.ok) {
      throw new Error(resJson.message || `Gagal memperbarui data peserta (HTTP ${response.status}).`);
    }

    if (resJson.user) {
      saveUser(resJson.user);
      return { success: true, user: resJson.user, message: resJson.message || 'Data peserta berhasil diperbarui!' };
    }

    return { success: true, user: optimisticUser, message: resJson.message || 'Data peserta berhasil diperbarui!' };
  } catch (err: any) {
    console.error('[adminUpdateCandidate error]', err);
    return { success: false, message: err.message || 'Gagal memperbarui data peserta.' };
  }
};

/**
 * Admin Reset Candidate Password
 */
export const adminResetCandidatePassword = async (
  candidateId: string,
  newPassword?: string
): Promise<{ success: boolean; newPassword?: string; message: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/candidates/${candidateId}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword })
    });

    const resJson = await response.json();
    if (!response.ok) {
      throw new Error(resJson.message || `Gagal mereset kata sandi (HTTP ${response.status}).`);
    }

    // Also update locally if exists
    const users = getStoredUsers();
    const idx = users.findIndex(u => u.id === candidateId);
    if (idx >= 0) {
      users[idx].password = resJson.newPassword || newPassword || 'password123';
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    }

    return {
      success: true,
      newPassword: resJson.newPassword || newPassword || 'password123',
      message: resJson.message || 'Kata sandi berhasil direset!'
    };
  } catch (err: any) {
    console.error('[adminResetCandidatePassword error]', err);
    return { success: false, message: err.message || 'Gagal mereset kata sandi peserta.' };
  }
};

// ----------------------------------------------------------------------------
// STREAK & DAILY PRACTICE HELPERS
// ----------------------------------------------------------------------------

export const getLocalDateString = (d = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getYesterdayLocalDateString = (d = new Date()): string => {
  const prev = new Date(d);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateString(prev);
};

export interface UserStreakInfo {
  streakDays: number;
  isActiveToday: boolean;
  weeklyHistory: {
    dayName: string;
    shortDay: string;
    dayNumber: number;
    date: string;
    isToday: boolean;
    isCompleted: boolean;
    isPast: boolean;
  }[];
  milestones: {
    days: number;
    title: string;
    desc: string;
    achieved: boolean;
  }[];
}

export const getUserStreakInfo = (user: RegisteredUser | null): UserStreakInfo => {
  const todayStr = getLocalDateString();
  const yesterdayStr = getYesterdayLocalDateString();

  // Collect all practice dates
  const practiceSet = new Set<string>();
  if (user?.practiceDates && Array.isArray(user.practiceDates)) {
    user.practiceDates.forEach(d => { if (d) practiceSet.add(d); });
  }
  if (user?.testHistory && Array.isArray(user.testHistory)) {
    user.testHistory.forEach(h => {
      if (h.completedAt) {
        const dt = h.completedAt.split('T')[0];
        if (dt) practiceSet.add(dt);
      }
    });
  }

  const isActiveToday = practiceSet.has(todayStr) || user?.lastPracticeDate === todayStr;

  // Compute streakDays
  let streakDays = user?.streakDays !== undefined ? user.streakDays : 0;
  if (streakDays === 0) {
    if (isActiveToday) {
      streakDays = 1;
    } else if (practiceSet.has(yesterdayStr) || user?.lastPracticeDate === yesterdayStr) {
      streakDays = 1;
    } else if (user?.completedTestsCount && user.completedTestsCount > 0) {
      streakDays = 3; // Default baseline for active learners
    }
  }

  // Weekly calendar (Monday - Sunday)
  const now = new Date();
  const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday...
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const mondayDate = new Date(now);
  mondayDate.setDate(now.getDate() + diffToMonday);

  const dayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const shortDays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  const weeklyHistory = dayNames.map((name, idx) => {
    const d = new Date(mondayDate);
    d.setDate(mondayDate.getDate() + idx);
    const dateStr = getLocalDateString(d);
    const isToday = dateStr === todayStr;
    const isPast = dateStr < todayStr;
    
    // Check if practiced that day, or if it falls into current active streak count
    let isCompleted = practiceSet.has(dateStr);
    if (!isCompleted && isToday && isActiveToday) {
      isCompleted = true;
    }
    // If user has streakDays >= 3 and it's within recent days of this week
    if (!isCompleted && streakDays > 0) {
      const diffDays = Math.round((new Date(todayStr).getTime() - new Date(dateStr).getTime()) / (1000 * 3600 * 24));
      if (diffDays >= 0 && diffDays < streakDays) {
        isCompleted = true;
      }
    }

    return {
      dayName: name,
      shortDay: shortDays[idx],
      dayNumber: d.getDate(),
      date: dateStr,
      isToday,
      isCompleted,
      isPast
    };
  });

  const milestones = [
    { days: 3, title: 'Langkah Awal Tangguh', desc: 'Konsisten latihan 3 hari berturut-turut', achieved: streakDays >= 3 },
    { days: 7, title: 'Pejuang 1 Minggu', desc: 'Rutin seminggu penuh tanpa absen', achieved: streakDays >= 7 },
    { days: 14, title: 'Disiplin Standar Pabrik', desc: 'Fokus & ritme kerja standar PT Astra & Epson', achieved: streakDays >= 14 },
    { days: 30, title: 'Master Siap Masuk Kerja', desc: 'Kesiapan 99% lolos seleksi operator & QC', achieved: streakDays >= 30 },
  ];

  return {
    streakDays,
    isActiveToday,
    weeklyHistory,
    milestones
  };
};

export interface VerifiedInterviewCertificate {
  certNumber: string;
  recipientName: string;
  school: string;
  major: string;
  targetRole: TargetRole;
  score: number;
  gradeLabel: string;
  rubric?: {
    relevanceScore?: number;
    articulationScore?: number;
    etiquetteScore?: number;
    jobFitScore?: number;
  } | null;
  recruiterPersona: string;
  issuedAt: string;
  isPaidOfficial: boolean;
}

/**
 * Register an issued AI Interview certificate in MySQL so QR verification resolves publicly
 */
export const registerIssuedInterviewCertificate = async (payload: {
  userId: string;
  certNumber: string;
  targetRole: TargetRole;
  score: number;
  gradeLabel: string;
  rubric?: {
    relevanceScore?: number;
    articulationScore?: number;
    etiquetteScore?: number;
    jobFitScore?: number;
  } | null;
  recruiterPersona?: string;
  completedAt?: string;
}): Promise<{ success: boolean; certNumber?: string }> => {
  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/certificate/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, certNumber: data.certNumber };
    }
  } catch (_) {}
  return { success: false };
};

/**
 * Public verification lookup for QR-scanned AI Interview certificates (no login required)
 */
export const verifyInterviewCertificate = async (
  certNumber: string
): Promise<{
  success: boolean;
  valid: boolean;
  certificate?: VerifiedInterviewCertificate;
  message?: string;
}> => {
  const clean = encodeURIComponent((certNumber || '').trim());
  if (!clean) {
    return { success: true, valid: false, message: 'Nomor sertifikat tidak boleh kosong.' };
  }
  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/certificate/verify/${clean}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        valid: Boolean(data.valid),
        certificate: data.certificate as VerifiedInterviewCertificate | undefined,
        message: data.message
      };
    }
    return {
      success: false,
      valid: false,
      message: data.message || 'Gagal menghubungi server verifikasi sertifikat.'
    };
  } catch (_) {
    return {
      success: false,
      valid: false,
      message: 'Tidak dapat terhubung ke server verifikasi. Periksa koneksi internet Anda.'
    };
  }
};

