import React, { useState, useEffect, useRef } from 'react';
import { Remedy, ChatMessage } from '../types';
import { generateIngredientImage, askRemedyQuestion } from '../services/geminiService';
import { 
  Clock, 
  AlertTriangle, 
  Check,
  CalendarDays,
  Share2,
  Plus,
  FlaskConical,
  ShieldCheck,
  Leaf,
  MessageCircle,
  Send,
  Loader2
} from 'lucide-react';

interface RemedyCardProps {
  remedy: Remedy;
  onStartTreatment?: (remedy: Remedy) => void;
  safetyVerified?: boolean;
}

// Robust Image Component to handle loading and errors
const IngredientImage = ({ name, size = 'small' }: { name: string, size?: 'small' | 'large' }) => {
    const [status, setStatus] = useState<'loading' | 'error' | 'loaded'>('loading');
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    
    useEffect(() => {
        let isMounted = true;

        const fetchImage = async () => {
            setStatus('loading');
            
            // Call Gemini Service for image
            const base64Data = await generateIngredientImage(name);

            if (isMounted) {
                if (base64Data) {
                    setImageSrc(base64Data);
                    setStatus('loaded');
                } else {
                    setStatus('error');
                }
            }
        };

        fetchImage();

        return () => {
            isMounted = false;
        };
    }, [name]);
  
    return (
      <div className="w-full h-full relative overflow-hidden bg-slate-50">
          {/* Loading Skeleton */}
          {status === 'loading' && (
              <div className="absolute inset-0 bg-slate-100 animate-pulse flex items-center justify-center">
                  <Leaf className="text-slate-200 opacity-50" size={size === 'small' ? 16 : 32} />
              </div>
          )}
  
          {/* Fallback State */}
          {status === 'error' && (
             <div className="absolute inset-0 bg-emerald-50 flex items-center justify-center text-emerald-800">
                  <span className={`font-serif font-bold ${size === 'small' ? 'text-sm' : 'text-3xl'}`}>
                      {name.charAt(0).toUpperCase()}
                  </span>
             </div>
          )}
  
          {/* Actual Image */}
          {status === 'loaded' && imageSrc && (
             <img 
                 src={imageSrc} 
                 alt={name}
                 className="w-full h-full object-cover animate-fade-in-up"
                 onError={() => setStatus('error')} // Defensive: If bad base64, switch to error state
             />
          )}
      </div>
    );
};

export const RemedyCard: React.FC<RemedyCardProps> = ({ remedy, onStartTreatment, safetyVerified }) => {
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  
  // Chat State
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen && messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatOpen]);

  const toggleIngredient = (idx: number) => {
    const next = new Set(checkedIngredients);
    if (next.has(idx)) {
      next.delete(idx);
    } else {
      next.add(idx);
    }
    setCheckedIngredients(next);
  };

  const handleShare = async () => {
    const text = `Remedy for ${remedy.ailment}: ${remedy.title}\n(${remedy.origin})\n\nCheck it out on Cure.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: remedy.title,
          text: text,
          url: window.location.href,
        });
      } catch (err) {
        console.log('Error sharing', err);
      }
    } else {
      navigator.clipboard.writeText(text);
      alert("Copied to clipboard!");
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim()) return;

      const userMsg: ChatMessage = { role: 'user', text: input, timestamp: Date.now() };
      setMessages(prev => [...prev, userMsg]);
      setInput('');
      setIsTyping(true);

      const responseText = await askRemedyQuestion(remedy, userMsg.text);
      
      const botMsg: ChatMessage = { role: 'model', text: responseText, timestamp: Date.now() };
      setMessages(prev => [...prev, botMsg]);
      setIsTyping(false);
  };

  const isEmergency = remedy.title.includes("URGENT") || remedy.title.includes("MEDICAL ATTENTION");

  return (
    <div className="w-full max-w-3xl mx-auto pb-24 md:pb-0 animate-fade-in-up">
        <div className={`bg-white rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden border ${isEmergency ? 'border-red-200' : 'border-slate-100'}`}>
            
            {/* Header */}
            <div className={`${isEmergency ? 'bg-red-800' : 'bg-emerald-800'} text-white p-8 md:p-12 relative transition-colors`}>
                <div className="flex justify-between items-start">
                    <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                             <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold tracking-wide uppercase ${isEmergency ? 'bg-red-900/50 text-red-100' : 'bg-emerald-700/50 text-emerald-100'}`}>
                                 {remedy.origin}
                            </div>
                            {safetyVerified && !isEmergency && (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase bg-emerald-400/20 text-emerald-50 border border-emerald-400/30">
                                    <ShieldCheck size={14} />
                                    Safety Verified
                                </div>
                            )}
                        </div>
                       
                        <h1 className="text-3xl md:text-4xl font-serif font-medium leading-tight">
                            {remedy.title}
                        </h1>
                        <p className={`text-xl ${isEmergency ? 'text-red-100' : 'text-emerald-100/80'}`}>
                            Protocol for <span className="font-semibold text-white">{remedy.ailment}</span>
                        </p>
                    </div>
                    {!isEmergency && (
                        <button 
                            onClick={handleShare}
                            className="p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors backdrop-blur-sm"
                        >
                            <Share2 size={24} />
                        </button>
                    )}
                </div>
            </div>

            <div className="p-6 md:p-12 space-y-12">
                
                {/* Mechanism / Why it works */}
                <div className="flex gap-6 items-start">
                    <FlaskConical className="text-emerald-600 flex-shrink-0 mt-1" size={32} />
                    <div>
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Clinical Logic</h3>
                        <p className="text-slate-700 leading-relaxed text-lg font-medium">
                            {remedy.whyItWorks}
                        </p>
                    </div>
                </div>

                <div className="h-px bg-slate-100 w-full"></div>

                {/* Stats */}
                <div className="flex flex-wrap gap-10">
                    <div>
                         <div className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Duration</div>
                         <div className="flex items-center gap-3 text-slate-800 font-medium text-lg">
                             <Clock size={24} className="text-emerald-600" />
                             {remedy.duration}
                         </div>
                    </div>
                    <div>
                         <div className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Dosage Frequency</div>
                         <div className="flex items-center gap-3 text-slate-800 font-medium text-lg">
                             <CalendarDays size={24} className="text-emerald-600" />
                             {remedy.frequency}
                         </div>
                    </div>
                </div>

                {/* Ingredients */}
                <div>
                    <h3 className="text-2xl font-serif font-semibold text-slate-900 mb-6">Required Ingredients</h3>
                    <div className="bg-slate-50 rounded-3xl p-3 border border-slate-100">
                        <ul className="space-y-2">
                            {remedy.ingredients.map((ing, idx) => {
                                const isChecked = checkedIngredients.has(idx);

                                return (
                                    <li 
                                        key={idx} 
                                        onClick={() => toggleIngredient(idx)}
                                        className={`
                                            flex items-center justify-between p-3 md:p-4 rounded-2xl cursor-pointer transition-all group/item
                                            ${isChecked ? 'bg-emerald-50/50' : 'hover:bg-white hover:shadow-sm'}
                                        `}
                                    >
                                        <div className="flex items-center gap-4 md:gap-6 overflow-visible">
                                            {/* Checkbox */}
                                            <div className={`
                                                w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors flex-shrink-0
                                                ${isChecked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}
                                            `}>
                                                {isChecked && <Check size={14} strokeWidth={3} />}
                                            </div>

                                            {/* Ingredient Image with Hover Effect */}
                                            <div className="relative">
                                                <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm flex-shrink-0">
                                                    <IngredientImage name={ing.name} size="small" />
                                                </div>
                                                
                                                {/* Hover Popover (Desktop) */}
                                                <div className="hidden md:block absolute bottom-full left-1/2 -translate-x-1/2 mb-4 w-48 opacity-0 group-hover/item:opacity-100 transition-all duration-300 pointer-events-none z-50 transform translate-y-2 group-hover/item:translate-y-0">
                                                    <div className="bg-white p-2 rounded-2xl shadow-xl shadow-slate-300/50 border border-slate-100">
                                                        <div className="rounded-xl overflow-hidden aspect-square bg-slate-50 mb-2">
                                                            <IngredientImage name={ing.name} size="large" />
                                                        </div>
                                                        <p className="text-center text-xs font-bold text-slate-600 pb-1">{ing.name}</p>
                                                    </div>
                                                    {/* Triangle pointer */}
                                                    <div className="w-3 h-3 bg-white border-r border-b border-slate-100 transform rotate-45 absolute left-1/2 -translate-x-1/2 -bottom-1.5 shadow-sm"></div>
                                                </div>
                                            </div>

                                            {/* Text Content */}
                                            <div className="flex flex-col">
                                                <span className={`font-medium text-lg ${isChecked ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                                    {ing.name}
                                                </span>
                                                {ing.notes && <span className="text-sm text-slate-400">{ing.notes}</span>}
                                            </div>
                                        </div>

                                        <span className="text-sm md:text-base text-slate-500 font-semibold ml-4 text-right bg-white px-3 py-1 rounded-lg border border-slate-100 shadow-sm whitespace-nowrap">
                                            {ing.quantity}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>

                {/* Instructions */}
                <div className="grid md:grid-cols-2 gap-12">
                    <div>
                        <h3 className="text-2xl font-serif font-semibold text-slate-900 mb-6">Preparation</h3>
                        <ol className="space-y-8 relative border-l-2 border-slate-200 ml-3.5">
                            {remedy.preparationSteps.map((step, idx) => (
                                <li key={idx} className="pl-8 relative">
                                    <span className="absolute -left-[9px] top-2.5 w-4 h-4 bg-white border-4 border-slate-300 rounded-full"></span>
                                    <p className="text-slate-700 leading-relaxed text-lg">{step}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                    <div>
                        <h3 className="text-2xl font-serif font-semibold text-slate-900 mb-6">Application</h3>
                        <ul className="space-y-4">
                            {remedy.applicationInstructions.map((step, idx) => (
                                <li key={idx} className="bg-emerald-50/50 p-5 rounded-2xl text-slate-800 leading-relaxed text-lg border border-emerald-100/50">
                                    {step}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Warning */}
                <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100 flex gap-4">
                    <AlertTriangle className="text-amber-600 shrink-0 mt-1" size={24} />
                    <div className="text-amber-900 leading-relaxed">
                        <span className="font-bold block mb-1 text-lg">Contraindications & Safety</span>
                        <ul className="list-disc pl-4 space-y-1 mt-2 text-base">
                            {remedy.precautions.map((p, i) => (
                                <li key={i}>{p}</li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* GAP ANALYSIS FIX: "Ask the Expert" Chat */}
                {!isEmergency && (
                    <div className="mt-8 border-t border-slate-100 pt-8">
                        <button 
                            onClick={() => setChatOpen(!chatOpen)}
                            className="flex items-center gap-3 text-emerald-800 font-bold hover:text-emerald-600 transition-colors mb-6"
                        >
                            <MessageCircle size={24} />
                            {chatOpen ? 'Hide Consultation' : 'Have a question about this remedy?'}
                        </button>

                        {chatOpen && (
                            <div className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden animate-fade-in-up">
                                <div className="h-64 overflow-y-auto p-4 space-y-4 bg-white/50">
                                    {messages.length === 0 && (
                                        <div className="text-center text-slate-400 mt-8 text-sm">
                                            Ask about substitutions, preparation details, or side effects.
                                        </div>
                                    )}
                                    {messages.map((msg, i) => (
                                        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${
                                                msg.role === 'user' 
                                                ? 'bg-slate-900 text-white rounded-br-none' 
                                                : 'bg-emerald-50 text-emerald-900 border border-emerald-100 rounded-bl-none'
                                            }`}>
                                                {msg.text}
                                            </div>
                                        </div>
                                    ))}
                                    {isTyping && (
                                        <div className="flex justify-start">
                                            <div className="bg-emerald-50 p-3 rounded-2xl rounded-bl-none border border-emerald-100">
                                                <Loader2 size={16} className="animate-spin text-emerald-600" />
                                            </div>
                                        </div>
                                    )}
                                    <div ref={messagesEndRef} />
                                </div>
                                <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
                                    <input 
                                        type="text" 
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        placeholder="Type your question..."
                                        className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-2 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={!input.trim() || isTyping}
                                        className="p-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <Send size={18} />
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                )}

                {/* Action Button */}
                {!isEmergency && onStartTreatment && (
                    <div className="pt-2">
                        <button 
                            onClick={() => onStartTreatment(remedy)}
                            className="w-full bg-slate-900 text-white p-5 rounded-2xl font-semibold text-xl hover:bg-slate-800 transition-colors shadow-xl shadow-slate-200 flex items-center justify-center gap-3"
                        >
                            <Plus size={24} />
                            Add to Cabinet
                        </button>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};