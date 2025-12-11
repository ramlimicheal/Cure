export interface Ingredient {
  name: string;
  quantity: string;
  notes?: string;
}

export interface Remedy {
  id?: string; // Unique ID for tracking
  title: string;
  description: string;
  ailment: string;
  origin: string; // e.g., "Traditional Ayurveda", "Mediterranean Folk Remedy"
  ingredients: Ingredient[];
  preparationSteps: string[];
  applicationInstructions: string[];
  duration: string;
  precautions: string[];
  whyItWorks: string;
  frequency: string; // e.g., "3 times a day"
}

export interface LoadingState {
  status: 'idle' | 'loading' | 'success' | 'error';
  message?: string;
}

// User Safety Profile
export interface UserProfile {
  isPregnant: boolean;
  hasHighBloodPressure: boolean;
  hasDiabetes: boolean;
  hasHeartCondition: boolean;
  onBloodThinners: boolean;
  allergies: string;
}

// Tracking Types
export interface DailyLog {
  date: string; // ISO Date string YYYY-MM-DD
  taken: boolean;
  severity: number; // 1-10 scale
  notes?: string;
}

export interface ActiveRemedy extends Remedy {
  startDate: string;
  logs: DailyLog[];
  isActive: boolean;
  safetyVerified?: boolean; // If true, was generated with safety profile active
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

// Gamification / Breathing Stats
export interface BreathingStats {
    totalMinutes: number;
    sessionsCompleted: number;
    currentStreak: number;
    lastPracticeDate: string | null; // YYYY-MM-DD
    earnedBadges: string[]; // Badge IDs
    reminderTime?: string; // HH:MM format
}