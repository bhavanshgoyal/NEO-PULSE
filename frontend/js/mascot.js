// ============================================================
// ORGAN CREW SYSTEM — 5 organs, no faces
//
// State is communicated through physiology (beat/breath rate, pupil
// dilation, a fuel gauge, glow intensity) and a health ring + one-word
// clinical status label — not through cartoon expressions. See
// REDESIGN_PLAN.md §3.1 for the reasoning.
//
// Colors: each organ's body fill reads var(--mood) directly via CSS
// (see index.css .grad-stop-a/.grad-stop-b) — the whole crew shifts
// color together. Health rings and the stomach fuel gauge use the
// semantic 3-tier scale below, which is deliberately separate from the
// single shared --mood accent (an organ's own severity vs. the crew's
// overall mood are different signals).
// ============================================================

const MOOD = { calm: '#7bf1c4', neutral: '#5fa8ff', elevated: '#ffab6e', high: '#ff6b85' };

function tierColor(value, goodAbove, warnAbove) {
    return value > goodAbove ? MOOD.calm : value > warnAbove ? MOOD.elevated : MOOD.high;
}

function statusLabel(severity) {
    if (severity < 0.3) return 'Optimal';
    if (severity < 0.5) return 'Stable';
    if (severity < 0.7) return 'Elevated';
    return 'Strained';
}

let breathingActive = false;
let highStressCount = 0;

// CSS's prefers-reduced-motion media query (tokens.css) stops native CSS
// animations/transitions, but anime.js drives these via inline styles on
// its own rAF loop — it needs this same check by hand. Covers both the
// OS-level setting and the header's manual toggle (html.reduced-motion).
function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduced-motion');
}

export function initMascot() {
    startIdleAnimations();
    initBuddy();
    initMouseTracking();
    initBreathingGuide();
}

function startIdleAnimations() {
    if (prefersReducedMotion()) return; // no ambient float/beat/breathe loops

    // Gentle float per organ — one anime() instance driving all five
    // targets (staggered duration) rather than five separate instances.
    anime({
        targets: '.organ',
        translateY: [-4, 4],
        duration: anime.stagger(300, { start: 2200 }),
        easing: 'easeInOutSine',
        direction: 'alternate',
        loop: true
    });

    // Default heartbeat / breathing loops — overridden with real rates
    // as soon as the first prediction lands (updateHeart / updateLungs).
    anime({
        targets: '.heart-body',
        scale: [1, 1.045, 1],
        duration: 800,
        easing: 'easeInOutSine',
        loop: true
    });

    anime({
        targets: '.lung-left, .lung-right',
        scaleX: [1, 1.04],
        duration: 2500,
        easing: 'easeInOutSine',
        direction: 'alternate',
        loop: true
    });
}

// The eye organ's pupil (the only remaining .organ-pupil) tracks the
// cursor — a literal "this organ sees" detail, not a decorative face.
function initMouseTracking() {
    document.addEventListener('mousemove', (e) => {
        document.querySelectorAll('.organ-pupil').forEach(pupil => {
            const svg = pupil.closest('svg');
            if (!svg) return;
            const rect = svg.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
            const dist = Math.min(3, Math.hypot(e.clientX - cx, e.clientY - cy) / 150);
            const tx = Math.cos(angle) * dist;
            const ty = Math.sin(angle) * dist;
            anime({
                targets: pupil,
                translateX: tx,
                translateY: ty,
                duration: 150,
                easing: 'easeOutQuad'
            });
        });
    });
}

// ============ MAIN UPDATE FUNCTION ============
export function updateOrgans(vitals, predictions) {
    updateBrain(vitals);
    updateHeart(vitals);
    updateEye(vitals);
    updateLungs(vitals);
    updateStomach(vitals);
    updateWellnessScore(vitals);
    updateNeuralConnections(predictions.stress);
    updateAtmosphere(predictions.stress);
    updateMoodText(predictions.stress);
    checkBreathingTrigger(predictions.stress);
}

// Also update organs from raw vitals (no prediction needed)
export function updateOrgansFromVitals(vitals) {
    updateBrain(vitals);
    updateHeart(vitals);
    updateEye(vitals);
    updateLungs(vitals);
    updateStomach(vitals);
    updateWellnessScore(vitals);
}

// ============ BRAIN ============
function updateBrain(vitals) {
    const anxiety = vitals.anxiety_level / 21;
    const depression = vitals.depression / 27;
    const headache = vitals.headache / 5;
    const severity = (anxiety + depression + headache) / 3;

    // Internal activity glow — replaces facial expression
    const glow = document.querySelector('.brain-glow');
    if (glow) {
        anime({ targets: glow, opacity: 0.08 + severity * 0.32, duration: 500, easing: 'easeOutCubic' });
    }

    updateHealthRing(document.getElementById('brain-ring'), 1 - severity);
    showOrganStatus('brain', severity);
}

// ============ HEART ============
function updateHeart(vitals) {
    const bp = (vitals.blood_pressure - 1) / 2;
    const selfEsteem = vitals.self_esteem / 30;
    const social = vitals.social_support / 3;
    const severity = (bp + (1 - selfEsteem) + (1 - social)) / 3;

    // Beat RATE carries the signal, not exaggerated squash — a stressed
    // heart beats faster, it doesn't balloon in size.
    anime.remove('.heart-body');
    if (!prefersReducedMotion()) {
        const beatDur = bp > 0.7 ? 320 : bp > 0.3 ? 550 : 850;
        anime({
            targets: '.heart-body',
            scale: [1, 1.045, 1],
            duration: beatDur,
            easing: 'easeInOutSine',
            loop: true
        });
    }

    updateHealthRing(document.getElementById('heart-ring'), 1 - severity);
    showOrganStatus('heart', severity);
}

// ============ EYE ============
function updateEye(vitals) {
    const sleepQ = vitals.sleep_quality / 5;
    const academic = vitals.academic_performance / 5;
    const severity = ((1 - sleepQ) + (1 - academic)) / 2;

    const eyelid = document.getElementById('eye-eyelid');
    const veins = document.querySelector('.eye-veins');
    const mainPupil = document.querySelector('.eye-main-pupil');

    // Eyelid droop — sleepQ 5 = wide open, sleepQ 0 = nearly shut
    if (eyelid) {
        const droopControl = 5 + (1 - sleepQ) * 30;
        const bottomControl = Math.min(droopControl + 5, 42);
        const newD = `M 10 40 Q 55 ${droopControl}, 100 40 Q 55 ${bottomControl}, 10 40 Z`;
        anime({ targets: eyelid, d: newD, duration: 600, easing: 'easeOutCubic' });
    }

    // Bloodshot veins when sleep-deprived
    if (veins) {
        anime({ targets: veins, opacity: sleepQ < 0.4 ? 0.9 : 0, duration: 500 });
    }

    // Pupil dilates with academic performance
    if (mainPupil) {
        anime({ targets: mainPupil, r: 6 + academic * 2, duration: 400, easing: 'easeOutCubic' });
    }

    updateHealthRing(document.getElementById('eye-ring'), 1 - severity);
    showOrganStatus('eye', severity);
}

// ============ LUNGS ============
function updateLungs(vitals) {
    const bullying = vitals.bullying / 5;
    const career = vitals.future_career_concerns / 5;
    const extra = vitals.extracurricular_activities / 5;
    const severity = (bullying + career + (1 - extra)) / 3;

    // Breathing rate + depth carry the signal, not a cartoon gasp.
    anime.remove('.lung-left, .lung-right');
    if (!prefersReducedMotion()) {
        const breathDur = severity > 0.6 ? 650 : severity > 0.3 ? 1300 : 2500;
        const breathScale = severity > 0.6 ? 1.08 : 1.04;
        anime({
            targets: '.lung-left, .lung-right',
            scaleX: [1, breathScale],
            duration: breathDur,
            easing: 'easeInOutSine',
            direction: 'alternate',
            loop: true
        });
    }

    updateHealthRing(document.getElementById('lungs-ring'), 1 - severity);
    showOrganStatus('lungs', severity);
}

// ============ STOMACH ============
function updateStomach(vitals) {
    const needs = vitals.basic_needs / 5;
    const safety = vitals.safety / 5;
    const teacher = vitals.teacher_student_relationship / 5;
    const severity = ((1 - needs) + (1 - safety) + (1 - teacher)) / 3;

    // Fuel gauge — the one indicator worth keeping literal
    const fuel = document.getElementById('stomach-fuel');
    if (fuel) {
        const fuelWidth = Math.max(2, (1 - severity) * 50);
        anime({ targets: fuel, width: fuelWidth, duration: 600, easing: 'easeOutCubic' });
        fuel.setAttribute('fill', tierColor(1 - severity, 0.65, 0.35));
    }

    updateHealthRing(document.getElementById('stomach-ring'), 1 - severity);
    showOrganStatus('stomach', severity);
}

// ============ HEALTH RING ============
function updateHealthRing(ringEl, health) {
    if (!ringEl) return;
    const circumference = 289;
    const offset = circumference * (1 - Math.max(0, Math.min(1, health)));

    anime({
        targets: ringEl,
        strokeDashoffset: offset,
        duration: 800,
        easing: 'easeOutCubic'
    });
    ringEl.setAttribute('stroke', tierColor(health, 0.65, 0.35));
}

// ============ STATUS LABEL (hover-reveal only — see .organ-speech CSS) ============
const ORGAN_NAMES = { brain: 'Brain', heart: 'Heart', lungs: 'Lungs', eye: 'Eye', stomach: 'Stomach' };

// The visible bubble (.organ-speech) is aria-hidden and only shows on
// hover, which keyboard users can't trigger — so the same status is
// also exposed as an aria-label on the focusable .organ container
// (see the tabindex="0" added in dashboard.html) via :focus-visible.
function showOrganStatus(organ, severity) {
    const label = statusLabel(severity);
    const el = document.getElementById(`${organ}-speech`);
    if (el) el.textContent = label;

    const container = document.getElementById(`organ-${organ}`);
    if (container) container.setAttribute('aria-label', `${ORGAN_NAMES[organ] || organ}: ${label}`);
}

// ============ WELLNESS SCORE ============
function updateWellnessScore(vitals) {
    const factors = [
        (1 - vitals.anxiety_level / 21) * 15,
        (1 - vitals.depression / 27) * 15,
        (vitals.sleep_quality / 5) * 12,
        (vitals.academic_performance / 5) * 10,
        (vitals.self_esteem / 30) * 10,
        (1 - vitals.headache / 5) * 5,
        (1 - (vitals.blood_pressure - 1) / 2) * 5,
        (vitals.safety / 5) * 5,
        (vitals.basic_needs / 5) * 5,
        (vitals.social_support / 3) * 5,
        (1 - vitals.bullying / 5) * 5,
        (vitals.extracurricular_activities / 5) * 3,
        (1 - vitals.future_career_concerns / 5) * 3,
        (vitals.teacher_student_relationship / 5) * 2
    ];
    const score = Math.round(Math.max(0, Math.min(100, factors.reduce((a, b) => a + b, 0))));

    const numEl = document.getElementById('wellness-number');
    const ringEl = document.getElementById('score-ring-fill');

    if (numEl) {
        anime({
            targets: { val: parseInt(numEl.textContent) || 0 },
            val: score,
            duration: 800,
            round: 1,
            easing: 'easeOutExpo',
            update: (a) => { numEl.textContent = a.animations[0].currentValue; }
        });
    }

    if (ringEl) {
        const circumference = 327;
        const offset = circumference * (1 - score / 100);
        anime({
            targets: ringEl,
            strokeDashoffset: offset,
            duration: 1000,
            easing: 'easeOutCubic'
        });
        ringEl.setAttribute('stroke', tierColor(score / 100, 0.65, 0.35));
    }
}

// ============ NEURAL CONNECTIONS ============
function updateNeuralConnections(stressLevel) {
    const paths = document.querySelectorAll('.neural-path');
    const particles = document.querySelectorAll('.neural-particle');
    const color = stressLevel < 0.5 ? MOOD.calm : stressLevel < 1.2 ? MOOD.neutral : MOOD.high;

    paths.forEach(p => p.setAttribute('stroke', color + '40')); // ~25% alpha
    particles.forEach(p => p.setAttribute('fill', color));
}

// ============ AMBIENT ATMOSPHERE ============
function updateAtmosphere(stressLevel) {
    const hue = stressLevel < 0.5 ? 158 : stressLevel < 1.2 ? 210 : 350;
    document.documentElement.style.setProperty('--atmos-hue', hue);

    const card = document.querySelector('.card-mascot');
    if (card) {
        const color = stressLevel < 0.5 ? MOOD.calm : stressLevel < 1.2 ? MOOD.neutral : MOOD.high;
        card.style.background = `radial-gradient(ellipse at 50% 60%, ${color}14, var(--deep))`;
    }
}

// ============ MOOD TEXT ============
function updateMoodText(stressLevel) {
    const el = document.getElementById('mascot-mood');
    if (!el) return;

    const hour = new Date().getHours();
    const greeting = hour >= 6 && hour < 12 ? 'Good morning.' :
                      hour >= 12 && hour < 17 ? 'Afternoon check-in.' :
                      hour >= 17 && hour < 21 ? 'Evening wind-down.' : 'Late night — rest up.';

    const msg = stressLevel < 0.5 ? 'Your crew is stable.' :
                stressLevel < 1.2 ? 'Moderate stress detected.' :
                'High stress — take care of yourself.';

    el.textContent = `${greeting} ${msg}`;
    anime({ targets: el, opacity: [0.4, 1], translateY: [6, 0], duration: 400, easing: 'easeOutCubic' });
}

// ============ BREATHING GUIDE ============
function initBreathingGuide() {
    const dismiss = document.getElementById('breathing-dismiss');
    if (dismiss) {
        dismiss.addEventListener('click', () => {
            document.getElementById('breathing-overlay')?.classList.remove('active');
            breathingActive = false;
            highStressCount = 0;
        });
    }
}

function checkBreathingTrigger(stressLevel) {
    if (stressLevel >= 1.5) highStressCount++;
    else highStressCount = Math.max(0, highStressCount - 1);

    if (highStressCount >= 3 && !breathingActive) {
        breathingActive = true;
        document.getElementById('breathing-overlay')?.classList.add('active');
        const textEl = document.getElementById('breathing-text');
        if (textEl) {
            const phases = ['Breathe in...', 'Hold...', 'Breathe out...'];
            let idx = 0;
            const cycle = () => {
                if (!breathingActive) return;
                textEl.textContent = phases[idx % 3];
                idx++;
                setTimeout(cycle, [4000, 7000, 8000][idx % 3]);
            };
            cycle();
        }
    }
}

// ============ COMPANION ============
// Lives at a fixed home position (see .buddy in index.css) and only
// moves when it has something to react to — no permanent cursor-chase.
// See REDESIGN_PLAN.md §3.3.
let isBuddyBusy = false;
let buddyReturnTimer = null;

export function initBuddy() {
    // Nothing to wire up — CSS positions it, JS only moves it
    // temporarily in response to real events below.
}

function buddyHidden() {
    return document.documentElement.classList.contains('buddy-hidden');
}

// Measures the element's un-transformed (CSS home) position, so callers
// can compute a relative offset to animate a translateX/Y to.
function getBuddyHomeRect(buddy) {
    const prevTransform = buddy.style.transform;
    buddy.style.transform = 'none';
    const rect = buddy.getBoundingClientRect();
    buddy.style.transform = prevTransform;
    return rect;
}

// Shows the speech bubble (whatever text the caller already set on it)
// then, after holdMs, hides it and animates the buddy back home.
function showSpeechAndReturn(buddy, speech, holdMs) {
    if (speech) speech.classList.add('visible');
    clearTimeout(buddyReturnTimer);
    buddyReturnTimer = setTimeout(() => {
        anime({ targets: buddy, translateX: 0, translateY: 0, duration: 500, easing: 'easeOutCubic' });
        if (speech) speech.classList.remove('visible');
        isBuddyBusy = false;
    }, holdMs);
}

// Called by app.js when a slider is dragged
export function buddyInteractWithSlider(sliderEl, value) {
    const buddy = document.getElementById('buddy');
    if (!buddy || isBuddyBusy || buddyHidden()) return;
    isBuddyBusy = true;

    const home = getBuddyHomeRect(buddy);
    const rect = sliderEl.getBoundingClientRect();
    const percent = (value - sliderEl.min) / (sliderEl.max - sliderEl.min);
    const targetX = rect.left + rect.width * percent - home.width / 2;
    const targetY = rect.top - home.height - 12;

    anime({
        targets: buddy,
        translateX: targetX - home.left,
        translateY: targetY - home.top,
        duration: 450,
        easing: 'easeOutCubic'
    });
    anime({
        targets: '.buddy-orb',
        scale: [1, 1.12, 1],
        duration: 400,
        easing: 'easeOutCubic'
    });

    const phrases = ['Noted.', 'Tracking.', 'Got it.'];
    const speech = document.getElementById('buddy-speech');
    if (speech) speech.textContent = phrases[Math.floor(Math.random() * phrases.length)];
    showSpeechAndReturn(buddy, speech, 900);
}

// Called when a prediction updates
export function buddyNudgeScore(stressLevel) {
    const buddy = document.getElementById('buddy');
    const scoreCard = document.getElementById('wellness-number');
    if (!buddy || !scoreCard || isBuddyBusy || buddyHidden()) return;
    isBuddyBusy = true;

    const home = getBuddyHomeRect(buddy);
    const rect = scoreCard.getBoundingClientRect();
    const targetX = rect.left - home.width - 16;
    const targetY = rect.top;

    anime({
        targets: buddy,
        translateX: targetX - home.left,
        translateY: targetY - home.top,
        duration: 450,
        easing: 'easeOutCubic'
    });

    setMood(getMoodFromStress(stressLevel));
    const speech = document.getElementById('buddy-speech');
    showSpeechAndReturn(buddy, speech, 2000);
}

// ============ STATUS LINE ============
// Short, declarative, one line — no exclamation marks, no emoji.
export function setMood(mood) {
    const buddySpeech = document.getElementById('buddy-speech');
    if (buddySpeech) {
        const msgs = {
            thinking: 'Reading vitals.',
            happy: 'Stable.',
            sad: 'High stress detected.',
            excited: 'Streaming live.',
            idle: 'Nominal.'
        };
        buddySpeech.textContent = msgs[mood] || msgs.idle;
    }
}

export function getMoodFromStress(stressLevel) {
    if (stressLevel < 0.5) return 'happy';
    if (stressLevel < 1.2) return 'idle';
    return 'sad';
}
