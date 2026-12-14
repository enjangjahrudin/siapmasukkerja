import React, { useState, useEffect, useRef } from 'react';
import { TargetRole, InterviewRubric } from '../../types';
import { 
  interviewQuestionsBank, 
  recruiterPersonas,
  RecruiterPersonaInfo,
  generateAdaptiveFollowUp,
  evaluateInterviewSessionWithAi,
  getPersonalizedGreeting,
  getRealisticClosing,
  getInterviewAgenda,
  InterviewMode,
  InterviewerStyle,
  HrdRecommendationStatus,
  AnswerHighlight,
  InterviewQuestionItem 
} from '../../data/interview-data';
import { sounds } from '../../utils/sound-effects';
import { API_BASE_URL } from '../../config/api';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  RotateCcw, 
  Award, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  MessageSquare,
  Bot,
  User,
  ShieldCheck,
  Zap,
  Coins,
  CreditCard,
  PhoneCall,
  PhoneOff,
  Radio,
  ChevronRight,
  X,
  Flame,
  Check,
  Clock,
  Subtitles,
  VolumeX,
  Send,
  FileText,
  History,
  ArrowLeft,
  Calendar,
  Trash2,
  Keyboard,
  ExternalLink,
  Copy,
  QrCode,
  Loader2,
  RefreshCw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useTheme } from '../../utils/theme-context';
import { InterviewTrainingHub } from './InterviewTrainingHub';
import { 
  getUserInterviewTokens, 
  syncDeductInterviewToken,
  syncTopUpInterviewTokens,
  syncFetchInterviewTokens,
  createSyPayTopUpInvoice,
  checkSyPayTopUpStatus,
  fetchSyPayTopUpHistory,
  SyPayTransaction,
  getActiveSession,
  updateActiveUserScore,
  recordUserTestResult
} from '../../utils/auth-storage';

const TOPUP_PACKAGES = [
  { id: 'pkg_basic', amount: 3, priceNum: 15000, price: 'Rp 15.000', badge: 'Paket Basic', desc: '3 Sesi Panggilan Wawancara AI', isPopular: false },
  { id: 'pkg_popular', amount: 10, priceNum: 35000, price: 'Rp 35.000', badge: 'Paling Populer', desc: '10 Sesi Panggilan + Evaluasi Lengkap', isPopular: true },
  { id: 'pkg_intensive', amount: 30, priceNum: 75000, price: 'Rp 75.000', badge: 'Paket Intensif Lolos', desc: '30 Sesi Panggilan + Rekaman Transkrip', isPopular: false }
] as const;

const SYPAY_PAYMENT_METHODS = [
  { id: 'QRIS', label: 'QRIS', sublabel: 'QRIS (GoPay/DANA/OVO/m-Banking)' },
  { id: 'VA_BCA', label: 'VA BCA', sublabel: 'Virtual Account BCA' },
  { id: 'VA_BRI', label: 'VA BRI', sublabel: 'Virtual Account BRI' },
  { id: 'VA_MANDIRI', label: 'VA Mandiri', sublabel: 'Virtual Account Mandiri' },
  { id: 'VA_BNI', label: 'VA BNI', sublabel: 'Virtual Account BNI' }
] as const;

interface AiInterviewSimulatorProps {
  targetRole: TargetRole;
  setTargetRole: (role: TargetRole) => void;
  isAdmin?: boolean;
  onOpenTests?: () => void;
}

interface TranscriptTurn {
  id: string;
  speaker: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: string;
}

export interface SavedInterviewSession {
  id: string;
  completedAt: string;
  targetRole: TargetRole;
  recruiterPersona: string;
  score: number;
  totalQuestions: number;
  evaluation: any;
  transcript?: TranscriptTurn[];
}


export const AiInterviewSimulator: React.FC<AiInterviewSimulatorProps> = ({
  targetRole,
  setTargetRole,
  isAdmin,
  onOpenTests
}) => {
  const { isDark } = useTheme();
  const activeUser = getActiveSession();

  // Page Mode: Training Hub (default) vs Simulator Room
  const [interviewPageMode, setInterviewPageMode] = useState<'hub' | 'simulator'>('hub');

  // Recruiter Persona for chosen target role
  const persona: RecruiterPersonaInfo = recruiterPersonas[targetRole] || recruiterPersonas.operator;

  // Session & Flow States
  const [sessionState, setSessionState] = useState<'idle' | 'interviewing' | 'evaluated'>('idle');
  const [interviewMode, setInterviewMode] = useState<InterviewMode>('full');
  const [interviewerStyle, setInterviewerStyle] = useState<InterviewerStyle>('professional');
  const [turnCount, setTurnCount] = useState<number>(0);
  const [topicIndex, setTopicIndex] = useState<number>(0);
  const [probingCount, setProbingCount] = useState<number>(0);
  const [isProbingTurn, setIsProbingTurn] = useState<boolean>(false);
  const [sessionAgenda, setSessionAgenda] = useState<InterviewQuestionItem[]>([]);
  const [activeAiEngine, setActiveAiEngine] = useState<{ provider: string; model?: string } | null>(null);
  const [autoSubmitCountdown, setAutoSubmitCountdown] = useState<number | null>(null);
  const [userInputText, setUserInputText] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState<boolean>(false);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isSubtitlesVisible, setIsSubtitlesVisible] = useState<boolean>(true);
  const [isKeyboardMode, setIsKeyboardMode] = useState<boolean>(false);
  const [conversationStatus, setConversationStatus] = useState<'ai_talking' | 'user_listening' | 'evaluating' | 'idle'>('idle');
  
  // Call Timer
  const [callSeconds, setCallSeconds] = useState<number>(0);

  // Full Dialogue Transcript Stream
  const [transcriptHistory, setTranscriptHistory] = useState<TranscriptTurn[]>([]);
  const [latestAiDialogue, setLatestAiDialogue] = useState<string>('');

  // Tokens / Credit System State
  const [tokenBalance, setTokenBalance] = useState<number>(() => getUserInterviewTokens());
  const [isStartingCall, setIsStartingCall] = useState<boolean>(false);
  const isStartingCallRef = useRef<boolean>(false);
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState<boolean>(false);
  const [selectedTopUpPackage, setSelectedTopUpPackage] = useState<string>('pkg_popular');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('QRIS');
  const [topUpModalTab, setTopUpModalTab] = useState<'buy' | 'history'>('buy');
  const [activeTopUpTx, setActiveTopUpTx] = useState<SyPayTransaction | null>(null);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [topUpErrorNotice, setTopUpErrorNotice] = useState<string | null>(null);
  const [topUpSuccessNotice, setTopUpSuccessNotice] = useState<string | null>(null);
  const [topUpHistory, setTopUpHistory] = useState<SyPayTransaction[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [copiedVaFeedback, setCopiedVaFeedback] = useState<boolean>(false);
  const celebratedRefIds = useRef<Set<string>>(new Set());
  const [micPermissionBlocked, setMicPermissionBlocked] = useState<boolean>(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState<boolean>(true);
  const [isTestingVoice, setIsTestingVoice] = useState<boolean>(false);

  // Evaluation Results
  const [aiEvaluation, setAiEvaluation] = useState<{
    totalAcceptanceProbability: number;
    relevanceScore: number;
    articulationScore: number;
    etiquetteScore: number;
    jobFitScore: number;
    summary: string;
    strengths: string[];
    weaknesses: string[];
    actionableFeedback: string;
    recommendationStatus?: HrdRecommendationStatus;
    fillerWordsCount?: number;
    fillerWordsDetected?: string[];
    answerHighlights?: AnswerHighlight[];
    isAiEvaluated: boolean;
  } | null>(null);
  const [isEvaluatingPostCall, setIsEvaluatingPostCall] = useState<boolean>(false);

  // Idle Navigation Tab: Setup vs History
  const [activeSetupTab, setActiveSetupTab] = useState<'setup' | 'history'>('setup');
  const [interviewSessions, setInterviewSessions] = useState<SavedInterviewSession[]>([]);
  const [reviewingSessionMeta, setReviewingSessionMeta] = useState<SavedInterviewSession | null>(null);

  // Helper: Retrieve all stored interview sessions across activeUser testHistory & local storage
  const getStoredInterviewSessions = (): SavedInterviewSession[] => {
    const sessions: SavedInterviewSession[] = [];
    const user = getActiveSession();
    if (user && Array.isArray(user.testHistory)) {
      user.testHistory
        .filter(rec => (rec.testType === 'interview' || rec.testName?.toLowerCase().includes('voice call') || rec.testName?.toLowerCase().includes('interview')) && rec.details)
        .forEach(rec => {
          sessions.push({
            id: rec.id,
            completedAt: rec.completedAt,
            targetRole: (rec.details?.targetRole || targetRole || 'operator') as TargetRole,
            recruiterPersona: rec.details?.recruiterPersona || rec.testName?.replace('AI Voice Call — ', '') || 'Bapak Hendra',
            score: rec.score,
            totalQuestions: rec.totalQuestions || 5,
            evaluation: rec.details?.evaluation,
            transcript: rec.details?.transcript || []
          });
        });
    }

    try {
      const raw = localStorage.getItem('siapkerja_interview_sessions');
      if (raw) {
        const localSessions: SavedInterviewSession[] = JSON.parse(raw);
        if (Array.isArray(localSessions)) {
          localSessions.forEach(ls => {
            if (!sessions.some(s => s.id === ls.id)) {
              sessions.push(ls);
            }
          });
        }
      }
    } catch (e) {}

    return sessions.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  };

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);
  const countdownIntervalRef = useRef<any>(null);
  const callTimerRef = useRef<any>(null);
  const recognitionActiveRef = useRef<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null); // For server TTS playback & interrupt
  const audioContextRef = useRef<AudioContext | null>(null); // Web Audio API for clean gain & compression
  const handleCommitRef = useRef<((textToSubmit?: string) => Promise<void>) | null>(null);
  const isSubmittingRef = useRef<boolean>(false);
  const isMicMutedRef = useRef<boolean>(isMicMuted);
  const isEvaluatingRef = useRef<boolean>(false);
  const speechSessionIdRef = useRef<number>(0);

  isMicMutedRef.current = isMicMuted;

  const clearSilenceTimers = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setAutoSubmitCountdown(null);
  };

  // Synchronize Token Balance with storage, server & redirect return
  useEffect(() => {
    const handleTokenUpdate = (e: any) => {
      setTokenBalance(e.detail ?? getUserInterviewTokens());
    };
    window.addEventListener('siapkerja_tokens_updated', handleTokenUpdate);

    if (activeUser?.id) {
      syncFetchInterviewTokens(activeUser.id).then((bal) => {
        setTokenBalance(bal);
      });
    }

    try {
      const pendingRef = sessionStorage.getItem('siapkerja_pending_topup_ref');
      if (pendingRef) {
        setIsTopUpModalOpen(true);
        setTopUpModalTab('buy');
        verifyTopUpStatus(pendingRef);
      }
    } catch (_) {}

    return () => {
      window.removeEventListener('siapkerja_tokens_updated', handleTokenUpdate);
    };
  }, []);

  // Auto-poll payment status every 4s while modal shows a PENDING invoice
  useEffect(() => {
    if (!isTopUpModalOpen || !activeTopUpTx || activeTopUpTx.status !== 'PENDING') {
      return;
    }

    const pollInterval = window.setInterval(() => {
      verifyTopUpStatus(activeTopUpTx.externalRef, true);
    }, 4000);

    return () => {
      window.clearInterval(pollInterval);
    };
  }, [isTopUpModalOpen, activeTopUpTx?.externalRef, activeTopUpTx?.status]);

  // Fetch user's Syahaja Pay transaction history when opening Riwayat tab
  useEffect(() => {
    if (!isTopUpModalOpen || topUpModalTab !== 'history' || !activeUser?.id) {
      return;
    }
    let cancelled = false;
    setIsLoadingHistory(true);
    fetchSyPayTopUpHistory(activeUser.id).then((list) => {
      if (!cancelled) {
        setTopUpHistory(list);
        setIsLoadingHistory(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isTopUpModalOpen, topUpModalTab, activeUser?.id]);

  // Synchronize Interview History on Mount & Updates
  useEffect(() => {
    setInterviewSessions(getStoredInterviewSessions());
    const handleHistorySync = () => {
      setInterviewSessions(getStoredInterviewSessions());
    };
    window.addEventListener('siapkerja_user_updated', handleHistorySync);
    return () => {
      window.removeEventListener('siapkerja_user_updated', handleHistorySync);
    };
  }, []);

  // Call duration stopwatch
  useEffect(() => {
    if (sessionState === 'interviewing') {
      setCallSeconds(0);
      callTimerRef.current = setInterval(() => {
        setCallSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    }
    return () => {
      if (callTimerRef.current) clearInterval(callTimerRef.current);
    };
  }, [sessionState]);

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Speech Recognition Initialization
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setSpeechRecognitionSupported(false);
        setIsKeyboardMode(true);
      } else {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'id-ID';

        recognition.onstart = () => {
          recognitionActiveRef.current = true;
          setIsRecording(true);
          setMicPermissionBlocked(false);
        };

        recognition.onresult = (event: any) => {
          // Robust Speech Recognition Assembler (Handles Android Chrome continuous duplication bug)
          const parts: string[] = [];
          
          for (let i = 0; i < event.results.length; ++i) {
            const item = event.results[i];
            if (!item || !item[0]) continue;
            const chunk = item[0].transcript ? item[0].transcript.trim() : '';
            if (!chunk) continue;

            if (parts.length > 0) {
              const prev = parts[parts.length - 1];
              const prevLower = prev.toLowerCase();
              const currLower = chunk.toLowerCase();

              if (currLower.startsWith(prevLower) || currLower.includes(prevLower)) {
                parts[parts.length - 1] = chunk;
                continue;
              }
              if (prevLower.includes(currLower) || prevLower.endsWith(currLower)) {
                continue;
              }
              const prevWords = prev.split(/\s+/);
              const currWords = chunk.split(/\s+/);
              let overlap = 0;
              for (let len = Math.min(prevWords.length, currWords.length); len > 0; len--) {
                const prevSlice = prevWords.slice(-len).join(' ').toLowerCase();
                const currSlice = currWords.slice(0, len).join(' ').toLowerCase();
                if (prevSlice === currSlice) {
                  overlap = len;
                  break;
                }
              }
              if (overlap > 0) {
                parts[parts.length - 1] = `${prev} ${currWords.slice(overlap).join(' ')}`;
                continue;
              }
            }
            parts.push(chunk);
          }

          let fullText = parts.join(' ').trim();
          fullText = fullText.replace(/\b(\w+(?:\s+\w+){0,3})\s+\1\b/gi, '$1').trim();

          if (fullText) {
            setUserInputText(fullText);

            clearSilenceTimers();
            const wordTotal = fullText.split(/\s+/).filter(Boolean).length;
            // Jawaban singkat (1-3 kata, mis. "Jelas Pak", "Kabar baik") pakai jeda 2.5s;
            // jawaban sedang/panjang pakai jeda 3.8s agar tidak mudah terpotong saat berpikir.
            const delayMs = wordTotal <= 3 ? 2500 : 3800;
            let remainingSec = Math.ceil(delayMs / 1000);
            setAutoSubmitCountdown(remainingSec);

            countdownIntervalRef.current = setInterval(() => {
              remainingSec -= 1;
              if (remainingSec > 0) {
                setAutoSubmitCountdown(remainingSec);
              } else {
                if (countdownIntervalRef.current) {
                  clearInterval(countdownIntervalRef.current);
                  countdownIntervalRef.current = null;
                }
                setAutoSubmitCountdown(null);
              }
            }, 1000);

            silenceTimerRef.current = setTimeout(() => {
              clearSilenceTimers();
              if (recognitionActiveRef.current && !isEvaluatingRef.current && !isSubmittingRef.current) {
                handleCommitRef.current?.(fullText);
              }
            }, delayMs);
          }
        };

        recognition.onerror = (err: any) => {
          console.log('Speech recognition notice:', err);
          recognitionActiveRef.current = false;
          setIsRecording(false);
          if (err?.error === 'not-allowed' || err?.error === 'service-not-allowed') {
            setMicPermissionBlocked(true);
            setIsKeyboardMode(true);
          }
        };

        recognition.onend = () => {
          recognitionActiveRef.current = false;
          setIsRecording(false);
        };

        recognitionRef.current = recognition;
      }
    }

    return () => {
      if (recognitionRef.current && recognitionActiveRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      clearSilenceTimers();
    };
  }, []);

  // ─── Interrupt AI speech (user taps avatar while AI is talking) ──────────
  const interruptAiSpeech = () => {
    speechSessionIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setIsAiSpeaking(false);
    setIsTestingVoice(false);
    startListeningToUser();
  };

  // ─── Web Speech API fallback TTS (last resort) ────────────────────────────
  const speakWithWebSpeech = (text: string, onDoneCallback?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsAiSpeaking(false);
      setIsTestingVoice(false);
      if (onDoneCallback) onDoneCallback();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    const isMale = persona.gender === 'male';
    utterance.pitch = isMale ? 0.85 : 1.04;
    utterance.rate = isMale ? 0.94 : 0.98;
    const voices = window.speechSynthesis.getVoices();
    const idVoices = voices.filter(v => v.lang.toLowerCase().startsWith('id'));
    const genderMatched = idVoices.find(v => {
      const n = v.name.toLowerCase();
      return isMale ? (n.includes('ardi') || n.includes('male') || n.includes('laki')) : (n.includes('gadis') || n.includes('female') || n.includes('wanita'));
    });
    const preferred = genderMatched || idVoices[0] || voices.find(v => v.lang.toLowerCase().includes('id'));
    if (preferred) utterance.voice = preferred;
    utterance.onstart = () => { setIsAiSpeaking(true); setConversationStatus('ai_talking'); };
    utterance.onend = () => {
      setIsAiSpeaking(false);
      setIsTestingVoice(false);
      if (onDoneCallback) onDoneCallback(); else startListeningToUser();
    };
    utterance.onerror = () => {
      setIsAiSpeaking(false);
      setIsTestingVoice(false);
      if (onDoneCallback) onDoneCallback(); else startListeningToUser();
    };
    window.speechSynthesis.speak(utterance);
  };

  // ─── Primary TTS: Server-side Neural Voice Indonesia Natural ────
  const speakText = async (text: string, onDoneCallback?: () => void) => {
    if (!text.trim()) {
      setIsTestingVoice(false);
      if (onDoneCallback) onDoneCallback();
      return;
    }

    const mySessionId = ++speechSessionIdRef.current;

    // Stop mic recognition immediately before playing so mobile devices switch away from in-call earpiece to loud loudspeaker
    stopListeningToUser();

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel();

    setIsAiSpeaking(true);
    setConversationStatus('ai_talking');

    try {
      const response = await fetch(`${API_BASE_URL}/interview/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: persona.ttsVoice || 'onyx',
          speed: persona.gender === 'male' ? 0.94 : 0.98
        }),
        signal: AbortSignal.timeout(15000)
      });

      if (mySessionId !== speechSessionIdRef.current) return;

      if (response.ok) {
        const blob = await response.blob();
        if (mySessionId !== speechSessionIdRef.current) return;

        if (blob.size > 0) {
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audio.volume = 1.0;
          audioRef.current = audio;

          // Clean loudness processing without distortion (DynamicsCompressor + gentle 1.15x gain)
          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
              if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
                audioContextRef.current = new AudioCtx();
              }
              const ctx = audioContextRef.current;
              if (ctx.state === 'suspended') {
                ctx.resume();
              }
              const source = ctx.createMediaElementSource(audio);
              const compressor = ctx.createDynamicsCompressor();
              const gainNode = ctx.createGain();
              gainNode.gain.value = 1.15;
              source.connect(compressor);
              compressor.connect(gainNode);
              gainNode.connect(ctx.destination);
            }
          } catch (audioCtxErr) {
            console.log('Audio boost note:', audioCtxErr);
          }

          audio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            audioRef.current = null;
            setIsAiSpeaking(false);
            setIsTestingVoice(false);
            if (mySessionId !== speechSessionIdRef.current) return;
            if (onDoneCallback) onDoneCallback(); else startListeningToUser();
          };

          audio.onerror = () => {
            URL.revokeObjectURL(audioUrl);
            audioRef.current = null;
            setIsAiSpeaking(false);
            if (mySessionId !== speechSessionIdRef.current) return;
            speakWithWebSpeech(text, onDoneCallback);
          };

          audio.play().catch(() => {
            setIsAiSpeaking(false);
            if (mySessionId !== speechSessionIdRef.current) return;
            speakWithWebSpeech(text, onDoneCallback);
          });
          return;
        }
      }

      console.warn('[TTS] Server TTS unavailable, using Web Speech fallback');
      setIsAiSpeaking(false);
      speakWithWebSpeech(text, onDoneCallback);

    } catch (err) {
      if (mySessionId !== speechSessionIdRef.current) return;
      console.warn('[TTS] Server TTS error:', err);
      setIsAiSpeaking(false);
      speakWithWebSpeech(text, onDoneCallback);
    }
  };

  // Start listening to user voice automatically
  const startListeningToUser = () => {
    if (isEvaluatingRef.current) return;
    if (isMicMutedRef.current) {
      setConversationStatus('user_listening');
      return;
    }
    if (!recognitionRef.current) {
      setConversationStatus('user_listening');
      return;
    }
    setConversationStatus('user_listening');
    setUserInputText('');
    try {
      if (!recognitionActiveRef.current) {
        recognitionRef.current.start();
      }
    } catch (e) {
      console.log('Mic start err:', e);
    }
  };

  // Stop listening
  const stopListeningToUser = () => {
    clearSilenceTimers();
    if (recognitionRef.current && recognitionActiveRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    recognitionActiveRef.current = false;
    setIsRecording(false);
  };

  // Start interview call session
  const handleStartCall = async () => {
    if (isStartingCallRef.current) return;
    if (tokenBalance <= 0) {
      sounds.playWrong();
      setIsTopUpModalOpen(true);
      return;
    }

    isStartingCallRef.current = true;
    setIsStartingCall(true);
    try {
      const deductRes = await syncDeductInterviewToken(activeUser?.id);
      if (!deductRes.success) {
        setTokenBalance(deductRes.tokens);
        sounds.playWrong();
        setIsTopUpModalOpen(true);
        return;
      }
      setTokenBalance(deductRes.tokens);

      sounds.playBeep();
      isEvaluatingRef.current = false;
      isSubmittingRef.current = false;
      setIsEvaluatingPostCall(false);
      const freshAgenda = getInterviewAgenda(targetRole, interviewMode);
      setSessionAgenda(freshAgenda);
      setActiveAiEngine(null);
      setSessionState('interviewing');
      setTurnCount(1);
      setTopicIndex(0);
      setProbingCount(0);
      setIsProbingTurn(false);
      setUserInputText('');
      setTranscriptHistory([]);
      setAiEvaluation(null);

      const initialGreeting = getPersonalizedGreeting(persona, activeUser?.name, interviewMode, interviewerStyle);
      setLatestAiDialogue(initialGreeting);

      const initialTurn: TranscriptTurn = {
        id: `turn-ai-0`,
        speaker: persona.name,
        role: 'assistant',
        text: initialGreeting,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      };
      setTranscriptHistory([initialTurn]);

      setTimeout(() => {
        speakText(initialGreeting);
      }, 500);
    } finally {
      isStartingCallRef.current = false;
      setIsStartingCall(false);
    }
  };

  // Candidate finished speaking turn -> submit to AI HRD
  const handleCommitCandidateAnswer = async (textToSubmit?: string) => {
    if (isSubmittingRef.current || isEvaluatingRef.current) return;
    const answer = (textToSubmit || userInputText).trim();
    if (!answer) return;

    isSubmittingRef.current = true;
    try {
      stopListeningToUser();
      setConversationStatus('evaluating');

      const currentTurn = turnCount;
      const activeAgenda = sessionAgenda.length > 0 ? sessionAgenda : getInterviewAgenda(targetRole, interviewMode);
      const isIceBreaking = topicIndex === 0;
      const targetTopicItem = activeAgenda[Math.min(topicIndex, activeAgenda.length - 1)] || activeAgenda[0];

      const candidateTurn: TranscriptTurn = {
        id: `turn-cand-${currentTurn}-${Date.now()}`,
        speaker: activeUser?.name || 'Kandidat (Anda)',
        role: 'user',
        text: answer,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      };

      const updatedTranscript = [...transcriptHistory, candidateTurn];
      setTranscriptHistory(updatedTranscript);
      setUserInputText('');

      if (currentTurn >= 20) {
        await handleEndCallAndEvaluate(updatedTranscript, false);
        return;
      }

      const historyForAi = updatedTranscript.map(t => ({
        role: (t.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
        content: t.text
      }));

      const followUp = await generateAdaptiveFollowUp(
        answer,
        targetRole,
        currentTurn,
        targetTopicItem,
        historyForAi,
        {
          name: activeUser?.name,
          school: activeUser?.school,
          major: activeUser?.major,
          targetCompany: activeUser?.targetCompany
        },
        activeAgenda.length,
        {
          interviewMode,
          interviewerStyle,
          topicIndex,
          totalTopics: activeAgenda.length,
          probingCountOnTopic: probingCount,
          isIceBreakingTurn: isIceBreaking,
          topicTheme: targetTopicItem.themeGoal,
          encourageFollowUp: Boolean(targetTopicItem.encourageFollowUp)
        }
      );
      const aiSpeech = followUp.fullSpokenDialogue;
      setActiveAiEngine({
        provider: followUp.isAiLiveGenerated ? (followUp.provider || 'live-ai') : 'heuristic',
        model: followUp.model
      });

      setLatestAiDialogue(aiSpeech);
      setTurnCount(prev => prev + 1);

      if (followUp.isProbing && !isIceBreaking && probingCount < 2) {
        setProbingCount(prev => prev + 1);
        setIsProbingTurn(true);
      } else {
        setTopicIndex(prev => prev + 1);
        setProbingCount(0);
        setIsProbingTurn(false);
      }

      const aiNextTurn: TranscriptTurn = {
        id: `turn-ai-${currentTurn}-${Date.now()}`,
        speaker: persona.name,
        role: 'assistant',
        text: aiSpeech,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      };
      const nextTranscript = [...updatedTranscript, aiNextTurn];
      setTranscriptHistory(nextTranscript);

      setTimeout(() => {
        if (followUp.shouldWrapUp) {
          speakText(aiSpeech, () => {
            handleEndCallAndEvaluate(nextTranscript, true);
          });
        } else {
          speakText(aiSpeech);
        }
      }, 250);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  handleCommitRef.current = handleCommitCandidateAnswer;

  // Gracefully end call and compute AI Evaluation in parallel with closing speech
  const handleEndCallAndEvaluate = async (
    transcriptToEvaluate?: TranscriptTurn[],
    skipClosingSpeech: boolean = false
  ) => {
    if (isEvaluatingRef.current) return;
    isEvaluatingRef.current = true;
    stopListeningToUser();
    speechSessionIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setIsAiSpeaking(false);
    setIsEvaluatingPostCall(true);
    setConversationStatus('evaluating');

    const currentTranscript = transcriptToEvaluate || transcriptHistory;
    const answeredUserTurns = currentTranscript.filter(t => t.role === 'user').length;
    const realisticClosing = getRealisticClosing(persona, activeUser?.name, answeredUserTurns);

    const evalPromise = evaluateInterviewSessionWithAi(
      activeUser?.name || 'Kandidat',
      targetRole,
      persona.name,
      currentTranscript.map(t => ({ speaker: t.speaker, text: t.text, role: t.role })),
      { interviewMode, interviewerStyle }
    );

    const closingPromise = skipClosingSpeech
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          const safetyTimer = setTimeout(() => resolve(), 12000);
          speakText(realisticClosing, () => {
            clearTimeout(safetyTimer);
            resolve();
          });
        });

    const [evalResult] = await Promise.all([evalPromise, closingPromise]);

    isEvaluatingRef.current = false;
    setAiEvaluation(evalResult);
    setIsEvaluatingPostCall(false);
    setReviewingSessionMeta(null);
    setSessionState('evaluated');
    setConversationStatus('idle');

    if (evalResult.totalAcceptanceProbability >= 70) {
      sounds.playCelebration();
      confetti({ particleCount: 100, spread: 80 });
    } else {
      sounds.playClick();
    }

    const newSession: SavedInterviewSession = {
      id: 'iv_' + Date.now(),
      completedAt: new Date().toISOString(),
      targetRole,
      recruiterPersona: persona.name,
      score: evalResult.totalAcceptanceProbability,
      totalQuestions: currentTranscript.filter(t => t.role === 'user').length,
      evaluation: evalResult,
      transcript: currentTranscript
    };

    try {
      const raw = localStorage.getItem('siapkerja_interview_sessions');
      const existing: SavedInterviewSession[] = raw ? JSON.parse(raw) : [];
      const updated = [newSession, ...existing.filter(s => s.id !== newSession.id)];
      localStorage.setItem('siapkerja_interview_sessions', JSON.stringify(updated.slice(0, 50)));
      setInterviewSessions(getStoredInterviewSessions());
    } catch (e) {
      console.error('Failed to save session locally', e);
    }

    if (activeUser) {
      recordUserTestResult({
        testType: 'interview',
        testName: `AI Voice Call — ${persona.name}`,
        score: evalResult.totalAcceptanceProbability,
        totalQuestions: currentTranscript.filter(t => t.role === 'user').length,
        correctAnswers: evalResult.totalAcceptanceProbability >= 70 ? 1 : 0,
        details: {
          targetRole,
          recruiterPersona: persona.name,
          evaluation: evalResult,
          transcript: currentTranscript
        }
      });
    }
  };

  // Open historical session review
  const handleOpenHistorySession = (session: SavedInterviewSession) => {
    sounds.playClick();
    setReviewingSessionMeta(session);
    setAiEvaluation(session.evaluation);
    setTranscriptHistory(session.transcript || []);
    setSessionState('evaluated');
  };

  // Delete historical session
  const handleDeleteHistorySession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const raw = localStorage.getItem('siapkerja_interview_sessions');
      if (raw) {
        const existing: SavedInterviewSession[] = JSON.parse(raw);
        const updated = existing.filter(s => s.id !== sessionId);
        localStorage.setItem('siapkerja_interview_sessions', JSON.stringify(updated));
      }
    } catch (err) {}
    setInterviewSessions(prev => prev.filter(s => s.id !== sessionId));
  };

  // Top Up Tokens Handler (Admin Instant Test Shortcut)
  const handleTopUpTokens = async (amount: number, packageName: string) => {
    sounds.playCorrect();
    const newBal = await syncTopUpInterviewTokens(amount, activeUser?.id);
    setTokenBalance(newBal);
    setTopUpErrorNotice(null);
    setTopUpSuccessNotice(`Berhasil menambah ${amount} Kredit Interview (${packageName}). Saldo Anda sekarang: ${newBal} Sesi.`);
    confetti({ particleCount: 50, spread: 60 });
    setTimeout(() => {
      setTopUpSuccessNotice(null);
      setIsTopUpModalOpen(false);
    }, 1800);
  };

  // Verify Syahaja Pay Invoice Status
  const verifyTopUpStatus = async (externalRef: string, silent = false) => {
    if (!externalRef) return;
    if (!silent) setIsCheckingStatus(true);
    setTopUpErrorNotice(null);

    try {
      const res = await checkSyPayTopUpStatus(externalRef, activeUser?.id);
      if (res.success && res.transaction) {
        setActiveTopUpTx(res.transaction);
        if (typeof res.interviewTokens === 'number') {
          setTokenBalance(res.interviewTokens);
        }

        const isNowPaid = res.status === 'PAID' || res.tokensCredited;
        if (isNowPaid) {
          try { sessionStorage.removeItem('siapkerja_pending_topup_ref'); } catch (_) {}
          if (!celebratedRefIds.current.has(externalRef)) {
            celebratedRefIds.current.add(externalRef);
            sounds.playCorrect();
            confetti({ particleCount: 65, spread: 70 });
          }
          setTopUpSuccessNotice(
            `Pembayaran Lunas! +${res.transaction.tokensAmount} Kredit AI Interview (${res.transaction.packageName}) telah ditambahkan ke akun Anda.`
          );
          if (activeUser?.id) {
            fetchSyPayTopUpHistory(activeUser.id).then(setTopUpHistory);
          }
        } else if (res.status === 'EXPIRED' || res.status === 'FAILED') {
          try { sessionStorage.removeItem('siapkerja_pending_topup_ref'); } catch (_) {}
          setTopUpErrorNotice(`Tagihan ${res.transaction.invoiceId || externalRef} telah ${res.status === 'EXPIRED' ? 'kedaluwarsa' : 'gagal'}. Silakan buat tagihan baru.`);
        }
      } else if (!silent && res.message) {
        setTopUpErrorNotice(res.message);
      }
    } finally {
      if (!silent) setIsCheckingStatus(false);
    }
  };

  // Create Syahaja Pay Top-Up Invoice Handler
  const handleCreateSyPayInvoice = async () => {
    if (!activeUser?.id) {
      setTopUpErrorNotice('Sesi pengguna tidak ditemukan. Silakan login ulang.');
      return;
    }

    sounds.playClick();
    setIsCreatingInvoice(true);
    setTopUpErrorNotice(null);
    setTopUpSuccessNotice(null);

    const res = await createSyPayTopUpInvoice({
      userId: activeUser.id,
      packageId: selectedTopUpPackage,
      paymentMethod: selectedPaymentMethod
    });

    setIsCreatingInvoice(false);

    if (!res.success || !res.transaction) {
      sounds.playWrong();
      setTopUpErrorNotice(res.message || 'Gagal membuat tagihan Syahaja Pay.');
      return;
    }

    const tx = res.transaction;
    setActiveTopUpTx(tx);
    try {
      sessionStorage.setItem('siapkerja_pending_topup_ref', tx.externalRef);
    } catch (_) {}

    if (tx.paymentUrl) {
      try {
        window.open(tx.paymentUrl, '_blank', 'noopener,noreferrer');
      } catch (_) {}
    }
  };

  const handleCopyVaNumber = async (va: string) => {
    try {
      await navigator.clipboard.writeText(va);
      sounds.playClick();
      setCopiedVaFeedback(true);
      setTimeout(() => setCopiedVaFeedback(false), 1800);
    } catch (_) {}
  };

  const formatIdr = (num: number) => `Rp ${Number(num || 0).toLocaleString('id-ID')}`;

  return (
    <div className={`w-full mx-auto space-y-3 select-none transition-colors ${
      interviewPageMode === 'hub' && sessionState === 'idle' ? 'max-w-6xl' : 'max-w-4xl'
    } ${isDark ? 'text-white' : 'text-slate-900'}`}>

      {sessionState === 'idle' && interviewPageMode === 'hub' ? (
        <InterviewTrainingHub
          activeUser={activeUser}
          targetRole={targetRole}
          isAdmin={Boolean(isAdmin)}
          tokenBalance={tokenBalance}
          sessions={interviewSessions}
          onStartSimulation={() => {
            setInterviewPageMode('simulator');
            setActiveSetupTab('setup');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenTopUp={() => setIsTopUpModalOpen(true)}
          onOpenHistory={() => {
            setInterviewPageMode('simulator');
            setActiveSetupTab('history');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onReviewSession={(s) => {
            const matched = interviewSessions.find((item) => item.id === s.id);
            if (matched) {
              setInterviewPageMode('simulator');
              handleOpenHistorySession(matched);
            }
          }}
          onOpenTests={onOpenTests}
        />
      ) : (
        <>
          {sessionState === 'idle' && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setInterviewPageMode('hub');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Modul Pelatihan Interview</span>
              </button>
            </div>
          )}

          {/* Top Banner & Token Balance Bar */}
      <div className={`border rounded-3xl p-4 sm:p-5 shadow-xs relative overflow-hidden transition-colors ${
        isDark 
          ? 'bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 border-purple-900/60' 
          : 'bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white border-purple-800'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow-xs">
                Fitur Unggulan Premium
              </span>
              {isAdmin && (
                <span className="bg-purple-600 text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Mode Admin
                </span>
              )}
              <span className="text-xs font-semibold text-purple-200 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Live Voice Call AI HRD (Mode ChatGPT Voice)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Simulasi Panggilan Wawancara HRD Industri
            </h1>
            <p className="text-xs text-purple-200 mt-1 max-w-xl leading-relaxed">
              Panggilan suara langsung dua arah bebas jeda dengan Avatar HRD pabrik untuk menguji kesiapan mental & teknis kerja Anda.
            </p>
          </div>

          {/* Token Balance Pill & Top Up Trigger */}
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <div className="bg-black/40 backdrop-blur-md border border-white/20 rounded-2xl px-3.5 py-2 text-left">
              <span className="text-[10px] uppercase font-bold text-purple-300 block">Saldo Kredit AI:</span>
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="text-sm font-black text-amber-300">{tokenBalance} Sesi</span>
              </div>
            </div>

            <button
              onClick={() => {
                sounds.playClick();
                setIsTopUpModalOpen(true);
              }}
              className="px-3.5 py-2.5 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-extrabold text-xs rounded-2xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all transform active:scale-95"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Top Up</span>
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 1. IDLE / PRE-INTERVIEW SETUP STATE                                */}
      {/* =================================================================== */}
      {sessionState === 'idle' && (
        <div className={`border rounded-3xl p-5 sm:p-7 shadow-xs space-y-6 transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          
          {/* Segmented Tab: Mulai Panggilan Baru vs Riwayat Sesi */}
          <div className={`p-1.5 rounded-2xl flex items-center gap-1.5 border ${
            isDark ? 'bg-slate-800/80 border-slate-700/60' : 'bg-slate-100 border-slate-200'
          }`}>
            <button
              onClick={() => {
                sounds.playClick();
                setActiveSetupTab('setup');
              }}
              className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all ${
                activeSetupTab === 'setup'
                  ? 'bg-purple-600 text-white shadow-md'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PhoneCall className="w-4 h-4" />
              <span>Mulai Panggilan Baru</span>
            </button>
            <button
              onClick={() => {
                sounds.playClick();
                setActiveSetupTab('history');
              }}
              className={`flex-1 py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2 transition-all ${
                activeSetupTab === 'history'
                  ? 'bg-purple-600 text-white shadow-md'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Riwayat Sesi ({interviewSessions.length})</span>
            </button>
          </div>

          {/* TAB 1: SETUP INTERVIEW */}
          {activeSetupTab === 'setup' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Target Role Selector */}
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-slate-400 block mb-3">
                  Pilih Target Posisi Wawancara:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'operator', title: 'Operator Produksi', subtitle: 'Line Perakitan & Mesin', icon: '⚙️' },
                    { id: 'qc', title: 'Quality Control (QC)', subtitle: 'Inspeksi Mutu & Presisi', icon: '🔍' },
                    { id: 'maintenance', title: 'Maintenance & Teknisi', subtitle: 'Perawatan Mesin & K3', icon: '🔧' },
                    { id: 'logistics', title: 'Warehouse / Logistik', subtitle: 'Gudang, FIFO & Stok', icon: '📦' }
                  ].map(r => (
                    <button
                      key={r.id}
                      onClick={() => {
                        sounds.playClick();
                        setTargetRole(r.id as TargetRole);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        targetRole === r.id
                          ? 'bg-purple-500/10 border-purple-500 ring-2 ring-purple-500/20 dark:bg-purple-950/40'
                          : isDark
                            ? 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-2xl mb-1.5">{r.icon}</div>
                      <h4 className="font-black text-xs text-slate-800 dark:text-slate-100">{r.title}</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">{r.subtitle}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Interview Mode & Interviewer Style Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-slate-400 block mb-2.5">
                    Jenis Tahap Wawancara:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'full', title: 'Panel Lengkap', sub: 'HRD + User (10 Topik)' },
                      { id: 'hrd', title: 'HRD Umum', sub: 'Karakter & MCU (8 Topik)' },
                      { id: 'user', title: 'User Teknis', sub: 'Alat, K3 & 5S (9 Topik)' }
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setInterviewMode(m.id as InterviewMode);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          interviewMode === m.id
                            ? 'bg-purple-500/10 border-purple-500 ring-2 ring-purple-500/20 dark:bg-purple-950/40'
                            : isDark
                              ? 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800'
                              : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="font-black text-[11px] text-slate-800 dark:text-slate-100">{m.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">{m.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-slate-400 block mb-2.5">
                    Gaya Pewawancara:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'professional', title: 'Standar Lapangan', sub: 'Objektif, hangat & teliti' },
                      { id: 'strict', title: 'Tegas / Stress Test', sub: 'Kritis menguji mental' }
                    ].map(st => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setInterviewerStyle(st.id as InterviewerStyle);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          interviewerStyle === st.id
                            ? 'bg-purple-500/10 border-purple-500 ring-2 ring-purple-500/20 dark:bg-purple-950/40'
                            : isDark
                              ? 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800'
                              : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="font-black text-[11px] text-slate-800 dark:text-slate-100">{st.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">{st.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Selected Recruiter Card Preview */}
              <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${
                isDark ? 'bg-slate-800/60 border-slate-700/60' : 'bg-purple-50/70 border-purple-200'
              }`}>
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative">
                    <img
                      src={persona.avatarUrl}
                      alt={persona.name}
                      className="w-20 h-20 rounded-full object-cover border-3 border-purple-500 shadow-md"
                    />
                    <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center">
                      <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                    </span>
                  </div>

                  <div className="text-center sm:text-left space-y-1">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                      <h3 className="text-base font-black text-slate-900 dark:text-white">{persona.name}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300">
                        AI Recruiter
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-purple-600 dark:text-purple-300">{persona.roleTitle}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{persona.companyContext}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setIsTestingVoice(true);
                    speakText(
                      `Halo, saya ${persona.name}. Mari kita mulai simulasi wawancara kerja dengan santai dan percaya diri.`,
                      () => { setIsTestingVoice(false); }
                    );
                  }}
                  disabled={isTestingVoice || isAiSpeaking}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                    isTestingVoice
                      ? 'bg-purple-600 text-white border-purple-500 animate-pulse'
                      : isDark
                        ? 'bg-slate-900/80 border-slate-700 text-purple-300 hover:bg-slate-900'
                        : 'bg-white border-purple-200 text-purple-700 hover:bg-purple-100'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{isTestingVoice ? 'Memutar Suara...' : 'Tes Suara HRD'}</span>
                </button>
              </div>

              {/* Quick Guidance Box */}
              <div className={`border rounded-2xl p-3.5 text-xs space-y-1.5 ${
                isDark ? 'bg-slate-800/40 border-slate-700/50 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <strong className="block font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Panduan Panggilan Suara (Hands-Free):</span>
                </strong>
                <div>1. AI HRD akan langsung menyapa Anda lewat audio suara saat panggilan tersambung.</div>
                <div>2. Bicaralah secara alami melalui mikrofon HP/laptop Anda. Sistem otomatis mendeteksi ketika Anda selesai berbicara.</div>
                <div>3. Percakapan mengalir santai layaknya panggilan telepon asli. Klik tombol merah di akhir untuk menerima laporan evaluasi.</div>
              </div>

              {/* Start Call CTA Button */}
              <button
                type="button"
                disabled={isStartingCall}
                onClick={handleStartCall}
                className="w-full py-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-black text-sm rounded-2xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2.5 transition-all transform active:scale-98"
              >
                {isStartingCall ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Memverifikasi Kredit &amp; Menyambungkan...</span>
                  </>
                ) : (
                  <>
                    <PhoneCall className="w-5 h-5 fill-current animate-bounce" />
                    <span>Mulai Panggilan Voice Call dengan {persona.name} (1 Kredit)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* TAB 2: RIWAYAT SESI INTERVIEW */}
          {activeSetupTab === 'history' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {interviewSessions.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-purple-500/10 text-purple-500 flex items-center justify-center mx-auto">
                    <History className="w-8 h-8 opacity-70" />
                  </div>
                  <div className="space-y-1 max-w-sm mx-auto">
                    <h3 className="font-black text-sm text-slate-800 dark:text-slate-100">
                      Belum Ada Riwayat Interview
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Selesaikan simulasi wawancara suara pertamamu untuk melihat analisis skor, masukan evaluasi HRD, dan rekaman transkrip lengkap di sini!
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setActiveSetupTab('setup');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition-all"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Mulai Panggilan Interview Pertama</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                    <span>Total <strong>{interviewSessions.length}</strong> sesi latihan wawancara tersimpan:</span>
                    <span className="text-[11px]">Klik kartu untuk meninjau skor & transkrip</span>
                  </div>

                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    {interviewSessions.map((session) => {
                      const sessionRolePersona = recruiterPersonas[session.targetRole] || recruiterPersonas.operator;
                      const dateObj = new Date(session.completedAt);
                      const formattedDate = isNaN(dateObj.getTime())
                        ? session.completedAt
                        : dateObj.toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          });

                      const isPassed = session.score >= 70;

                      return (
                        <div
                          key={session.id}
                          onClick={() => handleOpenHistorySession(session)}
                          className={`border rounded-2xl p-4 transition-all cursor-pointer hover:shadow-md ${
                            isDark
                              ? 'bg-slate-800/60 border-slate-700/70 hover:border-purple-500/60 hover:bg-slate-800'
                              : 'bg-slate-50/80 border-slate-200 hover:border-purple-400 hover:bg-white'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={sessionRolePersona.avatarUrl}
                                alt={session.recruiterPersona}
                                className="w-12 h-12 rounded-full object-cover border-2 border-purple-500/60 shrink-0"
                              />
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="font-black text-sm text-slate-800 dark:text-slate-100">
                                    {session.recruiterPersona}
                                  </h4>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                                    {sessionRolePersona.roleTitle}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                                  <span className="flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {formattedDate}
                                  </span>
                                  <span>•</span>
                                  <span>{session.totalQuestions || session.transcript?.filter(t => t.role === 'user').length || 5} Pertanyaan</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                              <div className="text-right">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black border ${
                                  isPassed
                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                }`}>
                                  <Award className="w-3.5 h-3.5" />
                                  <span>Skor: {session.score}%</span>
                                </span>
                                <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                                  {isPassed ? '✅ Probabilitas Lolos Tinggi' : '⚠️ Perlu Penguatan Jawaban'}
                                </span>
                              </div>

                              <button
                                onClick={(e) => handleDeleteHistorySession(session.id, e)}
                                title="Hapus riwayat sesi ini"
                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Evaluation Summary snippet */}
                          {session.evaluation?.summary && (
                            <div className={`mt-3 pt-3 border-t text-xs line-clamp-2 leading-relaxed ${
                              isDark ? 'border-slate-700/50 text-slate-300' : 'border-slate-200 text-slate-600'
                            }`}>
                              "{session.evaluation.summary}"
                            </div>
                          )}

                          {/* 4 pillar scores preview if present */}
                          {session.evaluation?.relevanceScore && (
                            <div className="grid grid-cols-4 gap-1.5 mt-3 pt-2 text-[10px] text-center border-t border-dashed border-slate-200 dark:border-slate-700/50">
                              <div>
                                <span className="text-slate-400 block">STAR</span>
                                <strong className="text-purple-600 dark:text-purple-400">{session.evaluation.relevanceScore}%</strong>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Artikulasi</span>
                                <strong className="text-purple-600 dark:text-purple-400">{session.evaluation.articulationScore}%</strong>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Etika</span>
                                <strong className="text-purple-600 dark:text-purple-400">{session.evaluation.etiquetteScore}%</strong>
                              </div>
                              <div>
                                <span className="text-slate-400 block">Role Fit</span>
                                <strong className="text-purple-600 dark:text-purple-400">{session.evaluation.jobFitScore}%</strong>
                              </div>
                            </div>
                          )}

                          <div className="mt-3 flex items-center justify-end text-xs font-bold text-purple-600 dark:text-purple-400 gap-1">
                            <span>Buka Detail Evaluasi & Transkrip</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      )}

      {/* =================================================================== */}
      {/* 2. LIVE CHATGPT-STYLE VOICE CALL INTERFACE (FULL IMMERSIVE ROOM)    */}
      {/* =================================================================== */}
      {sessionState === 'interviewing' && (
        <div className="space-y-3 animate-in fade-in duration-300">
          
          {/* Live Top Call Status Bar */}
          <div className={`border rounded-2xl p-3 sm:p-4 shadow-xs flex items-center justify-between transition-colors ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
              </span>
              <div>
                <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 flex-wrap">
                  <span>Panggilan Suara Langsung • {formatTime(callSeconds)}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-500/20">
                    Giliran #{turnCount}
                  </span>
                  {activeAiEngine && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                        activeAiEngine.provider !== 'heuristic'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {activeAiEngine.provider !== 'heuristic'
                        ? `Live AI${activeAiEngine.model ? ` • ${activeAiEngine.model}` : ''}`
                        : 'Mode Lokal'}
                    </span>
                  )}
                </span>
                <span className="text-[10px] text-slate-400 block font-medium">
                  {persona.name} — {persona.roleTitle}
                </span>
              </div>
            </div>

            {/* Quick Toggle Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsSubtitlesVisible(!isSubtitlesVisible)}
                className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all ${
                  isSubtitlesVisible
                    ? 'bg-purple-500/20 text-purple-400 border-purple-500/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
                title="Tampilkan/Sembunyikan Teks Subtitle"
              >
                <Subtitles className="w-4 h-4" />
                <span className="hidden sm:inline">{isSubtitlesVisible ? 'Teks ON' : 'Teks OFF'}</span>
              </button>

              <button
                onClick={() => speakText(latestAiDialogue)}
                disabled={isAiSpeaking}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Ulangi Suara HRD"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main ChatGPT-style Immersive Stage with HRD Animated Avatar */}
          <div className="bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-indigo-900/60 relative overflow-hidden flex flex-col items-center justify-between min-h-[440px] sm:min-h-[500px]">
            
            {/* Ambient Aura Background */}
            <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-all duration-700 ${
              isAiSpeaking 
                ? 'bg-purple-600/30 scale-125' 
                : conversationStatus === 'user_listening' 
                  ? 'bg-emerald-500/25 scale-110' 
                  : 'bg-indigo-600/15'
            }`} />

            {/* Recruiter Identity & Stage Indicator */}
            <div className="text-center relative z-10 space-y-1">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                {persona.name}
              </h2>
              <p className="text-xs text-purple-300 font-medium">{persona.roleTitle}</p>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] text-purple-200 font-medium mt-1">
                <span>
                  {topicIndex === 0
                    ? 'Pembukaan & Cek Suara'
                    : isProbingTurn
                      ? `Tektokan / Pendalaman • Topik ${Math.min(topicIndex, Math.max(1, sessionAgenda.length))}/${Math.max(1, sessionAgenda.length)}`
                      : `Topik ${Math.min(topicIndex, Math.max(1, sessionAgenda.length))}/${Math.max(1, sessionAgenda.length)} • ${
                          interviewMode === 'hrd' ? 'HRD Umum' : interviewMode === 'user' ? 'User Teknis' : 'Panel HRD + User'
                        }`}
                </span>
              </div>
            </div>

            {/* Center Animated HRD Avatar with Acoustic Pulsing Ripples */}
            <div className="relative my-6 z-10 flex items-center justify-center">
              
              {/* Concentric Audio Ripples when AI is Speaking */}
              {isAiSpeaking && (
                <>
                  <div className="absolute -inset-12 rounded-full bg-purple-500/10 animate-ping opacity-50" />
                  <div className="absolute -inset-7 rounded-full bg-indigo-500/20 animate-pulse" />
                  <div className="absolute -inset-3 rounded-full bg-purple-400/25 animate-pulse" />
                </>
              )}

              {/* Concentric Audio Ripples when Candidate is Speaking */}
              {isRecording && !isAiSpeaking && (
                <>
                  <div className="absolute -inset-9 rounded-full bg-emerald-400/15 animate-ping opacity-60" />
                  <div className="absolute -inset-5 rounded-full bg-teal-500/25 animate-pulse" />
                </>
              )}

              {/* Avatar Image Frame — Tappable to Interrupt AI Speech */}
              <div
                onClick={isAiSpeaking ? interruptAiSpeech : undefined}
                className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full overflow-hidden border-4 shadow-2xl transition-all duration-500 ${
                  isAiSpeaking
                    ? 'border-purple-400 ring-8 ring-purple-500/30 scale-105 cursor-pointer hover:scale-110 hover:ring-purple-400/60'
                    : isRecording
                      ? 'border-emerald-400 ring-8 ring-emerald-500/30 scale-105'
                      : 'border-slate-700'
                }`}
                title={isAiSpeaking ? `Tap untuk interupsi ${persona.name}` : undefined}
              >
                <img
                  src={persona.avatarUrl}
                  alt={persona.name}
                  className="w-full h-full object-cover"
                />
                {/* Interrupt overlay hint */}
                {isAiSpeaking && (
                  <div className="absolute inset-0 bg-purple-900/30 flex items-end justify-center pb-2 opacity-0 hover:opacity-100 transition-opacity duration-200">
                    <span className="text-[9px] text-white font-bold bg-purple-600/80 px-2 py-0.5 rounded-full">TAP = INTERUPSI</span>
                  </div>
                )}
              </div>

            </div>

            {/* Live Interactive Status Pill */}
            <div className="relative z-10 min-h-[2rem] flex items-center justify-center">
              {isAiSpeaking && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold">
                  {/* Animated speaking bars */}
                  <div className="flex items-end gap-0.5 h-4">
                    {[1, 2, 3, 2, 1].map((h, i) => (
                      <div
                        key={i}
                        className="w-0.5 bg-purple-400 rounded-full animate-pulse"
                        style={{ height: `${h * 4}px`, animationDelay: `${i * 0.1}s` }}
                      />
                    ))}
                  </div>
                  <span>{persona.name} sedang berbicara...</span>
                  <span className="text-[9px] opacity-60 ml-1">• Tap avatar untuk interupsi</span>
                </div>
              )}

              {conversationStatus === 'user_listening' && !isAiSpeaking && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-pulse">
                  <Radio className="w-4 h-4 text-emerald-400 animate-ping" />
                  <span>Mendengarkan Anda... Silakan berbicara</span>
                </div>
              )}

              {conversationStatus === 'evaluating' && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                  {/* Thinking dots animation */}
                  <div className="flex items-center gap-0.5">
                    {[0, 0.2, 0.4].map((delay, i) => (
                      <div
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce"
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                  <span>{persona.name} sedang memikirkan respons...</span>
                </div>
              )}
            </div>

            {/* Live Floating Dialogue Bubble / Subtitles */}
            {isSubtitlesVisible && (
              <div className="w-full max-w-xl bg-black/60 backdrop-blur-md border border-white/10 rounded-2xl p-4 my-4 relative z-10 text-center space-y-1.5 animate-in fade-in">
                <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 block">
                  {isAiSpeaking ? `${persona.name}:` : conversationStatus === 'evaluating' ? 'Memproses...' : 'Suara Anda:'}
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-100 leading-relaxed italic min-h-[2.5rem] flex items-center justify-center">
                  {isAiSpeaking 
                    ? `"${latestAiDialogue}"` 
                    : conversationStatus === 'evaluating'
                      ? '...'
                      : userInputText.trim() 
                        ? `"${userInputText}"` 
                        : 'Bicaralah langsung ke mikrofon, suara Anda akan tertangkap otomatis...'}
                </p>
              </div>
            )}

            {/* Keyboard Input Drawer (Optional for typing if in noisy room) */}
            {isKeyboardMode && (
              <div className="w-full max-w-xl bg-slate-900/90 border border-slate-700 rounded-2xl p-3 my-2 relative z-10 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold">
                  <span>Ketik Jawaban Manual:</span>
                  <button onClick={() => setIsKeyboardMode(false)} className="text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={userInputText}
                    onChange={(e) => {
                      clearSilenceTimers();
                      setUserInputText(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && userInputText.trim()) {
                        handleCommitCandidateAnswer();
                      }
                    }}
                    placeholder="Ketik jawaban Anda lalu tekan Kirim..."
                    className="flex-1 text-xs px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 outline-none focus:border-purple-500"
                  />
                  <button
                    onClick={() => handleCommitCandidateAnswer()}
                    disabled={!userInputText.trim()}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim</span>
                  </button>
                </div>
              </div>
            )}

            {/* Friendly guidance / mic / browser fallback notices */}
            {micPermissionBlocked && (
              <div className="w-full max-w-xl bg-rose-500/15 border border-rose-500/40 rounded-2xl p-3 my-2 relative z-10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-rose-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Izin mikrofon diblokir browser. Izinkan mikrofon atau gunakan Mode Ketik untuk menjawab.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsKeyboardMode(true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-500 text-white font-bold text-[11px] shrink-0"
                >
                  Gunakan Mode Ketik
                </button>
              </div>
            )}

            {!speechRecognitionSupported && !micPermissionBlocked && (
              <div className="w-full max-w-xl bg-amber-500/15 border border-amber-500/40 rounded-2xl p-2.5 my-2 relative z-10 flex items-center gap-2 text-xs text-amber-200">
                <Keyboard className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Browser ini belum mendukung pengenalan suara otomatis. Silakan ketik jawaban Anda di kolom bawah.</span>
              </div>
            )}

            {isEvaluatingPostCall && (
              <div className="w-full max-w-xl bg-purple-500/20 border border-purple-400/40 rounded-2xl p-3 my-2 relative z-10 flex items-center justify-center gap-2 text-xs font-bold text-purple-100 animate-pulse">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>HRD sedang menyusun laporan evaluasi &amp; skor kelulusan Anda...</span>
              </div>
            )}

            {/* Auto-submit countdown indicator with Hold button */}
            {autoSubmitCountdown !== null && conversationStatus === 'user_listening' && !isAiSpeaking && (
              <div className="w-full max-w-xl bg-emerald-500/15 border border-emerald-400/40 rounded-2xl px-3.5 py-2 my-1 relative z-10 flex items-center justify-between gap-2 text-xs text-emerald-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                  <span>Mengirim jawaban otomatis dalam <strong>{autoSubmitCountdown}</strong> detik...</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearSilenceTimers();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/40 text-emerald-100 font-bold text-[11px] shrink-0"
                >
                  Tahan / Masih Bicara
                </button>
              </div>
            )}

            {/* Friendly guidance hint */}
            <div className="w-full max-w-md text-center pt-2 relative z-10">
              <p className="text-[11px] text-slate-400 font-medium">
                💡 Bicaralah dengan santai. Klik <span className="text-emerald-400 font-bold">✓ Selesai Bicara</span> jika sudah tuntas, atau tombol merah <span className="text-red-400 font-bold">📞</span> untuk akhiri sesi & lihat skor kapan saja.
              </p>
            </div>

            {/* Bottom In-Call Control Bar */}
            <div className="w-full max-w-md pt-3 flex items-center justify-around relative z-10 border-t border-white/10 mt-1">
              
              {/* Mic Mute / Unmute */}
              <button
                onClick={() => {
                  sounds.playClick();
                  if (isMicMuted) {
                    setIsMicMuted(false);
                    startListeningToUser();
                  } else {
                    setIsMicMuted(true);
                    stopListeningToUser();
                  }
                }}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                  isMicMuted
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                }`}
                title={isMicMuted ? 'Nyalakan Mikrofon' : 'Mute Mikrofon'}
              >
                {isMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {/* Selesai Bicara (Manual Commit Button) */}
              {conversationStatus === 'user_listening' && (
                <button
                  onClick={() => handleCommitCandidateAnswer()}
                  disabled={!userInputText.trim()}
                  className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs rounded-full shadow-lg shadow-emerald-500/30 flex items-center gap-1.5 transition-all transform active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Selesai Bicara</span>
                </button>
              )}

              {/* Keyboard Mode Button */}
              <button
                onClick={() => {
                  sounds.playClick();
                  setIsKeyboardMode(!isKeyboardMode);
                }}
                className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 flex items-center justify-center transition-all"
                title="Ketik Jawaban Manual"
              >
                <Keyboard className="w-5 h-5" />
              </button>

              {/* Red End Call Button */}
              <button
                onClick={() => handleEndCallAndEvaluate()}
                disabled={isEvaluatingPostCall}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 text-white shadow-xl shadow-red-600/40 flex items-center justify-center transition-all transform active:scale-95"
                title="Akhiri Panggilan & Dapatkan Skor Evaluasi"
              >
                <PhoneOff className="w-6 h-6" />
              </button>

            </div>

          </div>

        </div>
      )}

      {/* =================================================================== */}
      {/* 3. POST-CALL EVALUATION & SCORECARD REPORT                         */}
      {/* =================================================================== */}
      {sessionState === 'evaluated' && aiEvaluation && (
        <div className="space-y-4 animate-in fade-in duration-300">
          
          {/* Historical Review Mode Banner */}
          {reviewingSessionMeta && (
            <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isDark ? 'bg-purple-950/40 border-purple-900/60' : 'bg-purple-50 border-purple-200'
            }`}>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    sounds.playClick();
                    setSessionState('idle');
                    setActiveSetupTab('history');
                  }}
                  className="p-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition-all flex items-center gap-1.5 text-xs font-bold shrink-0 shadow-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Riwayat</span>
                </button>
                <div>
                  <div className="text-xs font-black text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    <span>Meninjau Arsip Riwayat Sesi Interview</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                    Pewawancara: <strong className="text-slate-900 dark:text-white">{reviewingSessionMeta.recruiterPersona}</strong> • {
                      (() => {
                        const d = new Date(reviewingSessionMeta.completedAt);
                        return isNaN(d.getTime()) ? reviewingSessionMeta.completedAt : d.toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        });
                      })()
                    }
                  </div>
                </div>
              </div>

              <div className="text-right self-end sm:self-auto">
                <span className="text-xs font-black text-purple-600 dark:text-purple-300">
                  {reviewingSessionMeta.totalQuestions || transcriptHistory.filter(t => t.role === 'user').length || 5} Pertanyaan Tercatat
                </span>
              </div>
            </div>
          )}

          {/* Main Scorecard Header */}
          <div className="bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 text-white rounded-3xl p-6 sm:p-8 text-center shadow-xl border border-indigo-900/60 relative overflow-hidden space-y-4">
            
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
              <Award className="w-4 h-4" />
              <span>HASIL EVALUASI LIVE VOICE INTERVIEW</span>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 font-black text-3xl sm:text-4xl flex items-center justify-center shadow-2xl border-4 border-white/20 my-2">
                {aiEvaluation.totalAcceptanceProbability}%
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Probabilitas Kelulusan Interview: {aiEvaluation.totalAcceptanceProbability}%
              </h2>
              {aiEvaluation.recommendationStatus && (
                <div className={`mt-2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black border ${
                  aiEvaluation.recommendationStatus.includes('Direkomendasikan')
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : aiEvaluation.recommendationStatus.includes('Dipertimbangkan')
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                }`}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Status HRD: {aiEvaluation.recommendationStatus}</span>
                </div>
              )}
              <p className="text-xs text-purple-200 mt-2 max-w-lg leading-relaxed">
                {aiEvaluation.summary}
              </p>
              {typeof aiEvaluation.fillerWordsCount === 'number' && (
                <div className="mt-2 text-[11px] text-purple-300/90 flex flex-wrap items-center justify-center gap-2">
                  <span>
                    Deteksi Filler Words: <strong className={aiEvaluation.fillerWordsCount <= 2 ? 'text-emerald-300' : 'text-amber-300'}>{aiEvaluation.fillerWordsCount}x</strong>
                  </span>
                  {aiEvaluation.fillerWordsDetected && aiEvaluation.fillerWordsDetected.length > 0 && (
                    <span className="text-purple-200/75">
                      ({aiEvaluation.fillerWordsDetected.join(', ')})
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 4 Pillars Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              {[
                { title: '1. Relevansi STAR', score: aiEvaluation.relevanceScore },
                { title: '2. Artikulasi', score: aiEvaluation.articulationScore },
                { title: '3. Sikap & Etika', score: aiEvaluation.etiquetteScore },
                { title: '4. Kesesuaian Role', score: aiEvaluation.jobFitScore }
              ].map((p, idx) => (
                <div key={idx} className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
                  <span className="text-[10px] font-bold uppercase text-purple-300 block">{p.title}</span>
                  <span className="text-lg font-black text-amber-400 mt-1 block">{p.score}%</span>
                </div>
              ))}
            </div>

          </div>

          {/* Feedback & Improvement Notes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            
            {/* Strengths */}
            <div className={`border rounded-2xl p-4 space-y-2 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <h4 className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 uppercase">
                <CheckCircle2 className="w-4 h-4" />
                <span>Kelebihan Jawaban Anda:</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {aiEvaluation.strengths.map((str, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-emerald-500 font-bold">•</span>
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div className={`border rounded-2xl p-4 space-y-2 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <h4 className="text-xs font-black text-rose-600 dark:text-rose-400 flex items-center gap-1.5 uppercase">
                <AlertTriangle className="w-4 h-4" />
                <span>Area yang Perlu Ditingkatkan:</span>
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {(aiEvaluation.weaknesses && aiEvaluation.weaknesses.length > 0
                  ? aiEvaluation.weaknesses
                  : ['Perlu memperbanyak contoh pengalaman praktik nyata menggunakan metode STAR.']
                ).map((wk, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-rose-500 font-bold">•</span>
                    <span>{wk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Actionable Feedback */}
            <div className={`border rounded-2xl p-4 space-y-2 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <h4 className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5 uppercase">
                <Sparkles className="w-4 h-4" />
                <span>Saran Peningkatan dari HRD:</span>
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                {aiEvaluation.actionableFeedback}
              </p>
            </div>

          </div>

          {/* Bedah Jawaban Spesifik & Contoh Ideal HRD */}
          {Array.isArray(aiEvaluation.answerHighlights) && aiEvaluation.answerHighlights.length > 0 && (
            <div className={`border rounded-2xl p-4 space-y-3 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <span className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-purple-500" />
                  <span>Bedah Jawaban Anda &amp; Contoh Jawaban Ideal HRD</span>
                </span>
              </div>

              <div className="space-y-3">
                {aiEvaluation.answerHighlights.map((hl, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                      hl.rating === 'strong'
                        ? isDark ? 'bg-emerald-950/20 border-emerald-800/50' : 'bg-emerald-50/70 border-emerald-200'
                        : isDark ? 'bg-amber-950/20 border-amber-800/50' : 'bg-amber-50/70 border-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-800 dark:text-slate-100">{hl.topic}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        hl.rating === 'strong'
                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                          : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      }`}>
                        {hl.rating === 'strong' ? 'Sudah Kuat' : 'Perlu Penguatan'}
                      </span>
                    </div>

                    <div className="italic text-slate-600 dark:text-slate-300">
                      <span className="font-bold not-italic text-slate-500 dark:text-slate-400">Ucapan Anda: </span>
                      "{hl.candidateQuote}"
                    </div>

                    <div className="text-slate-700 dark:text-slate-200">
                      <span className="font-bold text-purple-600 dark:text-purple-300">Catatan HRD: </span>
                      {hl.critique}
                    </div>

                    {hl.betterAnswer && (
                      <div className={`p-2.5 rounded-xl border text-[11px] leading-relaxed ${
                        isDark ? 'bg-slate-900/80 border-slate-700 text-emerald-200' : 'bg-white border-emerald-200 text-emerald-900'
                      }`}>
                        <span className="font-bold block text-emerald-600 dark:text-emerald-400 mb-0.5">Contoh Jawaban Lebih Kuat:</span>
                        "{hl.betterAnswer}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Conversation Transcript Box */}
          <div className={`border rounded-2xl p-4 space-y-3 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <span className="text-xs font-black uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-purple-500" />
                <span>Transkrip Rekaman Percakapan ({transcriptHistory.length} Ucapan)</span>
              </span>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {transcriptHistory.map((turn) => (
                <div
                  key={turn.id}
                  className={`p-3 rounded-2xl text-xs space-y-1 ${
                    turn.role === 'assistant'
                      ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60'
                      : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className={turn.role === 'assistant' ? 'text-purple-700 dark:text-purple-300' : 'text-slate-800 dark:text-slate-200'}>
                      {turn.speaker}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">{turn.timestamp}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    "{turn.text}"
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              onClick={() => {
                sounds.playClick();
                setReviewingSessionMeta(null);
                setSessionState('idle');
                setActiveSetupTab('history');
              }}
              className={`flex-1 py-4 px-4 rounded-2xl font-black text-xs flex items-center justify-center gap-2 border transition-all ${
                isDark 
                  ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800' 
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <History className="w-4 h-4 text-purple-500" />
              <span>Lihat Semua Riwayat Sesi ({interviewSessions.length})</span>
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                setReviewingSessionMeta(null);
                setSessionState('idle');
                setActiveSetupTab('setup');
              }}
              className="flex-1 py-4 px-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-2xl shadow-lg shadow-purple-600/30 flex items-center justify-center gap-2 transition-all transform active:scale-98"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Mulai Simulasi Wawancara Baru</span>
            </button>
          </div>

        </div>
      )}
        </>
      )}

      {/* =================================================================== */}
      {/* 4. TOP UP TOKEN MODAL (SYAHAJA PAY INTEGRATED)                     */}
      {/* =================================================================== */}
      {isTopUpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
          <div className={`w-full max-w-md border rounded-3xl p-5 sm:p-6 shadow-2xl relative space-y-4 my-auto max-h-[92dvh] overflow-y-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setIsTopUpModalOpen(false);
              }}
              className={`absolute top-4 right-4 p-1.5 rounded-full transition-colors ${
                isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
              aria-label="Tutup modal top up"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="text-center space-y-1.5 pr-6 pl-6">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 text-amber-500 flex items-center justify-center mx-auto">
                <Coins className="w-5 h-5 fill-amber-400" />
              </div>
              <h3 className="text-lg font-black tracking-tight">Top Up Kredit AI Interview</h3>
              <p className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Pembayaran otomatis terhubung dengan <strong>Syahaja Pay</strong> · Saldo saat ini:{' '}
                <strong className={isDark ? 'text-amber-300' : 'text-amber-600'}>{tokenBalance} Sesi</strong>
              </p>
            </div>

            {/* Modal Sub-Tabs: Beli Paket vs Riwayat */}
            <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setTopUpModalTab('buy');
                }}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  topUpModalTab === 'buy'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : isDark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Beli Paket</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setTopUpModalTab('history');
                }}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  topUpModalTab === 'history'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : isDark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat</span>
              </button>
            </div>

            {/* Feedback Notices */}
            {topUpSuccessNotice && (
              <div className={`p-3.5 rounded-2xl border text-xs font-bold space-y-2 ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{topUpSuccessNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTopUpTx(null);
                    setTopUpSuccessNotice(null);
                    setIsTopUpModalOpen(false);
                  }}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  Lanjut Mulai Wawancara
                </button>
              </div>
            )}

            {topUpErrorNotice && (
              <div className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                isDark
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}>
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{topUpErrorNotice}</span>
              </div>
            )}

            {/* TAB 1: BELI PAKET */}
            {topUpModalTab === 'buy' && (
              <>
                {activeTopUpTx && activeTopUpTx.status === 'PENDING' ? (
                  /* ACTIVE PENDING INVOICE VIEW */
                  <div className="space-y-3.5">
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                          isDark ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}>
                          MENUNGGU PEMBAYARAN
                        </span>
                        <span className={`font-mono text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {activeTopUpTx.invoiceId || activeTopUpTx.externalRef}
                        </span>
                      </div>

                      <div>
                        <div className="text-sm font-black">{activeTopUpTx.packageName}</div>
                        <div className={`text-xs mt-0.5 flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>Metode: <strong>{activeTopUpTx.paymentMethod}</strong></span>
                          {activeTopUpTx.fee > 0 && (
                            <span>Termasuk biaya layanan {formatIdr(activeTopUpTx.fee)}</span>
                          )}
                        </div>
                      </div>

                      <div className={`pt-2 border-t flex items-baseline justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                        <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Total Tagihan</span>
                        <span className="font-mono text-lg font-black text-amber-500">
                          {formatIdr(activeTopUpTx.totalAmount)}
                        </span>
                      </div>

                      {/* Inline QR Code Preview if available */}
                      {activeTopUpTx.qrImageDataUrl && (
                        <div className={`p-3 rounded-xl border text-center space-y-2 ${
                          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}>
                          <div className={`text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                            isDark ? 'text-slate-300' : 'text-slate-700'
                          }`}>
                            <QrCode className="w-3.5 h-3.5 text-brand-500" />
                            <span>Scan QRIS via e-Wallet / m-Banking</span>
                          </div>
                          <img
                            src={activeTopUpTx.qrImageDataUrl}
                            alt="QRIS Syahaja Pay"
                            className="w-44 h-44 mx-auto rounded-lg bg-white p-1.5 object-contain"
                          />
                        </div>
                      )}

                      {/* Inline Virtual Account Copy Box if available */}
                      {activeTopUpTx.vaNumber && (
                        <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}>
                          <div className="min-w-0">
                            <span className={`text-[10px] font-bold uppercase block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              Nomor Virtual Account
                            </span>
                            <span className="font-mono text-sm font-black tracking-wider break-all">
                              {activeTopUpTx.vaNumber}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyVaNumber(activeTopUpTx.vaNumber || '')}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 ${
                              isDark
                                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                            }`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{copiedVaFeedback ? 'Tersalin!' : 'Salin VA'}</span>
                          </button>
                        </div>
                      )}

                      {activeTopUpTx.expiredAt && (
                        <div className={`text-[11px] flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Batas bayar: {new Date(activeTopUpTx.expiredAt).toLocaleString('id-ID')}</span>
                        </div>
                      )}
                    </div>

                    {/* Explicit External Link to Syahaja Pay Checkout */}
                    {activeTopUpTx.paymentUrl && (
                      <a
                        href={activeTopUpTx.paymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Buka Halaman Pembayaran Syahaja Pay</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}

                    {/* Auto-Poll Indicator & Manual Refresh */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className={`text-[11px] flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-500 shrink-0" />
                        <span>Cek otomatis tiap 4 detik...</span>
                      </div>
                      <button
                        type="button"
                        disabled={isCheckingStatus}
                        onClick={() => verifyTopUpStatus(activeTopUpTx.externalRef)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                          isDark
                            ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                            : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                        }`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                        <span>Cek Status</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        try { sessionStorage.removeItem('siapkerja_pending_topup_ref'); } catch (_) {}
                        setActiveTopUpTx(null);
                        setTopUpErrorNotice(null);
                      }}
                      className={`w-full py-2 text-xs font-semibold text-center transition-colors ${
                        isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Pilih Paket atau Metode Lain
                    </button>
                  </div>
                ) : (
                  /* PACKAGE & METHOD SELECTION VIEW */
                  <div className="space-y-4">
                    {/* Packages */}
                    <div className="space-y-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider block ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}>
                        1. Pilih Paket Kredit
                      </span>
                      {TOPUP_PACKAGES.map((pkg) => {
                        const selected = selectedTopUpPackage === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setSelectedTopUpPackage(pkg.id);
                              setTopUpErrorNotice(null);
                            }}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                              selected
                                ? isDark
                                  ? 'border-brand-500 bg-brand-500/10 ring-2 ring-brand-500/20'
                                  : 'border-brand-600 bg-brand-50/70 ring-2 ring-brand-500/15'
                                : isDark
                                ? 'border-slate-800 bg-slate-800/40 hover:bg-slate-800'
                                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black">{pkg.amount} Sesi Interview</span>
                                <span
                                  className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                                    pkg.isPopular
                                      ? 'bg-amber-400 text-slate-950'
                                      : isDark
                                      ? 'bg-slate-700 text-slate-300'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {pkg.badge}
                                </span>
                              </div>
                              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{pkg.desc}</p>
                            </div>
                            <span className="text-xs sm:text-sm font-black font-mono text-amber-500 shrink-0">
                              {pkg.price}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Payment Method Selector */}
                    <div className="space-y-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider block ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}>
                        2. Pilih Metode Pembayaran
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {SYPAY_PAYMENT_METHODS.map((m) => {
                          const active = selectedPaymentMethod === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                setSelectedPaymentMethod(m.id);
                              }}
                              title={m.sublabel}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                                active
                                  ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                                  : isDark
                                  ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                      <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {SYPAY_PAYMENT_METHODS.find((m) => m.id === selectedPaymentMethod)?.sublabel} · Verifikasi otomatis 24 jam.
                      </p>
                    </div>

                    {/* Pay Button */}
                    {(() => {
                      const activePkg = TOPUP_PACKAGES.find((p) => p.id === selectedTopUpPackage) || TOPUP_PACKAGES[1];
                      return (
                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            disabled={isCreatingInvoice}
                            onClick={handleCreateSyPayInvoice}
                            className="w-full py-3.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                          >
                            {isCreatingInvoice ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Membuat Tagihan Syahaja Pay...</span>
                              </>
                            ) : (
                              <>
                                <CreditCard className="w-4 h-4" />
                                <span>Bayar {activePkg.price} via Syahaja Pay</span>
                              </>
                            )}
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleTopUpTokens(activePkg.amount, activePkg.badge)}
                              className={`w-full py-2 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                                isDark
                                  ? 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 text-purple-300'
                                  : 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Mode Uji Admin: Tambah +{activePkg.amount} Kredit Instan</span>
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: RIWAYAT TRANSAKSI */}
            {topUpModalTab === 'history' && (
              <div className="space-y-2.5">
                {isLoadingHistory ? (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin text-brand-500" />
                    <span>Memuat riwayat transaksi...</span>
                  </div>
                ) : topUpHistory.length === 0 ? (
                  <div className={`p-6 rounded-2xl border text-center text-xs ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}>
                    Belum ada riwayat transaksi top-up Syahaja Pay.
                  </div>
                ) : (
                  topUpHistory.map((tx) => {
                    const isPaid = tx.status === 'PAID';
                    const isPending = tx.status === 'PENDING';
                    return (
                      <div
                        key={tx.externalRef}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                          isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold truncate">{tx.packageName}</span>
                            <span
                              className={`font-mono text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                isPaid
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : isPending
                                  ? 'bg-amber-500/15 text-amber-500'
                                  : 'bg-slate-500/15 text-slate-400'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </div>
                          <div className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {tx.paymentMethod} · {tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : tx.externalRef}
                          </div>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <div className="font-mono text-xs font-black text-amber-500">
                            {formatIdr(tx.totalAmount)}
                          </div>
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                setActiveTopUpTx(tx);
                                setTopUpModalTab('buy');
                                verifyTopUpStatus(tx.externalRef);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-bold"
                            >
                              Lanjutkan Bayar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
