import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  addDoc,
  collection,
} from 'firebase/firestore';
import {
  Zap, // Keep Zap, LinkIcon, etc. for the 'Create' view icon, but use emoji in 'Receive' view
  Link as LinkIcon,
  Copy,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';

// ---------------------------------------------------------
// YOUR FIREBASE CONFIGURATION
// ---------------------------------------------------------
const firebaseConfig = {
  apiKey: 'AIzaSyChIaHcNmD3FWSwyVIaJs6rMlts-Cc0lEg',
  authDomain: 'ivy-fuel.firebaseapp.com',
  databaseURL: 'https://ivy-fuel-default-rtdb.firebaseio.com',
  projectId: 'ivy-fuel',
  storageBucket: 'ivy-fuel.appspot.com',
  messagingSenderId: '662990153333',
  appId: '1:662990153333:web:b2c33a247fbf240debfa3c',
  measurementId: 'G-RYCV26CM6J',
};
// ---------------------------------------------------------

// Initialize Firebase (Only once)
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Audio Logic ---
const playNudgeSound = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(300, now);
    osc2.frequency.linearRampToValueAtTime(100, now + 0.2);
    gain2.gain.setValueAtTime(0.1, now);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc2.start(now);
    osc2.stop(now + 0.2);
  } catch (e) {
    console.error(e);
  }
};

export default function NudgeLinkApp() {
  const [user, setUser] = useState(null);

  // State for App Flow
  const [mode, setMode] = useState('loading'); // 'loading', 'create', 'share', 'receive'
  const [senderName, setSenderName] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [receivedNudgeData, setReceivedNudgeData] = useState(null);
  const [isShaking, setIsShaking] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Parse URL for nudgeId
  useEffect(() => {
    const init = async () => {
      // 1. Auth first
      try {
        await signInAnonymously(auth);
      } catch (error) {
        console.error('Auth error', error);
      }
    };

    init();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        checkUrlForNudge();
      }
    });
    return () => unsubscribe();
  }, []);

  const checkUrlForNudge = async () => {
    // Check for ?nudgeId=XYZ
    const params = new URLSearchParams(window.location.search);
    const nudgeId = params.get('nudgeId');

    if (nudgeId) {
      fetchNudge(nudgeId);
    } else {
      setMode('create');
    }
  };

  const fetchNudge = async (nudgeId) => {
    try {
      // Correct Path: nudges/{nudgeId}
      const docRef = doc(db, 'nudges', nudgeId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setReceivedNudgeData(docSnap.data());
        setMode('receive');
        triggerShake();
      } else {
        // Nudge not found, go to create
        setMode('create');
      }
    } catch (err) {
      console.error('Error fetching nudge:', err);
      setMode('create');
    }
  };

  const triggerShake = () => {
    playNudgeSound();
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 800);
  };

  const createNudgeLink = async () => {
    if (!senderName.trim() || !user) return;

    try {
      const nudgesCol = collection(db, 'nudges');

      const docRef = await addDoc(nudgesCol, {
        sender: senderName.trim(),
        createdAt: Date.now(),
        type: 'nudge',
      });

      // Construct the link using the current base URL
      const baseUrl = window.location.origin + window.location.pathname;
      const link = `${baseUrl}?nudgeId=${docRef.id}`;

      setGeneratedLink(link);
      setMode('share');
    } catch (err) {
      console.error('Error creating nudge:', err);
    }
  };

  const copyToClipboard = () => {
    // Use reliable fallback for iframe environments
    const textArea = document.createElement('textarea');
    textArea.value = generatedLink;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    } catch (err) {
      console.error('Fallback: Oops, unable to copy', err);
    }
    document.body.removeChild(textArea);
  };

  const resetApp = () => {
    // clear URL params without reload
    window.history.pushState({}, document.title, window.location.pathname);
    setMode('create');
    setGeneratedLink('');
    setReceivedNudgeData(null);
    setSenderName('');
  };

  // --- CSS for Shake ---
  const shakeStyle = `
    @keyframes violent-shake {
      0% { transform: translate(0, 0) rotate(0deg); }
      10% { transform: translate(-20px, -10px) rotate(-5deg); }
      20% { transform: translate(20px, 10px) rotate(5deg); }
      30% { transform: translate(-20px, 10px) rotate(-5deg); }
      40% { transform: translate(20px, -10px) rotate(5deg); }
      50% { transform: translate(-10px, 0) rotate(0deg); }
      60% { transform: translate(10px, 0) rotate(0deg); }
      70% { transform: translate(-10px, 0) rotate(0deg); }
      80% { transform: translate(10px, 0) rotate(0deg); }
      100% { transform: translate(0, 0) rotate(0deg); }
    }
    .shake-container {
      animation: violent-shake 0.6s cubic-bezier(.36,.07,.19,.97) both;
    }
  `;

  // --- Render Views ---

  if (!user) {
    return (
      <div className="min-h-screen bg-blue-50 flex items-center justify-center text-blue-600 font-sans">
        Loading Messenger Service...
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen font-sans transition-colors duration-500 flex items-center justify-center p-4 overflow-hidden
      ${isShaking ? 'bg-red-100' : 'bg-gradient-to-b from-blue-50 to-blue-100'}
    `}
    >
      <style>{shakeStyle}</style>

      <div
        className={`w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden border border-blue-200 transition-transform duration-100 ${
          isShaking ? 'shake-container' : ''
        }`}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-400 rounded-full border border-green-200 animate-pulse"></div>
            <h1 className="text-white font-bold tracking-wide text-sm uppercase">
              MSN Nudge Service
            </h1>
          </div>
          <Zap size={18} className="text-yellow-300 fill-yellow-300" />
        </div>

        {/* Content Body */}
        <div className="p-8 min-h-[300px] flex flex-col justify-center items-center text-center">
          {mode === 'loading' && (
            <div className="animate-pulse text-gray-400">Connecting...</div>
          )}

          {/* VIEW 1: Create Nudge */}
          {mode === 'create' && (
            <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-6 bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto border-2 border-blue-200">
                {/* Icon for the Create view */}
                <Zap size={32} className="text-blue-500" />
              </div>

              <h2 className="text-xl font-bold text-gray-800 mb-2">
                Send a Nudge
              </h2>
              <p className="text-gray-500 text-sm mb-6">
                Enter your name to generate a link. When your friend opens it,
                their screen will shake violently!
              </p>

              <div className="space-y-3">
                <div className="text-left">
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-1 ml-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g. Alex"
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none transition-all text-gray-800"
                    onKeyDown={(e) => e.key === 'Enter' && createNudgeLink()}
                  />
                </div>
                <button
                  onClick={createNudgeLink}
                  disabled={!senderName.trim()}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-lg transform active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  Generate Link <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* VIEW 2: Share Link */}
          {mode === 'share' && (
            <div className="w-full animate-in fade-in zoom-in duration-300">
              <h2 className="text-lg font-bold text-green-600 mb-2 flex items-center justify-center gap-2">
                Link Created!
              </h2>
              <p className="text-gray-500 text-sm mb-6">
                Copy this link and paste it to your friend on Slack, Discord, or
                Teams.
              </p>

              <div className="bg-gray-100 p-3 rounded-lg border border-gray-300 mb-4 flex items-center gap-2">
                <LinkIcon size={16} className="text-gray-400 shrink-0" />
                <input
                  readOnly
                  value={generatedLink}
                  className="bg-transparent w-full text-xs text-gray-600 outline-none font-mono"
                />
              </div>

              <button
                onClick={copyToClipboard}
                className={`w-full py-3 font-bold rounded-lg shadow-md transition-all mb-3 flex items-center justify-center gap-2
                  ${
                    copyFeedback
                      ? 'bg-green-500 text-white'
                      : 'bg-white border-2 border-blue-600 text-blue-600 hover:bg-blue-50'
                  }`}
              >
                {copyFeedback ? 'Copied!' : 'Copy Link'} <Copy size={16} />
              </button>

              <button
                onClick={resetApp}
                className="text-gray-400 hover:text-gray-600 text-xs underline"
              >
                Create another one
              </button>
            </div>
          )}

          {/* VIEW 3: Receive Nudge (UPDATED WITH EMOJI AND MESSAGE) */}
          {mode === 'receive' && receivedNudgeData && (
            <div className="w-full">
              <div
                className={`mb-6 w-20 h-20 rounded-full flex items-center justify-center mx-auto border-4 transition-all duration-300
                ${
                  isShaking
                    ? 'bg-red-500 border-red-300 scale-110'
                    : 'bg-blue-100 border-blue-200'
                }
              `}
              >
                {/* REPLACED ZAP ICON WITH DEVIL EMOJI */}
                <span className="text-5xl">😈</span>
              </div>

              {/* UPDATED HEADER */}
              <h2 className="text-2xl font-black text-gray-800 mb-1">
                You just got NUDGED! 😂
              </h2>

              {/* UPDATED MESSAGE */}
              <p className="text-gray-600 mb-8">
                <span className="font-bold text-blue-600 text-lg">
                  {receivedNudgeData.sender}
                </span>{' '}
                thought you needed a laugh! Get 'em back!
              </p>

              <div className="flex flex-col gap-3">
                <button
                  onClick={triggerShake}
                  className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg text-sm border border-gray-300"
                >
                  Replay Animation
                </button>

                <button
                  onClick={resetApp}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-md flex items-center justify-center gap-2"
                >
                  <RotateCcw size={18} /> Nudge Back
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 p-3 text-center border-t border-gray-200">
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">
            Classic Messenger Experience
          </p>
        </div>
      </div>
    </div>
  );
}
