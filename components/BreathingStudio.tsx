
import React, { useState, useEffect, useRef } from 'react';
import { BreathingStats } from '../types';
import { 
  Wind, 
  Play, 
  Pause, 
  X, 
  Award, 
  Flame, 
  Trophy, 
  Lock, 
  Zap, 
  CheckCircle2, 
  Volume2, 
  VolumeX,
  Brain,
  Moon,
  Battery,
  Clock,
  Activity
} from 'lucide-react';

// --- Types ---

type Phase = 'inhale' | 'hold' | 'exhale' | 'hold-empty';

interface BreathingPattern {
  id: string;
  name: string;
  description: string;
  phases: {
    inhale: number;
    hold: number;
    exhale: number;
    holdEmpty?: number;
  };
}

const PATTERNS: BreathingPattern[] = [
  {
    id: 'calm',
    name: '4-7-8 Relax',
    description: 'The natural tranquilizer for the nervous system. Best for anxiety and sleep.',
    phases: { inhale: 4, hold: 7, exhale: 8 }
  },
  {
    id: 'box',
    name: 'Box Focus',
    description: 'Used by Navy SEALs for heightened concentration and stress control.',
    phases: { inhale: 4, hold: 4, exhale: 4, holdEmpty: 4 }
  },
  {
    id: 'balance',
    name: 'Coherence',
    description: 'Aligns your heart rate variability. Pure restoration.',
    phases: { inhale: 5, hold: 0, exhale: 5 }
  }
];

// --- Gamification Logic ---

interface Badge {
    id: string;
    name: string;
    description: string;
    icon: React.ElementType;
    color: string;
    condition: (stats: BreathingStats) => boolean;
}

const BADGES: Badge[] = [
    { 
        id: 'first_breath', 
        name: 'First Breath', 
        description: 'Complete your first session', 
        icon: Wind, 
        color: 'text-sky-500',
        condition: (s) => s.sessionsCompleted >= 1 
    },
    { 
        id: 'streak_3', 
        name: 'Momentum', 
        description: '3 Day Streak', 
        icon: Zap, 
        color: 'text-amber-500',
        condition: (s) => s.currentStreak >= 3 
    },
    { 
        id: 'streak_7', 
        name: 'Unstoppable', 
        description: '7 Day Streak', 
        icon: Flame, 
        color: 'text-orange-600',
        condition: (s) => s.currentStreak >= 7 
    },
    { 
        id: 'master_100', 
        name: 'Zen Master', 
        description: '100 Minutes total practice', 
        icon: Trophy, 
        color: 'text-emerald-500',
        condition: (s) => s.totalMinutes >= 100 
    },
];

export const BreathingStudio: React.FC = () => {
  const [viewMode, setViewMode] = useState<'intro' | 'active' | 'summary'>('intro');
  const [activePattern, setActivePattern] = useState<BreathingPattern | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [phase, setPhase] = useState<Phase>('inhale');
  const [sessionDuration, setSessionDuration] = useState(0);
  const [showScheduler, setShowScheduler] = useState(false);
  
  // --- Stats State ---
  const [stats, setStats] = useState<BreathingStats>(() => {
    const saved = localStorage.getItem('cure_breathing_stats');
    if (saved) return JSON.parse(saved);
    
    return {
        totalMinutes: 0,
        sessionsCompleted: 0,
        currentStreak: 0,
        lastPracticeDate: null,
        earnedBadges: []
    };
  });

  const [summaryData, setSummaryData] = useState<{mins: number, badges: string[]}>({mins: 0, badges: []});

  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef<number | null>(null);

  // --- Audio Refs ---
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const filterNodeRef = useRef<BiquadFilterNode | null>(null);
  const noiseNodeRef = useRef<AudioBufferSourceNode | null>(null);

  // Save stats whenever they change
  useEffect(() => {
    localStorage.setItem('cure_breathing_stats', JSON.stringify(stats));
  }, [stats]);

  // Main Phase Loop
  useEffect(() => {
    if (activePattern && isPlaying) {
        // Calculate duration for current phase
        let duration = 0;
        if (phase === 'inhale') duration = activePattern.phases.inhale;
        else if (phase === 'hold') duration = activePattern.phases.hold;
        else if (phase === 'exhale') duration = activePattern.phases.exhale;
        else if (phase === 'hold-empty') duration = activePattern.phases.holdEmpty || 0;

        // Schedule next phase
        timerRef.current = window.setTimeout(() => {
            let next: Phase = 'inhale';
            if (phase === 'inhale') next = activePattern.phases.hold > 0 ? 'hold' : 'exhale';
            else if (phase === 'hold') next = 'exhale';
            else if (phase === 'exhale') next = (activePattern.phases.holdEmpty && activePattern.phases.holdEmpty > 0) ? 'hold-empty' : 'inhale';
            else if (phase === 'hold-empty') next = 'inhale';
            
            setPhase(next);
        }, duration * 1000);

        // Update Audio
        if (!isMuted) {
            initAudio(); 
            updateAudioForPhase(phase, activePattern);
        } else {
            stopAudio();
        }
    } 

    return () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [activePattern, isPlaying, phase, isMuted]);

  // Session Timer Effect
  useEffect(() => {
      if (isPlaying) {
          sessionRef.current = window.setInterval(() => {
              setSessionDuration(prev => prev + 1);
          }, 1000);
      } else {
          if (sessionRef.current) window.clearInterval(sessionRef.current);
      }
      return () => {
          if (sessionRef.current) window.clearInterval(sessionRef.current);
      };
  }, [isPlaying]);

  // Cleanup on unmount
  useEffect(() => {
      return () => {
          stopAudio();
      };
  }, []);

  // --- Audio Engine ---
  const initAudio = () => {
    if (audioCtxRef.current && audioCtxRef.current.state === 'running') return;

    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    audioCtxRef.current = ctx;

    // Pink Noise for more natural sound
    const bufferSize = 4 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    
    let lastOut = 0; 
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5; // Compensate for gain loss
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.start(0);
    noiseNodeRef.current = noise;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;
    filter.Q.value = 0.5;
    filterNodeRef.current = filter;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gainNodeRef.current = gain;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
  };

  const stopAudio = () => {
      if (gainNodeRef.current && audioCtxRef.current) {
          try {
             gainNodeRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.1);
          } catch (e) { /* ignore */ }
      }
      setTimeout(() => {
          if (audioCtxRef.current) {
              audioCtxRef.current.close();
              audioCtxRef.current = null;
          }
      }, 200);
  };

  const updateAudioForPhase = (currentPhase: Phase, pattern: BreathingPattern) => {
      if (!audioCtxRef.current || !gainNodeRef.current || !filterNodeRef.current) return;
      
      const ctx = audioCtxRef.current;
      const now = ctx.currentTime;
      let duration = 0;
      if (currentPhase === 'inhale') duration = pattern.phases.inhale;
      else if (currentPhase === 'hold') duration = pattern.phases.hold;
      else if (currentPhase === 'exhale') duration = pattern.phases.exhale;
      else if (currentPhase === 'hold-empty') duration = pattern.phases.holdEmpty || 0;

      const filter = filterNodeRef.current.frequency;
      const gain = gainNodeRef.current.gain;

      filter.cancelScheduledValues(now);
      gain.cancelScheduledValues(now);
      filter.setValueAtTime(filter.value, now);
      gain.setValueAtTime(gain.value, now);

      if (currentPhase === 'inhale') {
          filter.exponentialRampToValueAtTime(800, now + duration);
          gain.linearRampToValueAtTime(0.3, now + duration);
      } else if (currentPhase === 'hold') {
          filter.exponentialRampToValueAtTime(700, now + 0.2);
          gain.linearRampToValueAtTime(0.15, now + 0.2);
      } else if (currentPhase === 'exhale') {
          filter.exponentialRampToValueAtTime(100, now + duration);
          gain.linearRampToValueAtTime(0.01, now + duration);
      } else if (currentPhase === 'hold-empty') {
          gain.linearRampToValueAtTime(0, now + 0.2);
      }
  };

  // --- Actions ---

  const handleRecommendation = (feeling: 'anxious' | 'tired' | 'stressed') => {
      let patternId = 'calm';
      if (feeling === 'tired') patternId = 'box'; // Box focus for energy/concentration
      if (feeling === 'stressed') patternId = 'balance'; // Coherence
      
      const pattern = PATTERNS.find(p => p.id === patternId);
      if (pattern) handleStart(pattern);
  };

  const handleStart = (pattern: BreathingPattern) => {
      setActivePattern(pattern);
      setPhase('inhale');
      setSessionDuration(0);
      setIsPlaying(true);
      setViewMode('active');
  };

  const handleFinish = () => {
      setIsPlaying(false);
      stopAudio();
      
      const minutesEarned = sessionDuration > 30 ? Math.max(1, Math.floor(sessionDuration / 60)) : 0;
      
      if (minutesEarned > 0) {
        const today = new Date().toISOString().split('T')[0];
        const last = stats.lastPracticeDate;
        let newStreak = stats.currentStreak;
        
        if (last !== today) {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yStr = yesterday.toISOString().split('T')[0];
            
            if (last === yStr) newStreak += 1;
            else newStreak = 1;
        }

        const newStats = {
            ...stats,
            totalMinutes: stats.totalMinutes + minutesEarned,
            sessionsCompleted: stats.sessionsCompleted + 1,
            currentStreak: newStreak,
            lastPracticeDate: today
        };

        const newlyUnlocked: string[] = [];
        BADGES.forEach(b => {
            if (!newStats.earnedBadges.includes(b.id) && b.condition(newStats)) {
                newlyUnlocked.push(b.id);
            }
        });
        
        newStats.earnedBadges = [...newStats.earnedBadges, ...newlyUnlocked];
        setStats(newStats);
        setSummaryData({ mins: minutesEarned, badges: newlyUnlocked });
        setViewMode('summary');
      } else {
          setViewMode('intro');
          setActivePattern(null);
      }
  };

  const saveReminder = (time: string) => {
      setStats({...stats, reminderTime: time});
      setShowScheduler(false);
      alert(`Reminder set for ${time}. We will visually prompt you here.`);
  };

  // --- Render Views ---

  const renderScheduler = () => (
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full animate-fade-in-up">
              <h3 className="text-2xl font-serif font-bold mb-4">Set Reminder</h3>
              <p className="text-slate-500 mb-6">Consistency is the key to natural healing. When would you like to practice?</p>
              <input 
                  type="time" 
                  className="w-full p-4 bg-slate-50 rounded-xl text-xl mb-6 border border-slate-200 outline-none focus:border-emerald-500"
                  onChange={(e) => saveReminder(e.target.value)}
              />
              <button onClick={() => setShowScheduler(false)} className="w-full py-3 text-slate-500 font-semibold">Cancel</button>
          </div>
      </div>
  );

  if (viewMode === 'summary') {
      return (
          <div className="flex flex-col items-center justify-center py-12 animate-fade-in-up">
              <div className="bg-white rounded-[2rem] p-10 shadow-2xl shadow-emerald-900/10 border border-slate-50 max-w-md w-full text-center">
                   <div className="mb-6 inline-flex p-5 bg-emerald-50 rounded-full text-emerald-600">
                       <CheckCircle2 size={48} />
                   </div>
                   
                   <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">Complete.</h2>
                   <p className="text-xl text-slate-500 mb-10">Your nervous system thanks you.</p>

                   <div className="flex justify-center gap-12 mb-10">
                       <div className="text-center">
                           <div className="text-5xl font-bold text-slate-900 mb-2">{summaryData.mins}</div>
                           <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Minutes</div>
                       </div>
                       <div className="w-px bg-slate-100"></div>
                       <div className="text-center">
                           <div className="text-5xl font-bold text-slate-900 mb-2">{stats.currentStreak}</div>
                           <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Day Streak</div>
                       </div>
                   </div>

                   {summaryData.badges.length > 0 && (
                       <div className="bg-amber-50 rounded-2xl p-6 mb-8 border border-amber-100/50">
                           <div className="text-amber-800 font-bold mb-4 flex items-center justify-center gap-2">
                               <Award size={20} />
                               <span>New Badge Unlocked!</span>
                           </div>
                           <div className="flex justify-center gap-4">
                               {summaryData.badges.map(id => {
                                   const badge = BADGES.find(b => b.id === id);
                                   return badge ? (
                                       <div key={id} className="flex flex-col items-center">
                                           <div className={`p-3 rounded-full bg-white shadow-sm ${badge.color}`}>
                                               <badge.icon size={28} />
                                           </div>
                                           <span className="text-xs font-bold text-amber-900 mt-2">{badge.name}</span>
                                       </div>
                                   ) : null;
                               })}
                           </div>
                       </div>
                   )}

                   <button 
                       onClick={() => setViewMode('intro')}
                       className="w-full py-5 bg-slate-900 text-white rounded-2xl font-bold text-lg hover:bg-slate-800 transition-all shadow-lg shadow-slate-300"
                   >
                       Back to Studio
                   </button>
              </div>
          </div>
      );
  }

  if (viewMode === 'active' && activePattern) {
    const instruction = phase === 'inhale' ? 'Inhale' : phase === 'exhale' ? 'Exhale' : 'Hold';
    
    let currentDuration = 0;
    if (phase === 'inhale') currentDuration = activePattern.phases.inhale;
    else if (phase === 'hold') currentDuration = activePattern.phases.hold;
    else if (phase === 'exhale') currentDuration = activePattern.phases.exhale;
    else if (phase === 'hold-empty') currentDuration = activePattern.phases.holdEmpty || 0;

    return (
      <div className="fixed inset-0 z-50 bg-[#F8FAF9] flex flex-col items-center justify-center overflow-hidden">
        
        {/* Ambient Background Layers */}
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 via-teal-50/60 to-[#F8FAF9]"></div>
        
        {/* Moving Blobs for 'Living' feel */}
        <div 
             className="absolute top-[-20%] right-[-20%] w-[80vh] h-[80vh] bg-teal-100/60 rounded-full blur-3xl pointer-events-none transition-transform duration-[10s] ease-in-out"
             style={{ transform: phase === 'inhale' ? 'translate(-50px, 50px)' : 'translate(0,0)' }}
        ></div>

         <div 
             className="absolute bottom-[-20%] left-[-20%] w-[80vh] h-[80vh] bg-emerald-100/60 rounded-full blur-3xl pointer-events-none transition-transform duration-[10s] ease-in-out"
             style={{ transform: phase === 'exhale' ? 'translate(50px, -50px)' : 'translate(0,0)' }}
        ></div>

        {/* Header Controls: NOW RESPONSIVE WITH pt-safe */}
        <div className="absolute top-0 left-0 right-0 flex justify-between items-center p-6 z-20 pt-safe">
            <button 
                onClick={handleFinish}
                className="p-4 bg-white/40 backdrop-blur-md border border-white/50 rounded-full text-slate-600 hover:text-red-500 hover:bg-white/60 transition-colors shadow-sm"
            >
                <X size={24} />
            </button>
            <div className="flex items-center gap-4">
                 <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="p-4 bg-white/40 backdrop-blur-md border border-white/50 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors shadow-sm"
                 >
                     {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
                 </button>
            </div>
        </div>

        {/* Breathing Orb - Clean & Organic */}
        <div className="relative mb-20 mt-12 z-10">
            {/* Glow Layers */}
            <div 
                className="absolute inset-0 bg-emerald-400 rounded-full opacity-20 blur-3xl transition-transform" 
                style={{ 
                    transform: phase === 'inhale' || phase === 'hold' ? 'scale(2.5)' : 'scale(1.2)',
                    transitionDuration: `${currentDuration}s` 
                }}
            ></div>
            
            <div 
                className="absolute inset-0 bg-teal-300 rounded-full opacity-30 blur-2xl transition-transform" 
                style={{ 
                    transform: phase === 'inhale' || phase === 'hold' ? 'scale(2.0)' : 'scale(1.1)',
                    transitionDuration: `${currentDuration}s` 
                }}
            ></div>

            {/* Core Orb */}
            <div 
                className="w-64 h-64 rounded-full flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-2xl shadow-emerald-500/30"
                style={{ 
                    transform: phase === 'inhale' || phase === 'hold' ? 'scale(1.2)' : 'scale(1)',
                    transitionDuration: `${currentDuration}s`,
                    transitionTimingFunction: phase === 'inhale' ? 'ease-out' : 'ease-in-out'
                }}
            >
                <div className="text-center z-10">
                    {/* SCALED TEXT FOR MOBILE */}
                    <span className="block text-3xl md:text-4xl font-serif font-bold tracking-wide mb-3 text-white drop-shadow-md">
                        {instruction}
                    </span>
                    <span className="block text-xl md:text-2xl font-medium opacity-80 font-mono">
                        {isPlaying ? new Date(sessionDuration * 1000).toISOString().substr(14, 5) : 'Paused'}
                    </span>
                </div>
            </div>
        </div>

        {/* Controls */}
        <div className="flex gap-8 items-center z-10">
            <button 
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-24 h-24 bg-white/80 backdrop-blur-md rounded-full text-slate-900 flex items-center justify-center hover:scale-105 transition-transform shadow-xl shadow-emerald-900/10 border border-white/50"
            >
                {isPlaying ? <Pause size={36} fill="currentColor" /> : <Play size={36} fill="currentColor" className="ml-1" />}
            </button>
        </div>
        
        <p className="mt-12 text-slate-500 font-medium text-lg text-center tracking-wide z-10">
            {activePattern.name}
        </p>
      </div>
    );
  }

  // --- Intro / Dashboard View ---

  return (
    <div className="w-full max-w-4xl mx-auto pb-24 md:pb-0 animate-fade-in-up">
        {/* Header Section */}
        <div className="mb-10 text-center md:text-left flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
                 <h1 className="text-4xl font-serif font-medium text-slate-900 mb-2">Breathe.</h1>
                 <p className="text-slate-500 text-lg">Regulate your nervous system with ancient patterns.</p>
            </div>
            
            <div className="flex gap-4 justify-center md:justify-end">
                <button 
                    onClick={() => setShowScheduler(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 font-semibold hover:border-emerald-500 hover:text-emerald-700 transition-colors shadow-sm"
                >
                    <Clock size={18} />
                    <span>Schedule</span>
                </button>
                <div className="flex items-center gap-2 px-5 py-2.5 bg-emerald-50 rounded-xl text-emerald-800 font-bold border border-emerald-100">
                    <Flame size={18} className="text-orange-500" />
                    <span>{stats.currentStreak} Day Streak</span>
                </div>
            </div>
        </div>

        {showScheduler && renderScheduler()}

        {/* Status / Personalization */}
        <div className="mb-12 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl shadow-slate-200">
             <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                 <div className="text-center md:text-left">
                     <h2 className="text-2xl font-serif font-medium mb-2">How do you feel right now?</h2>
                     <p className="text-slate-300">We'll recommend the perfect pattern for your state.</p>
                 </div>
                 <div className="flex flex-wrap justify-center gap-3">
                     {[
                         { label: 'Anxious', val: 'anxious', icon: Wind },
                         { label: 'Tired', val: 'tired', icon: Battery },
                         { label: 'Stressed', val: 'stressed', icon: Brain },
                     ].map(opt => (
                         <button 
                             key={opt.val}
                             onClick={() => handleRecommendation(opt.val as any)}
                             className="flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-xl font-medium transition-all border border-white/10 active:scale-95"
                         >
                             <opt.icon size={18} />
                             {opt.label}
                         </button>
                     ))}
                 </div>
             </div>
             
             {/* Decor */}
             <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
             <div className="absolute bottom-0 left-0 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>
        </div>

        {/* Pattern Cards: UPDATED GRID FOR MOBILE DENSITY */}
        <h3 className="text-xl font-serif font-bold text-slate-900 mb-6">Breathing Patterns</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
            {PATTERNS.map(pattern => (
                <div 
                    key={pattern.id}
                    onClick={() => handleStart(pattern)}
                    className="group bg-white rounded-2xl p-6 border border-slate-100 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-900/5 transition-all cursor-pointer relative overflow-hidden"
                >
                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="bg-emerald-50 text-emerald-600 p-2 rounded-full">
                            <Play size={20} fill="currentColor" />
                        </div>
                    </div>

                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center mb-4 text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                        {pattern.id === 'calm' && <Moon size={24} />}
                        {pattern.id === 'box' && <CheckCircle2 size={24} />}
                        {pattern.id === 'balance' && <Activity size={24} />}
                    </div>
                    
                    <h3 className="text-xl font-bold text-slate-900 mb-2">{pattern.name}</h3>
                    <p className="text-slate-500 text-sm leading-relaxed mb-4 min-h-[40px]">
                        {pattern.description}
                    </p>
                    
                    <div className="flex gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                        <span>In: {pattern.phases.inhale}s</span>
                        <span className="w-px bg-slate-200"></span>
                        <span>Out: {pattern.phases.exhale}s</span>
                    </div>
                </div>
            ))}
        </div>

        {/* Badges Section */}
        <div className="mt-16">
            <h3 className="text-xl font-serif font-bold text-slate-900 mb-6 flex items-center gap-2">
                <Trophy size={20} className="text-amber-500" />
                Achievements
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {BADGES.map(badge => {
                    const isUnlocked = stats.earnedBadges.includes(badge.id);
                    return (
                        <div key={badge.id} className={`p-4 rounded-2xl border ${isUnlocked ? 'bg-white border-slate-100 shadow-sm' : 'bg-slate-50 border-transparent opacity-60'}`}>
                            <div className={`mb-3 ${isUnlocked ? badge.color : 'text-slate-300'}`}>
                                {isUnlocked ? <badge.icon size={24} /> : <Lock size={24} />}
                            </div>
                            <div className="font-bold text-slate-900 text-sm">{badge.name}</div>
                            <div className="text-xs text-slate-400 mt-1">{badge.description}</div>
                        </div>
                    );
                })}
            </div>
        </div>
    </div>
  );
};
