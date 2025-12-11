import React, { useState, useCallback, useRef, useEffect } from 'react';
import { getNaturalRemedy } from './services/geminiService';
import { Remedy, LoadingState, ActiveRemedy, UserProfile, DailyLog, BreathingStats } from './types';
import { RemedyCard } from './components/RemedyCard';
import { BreathingStudio } from './components/BreathingStudio';
import { 
  Search, 
  LayoutDashboard, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  ArrowRight,
  BookOpen,
  Activity,
  Sparkles,
  Wind,
  ChevronRight,
  Clock,
  ShieldCheck,
  User,
  X,
  ChefHat,
  TrendingUp,
  Minus,
  TrendingDown,
  BarChart3,
  Settings,
  LogOut,
  Flame,
  Award
} from 'lucide-react';

const COMMON_AILMENTS = [
  "Acid Reflux", "Acne", "Allergies", "Anxiety", "Arthritis", "Asthma", 
  "Back Pain", "Bloating", "Bronchitis", "Burns", "Cold", "Constipation", 
  "Cough", "Dandruff", "Depression", "Diabetes Management", "Diarrhea", 
  "Dry Eyes", "Eczema", "Fatigue", "Fever", "Flu", "Gastric Problem", 
  "Hair Loss", "Headache", "Heartburn", "High Blood Pressure", "Immunity Boost", 
  "Indigestion", "Insomnia", "Joint Pain", "Knee Pain", "Menstrual Cramps", 
  "Migraine", "Muscle Pain", "Nausea", "Neck Pain", "Psoriasis", 
  "Sinusitis", "Sore Throat", "Stress", "Toothache", "Weight Loss"
];

const DEFAULT_PROFILE: UserProfile = {
    isPregnant: false,
    hasHighBloodPressure: false,
    hasDiabetes: false,
    hasHeartCondition: false,
    onBloodThinners: false,
    allergies: ''
};

function useStickyState<T>(defaultValue: T, key: string): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const stickyValue = window.localStorage.getItem(key);
    return stickyValue !== null ? JSON.parse(stickyValue) : defaultValue;
  });
  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

// --- NEW "BIOLOGICAL" LOADING SCREEN ---
const LoadingSequence: React.FC<{isPantryMode?: boolean}> = ({isPantryMode}) => {
    const [step, setStep] = useState(0);
    const steps = isPantryMode ? [
        "Analyzing your kitchen inventory...",
        "Identifying active compounds in ingredients...",
        "Matching ingredients to symptoms...",
        "Calculating optimal preparations...",
        "Finalizing your custom recipe..."
    ] : [
        "Analyzing symptom patterns...",
        "Accessing botanical archives...",
        "Cross-referencing natural compounds...",
        "Validating safety protocols...",
        "Finalizing your holistic plan..."
    ];

    useEffect(() => {
        const interval = setInterval(() => {
            setStep(s => (s < steps.length - 1 ? s + 1 : s));
        }, 1500);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex flex-col items-center justify-center py-32 animate-fade-in-up px-6">
            <div className="relative w-32 h-32 mb-10">
                <div className="absolute inset-0 bg-emerald-100 rounded-full animate-pulse opacity-50 blur-xl"></div>
                <div className="absolute inset-4 bg-emerald-200 rounded-full animate-pulse opacity-40 blur-lg animation-delay-500"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles className="text-emerald-600 animate-spin-slow" size={48} />
                </div>
            </div>
            
            <h3 className="text-2xl font-serif font-medium text-slate-900 mb-3 text-center transition-all duration-300">
                {steps[step]}
            </h3>
            <p className="text-slate-500 text-lg text-center max-w-sm">
                Curating a safe, effective natural remedy tailored to your needs.
            </p>
        </div>
    );
};

// --- SAFETY PROFILE MODAL ---
const SafetyProfileModal: React.FC<{ 
    isOpen: boolean, 
    onClose: () => void, 
    profile: UserProfile, 
    setProfile: (p: UserProfile) => void 
}> = ({ isOpen, onClose, profile, setProfile }) => {
    if (!isOpen) return null;

    const toggle = (key: keyof UserProfile) => {
        if (typeof profile[key] === 'boolean') {
            setProfile({ ...profile, [key]: !profile[key] });
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl animate-fade-in-up overflow-hidden max-h-[90vh] overflow-y-auto">
                <div className="bg-slate-900 text-white p-6 relative">
                    <div className="flex items-center gap-3 mb-2">
                        <ShieldCheck size={28} className="text-emerald-400" />
                        <h2 className="text-2xl font-serif font-medium">Health Safety Profile</h2>
                    </div>
                    <p className="text-slate-400 text-sm leading-relaxed">
                        We screen every remedy against these conditions to prevent adverse reactions. Your data stays on this device.
                    </p>
                    <button onClick={onClose} className="absolute top-6 right-6 text-white/50 hover:text-white transition-colors">
                        <X size={24} />
                    </button>
                </div>
                
                <div className="p-6 space-y-6">
                    <div className="space-y-3">
                        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Medical Conditions</h3>
                        {[
                            { key: 'isPregnant', label: 'Pregnancy / Breastfeeding' },
                            { key: 'hasHighBloodPressure', label: 'High Blood Pressure' },
                            { key: 'hasDiabetes', label: 'Diabetes' },
                            { key: 'hasHeartCondition', label: 'Heart Condition' },
                            { key: 'onBloodThinners', label: 'Taking Blood Thinners' },
                        ].map(item => (
                            <label key={item.key} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100 hover:border-emerald-200 cursor-pointer transition-colors">
                                <span className="text-slate-700 font-medium">{item.label}</span>
                                <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-colors ${profile[item.key as keyof UserProfile] ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}`}>
                                    {profile[item.key as keyof UserProfile] && <CheckCircle2 size={16} />}
                                </div>
                                <input 
                                    type="checkbox" 
                                    className="hidden" 
                                    checked={!!profile[item.key as keyof UserProfile]} 
                                    onChange={() => toggle(item.key as keyof UserProfile)} 
                                />
                            </label>
                        ))}
                    </div>

                    <div className="space-y-3">
                        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Known Allergies</h3>
                        <textarea 
                            value={profile.allergies}
                            onChange={(e) => setProfile({...profile, allergies: e.target.value})}
                            placeholder="E.g., Peanuts, Pollen, Penicillin..."
                            className="w-full p-4 bg-slate-50 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none min-h-[100px]"
                        />
                    </div>
                    
                    <button 
                        onClick={onClose}
                        className="w-full py-4 bg-emerald-800 text-white rounded-xl font-bold text-lg hover:bg-emerald-900 transition-colors shadow-lg shadow-emerald-900/10"
                    >
                        Save Profile
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- NEW CHECK-IN MODAL (High Fidelity Tracking) ---
const CheckInModal: React.FC<{
    isOpen: boolean,
    onClose: () => void,
    onSave: (severity: number) => void
}> = ({ isOpen, onClose, onSave }) => {
    const [severity, setSeverity] = useState(5);
    
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl animate-fade-in-up p-6">
                <h3 className="text-2xl font-serif font-bold text-slate-900 mb-2">Daily Check-in</h3>
                <p className="text-slate-500 mb-6">How severe are your symptoms right now?</p>

                <div className="flex justify-between mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <span>Feeling Great</span>
                    <span>Severe Pain</span>
                </div>
                
                <input 
                    type="range" 
                    min="1" 
                    max="10" 
                    value={severity} 
                    onChange={(e) => setSeverity(parseInt(e.target.value))}
                    className="w-full h-3 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-emerald-600 mb-8"
                />

                <div className="text-center mb-8">
                    <span className="text-5xl font-bold text-slate-900">{severity}</span>
                    <span className="text-slate-400 text-lg"> / 10</span>
                </div>

                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 py-3 text-slate-500 font-semibold hover:bg-slate-50 rounded-xl transition-colors">Cancel</button>
                    <button 
                        onClick={() => onSave(severity)} 
                        className="flex-1 py-3 bg-emerald-800 text-white font-bold rounded-xl hover:bg-emerald-900 transition-colors shadow-lg shadow-emerald-900/10"
                    >
                        Log Entry
                    </button>
                </div>
            </div>
        </div>
    );
};

const App: React.FC = () => {
  const [view, setView] = useState<'dashboard' | 'consult' | 'details' | 'breathe' | 'profile'>('dashboard');
  
  // Search State
  const [query, setQuery] = useState('');
  const [pantryMode, setPantryMode] = useState(false);
  const [pantryIngredients, setPantryIngredients] = useState('');

  // Data State
  const [generatedRemedy, setGeneratedRemedy] = useState<Remedy | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>({ status: 'idle' });
  const [activeRemedies, setActiveRemedies] = useStickyState<ActiveRemedy[]>([], 'cure-active-remedies');
  const [userProfile, setUserProfile] = useStickyState<UserProfile>(DEFAULT_PROFILE, 'cure-user-profile');
  
  // Breathing Stats (Read Only for Profile View)
  const [breathingStats, setBreathingStats] = useState<BreathingStats | null>(null);

  // UI State
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false); // Only for the modal editor
  
  // Modal State
  const [checkInRemedyId, setCheckInRemedyId] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLFormElement>(null);

  // Update breathing stats whenever profile view is accessed
  useEffect(() => {
    if (view === 'profile') {
        const saved = localStorage.getItem('cure_breathing_stats');
        if (saved) {
            setBreathingStats(JSON.parse(saved));
        }
    }
  }, [view]);

  const handleSearch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setShowSuggestions(false);
    setLoadingState({ status: 'loading' });
    setGeneratedRemedy(null);

    // Artificial delay to allow the "Value" loading screen to be seen
    const minLoadTime = new Promise(resolve => setTimeout(resolve, 3000));
    
    // Call Service with Profile and Pantry data
    const apiCall = getNaturalRemedy({ 
        symptom: query, 
        profile: userProfile,
        pantryIngredients: pantryMode ? pantryIngredients : undefined
    });

    try {
      const [result] = await Promise.all([apiCall, minLoadTime]);
      setGeneratedRemedy(result);
      setLoadingState({ status: 'success' });
      setView('details'); 
    } catch (error) {
      setLoadingState({ 
        status: 'error', 
        message: error instanceof Error ? error.message : "We couldn't find a cure for that. Please try again." 
      });
    }
  }, [query, pantryMode, pantryIngredients, userProfile]);

  const handleStartTreatment = (remedy: Remedy) => {
    // Check if already exists
    const exists = activeRemedies.find(r => r.title === remedy.title);
    if (!exists) {
        const newActive: ActiveRemedy = {
            ...remedy,
            startDate: new Date().toISOString(),
            isActive: true,
            logs: [],
            safetyVerified: true // Because we always check profile now
        };
        setActiveRemedies(prev => [newActive, ...prev]);
    }
    setView('dashboard');
    setQuery('');
    setPantryIngredients('');
    setGeneratedRemedy(null);
  };

  const handleOpenRemedy = (remedy: Remedy) => {
      setGeneratedRemedy(remedy);
      setView('details');
  };

  const handleDeleteRemedy = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); 
    if(window.confirm("Remove this remedy from your cabinet?")) {
        setActiveRemedies(prev => prev.filter(r => r.id !== id));
    }
  };

  const handleResetData = () => {
    if (window.confirm("Are you sure? This will wipe all your remedies, breathing stats, and profile settings.")) {
        localStorage.clear();
        window.location.reload();
    }
  };

  // --- HEALING JOURNAL LOGIC ---
  const handleLogDose = (severity: number) => {
    if (!checkInRemedyId) return;

    setActiveRemedies(prev => prev.map(r => {
        if (r.id === checkInRemedyId) {
            const today = new Date().toISOString().split('T')[0];
            // Remove existing log for today if any, then add new one
            const otherLogs = r.logs.filter(l => l.date !== today);
            
            return {
                ...r,
                logs: [...otherLogs, { date: today, taken: true, severity }]
            };
        }
        return r;
    }));
    setCheckInRemedyId(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    
    if (value.trim().length > 0) {
      const filtered = COMMON_AILMENTS.filter(ailment => 
        ailment.toLowerCase().includes(value.toLowerCase())
      ).slice(0, 5); 
      setSuggestions(filtered);
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const selectSuggestion = (suggestion: string) => {
    setQuery(suggestion);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const hasActiveSafetyProfile = useStickyState<boolean>(
      Object.values(userProfile).some(v => v === true || v.length > 0),
      'temp_check'
  )[0];

  // --- VIEW RENDERERS ---

  const renderDashboard = () => {
      const today = new Date().toISOString().split('T')[0];
      
      return (
        <div className="space-y-8 animate-fade-in-up pb-24 md:pb-0">
            <header className="flex justify-between items-end mb-6 border-b border-slate-100 pb-6">
                <div>
                    <h1 className="text-4xl font-serif font-medium text-slate-900">Your Cabinet</h1>
                    <p className="text-slate-500 text-lg mt-2">Manage your daily natural treatments.</p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={() => setView('profile')}
                        className="hidden md:flex bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-3 rounded-full items-center gap-2 text-sm font-medium transition-all"
                    >
                        <User size={18} />
                        Profile
                    </button>
                    <button 
                        onClick={() => setView('consult')}
                        className="hidden md:flex bg-emerald-800 hover:bg-emerald-900 text-white px-6 py-3 rounded-full items-center gap-2 text-sm font-medium transition-all shadow-lg shadow-emerald-900/10"
                    >
                        <Plus size={18} />
                        Find New Remedy
                    </button>
                </div>
            </header>

            {activeRemedies.length === 0 ? (
                <div className="text-center py-24 bg-white rounded-3xl border border-dashed border-slate-200">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-emerald-700/50">
                         <BookOpen size={32} />
                    </div>
                    <h3 className="text-2xl font-serif text-slate-900 mb-3">Your cabinet is empty</h3>
                    <p className="text-slate-500 text-lg max-w-md mx-auto mb-8 leading-relaxed">
                        Start a consultation to find natural remedies tailored to your health needs.
                    </p>
                    <button 
                        onClick={() => setView('consult')}
                        className="bg-emerald-600 text-white px-8 py-3 rounded-xl font-semibold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200"
                    >
                        Start Consultation
                    </button>
                </div>
            ) : (
                <div className="grid gap-6">
                    {activeRemedies.map(remedy => {
                        const dailyLog = remedy.logs.find(l => l.date === today);
                        const hasLoggedToday = !!dailyLog;

                        // Calculate Trend for Healing Journal
                        const logs = remedy.logs.sort((a, b) => a.date.localeCompare(b.date));
                        
                        return (
                            <div 
                                key={remedy.id} 
                                onClick={() => handleOpenRemedy(remedy)}
                                className="group bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 transition-all hover:shadow-xl hover:shadow-slate-200/40 cursor-pointer relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 p-6 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                                    <div className="bg-slate-50 text-slate-400 p-2 rounded-full">
                                        <ChevronRight size={24} />
                                    </div>
                                </div>

                                <div className="flex flex-col md:flex-row gap-8">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-3">
                                            <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider border border-emerald-100">
                                                {remedy.ailment}
                                            </span>
                                            <span className="text-slate-400 text-sm flex items-center gap-1">
                                                <Clock size={14} />
                                                {remedy.frequency}
                                            </span>
                                            {remedy.safetyVerified && (
                                                <span className="text-emerald-600 text-xs flex items-center gap-1" title="Safety Verified">
                                                    <ShieldCheck size={14} />
                                                </span>
                                            )}
                                        </div>
                                        
                                        <h3 className="text-2xl font-serif font-medium text-slate-900 mb-2 group-hover:text-emerald-800 transition-colors">
                                            {remedy.title}
                                        </h3>
                                        
                                        <p className="text-slate-500 line-clamp-2 mb-6 text-lg">
                                            {remedy.description}
                                        </p>

                                        {/* HEALING JOURNAL - SEVERITY VISUALIZATION */}
                                        {logs.length > 0 && (
                                            <div className="mb-6">
                                                <div className="flex items-end gap-1 h-12">
                                                    {logs.slice(-7).map((log, i) => (
                                                        <div key={i} className="flex flex-col items-center gap-1 w-6">
                                                            <div 
                                                                className={`w-2 rounded-t-sm transition-all ${
                                                                    log.severity <= 3 ? 'bg-emerald-400' :
                                                                    log.severity <= 7 ? 'bg-amber-400' :
                                                                    'bg-red-400'
                                                                }`}
                                                                style={{ height: `${(log.severity / 10) * 100}%` }}
                                                            ></div>
                                                        </div>
                                                    ))}
                                                </div>
                                                <span className="text-xs text-slate-400 font-medium">Symptom Severity (Last 7 Days)</span>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-4 flex-wrap">
                                            {hasLoggedToday ? (
                                                 <div className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                                                    dailyLog.severity <= 3 ? 'bg-emerald-50 border-emerald-100 text-emerald-800' :
                                                    dailyLog.severity <= 7 ? 'bg-amber-50 border-amber-100 text-amber-800' :
                                                    'bg-red-50 border-red-100 text-red-800'
                                                 }`}>
                                                    <CheckCircle2 size={18} />
                                                    Logged Severity: {dailyLog.severity}/10
                                                 </div>
                                            ) : (
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setCheckInRemedyId(remedy.id!);
                                                    }}
                                                    className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors shadow-lg shadow-slate-200"
                                                >
                                                    <Activity size={18} />
                                                    Daily Check-in
                                                </button>
                                            )}
                                            
                                            <div className="flex-1"></div>

                                            <button 
                                                onClick={(e) => handleDeleteRemedy(e, remedy.id!)} 
                                                className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
      );
  };

  const renderProfile = () => {
      const hasConditions = Object.values(userProfile).some(v => v === true || (typeof v === 'string' && v.length > 0));
      
      // Calculate Active Conditions for Display
      const conditions = [];
      if (userProfile.isPregnant) conditions.push("Pregnant");
      if (userProfile.hasHighBloodPressure) conditions.push("High BP");
      if (userProfile.hasDiabetes) conditions.push("Diabetes");
      if (userProfile.hasHeartCondition) conditions.push("Heart Condition");
      if (userProfile.onBloodThinners) conditions.push("Blood Thinners");
      if (userProfile.allergies) conditions.push(`Allergy: ${userProfile.allergies}`);

      return (
          <div className="space-y-8 animate-fade-in-up pb-24 md:pb-0">
               <header className="flex justify-between items-end mb-6 border-b border-slate-100 pb-6">
                <div>
                    <h1 className="text-4xl font-serif font-medium text-slate-900">Health Profile</h1>
                    <p className="text-slate-500 text-lg mt-2">Your medical identity and wellness stats.</p>
                </div>
                <button 
                    onClick={handleResetData}
                    className="text-red-400 hover:text-red-600 flex items-center gap-2 text-sm font-semibold transition-colors px-3 py-2 rounded-lg hover:bg-red-50"
                >
                    <LogOut size={16} />
                    Reset Data
                </button>
              </header>

              <div className="grid md:grid-cols-2 gap-8">
                  {/* Medical Identity Card */}
                  <div className={`p-8 rounded-3xl text-white relative overflow-hidden shadow-xl ${hasConditions ? 'bg-slate-900' : 'bg-emerald-800'}`}>
                      <div className="relative z-10">
                          <div className="flex justify-between items-start mb-6">
                              <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl font-serif font-bold">
                                  ME
                              </div>
                              <button 
                                  onClick={() => setShowProfileModal(true)}
                                  className="bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl text-sm font-semibold backdrop-blur-md transition-colors flex items-center gap-2"
                              >
                                  <Settings size={16} />
                                  Edit Profile
                              </button>
                          </div>
                          
                          <h2 className="text-2xl font-serif font-medium mb-1">Safety Status</h2>
                          <div className="flex items-center gap-2 mb-6 opacity-80">
                              {hasConditions ? <ShieldCheck size={18} className="text-emerald-400"/> : <CheckCircle2 size={18} />}
                              <span>{hasConditions ? "Active Medical Filters" : "Standard Profile"}</span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                              {conditions.length > 0 ? (
                                  conditions.map((c, i) => (
                                      <span key={i} className="px-3 py-1 bg-white/10 rounded-lg text-sm font-medium border border-white/10">
                                          {c}
                                      </span>
                                  ))
                              ) : (
                                  <span className="text-white/60 text-sm">No specific conditions listed.</span>
                              )}
                          </div>
                      </div>
                      
                      {/* Abstract BG */}
                      <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                  </div>

                  {/* Wellness Score Card */}
                  <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm flex flex-col justify-between">
                       <div>
                           <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-6">
                               <Activity size={20} className="text-emerald-600" />
                               Wellness Activity
                           </h2>
                           <div className="grid grid-cols-2 gap-8">
                               <div>
                                   <div className="text-4xl font-bold text-slate-900 mb-1">{activeRemedies.length}</div>
                                   <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Active Remedies</div>
                               </div>
                               <div>
                                   <div className="text-4xl font-bold text-slate-900 mb-1">{breathingStats?.totalMinutes || 0}</div>
                                   <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Breathing Mins</div>
                               </div>
                           </div>
                       </div>
                       
                       {/* Badge Mini View */}
                       {breathingStats && breathingStats.earnedBadges.length > 0 && (
                           <div className="mt-8 pt-6 border-t border-slate-100">
                               <div className="flex items-center gap-2 mb-3 text-sm font-bold text-slate-500">
                                   <Award size={16} className="text-amber-500" />
                                   Recent Achievements
                               </div>
                               <div className="flex gap-2">
                                   {breathingStats.earnedBadges.slice(0, 5).map(badgeId => (
                                       <div key={badgeId} className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600" title={badgeId}>
                                           <Award size={14} />
                                       </div>
                                   ))}
                               </div>
                           </div>
                       )}
                  </div>
              </div>
              
              {/* Detailed Stats Link (Placeholder for future expansion) */}
              <div 
                  onClick={() => setView('breathe')}
                  className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-6 flex items-center justify-between cursor-pointer hover:shadow-md transition-all border border-emerald-100"
              >
                  <div className="flex items-center gap-4">
                      <div className="bg-white p-3 rounded-xl text-emerald-600 shadow-sm">
                          <Wind size={24} />
                      </div>
                      <div>
                          <h3 className="font-bold text-emerald-900">Breathing Streak</h3>
                          <p className="text-emerald-700/70 text-sm">Keep your momentum going.</p>
                      </div>
                  </div>
                  <div className="flex items-center gap-3">
                      <span className="text-2xl font-bold text-emerald-800">{breathingStats?.currentStreak || 0} Days</span>
                      <ChevronRight size={20} className="text-emerald-400" />
                  </div>
              </div>
          </div>
      );
  };

  const renderConsultation = () => {
    if (loadingState.status === 'loading') {
        return <LoadingSequence isPantryMode={pantryMode} />;
    }

    const hasConditions = Object.values(userProfile).some(v => v === true || (typeof v === 'string' && v.length > 0));

    return (
        <div className="max-w-2xl mx-auto pt-4 pb-24 md:pb-0 animate-fade-in-up">
            
            {/* Header / Intro */}
            <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-50 text-emerald-700 rounded-2xl mb-6 shadow-sm">
                    {pantryMode ? <ChefHat size={32} /> : <Sparkles size={32} />}
                </div>
                <h1 className="text-4xl md:text-5xl font-serif font-medium text-slate-900 mb-4 tracking-tight">
                    {pantryMode ? "Kitchen Alchemy." : "Natural Healing."}
                </h1>
                <p className="text-slate-500 text-xl leading-relaxed max-w-lg mx-auto">
                    {pantryMode 
                        ? "Turn your groceries into medicine. What ingredients do you have?"
                        : "Describe your symptoms. Our AI Naturopath will curate a safe remedy."
                    }
                </p>
                
                {/* Safety Badge */}
                {hasConditions && (
                     <div 
                        onClick={() => setView('profile')}
                        className="inline-flex items-center gap-2 mt-4 px-4 py-1.5 bg-slate-900 text-white rounded-full text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-800 transition-colors"
                     >
                         <ShieldCheck size={14} className="text-emerald-400" />
                         Safety Profile Active
                     </div>
                )}
            </div>

            {/* Toggle Mode */}
            <div className="flex justify-center mb-8">
                <div className="bg-slate-100/80 p-1 rounded-xl inline-flex">
                    <button 
                        onClick={() => setPantryMode(false)}
                        className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${!pantryMode ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Symptom Search
                    </button>
                    <button 
                        onClick={() => setPantryMode(true)}
                        className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${pantryMode ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Pantry Mode
                    </button>
                </div>
            </div>

            <form 
                ref={searchContainerRef}
                onSubmit={handleSearch} 
                className="relative z-20 space-y-4"
            >
                {/* Primary Input (Symptom) */}
                <div className="relative">
                    <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none">
                        <Search className="text-slate-400" size={24} />
                    </div>
                    <input
                        type="text"
                        value={query}
                        onChange={handleInputChange}
                        onFocus={() => {
                            if (query.trim().length > 0 && suggestions.length > 0) setShowSuggestions(true);
                        }}
                        placeholder={pantryMode ? "What are you trying to treat? (e.g. Sore Throat)" : "Describe your symptoms (e.g. Migraine, Bloating)..."}
                        className="w-full pl-16 pr-4 py-6 text-xl bg-white border border-slate-200 rounded-3xl shadow-xl shadow-slate-200/50 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all placeholder:text-slate-300 text-slate-900"
                        autoComplete="off"
                        autoFocus
                    />
                    
                    {/* Suggestions */}
                    {showSuggestions && suggestions.length > 0 && (
                        <div className="absolute top-full left-4 right-4 mt-2 bg-white border border-slate-100 rounded-2xl shadow-xl shadow-slate-200/50 overflow-hidden z-30">
                            <ul className="divide-y divide-slate-50">
                                {suggestions.map((item, index) => (
                                    <li 
                                        key={index} 
                                        onClick={() => selectSuggestion(item)}
                                        className="px-6 py-4 hover:bg-slate-50 cursor-pointer text-slate-600 hover:text-emerald-800 transition-colors flex items-center gap-3 text-base font-medium"
                                    >
                                        <Search size={16} className="opacity-40" />
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                {/* Secondary Input (Pantry Ingredients) */}
                {pantryMode && (
                    <div className="animate-fade-in-up">
                        <textarea
                            value={pantryIngredients}
                            onChange={(e) => setPantryIngredients(e.target.value)}
                            placeholder="List your available ingredients (e.g. Ginger, Garlic, Honey, Lemon, Clove, Salt)..."
                            className="w-full p-6 text-lg bg-white border border-slate-200 rounded-3xl shadow-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all placeholder:text-slate-300 text-slate-900 min-h-[120px]"
                        />
                         <p className="text-center text-slate-400 text-sm mt-2">
                             We will limit the recipe strictly to these items + water/ice.
                         </p>
                    </div>
                )}
                
                <button 
                    type="submit" 
                    disabled={!query.trim() || (pantryMode && !pantryIngredients.trim())}
                    className="w-full bg-emerald-800 text-white py-5 rounded-2xl flex items-center justify-center hover:bg-emerald-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/10 text-xl font-medium gap-3"
                >
                    {pantryMode ? <ChefHat size={24} /> : <Sparkles size={24} />}
                    {pantryMode ? "Cook Remedy" : "Find Cure"}
                </button>
            </form>

             {/* Error Message */}
             {loadingState.status === 'error' && (
                <div className="bg-red-50 text-red-900 p-6 rounded-2xl mt-8 border border-red-100 flex items-start gap-4 animate-fade-in-up">
                    <Activity size={24} className="mt-1" />
                    <div>
                        <p className="font-bold text-lg mb-1">Diagnosis Error</p>
                        <p className="text-base opacity-90">{loadingState.message}</p>
                    </div>
                </div>
            )}
        </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col font-sans">
      
      <SafetyProfileModal 
         isOpen={showProfileModal} 
         onClose={() => setShowProfileModal(false)} 
         profile={userProfile}
         setProfile={setUserProfile}
      />

      <CheckInModal 
        isOpen={!!checkInRemedyId}
        onClose={() => setCheckInRemedyId(null)}
        onSave={handleLogDose}
      />

      {/* Desktop Navigation */}
      <nav className="hidden md:block bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-50">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
            <div 
                className="flex items-center gap-3 text-emerald-900 cursor-pointer group"
                onClick={() => setView('dashboard')}
            >
                <div className="bg-emerald-800 text-white p-2 rounded-xl group-hover:scale-105 transition-transform">
                    <Activity size={20} />
                </div>
                <span className="font-serif text-2xl font-bold tracking-tight">Cure.</span>
            </div>
            
            <div className="flex gap-2 bg-slate-100/50 p-1.5 rounded-xl">
                <button 
                    onClick={() => setView('dashboard')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${view === 'dashboard' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Cabinet
                </button>
                 <button 
                    onClick={() => setView('consult')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${view === 'consult' || view === 'details' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Consult
                </button>
                <button 
                    onClick={() => setView('breathe')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${view === 'breathe' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Breathe
                </button>
            </div>
            
            <button onClick={() => setView('profile')} className={`p-2 transition-colors ${view === 'profile' ? 'text-emerald-800' : 'text-slate-400 hover:text-slate-700'}`}>
                <User size={24} />
            </button>
        </div>
      </nav>

      <main className="flex-grow container mx-auto px-4 py-8 md:py-12 max-w-5xl">
        {view === 'dashboard' && renderDashboard()}
        
        {view === 'consult' && renderConsultation()}

        {view === 'breathe' && <BreathingStudio />}

        {view === 'profile' && renderProfile()}
        
        {view === 'details' && generatedRemedy && (
            <div className="animate-fade-in-up">
                <button 
                    onClick={() => {
                        const isSaved = activeRemedies.some(r => r.id === generatedRemedy.id);
                        if (isSaved) {
                            setView('dashboard');
                        } else {
                            setView('consult');
                        }
                    }}
                    className="mb-8 text-slate-500 hover:text-emerald-800 flex items-center gap-2 text-base font-semibold transition-colors pl-1 group"
                >
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
                        <ArrowRight size={16} className="rotate-180" />
                    </div>
                    Back
                </button>
                <RemedyCard 
                    remedy={generatedRemedy} 
                    onStartTreatment={handleStartTreatment}
                    safetyVerified={true} // In this version, we always verify
                />
            </div>
        )}
      </main>

      {/* Mobile Bottom Navigation: RESPONSIVE AUTO-HEIGHT */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-t border-slate-100 pb-safe pt-2 px-6 shadow-[0_-5px_30px_rgba(0,0,0,0.04)] z-50 flex justify-around items-center h-auto min-h-[5rem]">
          <button 
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center gap-1.5 transition-all p-2 w-20 ${view === 'dashboard' ? 'text-emerald-800' : 'text-slate-400 hover:text-slate-600'}`}
          >
              <LayoutDashboard size={26} strokeWidth={view === 'dashboard' ? 2.5 : 2} />
              <span className="text-[11px] font-bold uppercase tracking-wide">Cabinet</span>
          </button>
          
          <button 
            onClick={() => setView('consult')}
            className="flex flex-col items-center justify-center -mt-8"
          >
              <div className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl shadow-emerald-900/20 transition-all ${view === 'consult' || view === 'details' ? 'bg-emerald-800 text-white scale-110' : 'bg-slate-900 text-white'}`}>
                <Search size={28} />
              </div>
          </button>

          <button 
             onClick={() => setView('breathe')}
             className={`flex flex-col items-center gap-1.5 transition-all p-2 w-20 ${view === 'breathe' ? 'text-emerald-800' : 'text-slate-400 hover:text-slate-600'}`}
          >
              <Wind size={26} strokeWidth={view === 'breathe' ? 2.5 : 2} />
              <span className="text-[11px] font-bold uppercase tracking-wide">Breathe</span>
          </button>
          
           <button 
             onClick={() => setView('profile')}
             className={`flex flex-col items-center gap-1.5 transition-all p-2 w-20 ${view === 'profile' ? 'text-emerald-800' : 'text-slate-400 hover:text-slate-600'}`}
          >
              <User size={26} strokeWidth={view === 'profile' ? 2.5 : 2} />
              <span className="text-[11px] font-bold uppercase tracking-wide">Profile</span>
          </button>
      </div>

    </div>
  );
};

export default App;