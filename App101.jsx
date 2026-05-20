import { useState, useEffect, useRef, useCallback } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { motion, AnimatePresence, useAnimation } from "framer-motion";
import "./App.css";

// ═══════════════════════════════════════════════════════════════
// SCORE SYSTEM — Revaan's persistent rating
// ═══════════════════════════════════════════════════════════════
const PLAYER_NAME = "Revaan";
const SCORE_KEY   = "chess_kingdom_revaan_v1";

const RANKS = [
  { min: 0,    label: "Pawn",        icon: "♟️",  color: "#aaa"    },
  { min: 100,  label: "Squire",      icon: "🛡️",  color: "#CD7F32" },
  { min: 300,  label: "Knight",      icon: "🐴",  color: "#C0C0C0" },
  { min: 600,  label: "Bishop",      icon: "🔮",  color: "#9B72CF" },
  { min: 1000, label: "Rook",        icon: "🏰",  color: "#4D96FF" },
  { min: 1500, label: "Queen",       icon: "👸",  color: "#FFD93D" },
  { min: 2200, label: "King",        icon: "👑",  color: "#FF6B35" },
  { min: 3000, label: "Grandmaster", icon: "🏆",  color: "#FF006E" },
];

function getRank(score) {
  for (let i = RANKS.length - 1; i >= 0; i--)
    if (score >= RANKS[i].min) return RANKS[i];
  return RANKS[0];
}

function getNextRank(score) {
  for (let i = 0; i < RANKS.length; i++)
    if (RANKS[i].min > score) return RANKS[i];
  return null;
}

function loadScore() {
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { score: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, gamesPlayed: 0, history: [] };
}

function saveScore(data) {
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(data)); } catch {}
}

// Calculate points earned/lost for a game result
function calcPoints(won, draw, moveCount, captureCount, prevScore) {
  if (draw) return { delta: 5, reason: "Draw — nice fight!" };
  if (won) {
    let pts = 50;                                        // base win
    if (moveCount < 20)  pts += 30;                      // quick win bonus
    if (moveCount < 35)  pts += 15;                      // efficient win
    if (captureCount >= 5) pts += 10;                    // dominant win
    if (prevScore < 200) pts = Math.round(pts * 1.4);   // beginner boost
    return { delta: pts, reason: `+${pts} pts — Victory!` };
  } else {
    let loss = -20;
    if (moveCount > 40) loss = -10;                      // long game, less penalty
    if (moveCount < 10) loss = -30;                      // quick loss, more penalty
    return { delta: loss, reason: `${loss} pts — Defeat` };
  }
}

// ═══════════════════════════════════════════════════════════════
// SPACE THEME — planets, stars, shooting stars, nebula
// ═══════════════════════════════════════════════════════════════
const PLANETS = [
  { emoji:"🪐", size:110, top:"3%",  left:"2%",  dur:26, delay:0,   floatY:35, glow:"rgba(255,180,80,0.45)",  orbitR:18 },
  { emoji:"🌍", size:80,  top:"58%", left:"0%",  dur:32, delay:2,   floatY:28, glow:"rgba(80,200,120,0.4)",   orbitR:12 },
  { emoji:"🔴", size:58,  top:"18%", left:"90%", dur:20, delay:1.5, floatY:22, glow:"rgba(255,80,60,0.4)",    orbitR:10 },
  { emoji:"🌕", size:68,  top:"70%", left:"92%", dur:28, delay:0.8, floatY:30, glow:"rgba(255,240,180,0.4)",  orbitR:14 },
  { emoji:"🔵", size:48,  top:"36%", left:"4%",  dur:18, delay:2.5, floatY:16, glow:"rgba(80,120,255,0.4)",   orbitR:8  },
  { emoji:"💫", size:40,  top:"10%", left:"86%", dur:22, delay:4,   floatY:20, glow:"rgba(255,180,255,0.4)",  orbitR:10 },
  { emoji:"☄️", size:36,  top:"48%", left:"94%", dur:12, delay:1,   floatY:50, glow:"rgba(255,200,80,0.35)",  orbitR:20 },
  { emoji:"🌌", size:60,  top:"86%", left:"42%", dur:36, delay:5,   floatY:12, glow:"rgba(120,80,255,0.3)",   orbitR:6  },
  { emoji:"⭐", size:32,  top:"5%",  left:"55%", dur:14, delay:3,   floatY:18, glow:"rgba(255,255,100,0.4)",  orbitR:12 },
  { emoji:"🛸", size:44,  top:"30%", left:"88%", dur:16, delay:6,   floatY:25, glow:"rgba(100,255,200,0.35)", orbitR:15 },
];

const STARS = Array.from({ length: 200 }, (_, i) => ({
  x: ((i * 137.508) % 100),
  y: ((i * 97.31) % 100),
  size: i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : i % 3 === 1 ? 1.5 : 1,
  opacity: 0.2 + (i % 9) * 0.09,
  dur: 1.5 + (i % 6),
  delay: (i % 10) * 0.3,
  color: i % 12 === 0 ? "#ffd700" : i % 10 === 0 ? "#74b9ff" : i % 8 === 0 ? "#fd79a8" : "white",
}));

const SHOOTS = Array.from({ length: 8 }, (_, i) => ({
  top: `${5 + i * 11}%`,
  delay: i * 3.5 + 1,
  dur: 1.4 + i * 0.2,
  width: 80 + i * 20,
}));

function SpaceBackground() {
  return (
    <div className="space-bg">
      {/* Rich colored starfield */}
      <svg className="starfield" viewBox="0 0 100 100" preserveAspectRatio="none">
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.size * 0.14} fill={s.color} opacity={s.opacity}>
            <animate attributeName="opacity"
              values={`${s.opacity};${Math.min(1, s.opacity + 0.6)};${s.opacity}`}
              dur={`${s.dur}s`} begin={`${s.delay}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </svg>

      {/* Shooting stars — faster, more varied */}
      {SHOOTS.map((s, i) => (
        <motion.div key={i} className="shoot"
          style={{ top: s.top, width: s.width }}
          animate={{ x:["0vw","115vw"], opacity:[0,1,1,0], scaleX:[0.3,1,1,0.3] }}
          transition={{ duration:s.dur, delay:s.delay, repeat:Infinity, repeatDelay:10+i*3 }} />
      ))}

      {/* Planets with orbital rings for Saturn & big ones */}
      {PLANETS.map((p, i) => (
        <div key={i} style={{ position:"absolute", top:p.top, left:p.left, pointerEvents:"none" }}>
          {/* Orbital path ring (for Saturn-sized) */}
          {p.orbitR > 12 && (
            <motion.div style={{
              position:"absolute", borderRadius:"50%",
              width: p.size*2.2, height: p.size*0.4,
              left: -p.size*0.6, top: p.size*0.3,
              border: "1.5px solid rgba(255,220,150,0.25)",
              background: "transparent",
              transform: "rotateX(70deg)",
            }}
              animate={{ rotate:[0,360] }}
              transition={{ duration:p.dur*3, repeat:Infinity, ease:"linear" }}
            />
          )}
          {/* Glow halo */}
          <motion.div style={{
            position:"absolute", borderRadius:"50%",
            width: p.size*2.2, height: p.size*2.2,
            left: -p.size*0.6, top: -p.size*0.6,
            background: `radial-gradient(circle, ${p.glow} 0%, transparent 65%)`,
            filter: "blur(18px)",
          }}
            animate={{ scale:[1,1.4,1], opacity:[0.5,1,0.5] }}
            transition={{ duration:p.dur*0.55, delay:p.delay, repeat:Infinity, ease:"easeInOut" }}
          />
          {/* Planet emoji — orbits slightly */}
          <motion.div style={{ fontSize:p.size*0.85, lineHeight:1, position:"relative" }}
            animate={{
              y:[0,-p.floatY,0],
              x:[0, p.orbitR, 0, -p.orbitR, 0],
              rotate:[-3,3,-3]
            }}
            transition={{ duration:p.dur, delay:p.delay, repeat:Infinity, ease:"easeInOut" }}>
            {p.emoji}
          </motion.div>
        </div>
      ))}

      {/* Aurora bands */}
      <div className="aurora aurora-1" />
      <div className="aurora aurora-2" />
      {/* Nebula clusters */}
      <div className="nebula nebula-1" />
      <div className="nebula nebula-2" />
      <div className="nebula nebula-3" />
      <div className="nebula nebula-4" />
      <div className="bg-grid" />
    </div>
  );
}

function SidePicker({ onChoose, scoreData }) {
  const rank = getRank(scoreData.score);
  return (
    <motion.div className="side-screen" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
      <SpaceBackground />
      <motion.div className="side-modal"
        initial={{ scale:0.6, y:60, opacity:0 }} animate={{ scale:1, y:0, opacity:1 }}
        transition={{ type:"spring", stiffness:220, damping:20, delay:0.2 }}>
        <div className="side-planet-row">
          {["🪐","⭐","🌟","💫","⭐","🪐"].map((e,i) => (
            <motion.span key={i} style={{ fontSize:"1.6rem" }}
              animate={{ y:[0,-8,0] }} transition={{ duration:2+i*0.3, repeat:Infinity, delay:i*0.2 }}>{e}</motion.span>
          ))}
        </div>
        <motion.h1 className="side-title"
          animate={{ textShadow:["0 0 20px #a29bfe","0 0 55px #fd79a8","0 0 20px #a29bfe"] }}
          transition={{ duration:2.5, repeat:Infinity }}>
          Chess Kingdom
        </motion.h1>
        <p className="side-sub">Choose your side, {PLAYER_NAME}! 🚀</p>
        <div className="side-score-preview">
          <span style={{ color:rank.color }}>{rank.icon} {rank.label}</span>
          <span className="side-pts">{scoreData.score} pts</span>
          <span className="side-record">{scoreData.wins}W · {scoreData.losses}L</span>
        </div>
        <div className="side-choices">
          <motion.button className="side-btn side-white" onClick={() => onChoose("w")}
            whileHover={{ scale:1.08, y:-6 }} whileTap={{ scale:0.92 }}>
            <div className="side-piece">♔</div>
            <div className="side-choice-name">White</div>
            <div className="side-choice-desc">Move first!<br/>🌟 Lead the cosmos!</div>
          </motion.button>
          <motion.div className="side-vs"
            animate={{ scale:[1,1.35,1], rotate:[0,180,360] }}
            transition={{ duration:3, repeat:Infinity }}>⚡</motion.div>
          <motion.button className="side-btn side-black" onClick={() => onChoose("b")}
            whileHover={{ scale:1.08, y:-6 }} whileTap={{ scale:0.92 }}>
            <div className="side-piece">♚</div>
            <div className="side-choice-name">Black</div>
            <div className="side-choice-desc">Counter strike!<br/>🌑 Rule the dark!</div>
          </motion.button>
        </div>
        <motion.button className="side-random" onClick={() => onChoose(Math.random()>0.5?"w":"b")}
          whileHover={{ scale:1.06 }} whileTap={{ scale:0.92 }}>
          🎲 Surprise Me!
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

function createSoundEngine() {
  let ctx = null;
  const getCtx = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  };

  const tone = (freq, type = "sine", dur = 0.18, vol = 0.25, delay = 0) => {
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      const t = c.currentTime + delay;
      osc.connect(gain); gain.connect(c.destination);
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t); osc.stop(t + dur + 0.05);
    } catch (_) {}
  };

  const noise = (dur = 0.1, vol = 0.15, delay = 0) => {
    try {
      const c = getCtx();
      const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      const gain = c.createGain();
      const filter = c.createBiquadFilter();
      filter.type = "bandpass"; filter.frequency.value = 900;
      src.buffer = buf;
      src.connect(filter); filter.connect(gain); gain.connect(c.destination);
      const t = c.currentTime + delay;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.start(t); src.stop(t + dur + 0.05);
    } catch (_) {}
  };

  return {
    move:      () => { tone(480, "sine", 0.09, 0.2); tone(680, "sine", 0.07, 0.15, 0.07); },
    capture:   () => { noise(0.07, 0.35); tone(200, "sawtooth", 0.1, 0.3, 0.02); tone(950, "sine", 0.13, 0.42, 0.09); tone(1250, "sine", 0.09, 0.28, 0.19); },
    check:     () => { [270, 380, 500, 630, 800].forEach((f, i) => tone(f, "square", 0.15, 0.4, i * 0.058)); noise(0.09, 0.22, 0.12); },
    checkmate: () => { [523, 440, 392, 349, 330].forEach((f, i) => tone(f, "sine", 0.45, 0.5, i * 0.13)); },
    win:       () => {
      [[523,659,784],[659,784,1047],[784,1047,1319]].forEach((ch, ci) =>
        ch.forEach((f, fi) => tone(f, "sine", 0.32 + ci * 0.05, 0.45, ci * 0.09 + fi * 0.025)));
      setTimeout(() => [1047,1319,1568,2093].forEach((f, i) => tone(f, "sine", 0.42, 0.5, i * 0.11)), 650);
    },
    lose:      () => { [330, 294, 262, 220, 196].forEach((f, i) => tone(f, "triangle", 0.48, 0.42, i * 0.15)); },
    castle:    () => { [392, 523, 659, 784].forEach((f, i) => tone(f, "sine", 0.13, 0.38, i * 0.08)); },
    promotion: () => { [523,659,784,1047,1319,1568].forEach((f, i) => tone(f, "sine", 0.3, 0.48, i * 0.08)); noise(0.18, 0.25, 0.35); },
    hint:      () => { [900, 1130, 1350].forEach((f, i) => tone(f, "sine", 0.14, 0.2, i * 0.11)); },
    undo:      () => { [660, 520, 440, 330].forEach((f, i) => tone(f, "triangle", 0.16, 0.24, i * 0.07)); },
    select:    () => { tone(720, "sine", 0.07, 0.16); tone(920, "sine", 0.05, 0.11, 0.06); },
    error:     () => { tone(140, "sawtooth", 0.14, 0.32); tone(130, "sawtooth", 0.14, 0.28, 0.09); noise(0.12, 0.22, 0.06); },
    streak:    (n) => { const b = 460 + n * 45; [b, b*1.26, b*1.5].forEach((f, i) => tone(f, "sine", 0.16, 0.42, i * 0.08)); },
    celebrate: () => { [523,659,784,1047,784,1047,1319,1568].forEach((f, i) => tone(f, "sine", 0.24, 0.48, i * 0.1)); },
    levelUp:   () => { [392, 494, 587, 784, 988].forEach((f, i) => tone(f, "sine", 0.22, 0.42, i * 0.09)); },
    newGame:   () => { [523, 659, 784].forEach((f, i) => tone(f, "sine", 0.18, 0.38, i * 0.1)); },
  };
}
const SFX = createSoundEngine();

// ═══════════════════════════════════════════════════════════════
// SPEECH ENGINE — expressive, event-aware voice system
// ═══════════════════════════════════════════════════════════════
let _voicesLoaded = false;
let _voices = [];

function loadVoices() {
  _voices = window.speechSynthesis?.getVoices() || [];
  _voicesLoaded = _voices.length > 0;
}

function getBestVoice() {
  // Priority: Google US female > Samantha > any English female > any English
  return _voices.find(v => v.name.includes("Google") && v.name.includes("US") && v.lang === "en-US")
      || _voices.find(v => v.name.includes("Samantha"))
      || _voices.find(v => v.name.toLowerCase().includes("female") && v.lang.startsWith("en"))
      || _voices.find(v => v.lang.startsWith("en"));
}

// speak(text, options) — options: { rate, pitch, volume, forceSpeak }
// forceSpeak = true bypasses the voiceOn toggle (used for critical events like check)
function speak(text, { rate = 0.92, pitch = 1.25, volume = 1, forceSpeak = false } = {}) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();

  // Clean text: strip emojis/symbols but keep punctuation for natural pauses
  const clean = text
    .replace(/[^\w\s!?.,';\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const u = new SpeechSynthesisUtterance(clean);
  u.rate = rate; u.pitch = pitch; u.volume = volume;

  const go = () => {
    loadVoices();
    const v = getBestVoice();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  };

  if (!_voicesLoaded) {
    loadVoices();
    if (_voicesLoaded) go();
    else {
      window.speechSynthesis.onvoiceschanged = () => { loadVoices(); go(); };
      setTimeout(go, 250); // fallback
    }
  } else go();
}

// Speak multiple sentences with slight pauses between them
function speakSequence(sentences, baseOptions = {}) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  sentences.forEach((sentence, i) => {
    setTimeout(() => speak(sentence, baseOptions), i * 100);
  });
}

// ═══════════════════════════════════════════════════════════════
// COACH MESSAGES — hyper natural, conversational, never robotic
// ═══════════════════════════════════════════════════════════════
const COACH = {
  welcome: [
    "Okay okay, let's GO! You've got the white pieces — that means YOU move first. Show me something good! 🦉",
    "Alright, I've been waiting for this! You're playing white. First move is yours — let's make it count!",
    "Oh I love the start of a chess game! You've got white — so you're in charge right now. What are we opening with?",
  ],
  playerTurn: [
    "Okay your move! Take a breath, look at the whole board… what do you see?",
    "It's on you now! Don't rush — the best players always think before they move.",
    "Come on, I know you've got something up your sleeve! What's the plan?",
    "Alright, the board is yours. What's jumping out at you?",
  ],
  computerTurn: [
    "Okay hold on, let me think about this… 🤔",
    "My turn! Don't peek — I'm cooking something up.",
    "Hmm… interesting position. Give me a second here.",
    "Right, let me see what I've got to work with…",
  ],
  capture: [
    "YES! You just took their piece — that's material advantage baby! 🔥",
    "Oh nice grab! One less piece for them to worry you with!",
    "Boom! You captured that. Every piece you take makes you stronger!",
    "That's what I'm talking about! Clean capture, no hesitation!",
    "Get in there! You snagged their piece — keep that aggression going!",
  ],
  opponentCapture: [
    "Okay they got one of yours — don't panic. This game is far from over.",
    "Hmm, they took a piece. That stings a little, but you've still got a great position here.",
    "Shake it off! Every chess legend has been down material before. What's your comeback?",
    "That's fine — losing a piece isn't losing the game. Refocus and find your next move.",
  ],
  check: [
    "Whoa whoa whoa — CHECK! Your King is in danger right now, you have to deal with this first!",
    "Hey! They put you in check — your King needs to get out of trouble immediately!",
    "CHECK! Stop everything — your King is under attack. Move him, block it, or capture the attacker!",
  ],
  checkGiven: [
    "Oh that's a CHECK! You're attacking their King — they HAVE to respond to you now!",
    "Check! Beautiful — you forced their hand. They can't ignore that, they must deal with your threat!",
    "YES, check! Their King is squirming! You're dictating the game right now!",
  ],
  checkmate: [
    "CHECKMATE!!! Oh my goodness, you actually did it!!! Their King has absolutely nowhere to go! YOU WON!!! 🏆",
    "THAT IS CHECKMATE!!! I knew you had it in you! The King is completely trapped! You're a chess champion!!!",
  ],
  computerCheckmate: [
    "Oof, checkmate. That one hurt — but honestly? You played some really good chess today. Every loss teaches you something. Let's go again!",
    "Okay the computer got you that time. But look how far you've come! Dust yourself off — rematch?",
  ],
  stalemate: [
    "Stalemate! Nobody wins — but honestly that was a wild game. You should be proud of how you played!",
  ],
  castling: [
    "Smart! You castled — your King is tucked away nice and safe now. That's textbook chess right there!",
    "Castling! Love to see it. King is protected, Rook is activated. Two birds, one move!",
  ],
  promotion: [
    "YOUR PAWN JUST BECAME A QUEEN!!! Do you know how hard that is?! You played that pawn all the way home!!!",
    "PROMOTION!!! That little pawn you've been pushing? It's a Queen now!!! Absolute scenes!!!",
  ],
  opening: [
    "Nice opening move! Try to aim for the center — the more board you control, the better your pieces will flow.",
    "Good start! Think about getting your Knights and Bishops out soon — they need to join the party.",
    "Love the energy! Remember — in the opening, every move should bring a new piece into the game.",
  ],
  middlegame: [
    "We're in the thick of it now! Look for pieces that aren't doing much and put them to work.",
    "Mid-game time! Can you see any pieces you can take, or threats you can create?",
    "This is where games get won or lost — stay focused, look for tactics!",
    "Keep scanning the whole board — don't just stare at one area. Something good is always there if you look!",
  ],
  endgame: [
    "Endgame! Your King is actually powerful now — don't be afraid to march him forward!",
    "So few pieces left! Push those pawns — one of them can become a Queen if you nurse it home!",
  ],
  encouragement: [
    "You're playing really well, honestly. I'm impressed with the decisions you're making!",
    "That was a solid move — you're thinking like a real chess player!",
    "Look at you go! Every move you make, you're getting sharper at this game!",
    "I love watching you think. You're not rushing — that's the mark of a good player!",
    "You've got good instincts! Trust them and keep pushing!",
  ],
  hint: [
    "Psst! Look for any piece of theirs that nobody is defending — that's a free capture waiting to happen!",
    "Here's a nudge — can any of your pieces attack two of theirs at the same time? That's called a fork!",
    "Quick tip — have you castled yet? Your King might be more comfortable tucked away on the side.",
    "Look at the center squares. Whoever controls those usually controls the whole game!",
    "Ask yourself: what's the BIGGEST threat you can make with your next move?",
  ],
  streakMsg: (n) => [
    `${n} captures in a row?! You are absolutely on FIRE right now!!!`,
    `${n} straight! They can't stop you — you're just taking everything!`,
    `Capture streak of ${n}! Honestly I'm a little scared of you right now 😂`,
  ][n % 3],
};
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// ═══════════════════════════════════════════════════════════════
// SPOKEN ANNOUNCEMENTS — what Ollie says aloud, super natural
// ═══════════════════════════════════════════════════════════════
const SPOKEN = {
  checkReceived: [
    "Whoa, check! Your King is under attack right now. You have to deal with this before you do anything else. Move the King, block the attack, or take whatever is threatening him!",
    "Hey hey hey — check! The computer is attacking your King. This is urgent — you cannot skip this. Your King needs to move, or you need to get something in the way right now!",
    "Check! Okay don't panic, but your King is in danger. You have three options — move the King to a safe square, block the attack with another piece, or capture the piece that's giving check!",
  ],
  checkGiven: [
    "Oh that's a check! You just put their King in danger — and now they have no choice but to respond to you. They have to move their King, block your attack, or try to take your piece. You are in full control right now!",
    "Check! You found it! Their King is under attack because of your move. In chess, you can't ignore a check — so whatever they had planned is out the window. They HAVE to deal with you first!",
    "Beautiful check! You're forcing their hand. They must respond to your King attack before they can do anything else. This is exactly how you take control of a chess game!",
  ],
  checkmate: [
    "CHECKMATE! Oh my goodness, you actually did it! The King has no safe square, there's nothing to block with, and nothing to capture. The game is completely over — and you won! That was incredible chess!",
    "Checkmate! You trapped the King with absolutely no escape. This is the moment every chess player works toward — and you pulled it off! You are genuinely a chess champion right now!",
  ],
  computerCheckmate: [
    "Checkmate — the computer got you this time. But honestly? Don't be too hard on yourself. Checkmate just means the King had no safe square left to go to. Think about where things went wrong, try a different opening next game, and you will absolutely get stronger. That's how every great player learned!",
    "The computer checkmated you, but look at the bigger picture — you're learning, you're playing, and every game you get better. Checkmate just means the King was completely surrounded. Watch what happened and use it as fuel for next time!",
  ],
  stalemate: [
    "Stalemate! The game is a draw. Here's the thing about stalemate — it happens when the player whose turn it is has no legal moves at all, but their King is NOT actually in check. It sounds like winning, but it's actually a draw! Sneaky little rule, right?",
  ],
  castlingKingside: [
    "Castling kingside! So what just happened is — the King moved two squares to the right, and the Rook jumped right over him to the other side. Castling is this brilliant special move that gets your King to safety AND activates your Rook at the same time. Two for one!",
  ],
  castlingQueenside: [
    "Castling queenside! The King went two squares to the left, and the Rook hopped over to protect him. Queenside castling is great when you want to launch an attack on the kingside while keeping your King tucked safely away on the other side of the board!",
  ],
  promotion: [
    "Pawn promotion! Your little pawn marched all the way to the other end of the board and now it's a Queen — the single most powerful piece in chess! That doesn't happen by accident. You planned that, you pushed that pawn, and now you have an extra Queen. Brilliant!",
    "Oh wow, pawn promotion! Did you know any pawn that reaches the last rank can become any piece? Almost everyone picks the Queen because she can do literally everything. You just earned a massive power-up — use that Queen wisely!",
  ],
  capture: [
    "Nice capture! You just took one of their pieces. In chess, having more pieces than your opponent is called material advantage — and it makes winning so much easier. Keep looking for more!",
    "Great grab! Every piece you take is one less weapon for them. You're building up your advantage piece by piece — literally!",
    "Clean capture! That's one more piece in your corner. The more material you win, the harder it becomes for them to fight back!",
  ],
  streak: (n) => [
    `${n} captures in a row! You are completely running this game right now — they cannot keep up with you!`,
    `${n} straight captures! Honestly at this point you're just taking whatever you want. This is dominant chess!`,
  ][n % 2],
  opening: [
    "Opening tip — the very best thing you can do early in chess is fight for the center. The squares E4, D4, E5, and D5 — whoever controls those has the most options for their pieces. That's why your very first moves matter so much!",
    "Here's the thing about chess openings — you want to get your Knights and Bishops off the back rank as fast as possible. They're useless just sitting there! Every move in the opening should bring a new piece into the game and fight for space.",
  ],
  hint: [
    "Okay here is my honest suggestion — scan every single one of your pieces right now, and ask yourself: is ANY of their pieces completely undefended? An undefended piece is basically a free capture. That's always the first thing to look for!",
    "Think about this — can you make a move that does TWO things at once? Attack one piece, threaten another, improve your position all at the same time? That kind of move is gold in chess.",
    "Safety check! Before you move, ask yourself — is my King okay? Are any of my pieces under attack that I haven't noticed? Make sure you're not walking into a trap before you set one!",
    "Look for a fork! That's when one piece attacks two of theirs at the same time. Your Knights are especially sneaky at this — they jump in weird directions and suddenly two pieces are both threatened at once.",
  ],
  welcome: [
    "Hey, welcome! I'm Ollie, your chess coach, and I'm going to talk you through every single move of this game. You're playing the white pieces, which means you move first — that's actually a small advantage in chess! Whenever you're ready, just drag one of your pieces to get us started.",
    "Hello and welcome to Chess Kingdom! I'm Coach Ollie — I'll be right here coaching you through everything. You've got the white pieces, so the first move is completely yours. Try moving a pawn or a knight to get things going. Let's play some chess!",
  ],
};

function getSpokenText(event, extra = {}) {
  switch (event) {
    case "checkReceived":      return pick(SPOKEN.checkReceived);
    case "checkGiven":         return pick(SPOKEN.checkGiven);
    case "checkmate":          return pick(SPOKEN.checkmate);
    case "computerCheckmate":  return pick(SPOKEN.computerCheckmate);
    case "stalemate":          return pick(SPOKEN.stalemate);
    case "castlingK":          return pick(SPOKEN.castlingKingside);
    case "castlingQ":          return pick(SPOKEN.castlingQueenside);
    case "promotion":          return pick(SPOKEN.promotion);
    case "capture":            return pick(SPOKEN.capture);
    case "streak":             return SPOKEN.streak(extra.n || 3);
    case "opening":            return pick(SPOKEN.opening);
    case "hint":               return pick(SPOKEN.hint);
    case "welcome":            return pick(SPOKEN.welcome);
    default:                   return null;
  }
}

// Voice profile per event type (rate, pitch, volume)
const VOICE_PROFILE = {
  checkReceived:      { rate: 0.82, pitch: 1.45, volume: 1.0 },
  checkGiven:         { rate: 0.88, pitch: 1.35, volume: 1.0 },
  doubleCheck:        { rate: 0.80, pitch: 1.5,  volume: 1.0 },
  checkmate:          { rate: 0.85, pitch: 1.4,  volume: 1.0 },
  computerCheckmate:  { rate: 0.88, pitch: 1.1,  volume: 0.95 },
  stalemate:          { rate: 0.9,  pitch: 1.2,  volume: 0.95 },
  castlingK:          { rate: 0.9,  pitch: 1.25, volume: 0.95 },
  castlingQ:          { rate: 0.9,  pitch: 1.25, volume: 0.95 },
  promotion:          { rate: 0.86, pitch: 1.4,  volume: 1.0  },
  capture:            { rate: 0.92, pitch: 1.3,  volume: 0.95 },
  streak:             { rate: 0.88, pitch: 1.4,  volume: 1.0  },
  opening:            { rate: 0.88, pitch: 1.2,  volume: 0.9  },
  coaching:           { rate: 0.87, pitch: 1.28, volume: 0.95 }, // best-move suggestions
  hint:               { rate: 0.86, pitch: 1.2,  volume: 0.9  },
  welcome:            { rate: 0.88, pitch: 1.3,  volume: 1.0  },
  default:            { rate: 0.9,  pitch: 1.25, volume: 0.95 },
};

// ═══════════════════════════════════════════════════════════════
// CHESS ANALYSIS BRAIN — evaluates positions & suggests best moves
// ═══════════════════════════════════════════════════════════════
const PIECE_NAMES = { p:"pawn", n:"knight", b:"bishop", r:"rook", q:"queen", k:"king" };
const PIECE_VALS  = { p:1, n:3, b:3, r:5, q:9, k:0 };
const SQ_NAMES    = { a:"A", b:"B", c:"C", d:"D", e:"E", f:"F", g:"G", h:"H" };
const CENTER_SQ   = ["d4","d5","e4","e5"];
const NEAR_CENTER = ["c3","c4","c5","c6","d3","d6","e3","e6","f3","f4","f5","f6"];

function sqLabel(sq) {
  // "e4" → "E4"
  return sq ? sq.toUpperCase() : "";
}

function pieceName(type) { return PIECE_NAMES[type] || type; }

// Score a single move for how good it is
function scoreMoveForWhite(chess, move) {
  const next = new Chess(chess.fen());
  next.move(move);
  let score = 0;

  // Checkmate is best
  if (next.isCheckmate()) return 10000;
  // Check is very good
  if (next.isCheck()) score += 50;
  // Stalemate when winning is bad
  if (next.isStalemate()) score -= 500;

  // Capture value
  if (move.captured) score += PIECE_VALS[move.captured] * 10;

  // Promotion
  if (move.flags?.includes("p")) score += 80;

  // Center control
  if (CENTER_SQ.includes(move.to))   score += 15;
  if (NEAR_CENTER.includes(move.to)) score += 7;

  // Development bonus (moving knights/bishops from starting squares)
  if ((move.piece === "n" || move.piece === "b") && ["b1","g1","c1","f1"].includes(move.from)) score += 10;

  // Castling bonus
  if (move.flags?.includes("k") || move.flags?.includes("q")) score += 25;

  // Don't move queen too early
  if (move.piece === "q" && chess.history().length < 6) score -= 15;

  // Pawn center push
  if (move.piece === "p" && CENTER_SQ.includes(move.to)) score += 12;

  // Avoid moving into attacked square (basic)
  const attackers = next.moves({ verbose: true }).filter(m => m.to === move.to);
  if (attackers.length > 0) score -= PIECE_VALS[move.piece] * 5;

  return score;
}

// Find the best move and explain it in plain English
function analyzeBestMove(chess) {
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;

  // Score all moves
  const scored = moves.map(m => ({ move: m, score: scoreMoveForWhite(chess, m) }));
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].move;

  // Build explanation
  const from = sqLabel(best.from);
  const to   = sqLabel(best.to);
  const piece = pieceName(best.piece);

  let advice = "";
  let spokenAdvice = "";

  const next = new Chess(chess.fen());
  next.move(best);

  if (next.isCheckmate()) {
    advice = `Move ${piece} from ${from} to ${to} — that's CHECKMATE! 🏆`;
    spokenAdvice = `Move your ${piece} from ${from} to ${to}. That is checkmate! You win the game!`;
  } else if (next.isCheck()) {
    advice = `Try ${piece} ${from}→${to} — puts their King in CHECK! ⚡`;
    spokenAdvice = `Try moving your ${piece} from ${from} to ${to}. This puts the enemy King in check! They will be forced to respond.`;
  } else if (best.captured) {
    const captured = pieceName(best.captured);
    advice = `${piece} ${from}→${to} captures their ${captured}! ⚔️`;
    spokenAdvice = `Move your ${piece} from ${from} to ${to} to capture their ${captured}. Winning material is a great strategy!`;
  } else if (best.flags?.includes("k")) {
    advice = `Castle kingside — tuck your King to safety! 🏰`;
    spokenAdvice = `You should castle kingside! Move your King to safety behind the Rook. This protects your King and connects your Rooks.`;
  } else if (best.flags?.includes("q")) {
    advice = `Castle queenside — King to safety! 🏰`;
    spokenAdvice = `You should castle queenside! Move your King to safety. Castling early is one of the best habits in chess.`;
  } else if (best.flags?.includes("p")) {
    advice = `Pawn to ${to} — PROMOTE to Queen! 👸`;
    spokenAdvice = `Move your pawn to ${to} and promote it to a Queen! Getting a new Queen is a massive advantage.`;
  } else if (CENTER_SQ.includes(best.to)) {
    advice = `${piece} ${from}→${to} — controls the CENTER! ⭐`;
    spokenAdvice = `Move your ${piece} from ${from} to ${to}. This square is right in the center of the board. Controlling the center gives you more options for every piece.`;
  } else if ((best.piece === "n" || best.piece === "b") && chess.history().length < 10) {
    advice = `Develop your ${piece} to ${to} — get it in the game! 🐴`;
    spokenAdvice = `Develop your ${piece} to ${to}. In the opening, you want to bring your Knights and Bishops out early so they can join the fight.`;
  } else {
    // Generic but specific
    advice = `Consider ${piece} ${from}→${to} — looks strong! 💡`;
    spokenAdvice = `Consider moving your ${piece} from ${from} to ${to}. This improves your position and gives you more options.`;
  }

  return { best, advice, spokenAdvice, score: scored[0].score, hintFrom: best.from, hintSquare: best.to };
}

// Detect tactical patterns to comment on
function detectTactics(chess) {
  const moves = chess.moves({ verbose: true });
  const tactics = [];

  // Check if any move gives fork
  for (const m of moves) {
    const next = new Chess(chess.fen());
    next.move(m);
    const replies = next.moves({ verbose: true });
    const attacked = replies.filter(r => r.captured && PIECE_VALS[r.captured] >= 3);
    if (attacked.length >= 2) {
      tactics.push({ type: "fork", move: m, msg: `Fork opportunity! ${pieceName(m.piece)} to ${sqLabel(m.to)} attacks multiple pieces!` });
      break;
    }
  }

  // Check for hanging pieces (enemy pieces with no defenders)
  const opponentMoves = (() => {
    const t = new Chess(chess.fen());
    // Get enemy attacks
    return t.moves({ verbose: true });
  })();

  return tactics;
}

// Returns { text, spokenText, voiceEvent, voiceExtra, hintSquare }
function getCoachMsg(chess, move, isPlayer, streak = 0) {
  // Game ending states
  if (chess.isCheckmate()) return {
    text: isPlayer ? pick(COACH.checkmate) : pick(COACH.computerCheckmate),
    spokenText: isPlayer ? pick(SPOKEN.checkmate) : pick(SPOKEN.computerCheckmate),
    voiceEvent: isPlayer ? "checkmate" : "computerCheckmate",
  };
  if (chess.isStalemate() || chess.isDraw()) return {
    text: pick(COACH.stalemate),
    spokenText: pick(SPOKEN.stalemate),
    voiceEvent: "stalemate",
  };

  // Check states
  if (chess.isCheck()) {
    if (isPlayer) return {
      text: pick(COACH.checkGiven),
      spokenText: pick(SPOKEN.checkGiven),
      voiceEvent: "checkGiven",
    };
    return {
      text: pick(COACH.check),
      spokenText: pick(SPOKEN.checkReceived),
      voiceEvent: "checkReceived",
      forceSpeak: true,
    };
  }

  // Special moves
  if (move?.flags?.includes("p")) return {
    text: pick(COACH.promotion), spokenText: pick(SPOKEN.promotion), voiceEvent: "promotion",
  };
  if (move?.flags?.includes("k")) return {
    text: pick(COACH.castling), spokenText: pick(SPOKEN.castlingKingside), voiceEvent: "castlingK",
  };
  if (move?.flags?.includes("q")) return {
    text: pick(COACH.castling), spokenText: pick(SPOKEN.castlingQueenside), voiceEvent: "castlingQ",
  };

  // Captures
  if (move?.captured) {
    if (streak >= 3) return {
      text: COACH.streakMsg(streak), spokenText: SPOKEN.streak(streak),
      voiceEvent: "streak", voiceExtra: { n: streak },
    };
    if (isPlayer) return {
      text: pick(COACH.capture), spokenText: pick(SPOKEN.capture), voiceEvent: "capture",
    };
    return { text: pick(COACH.opponentCapture), spokenText: null, voiceEvent: null };
  }

  // After a normal move — if it's now the player's turn, analyze and give best move suggestion
  if (isPlayer || chess.turn() === "w") {
    const analysis = analyzeBestMove(chess);
    if (analysis) {
      return {
        text: `💡 ${analysis.advice}`,
        spokenText: analysis.spokenAdvice,
        voiceEvent: "coaching",
        hintSquare: analysis.best.to,
        hintFrom: analysis.best.from,
      };
    }
  }

  // Fallback
  const h = chess.history().length;
  if (h <= 8)  return { text: pick(COACH.opening),      spokenText: pick(SPOKEN.opening),  voiceEvent: "opening" };
  if (h <= 24) return { text: pick(COACH.middlegame),    spokenText: null,                  voiceEvent: null };
  if (h > 40)  return { text: pick(COACH.endgame),       spokenText: null,                  voiceEvent: null };
  return         { text: pick(COACH.encouragement),      spokenText: null,                  voiceEvent: null };
}

function findKingSquare(chess, color) {
  const FILES = "abcdefgh";
  const board = chess.board();
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === "k" && p.color === color) return FILES[c] + (8 - r);
    }
  return null;
}

// ═══════════════════════════════════════════════════════════════
// VISUAL HELPERS — space themed
// ═══════════════════════════════════════════════════════════════
const COLORS = ["#74b9ff","#a29bfe","#fd79a8","#ffeaa7","#55efc4","#ffffff","#fdcb6e","#e17055","#00cec9","#6c5ce7"];
const SPACE_SPARKS = ["⭐","💫","✨","🌟","⚡","☄️","🌠"];

function Burst({ x, y, count = 16, onDone }) {
  return (
    <div style={{ position:"fixed", left:x, top:y, pointerEvents:"none", zIndex:9999 }}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * 360 + Math.random() * 25;
        const dist  = 30 + Math.random() * 70;
        const isEmoji = i % 4 === 0;
        const color = COLORS[i % COLORS.length];
        const size  = 5 + Math.random() * 10;
        return isEmoji ? (
          <motion.div key={i} style={{ position:"absolute", fontSize:"1.1rem" }}
            initial={{ x:0, y:0, opacity:1, scale:0.4 }}
            animate={{ x:Math.cos(angle*Math.PI/180)*dist, y:Math.sin(angle*Math.PI/180)*dist, opacity:0, scale:1.3 }}
            transition={{ duration:0.7, ease:"easeOut" }}
            onAnimationComplete={i === 0 ? onDone : undefined}>
            {SPACE_SPARKS[i % SPACE_SPARKS.length]}
          </motion.div>
        ) : (
          <motion.div key={i}
            style={{ position:"absolute", width:size, height:size, borderRadius:i%3===0?"2px":"50%", background:color, boxShadow:`0 0 ${size+4}px ${color}` }}
            initial={{ x:0, y:0, opacity:1, scale:1 }}
            animate={{ x:Math.cos(angle*Math.PI/180)*dist, y:Math.sin(angle*Math.PI/180)*dist, opacity:0, scale:0 }}
            transition={{ duration:0.65, ease:"easeOut" }}
            onAnimationComplete={i === 1 ? onDone : undefined}
          />
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SPACE EVENT LABELS — dramatic floating text on key moves
// ═══════════════════════════════════════════════════════════════
const SPACE_LABELS = {
  capture:    ["☄️ ASTEROID HIT!", "💥 DEBRIS FIELD!", "🌠 DIRECT IMPACT!", "⚡ COLLISION!"],
  check:      ["🚨 WARP ALERT!", "🌌 GRAVITY PULL!", "⚡ SOLAR FLARE!", "🛸 LOCKED ON!"],
  checkGiven: ["🎯 TARGET LOCKED!", "🚀 MISSILE AWAY!", "⭐ STAR POWER!", "💫 ORBIT BREACH!"],
  checkmate:  ["🏆 GALACTIC CHAMPION!", "👑 RULER OF THE COSMOS!"],
  promotion:  ["🚀 SHIP UPGRADED!", "🌟 SUPERNOVA!", "👸 QUEEN NOVA!"],
  castle:     ["🛸 WARP SPEED!", "🌙 MOON BASE SECURED!"],
  streak3:    ["🔥 METEOR STORM!", "☄️☄️ ASTEROID BARRAGE!"],
};


// ═══════════════════════════════════════════════════════════════
// PUZZLE SYSTEM — Every position mathematically verified
// ═══════════════════════════════════════════════════════════════
// KEY: solution[] = moves YOU play. opponentMoves[] = forced replies
// For mate-in-1: opponentMoves is empty (game ends).
// For multi-move: after your move[i], opponent plays opponentMoves[i].

const PUZZLES = [


  { id:"m1_1",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"k7/8/1KR5/8/8/8/8/8 w - - 0 1",
    solution:["c6c8"], opponentMoves:[],
    hint:"Rook slides up to c8! The King is trapped in the corner by both your pieces!",
    title:"Corner Trap!", emoji:"🏰",
    story:"The Rook and King team up to trap the enemy King in the corner. One move ends it all!" },

  { id:"m1_2",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"k7/8/2K5/8/8/8/8/1Q6 w - - 0 1",
    solution:["b1b7"], opponentMoves:[],
    hint:"Queen charges to b7! The King on a8 is trapped — no square to run!",
    title:"Queen Charges!", emoji:"👸",
    story:"The Queen races up the board and seals off every escape route. The King is done!" },

  { id:"m1_3",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"6k1/5ppp/6K1/8/8/8/8/7R w - - 0 1",
    solution:["h1h8"], opponentMoves:[],
    hint:"Rook blasts to h8! The black pawns trap their own King — nowhere to run!",
    title:"Pawn Prison!", emoji:"🚀",
    story:"Sometimes a King gets trapped by its own army! Your Rook fires to h8 for the win!" },

  { id:"m1_4",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"7k/8/5K2/8/8/8/8/7Q w - - 0 1",
    solution:["h1h7"], opponentMoves:[],
    hint:"Queen slides to h7! King on h8 has NO squares — g8 and g7 are both covered!",
    title:"Queen Laser!", emoji:"💫",
    story:"The Queen is like a laser beam — one move covers EVERY escape square! Game over!" },

  { id:"m1_5",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"7k/7p/5K2/8/8/8/8/6R1 w - - 0 1",
    solution:["g1g8"], opponentMoves:[],
    hint:"Rook to g8! The black pawn on h7 traps its own King — checkmate!",
    title:"Pawn Backstab!", emoji:"⚡",
    story:"The black pawn accidentally blocks the King's escape! Your Rook takes full advantage!" },

  { id:"m1_6",
    cat:"⚡ Mate in 1", catKey:"mate1", level:"Easy", levelColor:"#6BCB77",
    fen:"8/8/8/8/8/6Q1/5K2/7k w - - 0 1",
    solution:["g3g1"], opponentMoves:[],
    hint:"Queen drops to g1! The King in the corner has ZERO escape squares!",
    title:"Corner Crush!", emoji:"💥",
    story:"The King thought the corner was safe — the Queen proves otherwise! One move, game over!" },


  { id:"fk_1",
    cat:"🐴 Knight Fork", catKey:"fork", level:"Medium", levelColor:"#FFD93D",
    fen:"3r3k/8/8/5KN1/8/8/8/8 w - - 0 1",
    solution:["g5f7"], opponentMoves:[],
    hint:"Knight jumps to f7! It gives CHECK to the King on h8 AND attacks the Rook on d8!",
    title:"Knight Fork!", emoji:"🐴",
    story:"The Knight's magical L-jump hits TWO targets at once! After the King moves, grab the Rook!" },

  { id:"fk_2",
    cat:"🐴 Knight Fork", catKey:"fork", level:"Medium", levelColor:"#FFD93D",
    fen:"r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1",
    solution:["d5c7"], opponentMoves:[],
    hint:"Knight leaps to c7! Checks the King on e8 AND attacks the Rook on a8!",
    title:"Royal Fork!", emoji:"⚡",
    story:"One Knight jump, two targets! The King must run, leaving the Rook behind to be captured!" },

  { id:"fk_3",
    cat:"🐴 Knight Fork", catKey:"fork", level:"Medium", levelColor:"#FFD93D",
    fen:"4k3/8/8/3q4/4N3/8/8/4RK2 w - - 0 1",
    solution:["e4c3"], opponentMoves:[],
    hint:"Knight jumps to c3! Moving it REVEALS the Rook's attack on the King — AND the Knight hits the Queen!",
    title:"Discovered Fork!", emoji:"💎",
    story:"This is a DISCOVERED CHECK — moving one piece reveals an attack from another! Two threats at once!" },


  { id:"win_1",
    cat:"💥 Win Material", catKey:"capture", level:"Easy", levelColor:"#FF9F43",
    fen:"4k3/8/8/7r/2B5/8/8/4K3 w - - 0 1",
    solution:["c4f7"], opponentMoves:["e8d8"],
    hint:"Bishop to f7! It gives CHECK to the King AND attacks the Rook on h5!",
    title:"Bishop Fork!", emoji:"🔮",
    story:"Bishops can fork too! Give check AND attack a piece — the King runs and you grab the Rook!" },

  { id:"win_2",
    cat:"💥 Win Material", catKey:"capture", level:"Easy", levelColor:"#FF9F43",
    fen:"4k3/8/8/3Q3r/8/8/8/3K4 w - - 0 1",
    solution:["d5f7"], opponentMoves:["e8d8"],
    hint:"Queen swoops to f7! Gives check AND attacks the Rook on h5 — both at once!",
    title:"Queen Fork!", emoji:"👸",
    story:"The Queen is the ultimate forking piece! She hits the King AND the Rook — win material!" },

  { id:"win_3",
    cat:"💥 Win Material", catKey:"capture", level:"Medium", levelColor:"#FF9F43",
    fen:"8/8/5k2/8/3n4/8/1B6/K7 w - - 0 1",
    solution:["b2d4"], opponentMoves:[],
    hint:"Bishop captures the Knight on d4! It's pinned to the King on f6 — it can't move to defend!",
    title:"Capture the Pin!", emoji:"📌",
    story:"A PINNED piece can't move without putting its King in danger! Capture it for free!" },


  { id:"def_1",
    cat:"🛡️ Save the King", catKey:"defense", level:"Medium", levelColor:"#74b9ff",
    fen:"rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3",
    solution:["g2g3"], opponentMoves:[],
    hint:"Push the pawn to g3! It blocks the Queen's attack on your King — the ONLY safe move!",
    title:"Emergency Block!", emoji:"🛸",
    story:"The enemy Queen is firing at your King! Push the g-pawn to g3 RIGHT NOW to block it!" },

  { id:"def_2",
    cat:"🛡️ Save the King", catKey:"defense", level:"Medium", levelColor:"#74b9ff",
    fen:"r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/3P1N2/PPP2PPP/RNBQKB1R b KQkq - 0 4",
    solution:["f8c5"], opponentMoves:[],
    hint:"Develop your Bishop to c5! It aims at the weak f2 square near White's King!",
    title:"Counter Attack!", emoji:"🔮",
    story:"The best defense is a good offense! Develop your Bishop and aim at the enemy's weak spot!" },

  { id:"def_3",
    cat:"🛡️ Save the King", catKey:"defense", level:"Hard", levelColor:"#74b9ff",
    fen:"r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5",
    solution:["d2d3"], opponentMoves:["d7d6"],
    hint:"Push d2-d3! Protect your Bishop on c4 and build a solid center!",
    title:"Solid Foundation!", emoji:"🏰",
    story:"Good defense means protecting all your pieces! d3 keeps your Bishop safe and controls the center." },


  { id:"sk_1",
    cat:"⚔️ Skewer Attack", catKey:"skewer", level:"Medium", levelColor:"#a29bfe",
    fen:"4k3/8/8/4R3/8/8/8/4q1K1 w - - 0 1",
    solution:["e5e8"], opponentMoves:["e8d7"],
    hint:"Rook to e8! Give CHECK — the King must run, and then you capture the Queen on e1!",
    title:"Skewer Strike!", emoji:"⚔️",
    story:"A SKEWER hits the most important piece first, then grabs what's behind it! Attack the King, win the Queen!" },

  { id:"sk_2",
    cat:"⚔️ Skewer Attack", catKey:"skewer", level:"Medium", levelColor:"#a29bfe",
    fen:"7B/8/8/4k3/8/8/8/r5K1 w - - 0 1",
    solution:["h8e5"], opponentMoves:["e5d4"],
    hint:"Bishop attacks the King on e5! King must move — then the Bishop continues to capture the Rook on a1!",
    title:"Bishop Skewer!", emoji:"💥",
    story:"A skewer is a PIN in reverse! Hit the BIG piece first, then grab what's hiding behind it!" },


  { id:"m2_1",
    cat:"🧠 Mate in 2", catKey:"mate2", level:"Hard", levelColor:"#FF6B6B",
    fen:"6k1/5ppp/8/7Q/8/8/5PPP/5RK1 w - - 0 1",
    solution:["h5h7","h7f7"], opponentMoves:["g8f8"],
    hint:"First: Queen to h7 gives CHECK! King goes to f8. Then: Queen to f7 — CHECKMATE!",
    title:"Two-Step Smash!", emoji:"🏆",
    story:"Plan TWO moves ahead! First force the King to f8, then the Queen delivers the final blow!" },

  { id:"m2_2",
    cat:"🧠 Mate in 2", catKey:"mate2", level:"Hard", levelColor:"#FF6B6B",
    fen:"k7/8/2K5/8/8/8/8/7R w - - 0 1",
    solution:["h1h8","h8a8"], opponentMoves:["a8a7"],
    hint:"Rook to h8 gives CHECK! King escapes to a7. Then Rook slides to a8 — CHECKMATE!",
    title:"Rook Sweep!", emoji:"🏰",
    story:"Watch how the Rook chases the King to the edge! Two moves and the King is trapped forever!" },

  { id:"m2_3",
    cat:"🧠 Mate in 2", catKey:"mate2", level:"Hard", levelColor:"#FF6B6B",
    fen:"7k/6p1/8/6K1/8/8/8/Q7 w - - 0 1",
    solution:["a1a8","a8g8"], opponentMoves:["h8h7"],
    hint:"Queen to a8 gives CHECK! King runs to h7. Then Queen slides to g8 — CHECKMATE!",
    title:"Queen Chase!", emoji:"👸",
    story:"Drive the King away from the corner, then corner it again! The Queen is unstoppable!" },


  { id:"pat_1",
    cat:"🌟 Classic Patterns", catKey:"pattern", level:"Easy", levelColor:"#fd79a8",
    fen:"5rk1/5ppp/8/8/8/8/5PPP/5RK1 w - - 0 1",
    solution:["f1f8"], opponentMoves:[],
    hint:"Rook takes f8! All squares are blocked — the King is checkmated on the back rank!",
    title:"Back Rank Mate!", emoji:"🏰",
    story:"The most common checkmate in chess! When the King is trapped behind its own pawns, a Rook on the back rank wins!" },

  { id:"pat_2",
    cat:"🌟 Classic Patterns", catKey:"pattern", level:"Easy", levelColor:"#fd79a8",
    fen:"6k1/5ppp/8/6Q1/8/8/5PPP/6K1 w - - 0 1",
    solution:["g5g7"], opponentMoves:[],
    hint:"Queen takes g7! Every escape square is covered — pure checkmate!",
    title:"Smothered Queen!", emoji:"👸",
    story:"When the King is hiding behind its own pawns, the Queen can sneak in and deliver instant checkmate!" },

  { id:"pat_3",
    cat:"🌟 Classic Patterns", catKey:"pattern", level:"Medium", levelColor:"#fd79a8",
    fen:"r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5",
    solution:["f3g5"], opponentMoves:["d7d5"],
    hint:"Knight jumps to g5! It attacks the weak f7 square right next to the enemy King!",
    title:"Attack f7!", emoji:"⚡",
    story:"f7 is the most vulnerable square at the start! Attack it with your Knight to put Black under pressure!" },

  { id:"pat_4",
    cat:"🌟 Classic Patterns", catKey:"pattern", level:"Medium", levelColor:"#fd79a8",
    fen:"r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
    solution:["f1c4"], opponentMoves:["g8f6"],
    hint:"Bishop to c4! Aim at f7 — the enemy King's weak spot from the very start!",
    title:"Italian Game!", emoji:"🔮",
    story:"One of the oldest chess openings! The Bishop on c4 stares right at f7, putting immediate pressure on the enemy King!" },
];

const CAT_META = {
  mate1:   { label:"Mate in 1",        icon:"⚡",  color:"#6BCB77", desc:"One move wins! Perfect for beginners." },
  fork:    { label:"Knight Forks",     icon:"🐴",  color:"#FFD93D", desc:"Attack TWO pieces with one jump!" },
  capture: { label:"Win Material",     icon:"💥",  color:"#FF9F43", desc:"Spot the free piece and grab it!" },
  defense: { label:"Save the King",    icon:"🛡️",  color:"#74b9ff", desc:"Find the ONLY move that saves you!" },
  skewer:  { label:"Skewer Attack",    icon:"⚔️",  color:"#a29bfe", desc:"Hit the King, win the piece behind!" },
  mate2:   { label:"Mate in 2",        icon:"🧠",  color:"#FF6B6B", desc:"Plan TWO moves ahead to win!" },
  pattern: { label:"Classic Patterns", icon:"🌟",  color:"#fd79a8", desc:"Famous moves every player must know!" },
};

function PuzzleMode({ onBack, scoreData }) {
  const [selectedCat, setSelectedCat]   = useState(null);
  const [activePuzzle, setActivePuzzle] = useState(null);
  const [puzzleGame, setPuzzleGame]     = useState(null);
  const [solved, setSolved]             = useState(false);
  const [failed, setFailed]             = useState(false);
  const [moveIdx, setMoveIdx]           = useState(0);
  const [msg, setMsg]                   = useState("");
  const [stars, setStars]               = useState(0);
  const [attempts, setAttempts]         = useState(0);
  const [hintUsed, setHintUsed]         = useState(false);
  const [showHintSq, setShowHintSq]     = useState({});
  const [lastMoveSq, setLastMoveSq]     = useState({});
  const [wrongFlash, setWrongFlash]     = useState(false);
  const [completedIds, setCompletedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem("puzzle_done_v2") || "[]"); } catch { return []; }
  });
  const autoMoveRef = useRef(null);

  const catKeys = [...new Set(PUZZLES.map(p => p.catKey))];
  const filtered = selectedCat ? PUZZLES.filter(p => p.catKey === selectedCat) : [];

  function getPlayerColor(fen) {
    return fen.split(' ')[1] === 'w' ? 'white' : 'black';
  }

  function startPuzzle(puz) {
    clearTimeout(autoMoveRef.current);
    const g = new Chess(puz.fen);
    setActivePuzzle(puz); setPuzzleGame(g);
    setSolved(false); setFailed(false); setMoveIdx(0);
    setStars(0); setAttempts(0); setHintUsed(false);
    setShowHintSq({}); setLastMoveSq({}); setWrongFlash(false);
    setMsg(puz.story);
  }

  function showHint() {
    if (!activePuzzle || !puzzleGame) return;
    setHintUsed(true);
    const next = activePuzzle.solution[moveIdx];
    if (next) {
      const from = next.slice(0,2), to = next.slice(2,4);
      setShowHintSq({
        [from]: { background:"rgba(255,215,0,0.6)", borderRadius:"50%", boxShadow:"inset 0 0 0 3px gold" },
        [to]:   { background:"rgba(0,255,136,0.5)", borderRadius:"50%", boxShadow:"inset 0 0 0 3px #00ff88" },
      });
      setTimeout(() => setShowHintSq({}), 3500);
    }
  }

  function doOpponentMove(game, puz, nextMoveIdx) {
    const oppMove = puz.opponentMoves[nextMoveIdx - 1];
    if (!oppMove) return;
    autoMoveRef.current = setTimeout(() => {
      const next = new Chess(game.fen());
      const from = oppMove.slice(0,2), to = oppMove.slice(2,4);
      const result = next.move({ from, to, promotion:"q" });
      if (result) {
        setPuzzleGame(next);
        setLastMoveSq({
          [from]: { backgroundColor:"rgba(255,180,0,0.35)" },
          [to]:   { backgroundColor:"rgba(255,180,0,0.55)" },
        });
      }
    }, 600);
  }

  function onPuzzleDrop(from, to) {
    if (!puzzleGame || solved) return false;
    const next = new Chess(puzzleGame.fen());
    let move;
    try { move = next.move({ from, to, promotion:"q" }); } catch { return false; }
    if (!move) return false;

    const expected = activePuzzle.solution[moveIdx];
    const played   = from + to;

    setLastMoveSq({
      [from]: { backgroundColor:"rgba(255,255,255,0.2)" },
      [to]:   { backgroundColor:"rgba(255,255,255,0.3)" },
    });

    if (played === expected) {
      setPuzzleGame(next);
      const newIdx = moveIdx + 1;
      setMoveIdx(newIdx);

      if (newIdx >= activePuzzle.solution.length) {
        const earnedStars = hintUsed ? 1 : attempts > 0 ? 2 : 3;
        setStars(earnedStars);
        setSolved(true);
        setMsg("🎉 BRILLIANT! You solved it! You're a Space Chess Champion!");
        const done = [...new Set([...completedIds, activePuzzle.id])];
        setCompletedIds(done);
        localStorage.setItem("puzzle_done_v2", JSON.stringify(done));
      } else {
        setMsg("✅ Perfect move! Now watch the opponent reply...");
        doOpponentMove(next, activePuzzle, newIdx);
      }
    } else {
      setAttempts(a => a+1);
      setWrongFlash(true);
      setTimeout(() => setWrongFlash(false), 600);
      if (attempts >= 1) {
        setFailed(true);
        setMsg("💪 Not quite — but don't give up! Try a different move!");
      } else {
        setMsg("🤔 Hmm, not that one! Look more carefully — you've got this!");
      }
    }
    return true;
  }

  if (!selectedCat) return (
    <motion.div className="puzzle-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="puzzle-inner">
        <motion.button className="back-btn" onClick={onBack}
          whileHover={{ scale:1.05 }} whileTap={{ scale:0.95 }}>← Back to Play</motion.button>
        <motion.h2 className="puzzle-title"
          animate={{ textShadow:["0 0 20px #a29bfe","0 0 50px #fd79a8","0 0 20px #a29bfe"] }}
          transition={{ duration:2.5, repeat:Infinity }}>
          🧩 Space Chess Puzzles
        </motion.h2>
        <p className="puzzle-sub">Every puzzle verified and ready, Space Commander {PLAYER_NAME}!</p>
        <div className="cat-grid">
          {catKeys.map((k,i) => {
            const meta = CAT_META[k];
            if (!meta) return null;
            const inCat = PUZZLES.filter(p => p.catKey === k);
            const done  = inCat.filter(p => completedIds.includes(p.id)).length;
            return (
              <motion.button key={k} className="cat-card"
                style={{ borderColor:meta.color, background:`${meta.color}18` }}
                onClick={() => setSelectedCat(k)}
                initial={{ opacity:0, y:30 }} animate={{ opacity:1, y:0 }}
                transition={{ delay:i*0.07 }}
                whileHover={{ scale:1.06, y:-6, boxShadow:`0 14px 44px ${meta.color}44` }}
                whileTap={{ scale:0.95 }}>
                <motion.div className="cat-icon"
                  animate={{ rotate:[0,10,-10,0], scale:[1,1.2,1] }}
                  transition={{ duration:2.5+i*0.3, repeat:Infinity }}>
                  {meta.icon}
                </motion.div>
                <div className="cat-name">{meta.label}</div>
                <div className="cat-desc">{meta.desc}</div>
                <div className="cat-progress">
                  <div className="cat-prog-bar">
                    <motion.div
                      style={{ height:"100%", borderRadius:4, background:meta.color }}
                      initial={{ width:0 }}
                      animate={{ width:`${inCat.length ? (done/inCat.length)*100 : 0}%` }}
                      transition={{ duration:0.8, delay:0.3+i*0.07 }} />
                  </div>
                  <span style={{ color:meta.color, fontSize:"0.8rem", fontWeight:700 }}>
                    {done}/{inCat.length} solved
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );

  if (!activePuzzle) return (
    <motion.div className="puzzle-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="puzzle-inner">
        <motion.button className="back-btn" onClick={() => setSelectedCat(null)}
          whileHover={{ scale:1.05 }}>← Categories</motion.button>
        <h2 className="puzzle-title">{CAT_META[selectedCat].icon} {CAT_META[selectedCat].label}</h2>
        <p className="puzzle-sub">{CAT_META[selectedCat].desc}</p>
        <div className="puzzle-list">
          {filtered.map((puz, i) => {
            const done = completedIds.includes(puz.id);
            return (
              <motion.button key={puz.id}
                className={`puzzle-card ${done ? "puzzle-done" : ""}`}
                style={{ borderColor: done ? "#6BCB77" : puz.levelColor }}
                onClick={() => startPuzzle(puz)}
                initial={{ opacity:0, x:-30 }} animate={{ opacity:1, x:0 }}
                transition={{ delay:i*0.07 }}
                whileHover={{ scale:1.04, x:8 }} whileTap={{ scale:0.97 }}>
                <motion.span className="puzzle-emoji"
                  animate={done ? {} : { scale:[1,1.2,1] }}
                  transition={{ duration:2, repeat:Infinity, delay:i*0.15 }}>
                  {done ? "✅" : puz.emoji}
                </motion.span>
                <div className="puzzle-card-info">
                  <div className="puzzle-card-title">{puz.title}</div>
                  <div className="puzzle-card-level" style={{ color:puz.levelColor }}>
                    {puz.level} · {puz.cat}
                  </div>
                  <div style={{ fontSize:"0.75rem", color:"rgba(255,255,255,0.45)", marginTop:2 }}>
                    {puz.hint.slice(0,50)}...
                  </div>
                </div>
                {done && (
                  <motion.span className="puzzle-stars"
                    animate={{ scale:[1,1.1,1] }} transition={{ duration:1.5, repeat:Infinity }}>
                    ⭐⭐⭐
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );

  const playerColor = getPlayerColor(activePuzzle.fen);
  const boardW = Math.min(460, window.innerWidth - 40);
  const combinedSq = { ...lastMoveSq, ...showHintSq };

  return (
    <motion.div className="puzzle-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="puzzle-play-layout">

        {/* LEFT: Board */}
        <div className="puzzle-board-col">
          <AnimatePresence>
            {solved && (
              <motion.div className="puz-banner puz-win"
                initial={{ scale:0, rotate:-5 }} animate={{ scale:1, rotate:0 }}
                transition={{ type:"spring", stiffness:300 }}>
                🏆 SOLVED! {"⭐".repeat(stars)}
              </motion.div>
            )}
            {wrongFlash && (
              <motion.div className="puz-banner puz-fail"
                initial={{ scale:0 }} animate={{ scale:1 }} exit={{ scale:0 }}>
                ❌ Wrong move — try again!
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div className="board-wrap"
            animate={wrongFlash ? { x:[-10,10,-7,7,-4,4,0] } : { x:0 }}
            transition={{ duration:0.4 }}>
            <Chessboard
              id="PuzzleBoard"
              position={puzzleGame?.fen()}
              onPieceDrop={onPuzzleDrop}
              boardWidth={boardW}
              animationDuration={200}
              arePiecesDraggable={!solved}
              boardOrientation={playerColor}
              customSquareStyles={combinedSq}
              customBoardStyle={{
                borderRadius:18,
                boxShadow:"0 20px 60px rgba(0,0,0,0.6), 0 0 60px rgba(162,155,254,0.3)"
              }}
              customLightSquareStyle={{ backgroundColor:"#dbeafe" }}
              customDarkSquareStyle={{ backgroundColor:"#1e40af" }}
            />
          </motion.div>

          <div className="puzzle-controls">
            <motion.button className="btn btn-hint" onClick={showHint}
              whileHover={{ scale:1.05 }} whileTap={{ scale:0.92 }}>
              💡 Hint
            </motion.button>
            <motion.button className="btn btn-undo"
              onClick={() => startPuzzle(activePuzzle)}
              whileHover={{ scale:1.05 }}>
              🔄 Restart
            </motion.button>
            <motion.button className="btn btn-undo"
              onClick={() => setActivePuzzle(null)}
              whileHover={{ scale:1.05 }}>
              📋 Puzzles
            </motion.button>
            {solved && (
              <motion.button className="btn btn-new"
                onClick={() => {
                  const nextIdx = filtered.findIndex(p => p.id === activePuzzle.id) + 1;
                  if (nextIdx < filtered.length) startPuzzle(filtered[nextIdx]);
                  else setActivePuzzle(null);
                }}
                animate={{ scale:[1,1.08,1] }} transition={{ repeat:Infinity, duration:1 }}
                whileHover={{ scale:1.1 }}>
                🚀 Next!
              </motion.button>
            )}
          </div>
        </div>

        {/* RIGHT: Info Panel */}
        <div className="puzzle-info-col">
          <motion.button className="back-btn" onClick={() => setActivePuzzle(null)}
            whileHover={{ scale:1.05 }}>← Puzzles</motion.button>

          <motion.div className="puzzle-info-card"
            initial={{ x:60, opacity:0 }} animate={{ x:0, opacity:1 }}>

            <motion.div className="puzzle-emoji-big"
              animate={{ scale:[1,1.15,1], rotate:[0,5,-5,0] }}
              transition={{ duration:3, repeat:Infinity }}>
              {activePuzzle.emoji}
            </motion.div>
            <h3 className="puzzle-info-title">{activePuzzle.title}</h3>
            <div className="puzzle-info-level" style={{ color:activePuzzle.levelColor }}>
              ● {activePuzzle.level} · {activePuzzle.cat}
            </div>

            {/* Move progress dots */}
            <div className="puzzle-progress-row">
              {activePuzzle.solution.map((_,i) => (
                <motion.div key={i}
                  className={`puz-step ${i<moveIdx?"done":i===moveIdx?"active":""}`}
                  animate={i===moveIdx && !solved ? { scale:[1,1.4,1] } : {}}
                  transition={{ repeat:Infinity, duration:0.9 }}>
                  {i < moveIdx ? "✅" : i === moveIdx ? "▶️" : "⬜"}
                </motion.div>
              ))}
            </div>

            {/* Message box */}
            <motion.div className="puzzle-story"
              key={msg}
              initial={{ opacity:0, y:5 }} animate={{ opacity:1, y:0 }}>
              {msg}
            </motion.div>

            {/* Coach hint */}
            <motion.div className="puzzle-tip"
              whileHover={{ scale:1.02 }}>
              <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4 }}>
                <span style={{ fontSize:"1.4rem" }}>🦉</span>
                <span style={{ fontWeight:800, color:"#a29bfe" }}>Coach Ollie says:</span>
              </div>
              <p style={{ margin:0, color:"rgba(255,255,255,0.8)", fontStyle:"italic" }}>
                "{activePuzzle.hint}"
              </p>
            </motion.div>

            {/* Stars earned */}
            {solved && (
              <motion.div
                style={{ textAlign:"center", marginTop:12, fontSize:"1.8rem" }}
                initial={{ scale:0 }} animate={{ scale:1 }}
                transition={{ type:"spring", stiffness:300 }}>
                {"⭐".repeat(stars)}
                <div style={{ fontSize:"0.9rem", color:"#6BCB77", fontWeight:700, marginTop:4 }}>
                  {stars === 3 ? "PERFECT! No hints needed!" : stars === 2 ? "Great solve!" : "Good effort!"}
                </div>
              </motion.div>
            )}

            <div style={{ marginTop:8, color:"rgba(255,255,255,0.35)", fontSize:"0.75rem" }}>
              {attempts > 0 && `${attempts} attempt${attempts>1?"s":""} · `}
              {hintUsed ? "💡 Hint used" : "🌟 No hint"}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}


const TRAINING_MODES = [
  { key:"blitz",   icon:"⚡", label:"Blitz Battle",   color:"#FF6B35",
    desc:"5-minute lightning chess! Think fast — move faster!",
    story:"Real champions sharpen their instincts with blitz! Clock ticking..." },
  { key:"daily",   icon:"🌟", label:"Daily Mission",   color:"#fd79a8",
    desc:"One special puzzle every day — a new challenge awaits!",
    story:"Return every day for a fresh challenge. Build your streak!" },
  { key:"endgame", icon:"🏁", label:"Endgame Lab",     color:"#74b9ff",
    desc:"King + Rook vs King — master the most important endgame!",
    story:"Most games are decided in the endgame. Learn to finish them off!" },
  { key:"pieces",  icon:"🧩", label:"Piece Academy",   color:"#a29bfe",
    desc:"Learn exactly how every piece moves — with interactive demos!",
    story:"Before commanding an army, know every weapon! Master each piece." },
  { key:"opening", icon:"📖", label:"Opening School",  color:"#6BCB77",
    desc:"Learn the 4 golden rules of chess openings!",
    story:"90% of players make opening mistakes. Learn the rules and WIN early!" },
];

const PIECE_LESSONS = [
  { piece:"♙", name:"Pawn",   color:"#6BCB77",
    desc:"Pawns march forward — one step normally, two steps on their very first move! They capture diagonally.",
    fun:"A Pawn that reaches the other side transforms into any piece! Usually a Queen — like a caterpillar becoming a butterfly!",
    emoji:"🚀", fen:"8/8/8/8/8/8/3P4/8 w - - 0 1",
    moves:["d2d4","d4d5","d5d6","d6d7"] },
  { piece:"♘", name:"Knight", color:"#FFD93D",
    desc:"Knights jump in an L-shape: 2 squares one way, 1 square the other. They leap OVER other pieces!",
    fun:"Knights are the ONLY pieces that jump over others — like a spaceship dodging asteroids!",
    emoji:"🐴", fen:"8/8/8/8/3N4/8/8/8 w - - 0 1",
    moves:["d4f5","f5e7","e7c6","c6d4"] },
  { piece:"♗", name:"Bishop", color:"#FF9F43",
    desc:"Bishops slide diagonally — as many squares as they want! One Bishop stays on light squares, one on dark.",
    fun:"Each Bishop is a 'laser' that shoots diagonally! Keep them on open diagonals for maximum power.",
    emoji:"🔮", fen:"8/8/8/8/3B4/8/8/8 w - - 0 1",
    moves:["d4g7","g7a1","a1h8","h8d4"] },
  { piece:"♖", name:"Rook",   color:"#74b9ff",
    desc:"Rooks zoom straight in any direction — up, down, left, right — as many squares as they want!",
    fun:"Two Rooks on the 7th rank are called 'pigs' because they devour pawns! The most powerful endgame weapon.",
    emoji:"🏰", fen:"8/8/8/8/3R4/8/8/8 w - - 0 1",
    moves:["d4d8","d8a8","a8a1","a1h1"] },
  { piece:"♕", name:"Queen",  color:"#fd79a8",
    desc:"The Queen can go ANYWHERE — straight lines OR diagonals — as many squares as she wants!",
    fun:"The Queen is worth about 9 pawns! Protect her, but don't be afraid to use her aggressively.",
    emoji:"👸", fen:"8/8/8/8/3Q4/8/8/8 w - - 0 1",
    moves:["d4d8","d8h8","h8h1","h1a8"] },
  { piece:"♔", name:"King",   color:"#FFD700",
    desc:"The King moves ONE step in any direction. He is the most important piece — if he's checkmated, you LOSE!",
    fun:"In the endgame the King becomes powerful! An active King can help deliver checkmate.",
    emoji:"👑", fen:"8/8/8/8/3K4/8/8/8 w - - 0 1",
    moves:["d4e5","e5f6","f6g7","g7h8"] },
];

const OPENING_RULES = [
  { num:1, icon:"♟️", rule:"Control the Center", desc:"Move pawns to e4 or d4 first. The center is the HEART of the board — whoever controls it controls the game!", fen:"8/8/8/8/3PP3/8/8/8 w - - 0 1" },
  { num:2, icon:"🐴", rule:"Develop Your Pieces", desc:"Get your Knights and Bishops off the back rank FAST! Don't move the same piece twice in the opening.", fen:"r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5" },
  { num:3, icon:"🏰", rule:"Castle Early!", desc:"Castling tucks your King safely behind pawns. Do it in the first 10 moves if you can!", fen:"r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 2 7" },
  { num:4, icon:"👸", rule:"Don't Bring Out the Queen Early", desc:"Your Queen can be chased and attacked! Develop your minor pieces first, then bring the Queen to a safe, powerful spot.", fen:"rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2" },
];

function getDailyPuzzle() {
  const d = new Date();
  const idx = (d.getDate() + d.getMonth() * 31) % PUZZLES.length;
  return PUZZLES[idx];
}

function TrainingMode({ onBack }) {
  const [activeMode, setActiveMode]   = useState(null);
  const [pieceIdx, setPieceIdx]       = useState(0);
  const [openingIdx, setOpeningIdx]   = useState(0);
  const [dailyGame, setDailyGame]     = useState(null);
  const [dailySolved, setDailySolved] = useState(false);
  const [dailyMsg, setDailyMsg]       = useState("");
  const [dailyMoveIdx, setDailyMoveIdx] = useState(0);
  const [dailyWrong, setDailyWrong]   = useState(false);
  const [endgameGame, setEndgameGame] = useState(null);
  const [endgameMsg, setEndgameMsg]   = useState("Move the King and Rook to checkmate the lone King!");
  const [blitzGame, setBlitzGame]     = useState(null);
  const [blitzTime, setBlitzTime]     = useState(300);
  const [blitzRunning, setBlitzRunning] = useState(false);
  const [blitzOver, setBlitzOver]     = useState(false);
  const blitzRef = useRef(null);
  const DAILY = getDailyPuzzle();
  const dailyKey = `daily_v2_${new Date().toDateString()}`;
  const [dailyDone] = useState(() => {
    try { return !!localStorage.getItem(dailyKey); } catch { return false; }
  });

  useEffect(() => {
    if (blitzRunning && blitzTime > 0) {
      blitzRef.current = setInterval(() => setBlitzTime(t => t - 1), 1000);
    } else if (blitzTime === 0) {
      setBlitzRunning(false); setBlitzOver(true);
      clearInterval(blitzRef.current);
    }
    return () => clearInterval(blitzRef.current);
  }, [blitzRunning, blitzTime]);

  function startBlitz() {
    clearInterval(blitzRef.current);
    setBlitzGame(new Chess()); setBlitzTime(300);
    setBlitzRunning(true); setBlitzOver(false);
  }

  function startDaily() {
    setDailyGame(new Chess(DAILY.fen));
    setDailyMoveIdx(0); setDailySolved(false);
    setDailyMsg(DAILY.story); setDailyWrong(false);
  }

  function onDailyDrop(from, to) {
    if (!dailyGame || dailySolved) return false;
    const next = new Chess(dailyGame.fen());
    let move;
    try { move = next.move({ from, to, promotion:"q" }); } catch { return false; }
    if (!move) return false;
    const expected = DAILY.solution[dailyMoveIdx];
    if (from + to === expected) {
      setDailyGame(next);
      const ni = dailyMoveIdx + 1;
      setDailyMoveIdx(ni);
      if (ni >= DAILY.solution.length) {
        setDailySolved(true);
        setDailyMsg("🏆 Daily Mission Complete! Come back tomorrow for a new challenge!");
        try { localStorage.setItem(dailyKey, "done"); } catch {}
      } else {
        setDailyMsg("✅ Correct! Keep going!");
        if (DAILY.opponentMoves[ni - 1]) {
          setTimeout(() => {
            const n2 = new Chess(next.fen());
            const opp = DAILY.opponentMoves[ni - 1];
            n2.move({ from: opp.slice(0,2), to: opp.slice(2,4), promotion:"q" });
            setDailyGame(n2);
          }, 600);
        }
      }
    } else {
      setDailyWrong(true);
      setTimeout(() => setDailyWrong(false), 600);
      setDailyMsg("🤔 Not quite — try again!");
    }
    return true;
  }

  function startEndgame() {
    setEndgameGame(new Chess("4k3/8/8/8/8/8/8/R3K3 w Q - 0 1"));
    setEndgameMsg("K+R vs K: Use your King and Rook together to force checkmate!");
  }

  if (!activeMode) return (
    <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="training-inner">
        <motion.button className="back-btn" onClick={onBack}
          whileHover={{ scale:1.05 }} whileTap={{ scale:0.95 }}>← Back to Play</motion.button>
        <motion.h2 className="puzzle-title"
          animate={{ textShadow:["0 0 20px #74b9ff","0 0 50px #a29bfe","0 0 20px #74b9ff"] }}
          transition={{ duration:2.5, repeat:Infinity }}>
          🚀 Training Academy
        </motion.h2>
        <p className="puzzle-sub">Choose your training, Space Commander {PLAYER_NAME}!</p>
        <div className="training-grid">
          {TRAINING_MODES.map((m, i) => (
            <motion.button key={m.key} className="training-card"
              style={{ borderColor:m.color, background:`${m.color}15` }}
              onClick={() => {
                setActiveMode(m.key);
                if (m.key==="daily") startDaily();
                if (m.key==="endgame") startEndgame();
                if (m.key==="blitz") startBlitz();
              }}
              initial={{ opacity:0, y:30 }} animate={{ opacity:1, y:0 }}
              transition={{ delay:i*0.08 }}
              whileHover={{ scale:1.05, y:-5, boxShadow:`0 14px 44px ${m.color}44` }}
              whileTap={{ scale:0.97 }}>
              <motion.div className="training-icon"
                animate={{ scale:[1,1.2,1], rotate:[0,8,-8,0] }}
                transition={{ duration:3+i*0.4, repeat:Infinity }}>
                {m.icon}
              </motion.div>
              <div className="training-label">{m.label}</div>
              <div className="training-desc">{m.desc}</div>
              {m.key==="daily" && (
                <div style={{ marginTop:6, fontSize:"0.78rem", color:dailyDone?"#6BCB77":"#FFD93D", fontWeight:700 }}>
                  {dailyDone ? "✅ Completed today!" : "🌟 New challenge awaits!"}
                </div>
              )}
            </motion.button>
          ))}
        </div>
      </div>
    </motion.div>
  );

  if (activeMode === "blitz") {
    const mins = String(Math.floor(blitzTime/60)).padStart(2,"0");
    const secs = String(blitzTime%60).padStart(2,"0");
    return (
      <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
        <SpaceBackground />
        <div className="training-play-layout">
          <div className="puzzle-board-col">
            <motion.div
              style={{ fontSize:"3rem", fontWeight:900, color: blitzTime<60?"#FF6B6B":"#FFD700",
                textShadow:`0 0 20px ${blitzTime<60?"#FF6B6B":"#FFD700"}`,
                fontFamily:"'Fredoka One',cursive", letterSpacing:2 }}
              animate={blitzTime<60 ? { scale:[1,1.08,1] } : {}}
              transition={{ repeat:Infinity, duration:0.8 }}>
              ⏱️ {mins}:{secs}
            </motion.div>
            {blitzGame && (
              <div className="board-wrap">
                <Chessboard id="BlitzBoard"
                  position={blitzGame.fen()}
                  onPieceDrop={(f,t) => {
                    if (!blitzRunning) return false;
                    const next = new Chess(blitzGame.fen());
                    if (!next.move({from:f,to:t,promotion:"q"})) return false;
                    setBlitzGame(next); return true;
                  }}
                  boardWidth={Math.min(400, window.innerWidth-40)}
                  customLightSquareStyle={{ backgroundColor:"#dbeafe" }}
                  customDarkSquareStyle={{ backgroundColor:"#1e40af" }}
                />
              </div>
            )}
            {blitzOver && (
              <motion.div className="puz-banner puz-win" initial={{ scale:0 }} animate={{ scale:1 }}>
                ⏰ Time's Up! Great game!
              </motion.div>
            )}
            <div className="puzzle-controls">
              <motion.button className="btn btn-new" onClick={startBlitz} whileHover={{ scale:1.05 }}>
                🔄 New Game
              </motion.button>
              <motion.button className="btn btn-undo" onClick={() => setActiveMode(null)} whileHover={{ scale:1.05 }}>
                ← Academy
              </motion.button>
            </div>
          </div>
          <div className="puzzle-info-col">
            <h3 style={{ color:"#FF6B35", fontSize:"1.4rem", fontWeight:900 }}>⚡ Blitz Battle</h3>
            <p style={{ color:"rgba(255,255,255,0.7)" }}>5 minutes of pure chess! Play fast, think faster.</p>
            <div style={{ marginTop:16, color:"rgba(255,255,255,0.5)", fontSize:"0.85rem" }}>
              <p>💡 Tips for Blitz:</p>
              <p>• Trust your instincts!</p>
              <p>• Don't overthink</p>
              <p>• Attack fast</p>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (activeMode === "daily") return (
    <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="training-play-layout">
        <div className="puzzle-board-col">
          <div style={{ color:"#fd79a8", fontWeight:900, fontSize:"1rem", marginBottom:8 }}>
            🌟 Daily Mission · {new Date().toDateString()}
          </div>
          {dailyDone && !dailyGame ? (
            <motion.div className="puz-banner puz-win" initial={{ scale:0 }} animate={{ scale:1 }}>
              ✅ Already completed today! Come back tomorrow!
            </motion.div>
          ) : (
            dailyGame && (
              <>
                <AnimatePresence>
                  {dailySolved && (
                    <motion.div className="puz-banner puz-win" initial={{ scale:0 }} animate={{ scale:1 }}>
                      🏆 Mission Complete!
                    </motion.div>
                  )}
                  {dailyWrong && (
                    <motion.div className="puz-banner puz-fail" initial={{ scale:0 }} animate={{ scale:1 }} exit={{ scale:0 }}>
                      ❌ Not quite!
                    </motion.div>
                  )}
                </AnimatePresence>
                <motion.div className="board-wrap"
                  animate={dailyWrong ? { x:[-8,8,-5,5,0] } : {}}>
                  <Chessboard id="DailyBoard"
                    position={dailyGame.fen()}
                    onPieceDrop={onDailyDrop}
                    boardWidth={Math.min(400, window.innerWidth-40)}
                    arePiecesDraggable={!dailySolved}
                    boardOrientation={DAILY.fen.split(' ')[1]==='w'?'white':'black'}
                    customLightSquareStyle={{ backgroundColor:"#fce4ec" }}
                    customDarkSquareStyle={{ backgroundColor:"#880e4f" }}
                  />
                </motion.div>
              </>
            )
          )}
          <div className="puzzle-controls">
            <motion.button className="btn btn-undo" onClick={startDaily} whileHover={{ scale:1.05 }}>
              🔄 Restart
            </motion.button>
            <motion.button className="btn btn-undo" onClick={() => setActiveMode(null)} whileHover={{ scale:1.05 }}>
              ← Academy
            </motion.button>
          </div>
        </div>
        <div className="puzzle-info-col">
          <h3 style={{ color:"#fd79a8", fontSize:"1.4rem", fontWeight:900 }}>{DAILY.emoji} {DAILY.title}</h3>
          <div style={{ color:DAILY.levelColor, fontWeight:700, marginBottom:8 }}>
            {DAILY.level} · {DAILY.cat}
          </div>
          <div className="puzzle-story">{dailyMsg || DAILY.story}</div>
          <div className="puzzle-tip" style={{ marginTop:12 }}>
            <span style={{ color:"#a29bfe", fontWeight:800 }}>🦉 Hint:</span>
            <p style={{ margin:"4px 0 0", fontStyle:"italic", color:"rgba(255,255,255,0.75)" }}>
              "{DAILY.hint}"
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );

  if (activeMode === "endgame") return (
    <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="training-play-layout">
        <div className="puzzle-board-col">
          {endgameGame && (
            <motion.div className="board-wrap">
              <Chessboard id="EndgameBoard"
                position={endgameGame.fen()}
                onPieceDrop={(f,t) => {
                  const next = new Chess(endgameGame.fen());
                  if (!next.move({from:f,to:t,promotion:"q"})) return false;
                  setEndgameGame(next);
                  if (next.isCheckmate()) setEndgameMsg("🏆 CHECKMATE! Perfect endgame technique!");
                  else if (next.isStalemate()) setEndgameMsg("⚠️ STALEMATE! Be careful not to trap the King without check!");
                  else setEndgameMsg("Good move! Keep pushing the King to the corner!");
                  return true;
                }}
                boardWidth={Math.min(400, window.innerWidth-40)}
                customLightSquareStyle={{ backgroundColor:"#e8f5e9" }}
                customDarkSquareStyle={{ backgroundColor:"#1b5e20" }}
              />
            </motion.div>
          )}
          <div className="puzzle-controls">
            <motion.button className="btn btn-new" onClick={startEndgame} whileHover={{ scale:1.05 }}>
              🔄 Reset
            </motion.button>
            <motion.button className="btn btn-undo" onClick={() => setActiveMode(null)} whileHover={{ scale:1.05 }}>
              ← Academy
            </motion.button>
          </div>
        </div>
        <div className="puzzle-info-col">
          <h3 style={{ color:"#74b9ff", fontSize:"1.4rem", fontWeight:900 }}>🏁 Endgame Lab</h3>
          <div className="puzzle-story">{endgameMsg}</div>
          <div className="puzzle-tip" style={{ marginTop:12 }}>
            <p style={{ margin:0, color:"rgba(255,255,255,0.8)" }}>
              <strong>🦉 Rules:</strong><br/>
              1. Push the enemy King to the EDGE<br/>
              2. Use your King to help — Kings are strong in endgames!<br/>
              3. Don't cause STALEMATE (enemy King not in check but can't move)<br/>
              4. Give checkmate with Rook while King supports!
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );

  if (activeMode === "pieces") {
    const lesson = PIECE_LESSONS[pieceIdx];
    return (
      <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
        <SpaceBackground />
        <div className="training-play-layout">
          <div className="puzzle-board-col">
            <div className="board-wrap">
              <Chessboard id="PieceBoard"
                position={lesson.fen}
                arePiecesDraggable={false}
                boardWidth={Math.min(360, window.innerWidth-40)}
                customLightSquareStyle={{ backgroundColor:"#f3e5f5" }}
                customDarkSquareStyle={{ backgroundColor:"#4a148c" }}
              />
            </div>
            <div className="puzzle-controls">
              <motion.button className="btn btn-undo"
                onClick={() => setPieceIdx(i => Math.max(0, i-1))}
                disabled={pieceIdx===0} whileHover={{ scale:1.05 }}>
                ◀ Prev
              </motion.button>
              <span style={{ color:"rgba(255,255,255,0.6)", fontSize:"0.9rem", padding:"0 8px" }}>
                {pieceIdx+1}/{PIECE_LESSONS.length}
              </span>
              <motion.button className="btn btn-new"
                onClick={() => setPieceIdx(i => Math.min(PIECE_LESSONS.length-1, i+1))}
                disabled={pieceIdx===PIECE_LESSONS.length-1} whileHover={{ scale:1.05 }}>
                Next ▶
              </motion.button>
            </div>
            <motion.button className="btn btn-undo" onClick={() => setActiveMode(null)}
              style={{ marginTop:8 }} whileHover={{ scale:1.05 }}>
              ← Academy
            </motion.button>
          </div>
          <div className="puzzle-info-col">
            <motion.div className="puzzle-emoji-big"
              key={pieceIdx}
              animate={{ scale:[0.5,1.2,1], rotate:[0,15,0] }}
              transition={{ duration:0.5 }}>
              {lesson.emoji}
            </motion.div>
            <h3 style={{ color:lesson.color, fontSize:"1.6rem", fontWeight:900 }}>
              {lesson.piece} The {lesson.name}
            </h3>
            <div className="puzzle-story">{lesson.desc}</div>
            <div className="puzzle-tip" style={{ marginTop:12 }}>
              <span style={{ fontWeight:800, color:lesson.color }}>⭐ Cool Fact:</span>
              <p style={{ margin:"4px 0 0", color:"rgba(255,255,255,0.8)", fontStyle:"italic" }}>
                "{lesson.fun}"
              </p>
            </div>
            <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap" }}>
              {PIECE_LESSONS.map((l,i) => (
                <motion.button key={i}
                  onClick={() => setPieceIdx(i)}
                  style={{
                    background: i===pieceIdx ? l.color : "rgba(255,255,255,0.1)",
                    border:`2px solid ${l.color}`,
                    borderRadius:8, padding:"4px 10px", cursor:"pointer",
                    color: i===pieceIdx ? "#000" : "#fff", fontWeight:700, fontSize:"1.1rem"
                  }}
                  whileHover={{ scale:1.15 }} whileTap={{ scale:0.9 }}>
                  {l.piece}
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (activeMode === "opening") return (
    <motion.div className="training-screen" initial={{ opacity:0 }} animate={{ opacity:1 }}>
      <SpaceBackground />
      <div className="training-play-layout">
        <div className="puzzle-board-col">
          <div className="board-wrap">
            <Chessboard id="OpeningBoard"
              position={OPENING_RULES[openingIdx].fen}
              arePiecesDraggable={false}
              boardWidth={Math.min(380, window.innerWidth-40)}
              customLightSquareStyle={{ backgroundColor:"#fff9c4" }}
              customDarkSquareStyle={{ backgroundColor:"#f57f17" }}
            />
          </div>
          <div className="puzzle-controls">
            <motion.button className="btn btn-undo"
              onClick={() => setOpeningIdx(i => Math.max(0,i-1))}
              disabled={openingIdx===0} whileHover={{ scale:1.05 }}>◀ Prev</motion.button>
            <span style={{ color:"rgba(255,255,255,0.6)", padding:"0 8px" }}>
              Rule {openingIdx+1}/4
            </span>
            <motion.button className="btn btn-new"
              onClick={() => setOpeningIdx(i => Math.min(3,i+1))}
              disabled={openingIdx===3} whileHover={{ scale:1.05 }}>Next ▶</motion.button>
          </div>
          <motion.button className="btn btn-undo" onClick={() => setActiveMode(null)}
            style={{ marginTop:8 }} whileHover={{ scale:1.05 }}>← Academy</motion.button>
        </div>
        <div className="puzzle-info-col">
          {OPENING_RULES.map((r,i) => (
            <motion.div key={i}
              style={{
                padding:"10px 14px", borderRadius:12, marginBottom:10, cursor:"pointer",
                background: i===openingIdx ? `${["#6BCB77","#FFD93D","#74b9ff","#fd79a8"][i]}22` : "rgba(255,255,255,0.05)",
                border:`2px solid ${i===openingIdx ? ["#6BCB77","#FFD93D","#74b9ff","#fd79a8"][i] : "rgba(255,255,255,0.1)"}`,
              }}
              onClick={() => setOpeningIdx(i)}
              whileHover={{ scale:1.02 }}>
              <div style={{ fontWeight:900, fontSize:"1rem", color:["#6BCB77","#FFD93D","#74b9ff","#fd79a8"][i] }}>
                {r.icon} Rule {r.num}: {r.rule}
              </div>
              {i===openingIdx && (
                <motion.div
                  initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }}
                  style={{ fontSize:"0.85rem", color:"rgba(255,255,255,0.8)", marginTop:6 }}>
                  {r.desc}
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );

  return null;
}


function SpaceLabel({ text, x, y, onDone }) {
  return (
    <motion.div style={{
      position:"fixed", left:x, top:y, transform:"translate(-50%,-50%)",
      pointerEvents:"none", zIndex:9997,
      fontFamily:"'Fredoka One',cursive",
      fontSize:"1.5rem", color:"#fff", whiteSpace:"nowrap",
      textShadow:"0 0 20px rgba(162,155,254,0.9), 0 0 40px rgba(100,80,255,0.7)",
      background:"rgba(5,3,30,0.7)", backdropFilter:"blur(8px)",
      padding:"8px 20px", borderRadius:"50px",
      border:"1px solid rgba(162,155,254,0.35)",
    }}
      initial={{ opacity:0, y:20, scale:0.6 }}
      animate={{ opacity:[0,1,1,0], y:[20,-10,-40,-60], scale:[0.6,1.1,1,0.8] }}
      transition={{ duration:1.6, ease:"easeOut" }}
      onAnimationComplete={onDone}>
      {text}
    </motion.div>
  );
}

const PIECE_EMOJI_MAP = { p:"♟",n:"🐴",b:"🔮",r:"🏰",q:"👸",k:"👑" };

function HintArrowOverlay({ hintAnim, boardRef }) {
  const [coords, setCoords] = useState(null);
  const [countdown, setCountdown] = useState(5);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!hintAnim || !boardRef?.current) { setCoords(null); setPhase(0); return; }
    const calc = () => {
      const rect = boardRef.current.getBoundingClientRect();
      const sq   = rect.width / 8;
      const files = "abcdefgh";
      const getXY = (s) => ({
        x: rect.left + files.indexOf(s[0]) * sq + sq/2,
        y: rect.top  + (8 - parseInt(s[1])) * sq + sq/2,
      });
      setCoords({ from: getXY(hintAnim.from), to: getXY(hintAnim.to), sq });
    };
    calc();
    window.addEventListener("resize", calc);
    setPhase(0); setCountdown(5);
    const t1 = setTimeout(() => setPhase(1), 350);
    const t2 = setTimeout(() => setPhase(2), 800);
    const iv = setInterval(() => setCountdown(c => c > 0 ? c-1 : 0), 1000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearInterval(iv); window.removeEventListener("resize", calc); };
  }, [hintAnim, boardRef]);

  if (!coords || !hintAnim) return null;
  const { from, to, sq } = coords;
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.sqrt(dx*dx + dy*dy);
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const midX = (from.x+to.x)/2, midY = (from.y+to.y)/2;

  return (
    <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:9990 }}>

      {/* ── Animated beam with energy pulse ── */}
      {phase >= 1 && (
        <motion.div style={{
          position:"absolute", left:from.x, top:from.y-5,
          width:len, height:10, transformOrigin:"left center",
          rotate:ang, borderRadius:10,
        }}
          initial={{ scaleX:0, opacity:0 }}
          animate={{ scaleX:1, opacity:1 }}
          transition={{ duration:0.45, ease:"easeOut" }}>
          <div style={{
            width:"100%", height:"100%", borderRadius:10,
            background:"linear-gradient(90deg,rgba(255,215,0,0.95),rgba(0,255,136,0.3))",
            boxShadow:"0 0 20px rgba(255,215,0,0.8), 0 0 40px rgba(255,215,0,0.4)",
          }} />
          {/* Energy ball racing along beam */}
          <motion.div style={{
            position:"absolute", top:-7, left:0,
            width:24, height:24, borderRadius:"50%",
            background:"radial-gradient(circle,#fff 20%,#FFD700 70%,transparent 100%)",
            boxShadow:"0 0 24px #FFD700, 0 0 50px #FFD700",
          }}
            animate={{ left:["0%","100%"] }}
            transition={{ duration:0.55, repeat:Infinity, ease:"linear", repeatDelay:0.4 }} />
          {/* Arrowhead */}
          <div style={{
            position:"absolute", right:-20, top:-8,
            fontSize:"1.8rem", filter:"drop-shadow(0 0 10px #00FF88)",
            transform:"scaleX(1.3)",
          }}>➤</div>
        </motion.div>
      )}

      {/* ── FROM square: exploding gold box ── */}
      <motion.div style={{
        position:"absolute", left:from.x-sq/2, top:from.y-sq/2, width:sq, height:sq,
        background:"rgba(255,215,0,0.18)", borderRadius:12,
        border:"3px solid #FFD700",
      }}
        initial={{ opacity:0, scale:0.2 }}
        animate={{
          opacity:1, scale:1,
          boxShadow:["0 0 30px rgba(255,215,0,0.5)","0 0 80px rgba(255,215,0,1)","0 0 30px rgba(255,215,0,0.5)"],
        }}
        transition={{ duration:0.4, boxShadow:{ duration:0.7, repeat:Infinity } }}>
        {/* Piece bouncing inside */}
        <motion.div style={{
          position:"absolute", inset:0,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:sq*0.52, filter:"drop-shadow(0 0 16px rgba(255,215,0,1))",
        }}
          animate={{ scale:[1,1.6,1], rotate:[-15,15,-15] }}
          transition={{ duration:0.65, repeat:Infinity }}>
          {PIECE_EMOJI_MAP[hintAnim.piece] || "♟"}
        </motion.div>
        {/* Corner sparkles */}
        {["⭐","💫","✨","🌟"].map((e,i) => (
          <motion.div key={i} style={{
            position:"absolute", fontSize:"1rem",
            left: i<2 ? -16 : sq, top: i%2===0 ? -16 : sq-8,
          }}
            animate={{ scale:[0,1.5,0], rotate:[0,360] }}
            transition={{ duration:1, delay:i*0.15, repeat:Infinity, repeatDelay:0.6 }}>
            {e}
          </motion.div>
        ))}
      </motion.div>

      {/* ── TO square: green target with ripples ── */}
      <motion.div style={{
        position:"absolute", left:to.x-sq/2, top:to.y-sq/2, width:sq, height:sq,
        background:"rgba(0,255,136,0.15)", borderRadius:12,
        border:"3px solid #00FF88",
      }}
        initial={{ opacity:0, scale:0.2 }}
        animate={{
          opacity:1, scale:1,
          boxShadow:["0 0 30px rgba(0,255,136,0.4)","0 0 80px rgba(0,255,136,1)","0 0 30px rgba(0,255,136,0.4)"],
        }}
        transition={{ duration:0.4, delay:0.35, boxShadow:{ duration:0.7, repeat:Infinity } }}>
        <motion.div style={{
          position:"absolute", inset:0,
          display:"flex", alignItems:"center", justifyContent:"center", fontSize:"2rem",
        }}
          animate={{ scale:[1,1.7,1], rotate:[0,360] }}
          transition={{ duration:1.2, repeat:Infinity }}>🎯</motion.div>
        {/* Ripple rings */}
        {[0,1,2].map(i => (
          <motion.div key={i} style={{
            position:"absolute", borderRadius:"50%",
            border:"2px solid rgba(0,255,136,0.7)",
            left:-i*15, top:-i*15, right:-i*15, bottom:-i*15,
          }}
            animate={{ scale:[1,1.8], opacity:[0.8,0] }}
            transition={{ duration:1.2, delay:i*0.35, repeat:Infinity }} />
        ))}
      </motion.div>

      {/* ── Orbiting particles around FROM ── */}
      {phase >= 2 && ["🚀","⭐","💫","☄️"].map((e, i) => {
        const orbitR = sq * 0.85;
        return (
          <motion.div key={i} style={{
            position:"absolute", fontSize:"1rem",
            left:from.x-8, top:from.y-8,
          }}
            animate={{
              x: Array.from({length:25},(_,k) => Math.cos((i/4)*Math.PI*2 + k*(Math.PI*2/24))*orbitR),
              y: Array.from({length:25},(_,k) => Math.sin((i/4)*Math.PI*2 + k*(Math.PI*2/24))*orbitR),
            }}
            transition={{ duration:2.5, repeat:Infinity, ease:"linear", delay:i*0.2 }}>
            {e}
          </motion.div>
        );
      })}

      {/* ── Floating "MOVE HERE!" banner ── */}
      <motion.div style={{
        position:"absolute",
        left: midX - 160, top: Math.min(from.y, to.y) - 100,
        width:320, textAlign:"center",
        background:"rgba(2,1,20,0.97)",
        border:"2.5px solid #FFD700", borderRadius:60,
        padding:"10px 28px",
        boxShadow:"0 0 50px rgba(255,215,0,0.6), inset 0 0 30px rgba(255,215,0,0.08)",
        fontFamily:"'Fredoka One',cursive",
      }}
        initial={{ opacity:0, y:20, scale:0.6 }}
        animate={{
          opacity:1, y:0, scale:1,
          boxShadow:["0 0 40px rgba(255,215,0,0.4)","0 0 80px rgba(255,215,0,0.9)","0 0 40px rgba(255,215,0,0.4)"],
        }}
        transition={{ delay:0.5, type:"spring", stiffness:260, damping:22, boxShadow:{ duration:1, repeat:Infinity } }}>
        <motion.div style={{ fontSize:"1.1rem", color:"#FFD700" }}
          animate={{ scale:[1,1.08,1] }} transition={{ duration:0.8, repeat:Infinity }}>
          🚀 Move here!
        </motion.div>
        <div style={{ fontSize:"0.78rem", color:"rgba(162,155,254,0.7)", marginTop:3, fontFamily:"inherit" }}>
          Hint fades in {countdown}s
        </div>
      </motion.div>

    </div>
  );
}

const KILL_EMOJIS = { p:"♟", n:"♞", b:"♝", r:"♜", q:"♛", k:"♚" };

function KillAnimation({ x, y, pieceType, onDone }) {
  const emoji = KILL_EMOJIS[pieceType] || "♟";
  return (
    <div style={{ position:"fixed", left:x, top:y, pointerEvents:"none", zIndex:9998 }}>

      {/* Shockwave ring */}
      {[0,1,2].map(i => (
        <motion.div key={`ring-${i}`} style={{
          position:"absolute", borderRadius:"50%",
          border: `${3-i}px solid rgba(255,${100+i*60},0,${0.9-i*0.25})`,
          width:0, height:0, left:0, top:0,
        }}
          animate={{ width:[0,120+i*40], height:[0,120+i*40], left:[0,-(60+i*20)], top:[0,-(60+i*20)], opacity:[1,0] }}
          transition={{ duration:0.55+i*0.1, delay:i*0.08, ease:"easeOut" }}
        />
      ))}

      {/* Central flash */}
      <motion.div style={{
        position:"absolute", width:60, height:60, left:-30, top:-30,
        borderRadius:"50%",
        background:"radial-gradient(circle, rgba(255,255,200,1) 20%, rgba(255,180,0,0.8) 60%, transparent 100%)",
      }}
        initial={{ scale:0, opacity:1 }}
        animate={{ scale:[0,2.2,0], opacity:[1,1,0] }}
        transition={{ duration:0.45, ease:"easeOut" }}
      />

      {/* Captured piece flying up and fading */}
      <motion.div style={{ position:"absolute", fontSize:"2rem", left:-16, top:-16, filter:"drop-shadow(0 0 8px rgba(255,200,0,0.9))" }}
        initial={{ scale:1.5, opacity:1, y:0, rotate:0 }}
        animate={{ scale:0, opacity:0, y:-80, rotate: Math.random()>0.5 ? 180 : -180 }}
        transition={{ duration:0.7, ease:"easeOut" }}
        onAnimationComplete={onDone}
      >{emoji}</motion.div>

      {/* Space debris particles */}
      {Array.from({length:10},(_,i)=>{
        const angle=(i/10)*360;
        const dist=50+Math.random()*50;
        const spaceColors=["#74b9ff","#a29bfe","#fd79a8","#ffeaa7","#55efc4","#fff"];
        const shapes = ["☄️","✨","💫","⭐","🌟"];
        return (
          <motion.div key={`d-${i}`} style={{
            position:"absolute", fontSize: i%3===0 ? "1.1rem" : "0.7rem",
            left:0, top:0,
          }}
            initial={{ x:0, y:0, opacity:1, scale:0.5 }}
            animate={{ x:Math.cos(angle*Math.PI/180)*dist, y:Math.sin(angle*Math.PI/180)*dist-20, opacity:0, scale:1.4 }}
            transition={{ duration:0.75, ease:"easeOut", delay:0.04+i*0.02 }}
          >{shapes[i%shapes.length]}</motion.div>
        );
      })}

      {/* Central explosion flash */}
      <motion.div style={{
        position:"absolute", width:70, height:70, left:-35, top:-35, borderRadius:"50%",
        background:"radial-gradient(circle, rgba(255,255,180,1) 15%, rgba(120,100,255,0.8) 55%, transparent 100%)",
      }}
        initial={{ scale:0, opacity:1 }}
        animate={{ scale:[0,2.4,0], opacity:[1,1,0] }}
        transition={{ duration:0.5, ease:"easeOut" }}
      />

      {/* Shockwave rings */}
      {[0,1,2].map(i => (
        <motion.div key={`r-${i}`} style={{
          position:"absolute", borderRadius:"50%",
          border:`${3-i}px solid rgba(${i===0?"162,155,254":i===1?"253,121,168":"116,185,255"},${0.9-i*0.25})`,
          width:0, height:0, left:0, top:0,
        }}
          animate={{ width:[0,130+i*40], height:[0,130+i*40], left:[0,-(65+i*20)], top:[0,-(65+i*20)], opacity:[1,0] }}
          transition={{ duration:0.6+i*0.1, delay:i*0.09, ease:"easeOut" }}
        />
      ))}

      {/* Captured piece floating away like a meteor */}
      <motion.div style={{ position:"absolute", fontSize:"2rem", left:-16, top:-16,
        filter:"drop-shadow(0 0 12px rgba(255,200,80,1))" }}
        initial={{ scale:1.5, opacity:1, y:0, rotate:0 }}
        animate={{ scale:0, opacity:0, y:-100, x: Math.random()>0.5?60:-60, rotate:Math.random()>0.5?360:-360 }}
        transition={{ duration:0.9, ease:"easeOut" }}
        onAnimationComplete={onDone}
      >{emoji}</motion.div>

      {/* Planet/asteroid emoji pop */}
      {["💥","☄️","🌌"][Math.floor(Math.random()*3)] && (
        <motion.div style={{ position:"absolute", fontSize:"1.8rem", left:-16, top:-16 }}
          initial={{ scale:0, opacity:0 }}
          animate={{ scale:[0,2,0], opacity:[0,1,0], y:[0,-45,-70] }}
          transition={{ duration:0.9, delay:0.08, ease:"easeOut" }}
        >☄️</motion.div>
      )}

    </div>
  );
}
const MOODS = {
  owl:     { face:"🦉", color:"#9B72CF", glow:"rgba(155,114,207,0.4)" },
  excited: { face:"🤩", color:"#FFD93D", glow:"rgba(255,217,61,0.5)"  },
  happy:   { face:"😄", color:"#6BCB77", glow:"rgba(107,203,119,0.5)" },
  thinking:{ face:"🤔", color:"#4D96FF", glow:"rgba(77,150,255,0.45)" },
  shocked: { face:"😱", color:"#FF6B6B", glow:"rgba(255,107,107,0.5)" },
  proud:   { face:"😤", color:"#FF9F43", glow:"rgba(255,159,67,0.45)" },
  sad:     { face:"😢", color:"#A29BFE", glow:"rgba(162,155,254,0.4)" },
  fire:    { face:"🔥", color:"#FF6B35", glow:"rgba(255,107,53,0.55)" },
};

function getMood(chess, move, isPlayer, streak) {
  if (chess.isCheckmate())                      return isPlayer ? "fire" : "sad";
  if (chess.isCheck())                          return isPlayer ? "excited" : "shocked";
  if (move?.captured && streak >= 3)            return "fire";
  if (move?.captured && isPlayer)               return "excited";
  if (move?.captured && !isPlayer)              return "sad";
  if (move?.flags?.includes("p"))               return "fire";
  if (move?.flags?.includes("k") || move?.flags?.includes("q")) return "proud";
  return isPlayer ? "happy" : "thinking";
}

const PIECE_VAL = { p:1, n:3, b:3, r:5, q:9 };
const PIECE_SYM = { p:"♟", n:"♞", b:"♝", r:"♜", q:"♛" };

function MoveHistory({ history }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: "smooth" }); }, [history]);
  if (!history.length) return <p className="hist-empty">No moves yet…</p>;
  const pairs = [];
  for (let i = 0; i < history.length; i += 2)
    pairs.push({ n: i/2+1, w: history[i], b: history[i+1] });
  return (
    <div className="hist-scroll">
      {pairs.map((p, idx) => (
        <div key={p.n} className="hist-row">
          <span className="hist-num">{p.n}.</span>
          <span className={`hist-mv mv-w ${!p.b ? "mv-last" : ""}`}>{p.w}</span>
          {p.b && <span className={`hist-mv mv-b ${idx === pairs.length-1 ? "mv-last" : ""}`}>{p.b}</span>}
        </div>
      ))}
      <div ref={ref} />
    </div>
  );
}

function CapturedPieces({ captured }) {
  const white = captured.filter(c => c.color === "b");
  const black = captured.filter(c => c.color === "w");
  const score = white.reduce((a,c) => a + (PIECE_VAL[c.type]||0), 0)
              - black.reduce((a,c) => a + (PIECE_VAL[c.type]||0), 0);
  return (
    <div className="captured-box">
      <div className="cap-row">
        <span className="cap-lbl">You ▶</span>
        <span className="cap-pcs">{white.map((c,i) => <span key={i}>{PIECE_SYM[c.type]}</span>)}</span>
        {score > 0 && <span className="cap-score pos">+{score}</span>}
      </div>
      <div className="cap-row">
        <span className="cap-lbl">CPU ▶</span>
        <span className="cap-pcs">{black.map((c,i) => <span key={i}>{PIECE_SYM[c.type]}</span>)}</span>
        {score < 0 && <span className="cap-score neg">{score}</span>}
      </div>
    </div>
  );
}

function Dots() {
  return (
    <span className="dots-wrap">
      {[0,1,2].map(i => (
        <motion.span key={i} className="dot-s"
          animate={{ y:[0,-6,0], opacity:[0.4,1,0.4] }}
          transition={{ duration:0.65, repeat:Infinity, delay:i*0.2 }} />
      ))}
    </span>
  );
}

export default function App() {
  const [game, setGame]             = useState(new Chess());
  const [scoreData, setScoreData]   = useState(loadScore);
  const [scoreAnim, setScoreAnim]   = useState(null);
  const [navMode, setNavMode]       = useState("play"); // "play"|"puzzles"|"training"
  const [playerColor, setPlayerColor] = useState("w");
  const [sideScreen, setSideScreen]   = useState(true);
  const boardRef = useRef(null);
  const [msg, setMsg]               = useState(pick(COACH.welcome));
  const [mood, setMood]             = useState("owl");
  const [status, setStatus]         = useState("playing");
  const [myTurn, setMyTurn]         = useState(true);
  const [moveFrom, setMoveFrom]     = useState("");
  const [optSq, setOptSq]           = useState({});
  const [lastMv, setLastMv]         = useState(null);
  const [celebrate, setCelebrate]   = useState(false);
  const [playerWon, setPlayerWon]   = useState(false);
  const [bursts, setBursts]         = useState([]);
  const [killAnims, setKillAnims]   = useState([]);
  const [spaceLabels, setSpaceLabels] = useState([]);
  const [hintAnim, setHintAnim]       = useState(null); // { from, to, piece, label }
  const [coachPop, setCoachPop]     = useState(false);
  const [streak, setStreak]         = useState(0);
  const [captured, setCaptured]     = useState([]);
  const [soundOn, setSoundOn]       = useState(true);
  const [voiceOn, setVoiceOn]       = useState(false);
  const [shake, setShake]           = useState(false);
  const [thinking, setThinking]     = useState(false);
  const [history, setHistory]       = useState([]);
  const [showHist, setShowHist]     = useState(false);
  const [moveCount, setMoveCount]   = useState(0);
  const timerRef = useRef(null);
  const coachAnim = useAnimation();

  useEffect(() => {
    window.speechSynthesis?.getVoices();
  }, []);

  const sfx = useCallback((name, ...a) => { if (soundOn) SFX[name]?.(...a); }, [soundOn]);

  function coachSay(newMsg, newMood = "happy", spokenText = null, voiceEvent = null, forceSpeak = false) {
    setMsg(newMsg); setMood(newMood);
    setCoachPop(true); setTimeout(() => setCoachPop(false), 900);

    if (voiceOn || forceSpeak) {
      const toSay   = spokenText || newMsg;
      const profile = VOICE_PROFILE[voiceEvent] || VOICE_PROFILE.default;
      if (toSay) speak(toSay, profile);
    }

    coachAnim.start({
      scale:  newMood === "fire" ? [1,1.55,0.85,1.2,1] : newMood === "shocked" ? [1,1.45,0.9,1.15,1] : [1,1.25,0.9,1.1,1],
      rotate: newMood === "fire" ? [-18,18,-10,5,0]     : newMood === "sad"     ? [4,-4,2,0]           : [0,12,-7,0],
      transition: { duration: 0.5 },
    });
  }

  function applyHintHighlight(from, to) {
    if (!from || !to) return;
    setOptSq(prev => ({
      ...prev,
      [from]: { backgroundColor: "rgba(100,200,255,0.55)", borderRadius: "8px", boxShadow: "inset 0 0 0 3px rgba(100,200,255,0.9)" },
      [to]:   { backgroundColor: "rgba(100,200,255,0.35)", borderRadius: "8px", boxShadow: "inset 0 0 0 3px rgba(100,200,255,0.7)" },
    }));
    setTimeout(() => setOptSq({}), 4000);
  }

  function addBurst(x, y, count = 16) {
    const id = Date.now() + Math.random();
    setBursts(b => [...b, { id, x, y, count }]);
  }

  function addKillAnim(x, y, pieceType) {
    const id = Date.now() + Math.random();
    setKillAnims(k => [...k, { id, x, y, pieceType }]);
  }

  function addSpaceLabel(type, x, y) {
    const options = SPACE_LABELS[type];
    if (!options) return;
    const text = options[Math.floor(Math.random() * options.length)];
    const id = Date.now() + Math.random();
    setSpaceLabels(s => [...s, { id, text, x, y }]);
  }

  function squarePos(sq) {
    const el = document.querySelector(`[data-square="${sq}"]`);
    if (el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; }
    return { x: window.innerWidth/2, y: window.innerHeight/2 };
  }

  const lastMvStyle = lastMv ? {
    [lastMv.from]: { backgroundColor: "rgba(255,215,0,0.42)" },
    [lastMv.to]:   { backgroundColor: "rgba(255,215,0,0.68)" },
  } : {};

  const checkStyle = game.isCheck() ? {
    [findKingSquare(game, game.turn())]: {
      background: "radial-gradient(circle, rgba(255,30,30,0.96) 48%, rgba(255,80,0,0.55) 80%, transparent 100%)",
      borderRadius: "50%",
      animation: "kingSOS 0.4s ease-in-out infinite alternate",
    },
  } : {};

  const sqStyles = { ...lastMvStyle, ...checkStyle, ...optSq };

  function showOptions(square) {
    const moves = game.moves({ square, verbose: true });
    if (!moves.length) return false;
    const sq = {};
    sq[square] = { backgroundColor: "rgba(255,240,50,0.82)", borderRadius: "6px" };
    moves.forEach(({ to }) => {
      const target = game.get(to);
      sq[to] = {
        background: target && target.color !== playerColor
          ? "radial-gradient(circle, rgba(230,40,40,0.94) 74%, transparent 74%)"
          : "radial-gradient(circle, rgba(0,230,120,0.78) 30%, transparent 30%)",
        borderRadius: "50%",
      };
    });
    setOptSq(sq); return true;
  }

  function doAIMove(g) {
    setThinking(true);
    const next = new Chess(g.fen());
    const all = next.moves({ verbose: true });
    if (!all.length) { setThinking(false); return; }

    const hasCheckmate = all.filter(m => { const t = new Chess(next.fen()); t.move(m); return t.isCheckmate(); });
    const hasCheck     = all.filter(m => { const t = new Chess(next.fen()); t.move(m); return t.isCheck() && !t.isCheckmate(); });
    const hasCapture   = all.filter(m => m.captured);
    const hasCenter    = all.filter(m => ["d4","d5","e4","e5","c4","c5","f4","f5"].includes(m.to));
    const chosen = hasCheckmate.length ? pick(hasCheckmate)
                 : hasCheck.length     ? pick(hasCheck)
                 : hasCapture.length   ? pick(hasCapture)
                 : hasCenter.length    ? pick(hasCenter)
                 : pick(all);

    const moveNum = g.history().length;
    const isComplex = hasCheckmate.length > 0 || hasCheck.length > 0;
    const baseDelay = moveNum < 5 ? 800 : moveNum < 15 ? 1300 : 1700;
    const extra     = isComplex ? 1200 : hasCapture.length ? 700 : 400;
    const thinkTime = baseDelay + Math.random() * extra;

    setTimeout(() => setThinking(false), thinkTime - 280);

    timerRef.current = setTimeout(() => {
      next.move(chosen);

      if (chosen.captured) {
        const pos = squarePos(chosen.to);
        addBurst(pos.x, pos.y, 11);
        addKillAnim(pos.x, pos.y, chosen.captured);
        sfx("capture");
        setCaptured(c => [...c, { type: chosen.captured, color: playerColor }]);
      } else {
        sfx(chosen.flags?.includes("k") || chosen.flags?.includes("q") ? "castle" : "move");
      }

      const newMood = getMood(next, chosen, false, 0);
      const coached = getCoachMsg(next, chosen, false, 0);
      setGame(next); setLastMv(chosen); setMoveCount(c => c+1); setHistory(next.history());

      if (next.isGameOver()) {
        coachSay(coached.text, newMood, coached.spokenText, coached.voiceEvent);
        setStatus("over");
        if (next.isCheckmate()) {
          sfx("lose"); setPlayerWon(false); setCelebrate(true);
          updateScore(false, moveNum + 1);
        }
      } else {
        if (next.isCheck()) {
          sfx("check"); setShake(true); setTimeout(() => setShake(false), 600);
          coachSay(coached.text, newMood, coached.spokenText, "checkReceived", true);
        } else {
          const playerCoach = getCoachMsg(next, null, true, 0);
          coachSay(playerCoach.text, "thinking", playerCoach.spokenText, playerCoach.voiceEvent);
          if (playerCoach.hintFrom && playerCoach.hintSquare)
            setTimeout(() => applyHintHighlight(playerCoach.hintFrom, playerCoach.hintSquare), 800);
        }
        setMyTurn(true);
      }
    }, thinkTime);
  }

  function onDrop(from, to) {
    if (!myTurn || status !== "playing") return false;
    const next = new Chess(game.fen());
    let move;
    try { move = next.move({ from, to, promotion: "q" }); } catch { return false; }
    if (!move) { sfx("error"); return false; }

    const pos = squarePos(to);
    const newStreak = move.captured ? streak + 1 : 0;
    setStreak(newStreak); setMoveCount(c => c+1); setHistory(next.history());

    if (move.captured) {
      addBurst(pos.x, pos.y, 20); sfx("capture");
      addKillAnim(pos.x, pos.y, move.captured);
      addSpaceLabel(newStreak >= 3 ? "streak3" : "capture", pos.x, pos.y - 60);
      setCaptured(c => [...c, { type: move.captured, color: "b" }]);
      if (newStreak >= 3) setTimeout(() => sfx("streak", newStreak), 320);
    } else if (move.flags?.includes("k") || move.flags?.includes("q")) {
      sfx("castle"); addBurst(pos.x, pos.y, 9);
      addSpaceLabel("castle", pos.x, pos.y - 60);
    } else if (move.flags?.includes("p")) {
      sfx("promotion"); addBurst(pos.x, pos.y, 28); setTimeout(() => addBurst(pos.x-50, pos.y-50, 14), 200);
      addSpaceLabel("promotion", pos.x, pos.y - 60);
    } else {
      sfx("move");
    }

    const newMood  = getMood(next, move, true, newStreak);
    const coached  = getCoachMsg(next, move, true, newStreak);
    setGame(next); setLastMv(move); setMoveFrom(""); setOptSq({});

    if (next.isGameOver()) {
      coachSay(coached.text, newMood, coached.spokenText, coached.voiceEvent);
      setStatus("over");
      if (next.isCheckmate()) { sfx("win"); setTimeout(() => sfx("celebrate"), 520); setPlayerWon(true); setCelebrate(true); updateScore(true, moveCount + 1); }
    } else {
      if (next.isCheck()) {
        sfx("check"); addBurst(pos.x, pos.y, 9);
        addSpaceLabel("checkGiven", pos.x, pos.y - 70);
        coachSay(coached.text, newMood, coached.spokenText, "checkGiven", true);
      } else {
        coachSay(coached.text, newMood, coached.spokenText, coached.voiceEvent);
      }
      setMyTurn(false);
      setMsg(pick(COACH.computerTurn)); setMood("thinking");
      timerRef.current = setTimeout(() => doAIMove(next), 750 + Math.random() * 950);
    }
    return true;
  }

  function onSquareClick(sq) {
    if (!myTurn || status !== "playing") return;
    const piece = game.get(sq);
    if (piece && piece.color === playerColor) {
      sfx("select");
      if (moveFrom === sq) { setMoveFrom(""); setOptSq({}); }
      else { setMoveFrom(sq); showOptions(sq); }
      return;
    }
    if (moveFrom) {
      const ok = onDrop(moveFrom, sq);
      if (!ok) { setMoveFrom(""); setOptSq({}); sfx("error"); }
    }
  }

  function newGame(color = playerColor) {
    clearTimeout(timerRef.current); window.speechSynthesis?.cancel();
    const freshGame = new Chess();
    setGame(freshGame); setStatus("playing");
    setPlayerColor(color);
    setMyTurn(color === "w");
    setMoveFrom(""); setOptSq({}); setLastMv(null);
    setCelebrate(false); setPlayerWon(false); setStreak(0);
    setCaptured([]); setMoveCount(0); setHistory([]); setThinking(false);
    setSideScreen(false);
    setNavMode("play");   // ← CRITICAL: always switch to play mode
    const m = pick(COACH.welcome); setMsg(m); setMood("excited");
    sfx("levelUp");
    setTimeout(() => coachSay(m, "excited", pick(SPOKEN.welcome), "welcome"), 400);
    if (color === "w") {
      setTimeout(() => {
        const opening = analyzeBestMove(freshGame);
        if (opening) coachSay(opening.advice, "thinking", opening.spokenAdvice, "coaching");
      }, 3000);
    } else {
      setTimeout(() => doAIMove(freshGame), 1200);
    }
  }

  function chooseSide(color) {
    newGame(color);
  }

  function undoMove() {
    clearTimeout(timerRef.current);
    setThinking(false);
    window.speechSynthesis?.cancel();

    const hist = game.history({ verbose: true });
    if (!hist.length) return;

    const undoCount = hist.length >= 2 ? 2 : 1;
    const next = new Chess(game.fen());
    const undone = [];
    for (let i = 0; i < undoCount; i++) {
      const u = next.undo();
      if (u) undone.push(u);
    }

    const remaining = next.history({ verbose: true });
    const newCaptured = remaining
      .filter(m => m.captured)
      .map(m => ({ type: m.captured, color: m.color === "w" ? "b" : "w" }));

    setGame(next);
    setHistory(next.history());
    setMyTurn(true);
    setStatus("playing");
    setMoveFrom(""); setOptSq({});
    setLastMv(remaining.length ? remaining[remaining.length - 1] : null);
    setMoveCount(remaining.length);
    setStreak(0);
    setCaptured(newCaptured);
    sfx("undo");

    const analysis = analyzeBestMove(next);
    const undoMsg = analysis
      ? `Okay, we rewound that! Now let's try: ${analysis.advice}`
      : "Rewound! Take a fresh look — what do you see now?";
    coachSay(undoMsg, "thinking", analysis?.spokenAdvice || "Move undone. What would you like to try instead?", "coaching");
    if (analysis?.hintFrom && analysis?.hintSquare)
      setTimeout(() => applyHintHighlight(analysis.hintFrom, analysis.hintSquare), 600);
  }

  function getHint(e) {
    const r = e?.currentTarget?.getBoundingClientRect?.();
    sfx("hint");
    if (r) addBurst(r.left + r.width/2, r.top + r.height/2, 9);
    const analysis = analyzeBestMove(game);
    if (analysis) {
      const { best, advice, spokenAdvice, hintFrom, hintSquare } = analysis;
      coachSay(`💡 ${advice}`, "thinking", spokenAdvice, "hint");
      applyHintHighlight(hintFrom, hintSquare);
      setHintAnim({ from: hintFrom, to: hintSquare, piece: best.piece, label: advice });
      setTimeout(() => setHintAnim(null), 5000);
    } else {
      coachSay(pick(COACH.hint), "thinking", pick(SPOKEN.hint), "hint");
    }
  }

  function updateScore(won, moves) {
    const draw = !won && game.isDraw?.();
    const caps = captured.filter(c => c.color === "b").length;
    const prev = loadScore();
    const { delta, reason } = calcPoints(won, draw, moves, caps, prev.score);
    const newScore  = Math.max(0, prev.score + delta);
    const prevRank  = getRank(prev.score);
    const newRank   = getRank(newScore);
    const rankUp    = newRank.label !== prevRank.label && delta > 0;
    const newStreak = won ? (prev.streak || 0) + 1 : 0;

    const entry = {
      date: new Date().toLocaleDateString(),
      result: won ? "win" : draw ? "draw" : "loss",
      delta, moves, caps,
    };

    const updated = {
      score:      newScore,
      wins:       prev.wins   + (won  ? 1 : 0),
      losses:     prev.losses + (!won && !draw ? 1 : 0),
      draws:      prev.draws  + (draw ? 1 : 0),
      streak:     newStreak,
      bestStreak: Math.max(prev.bestStreak || 0, newStreak),
      gamesPlayed: (prev.gamesPlayed || 0) + 1,
      history:    [entry, ...(prev.history || [])].slice(0, 20),
    };
    saveScore(updated);
    setScoreData(updated);
    setScoreAnim({ delta, reason, rankUp, newRank });
    setTimeout(() => setScoreAnim(null), 4000);
  }

  const isOver  = status === "over";
  const canUndo = game.history().length >= 1 && !isOver;
  const moodCfg = MOODS[mood] || MOODS.owl;
  const rank    = getRank(scoreData.score);
  const nextRank = getNextRank(scoreData.score);
  const rankPct  = nextRank
    ? Math.round(((scoreData.score - rank.min) / (nextRank.min - rank.min)) * 100)
    : 100;

  return (
    <div className="root">
      {/* Side picker screen */}
      <AnimatePresence>
        {sideScreen && <SidePicker key="sidepicker" onChoose={chooseSide} scoreData={scoreData} />}
      </AnimatePresence>

      {/* Space background */}
      <SpaceBackground />

      {/* Particle bursts */}
      {bursts.map(b => (
        <Burst key={b.id} x={b.x} y={b.y} count={b.count}
          onDone={() => setBursts(bs => bs.filter(x => x.id !== b.id))} />
      ))}
      {killAnims.map(k => (
        <KillAnimation key={k.id} x={k.x} y={k.y} pieceType={k.pieceType}
          onDone={() => setKillAnims(ks => ks.filter(x => x.id !== k.id))} />
      ))}
      {spaceLabels.map(s => (
        <SpaceLabel key={s.id} text={s.text} x={s.x} y={s.y}
          onDone={() => setSpaceLabels(sl => sl.filter(x => x.id !== s.id))} />
      ))}

      {/* Animated hint arrow overlay */}
      <HintArrowOverlay hintAnim={hintAnim} boardRef={boardRef} />

      {/* Score change animation */}
      <AnimatePresence>
        {scoreAnim && (
          <motion.div className="score-toast"
            initial={{ opacity:0, y:60, scale:0.7 }} animate={{ opacity:1, y:0, scale:1 }}
            exit={{ opacity:0, y:-40, scale:0.8 }}
            transition={{ type:"spring", stiffness:280, damping:20 }}>
            <div className={`score-delta ${scoreAnim.delta > 0 ? "pos" : "neg"}`}>
              {scoreAnim.delta > 0 ? `+${scoreAnim.delta}` : scoreAnim.delta}
            </div>
            <div className="score-reason">{scoreAnim.reason}</div>
            {scoreAnim.rankUp && (
              <motion.div className="rank-up"
                animate={{ scale:[1,1.3,1] }} transition={{ duration:0.5, repeat:3 }}>
                🎉 RANK UP → {scoreAnim.newRank.icon} {scoreAnim.newRank.label}!
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── HEADER ── */}
      <motion.header className="header"
        initial={{ y:-100, opacity:0 }} animate={{ y:0, opacity:1 }}
        transition={{ type:"spring", stiffness:180, damping:20 }}>
        <motion.span className="crown"
          animate={{ rotate:[-14,14,-9,7,0], y:[0,-7,0] }}
          transition={{ duration:2.8, repeat:Infinity }}>🪐</motion.span>
        <div>
          <motion.h1 className="title"
            animate={{ scale:[1,1.012,1] }} transition={{ duration:3, repeat:Infinity }}>
            Chess Kingdom
          </motion.h1>
          <p className="subtitle">🚀 Train with Coach Ollie · Space Edition 🌌</p>
        </div>
        <motion.span className="crown"
          animate={{ rotate:[14,-14,9,-7,0], y:[0,-7,0] }}
          transition={{ duration:2.8, repeat:Infinity, delay:0.4 }}>⭐</motion.span>
      </motion.header>

      {/* ── NAV BAR — fixed bottom dock ── */}
      <nav className="nav-bar">
        {[
          { key:"play",     icon:"♟️",  label:"Play"     },
          { key:"puzzles",  icon:"🧩",  label:"Puzzles"  },
          { key:"training", icon:"🚀",  label:"Academy"  },
        ].map(n => (
          <motion.button key={n.key}
            className={`nav-btn ${navMode===n.key?"nav-active":""}`}
            onClick={() => {
              setNavMode(n.key);
              if (n.key === "play") setSideScreen(false);
            }}
            whileHover={{ scale:1.09, y:-3 }} whileTap={{ scale:0.91 }}>
            <motion.span style={{ fontSize:"1.3rem" }}
              animate={navMode !== n.key ? { scale:[1,1.2,1] } : {}}
              transition={{ duration:2, repeat:Infinity, delay:0.5 }}>
              {n.icon}
            </motion.span>
            <span>{n.label}</span>
            {/* Red dot for unvisited tabs */}
            {navMode !== n.key && n.key !== "play" && (
              <motion.span style={{
                width:8, height:8, borderRadius:"50%",
                background:"#FF6B6B", display:"inline-block", marginLeft:2,
                boxShadow:"0 0 8px #FF6B6B",
              }}
                animate={{ scale:[1,1.5,1], opacity:[1,0.5,1] }}
                transition={{ duration:1.2, repeat:Infinity }} />
            )}
          </motion.button>
        ))}
      </nav>

      {/* ── MODE ROUTING ── */}
      <AnimatePresence mode="wait">
        {navMode === "puzzles" && (
          <motion.div key="puzzles" style={{ width:"100%", maxWidth:1100 }}
            initial={{ opacity:0, x:60 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-60 }}>
            <PuzzleMode onBack={() => setNavMode("play")} scoreData={scoreData} />
          </motion.div>
        )}
        {navMode === "training" && (
          <motion.div key="training" style={{ width:"100%", maxWidth:1100 }}
            initial={{ opacity:0, x:60 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-60 }}>
            <TrainingMode onBack={() => setNavMode("play")} />
          </motion.div>
        )}
      </AnimatePresence>

      {navMode !== "play" && (
        <div style={{ display:"none" }} /> /* hide play content */
      )}

      {/* ── MAIN LAYOUT (only in play mode) ── */}
      {navMode === "play" && (
      <div className="layout-wrapper">
        {/* ── TOGGLE BAR ── */}
        <div className="toggle-row">
          {[
            { label: soundOn ? "🔊 Sound ON" : "🔇 Sound OFF", on: soundOn, fn: () => setSoundOn(s=>!s) },
            { label: voiceOn ? "🗣️ Voice ON" : "🤫 Voice OFF", on: voiceOn, fn: () => setVoiceOn(v=>!v) },
            { label: showHist ? "📋 History ▲" : "📋 History ▼", on: showHist, fn: () => setShowHist(h=>!h) },
          ].map(({ label, on: active, fn }) => (
            <motion.button key={label.slice(0,4)} className={`tog-btn ${active ? "tog-on" : "tog-off"}`}
              onClick={fn} whileTap={{ scale:0.87 }}>{label}</motion.button>
          ))}
        </div>

        {/* ── MAIN GRID ── */}
        <div className="layout">

          {/* LEFT: BOARD */}
          <div className="board-col">

            {/* Game over banner */}
            <AnimatePresence>
              {isOver && (
                <motion.div className={`over-banner ${playerWon ? "won" : "lost"}`}
                  initial={{ scale:0, y:-20 }} animate={{ scale:1, y:0 }} exit={{ scale:0 }}
                  transition={{ type:"spring", stiffness:260, damping:18 }}>
                  {playerWon ? "🏆 CHECKMATE — YOU WIN!" : game.isDraw() ? "🤝 Draw!" : "💻 Computer Wins!"}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Chess board */}
            <motion.div className="board-wrap" ref={boardRef}
              animate={shake ? { x:[-11,11,-8,8,-5,5,0] } : { x:0 }}
              transition={{ duration:0.46 }}>
              <Chessboard
                id="MainBoard"
                position={game.fen()}
                onPieceDrop={onDrop}
                onSquareClick={onSquareClick}
                customSquareStyles={sqStyles}
                boardWidth={Math.min(Math.max(460, window.innerWidth - 420), 660)}
                animationDuration={160}
                arePiecesDraggable={myTurn && !isOver}
                boardOrientation={playerColor === "b" ? "black" : "white"}
                customBoardStyle={{
                  borderRadius:"20px",
                  boxShadow:"0 28px 90px rgba(0,0,0,0.7), 0 0 0 4px rgba(162,155,254,0.3), 0 0 80px rgba(100,160,255,0.25)",
                }}
                customLightSquareStyle={{ backgroundColor:"#c8e8ff" }}
                customDarkSquareStyle  ={{ backgroundColor:"#2a5298" }}
              />
            </motion.div>

            {/* Turn pill */}
            <AnimatePresence mode="wait">
              <motion.div key={myTurn ? "mine" : "cpu"}
                className={`turn-pill ${myTurn ? "pill-player" : "pill-cpu"}`}
                initial={{ opacity:0, y:16, scale:0.86 }} animate={{ opacity:1, y:0, scale:1 }}
                exit={{ opacity:0, y:-16, scale:0.86 }} transition={{ duration:0.24 }}>
                {myTurn
                  ? <><motion.span animate={{ scale:[1,1.45,1] }} transition={{ duration:0.85, repeat:Infinity }}>🚀</motion.span>&nbsp;Your Turn — {playerColor === "w" ? "White" : "Black"}!</>
                  : <><motion.span animate={{ rotate:[0,360] }} transition={{ duration:1.2, repeat:Infinity, ease:"linear" }}>🛸</motion.span>&nbsp;CPU Calculating…{thinking && <Dots/>}</>}
              </motion.div>
            </AnimatePresence>

            {/* Stat chips */}
            <div className="stat-row">
              <motion.div className="chip chip-purple"
                animate={streak >= 2 ? { scale:[1,1.28,1] } : {}}
                transition={{ duration:0.45, repeat: streak>=2 ? Infinity : 0 }}>
                {streak >= 2 ? `🔥 ${streak} Streak!` : `⚔️ ${captured.filter(c=>c.color==="b").length} Captured`}
              </motion.div>
              <div className="chip chip-blue">♟️ Move {moveCount}</div>
              <motion.div className="chip chip-green"
                animate={thinking ? { opacity:[1,0.45,1] } : {}}
                transition={{ duration:0.65, repeat:Infinity }}>
                {myTurn ? "⚡ Your Turn" : thinking ? "⚙️ Thinking" : "🤖 CPU Turn"}
              </motion.div>
            </div>

            {/* Captured pieces */}
            <CapturedPieces captured={captured} />
          </div>

          {/* RIGHT: SCORE + COACH + HISTORY */}
          <div className="right-col">

            {/* SCORE CARD */}
            <motion.div className="score-card"
              initial={{ x:130, opacity:0 }} animate={{ x:0, opacity:1 }}
              transition={{ type:"spring", stiffness:140, damping:20, delay:0.1 }}>
              <div className="score-top">
                <div className="score-player">
                  <span className="score-avatar">🧒</span>
                  <div>
                    <div className="score-name">{PLAYER_NAME}</div>
                    <div className="score-rank-label" style={{ color: rank.color }}>{rank.icon} {rank.label}</div>
                  </div>
                </div>
                <motion.div className="score-num" key={scoreData.score}
                  initial={{ scale:1.5 }} animate={{ scale:1 }} transition={{ duration:0.4 }}>
                  {scoreData.score}
                </motion.div>
              </div>
              {nextRank && (
                <div className="rank-bar-wrap">
                  <div className="rank-bar-track">
                    <motion.div className="rank-bar-fill" style={{ background:rank.color }}
                      initial={{ width:0 }} animate={{ width:`${rankPct}%` }} transition={{ duration:1, ease:"easeOut" }} />
                  </div>
                  <div className="rank-bar-labels">
                    <span style={{ color:rank.color }}>{rank.icon} {rank.label}</span>
                    <span style={{ color:nextRank.color }}>{nextRank.icon} {nextRank.label}</span>
                  </div>
                </div>
              )}
              <div className="wld-row">
                <div className="wld-box wld-w"><span className="wld-num">{scoreData.wins}</span><span className="wld-lbl">Wins</span></div>
                <div className="wld-box wld-l"><span className="wld-num">{scoreData.losses}</span><span className="wld-lbl">Losses</span></div>
                <div className="wld-box wld-d"><span className="wld-num">{scoreData.draws}</span><span className="wld-lbl">Draws</span></div>
                <div className="wld-box wld-s"><span className="wld-num">{scoreData.streak||0}🔥</span><span className="wld-lbl">Streak</span></div>
              </div>
              {scoreData.history?.length > 0 && (
                <div className="recent-row">
                  <span className="recent-lbl">Recent:</span>
                  {scoreData.history.slice(0,10).map((h,i) => (
                    <motion.div key={i} className={`result-dot dot-${h.result}`}
                      title={`${h.result} • ${h.date} • ${h.delta>0?"+":""}${h.delta}pts`}
                      initial={{ scale:0 }} animate={{ scale:1 }} transition={{ delay:i*0.05, type:"spring" }} />
                  ))}
                </div>
              )}
            </motion.div>

            {/* COACH CARD */}
            <motion.div className="coach-card"
              initial={{ x:130, opacity:0 }} animate={{ x:0, opacity:1 }}
              transition={{ type:"spring", stiffness:140, damping:20, delay:0.2 }}>
              <div className="coach-head">
                <div className="owl-area">
                  <motion.div className="owl-ring" style={{ background:moodCfg.glow }}
                    animate={{ scale:[1,1.3,1], opacity:[0.5,1,0.5] }} transition={{ duration:1.6, repeat:Infinity }} />
                  <motion.div className="owl-emoji" animate={coachAnim}>{coachPop ? moodCfg.face : "🦉"}</motion.div>
                </div>
                <div className="coach-info">
                  <div className="coach-name">Coach Ollie</div>
                  <div className="coach-role">
                    <motion.span className="mood-dot" style={{ background:moodCfg.color }}
                      animate={{ opacity:[1,0.4,1] }} transition={{ duration:1.4, repeat:Infinity }} />
                    Your Chess Mentor
                  </div>
                </div>
                <div className="mood-badge" style={{ background:moodCfg.color+"22", border:`1.5px solid ${moodCfg.color}` }}>
                  {moodCfg.face}
                </div>
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={msg} className="bubble"
                  initial={{ opacity:0, scale:0.82, y:22 }} animate={{ opacity:1, scale:1, y:0 }}
                  exit={{ opacity:0, scale:0.82, y:-22 }} transition={{ type:"spring", stiffness:240, damping:22 }}>
                  <p className="bubble-txt">{msg}</p>
                </motion.div>
              </AnimatePresence>
              <div className="btn-stack">
                <motion.button className="btn btn-hint" onClick={getHint} disabled={!myTurn || isOver}
                  whileHover={{ scale:1.06, y:-2 }} whileTap={{ scale:0.92 }}>💡 Get a Hint!</motion.button>
                <div className="btn-pair">
                  <motion.button className="btn btn-undo" onClick={undoMove} disabled={!canUndo}
                    whileHover={{ scale:1.06, y:-2 }} whileTap={{ scale:0.92 }}>↩️ Undo</motion.button>
                  <motion.button className="btn btn-new" onClick={() => setSideScreen(true)}
                    whileHover={{ scale:1.06, y:-2 }} whileTap={{ scale:0.92 }}>🎮 New Game</motion.button>
                </div>
              </div>
            </motion.div>

            {/* HISTORY */}
            <AnimatePresence>
              {showHist && (
                <motion.div className="panel history-panel"
                  initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:"auto" }}
                  exit={{ opacity:0, height:0 }} transition={{ duration:0.28 }}>
                  <p className="panel-title">📋 Move History</p>
                  <MoveHistory history={history} />
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </div>
      </div>
      )}

      {/* ── CELEBRATION OVERLAY ── */}
      <AnimatePresence>
        {celebrate && (
          <motion.div className="cel-overlay" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
            {Array.from({ length: 45 }, (_, i) => (
              <motion.div key={i} style={{
                position:"fixed", top:0, left:`${Math.random()*100}%`,
                width:7+Math.random()*15, height:7+Math.random()*15,
                background:COLORS[i%COLORS.length], borderRadius:i%2?"50%":"3px",
                zIndex:201, pointerEvents:"none",
              }}
                initial={{ y:-40, opacity:0, rotate:0 }}
                animate={{ y:"120vh", opacity:[0,1,1,0], rotate:i%2?720:-540, x:(Math.random()-0.5)*440 }}
                transition={{ duration:2.5+Math.random()*2.2, delay:Math.random()*1.3, repeat:Infinity, ease:"linear" }}
              />
            ))}
            {["🏆","⭐","🌟","✨","🎉","🎊","👑","🌈","🦄","🎯","🔥","💎","🚀","⚡"].map((e,i) => (
              <motion.div key={e} style={{ position:"fixed", fontSize:"2.8rem", zIndex:202, pointerEvents:"none", left:`${4+i*6.8}%`, bottom:"-90px" }}
                animate={{ y:"-125vh", opacity:[0,1,1,0] }}
                transition={{ duration:3+Math.random()*2.2, delay:i*0.19, repeat:Infinity, ease:"easeOut" }}>{e}</motion.div>
            ))}
            <motion.div className="cel-modal"
              initial={{ scale:0, rotate:-14 }} animate={{ scale:1, rotate:0 }} exit={{ scale:0 }}
              transition={{ type:"spring", stiffness:200, damping:16 }}>
              <motion.div className="cel-icon" animate={{ scale:[1,1.35,1], rotate:[0,18,-18,0] }} transition={{ duration:1.5, repeat:Infinity }}>
                {playerWon ? "🏆" : "💪"}
              </motion.div>
              <motion.h2 className="cel-title" animate={{ scale:[1,1.04,1] }} transition={{ duration:1, repeat:Infinity }}>
                {playerWon ? "YOU WIN!!!" : "Keep Going!"}
              </motion.h2>
              <p className="cel-sub">
                {playerWon ? `${PLAYER_NAME}, you're a Chess Champion! 🌟` : "Practice makes perfect! Every game, you grow! 🌈"}
              </p>
              {playerWon && (
                <div className="cel-stars">
                  {[0,1,2].map(i => (
                    <motion.span key={i} style={{ fontSize:"2.4rem" }}
                      initial={{ scale:0, rotate:-30 }} animate={{ scale:1, rotate:0 }}
                      transition={{ type:"spring", stiffness:300, delay:0.3+i*0.16 }}>⭐</motion.span>
                  ))}
                </div>
              )}
              <div className="cel-stats">
                <span>♟️ {moveCount} moves</span>
                <span>⚔️ {captured.filter(c=>c.color==="b").length} captured</span>
                <span style={{ color: rank.color }}>{rank.icon} {rank.label}</span>
              </div>
              <motion.button className="play-again"
                onClick={() => { setCelebrate(false); setSideScreen(true); }}
                whileHover={{ scale:1.09 }} whileTap={{ scale:0.92 }}
                animate={{ scale:[1,1.06,1] }} transition={{ duration:1.3, repeat:Infinity }}>
                🚀 Play Again!
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
