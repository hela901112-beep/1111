// Create audio context with error handling
let audioContext;
try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
} catch (e) {
    console.error('AudioContext not supported:', e);
}

// Master gain node for volume control
let masterGain;
if (audioContext) {
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.75;
}

// Reverb convolution
let reverbConvolver, reverbGain, dryGain;
if (audioContext) {
    reverbConvolver = audioContext.createConvolver();
    reverbGain = audioContext.createGain();
    reverbGain.gain.value = 0;
    reverbConvolver.connect(reverbGain);
    reverbGain.connect(audioContext.destination);

    // Dry signal path
    dryGain = audioContext.createGain();
    dryGain.gain.value = 1.0;
    dryGain.connect(audioContext.destination);

    // Connect master gain to both dry and wet paths
    masterGain.connect(dryGain);
    masterGain.connect(reverbConvolver);

    // Create simple reverb impulse response
    function createReverbImpulse(duration, decay, sampleRate) {
        const length = sampleRate * duration;
        const impulse = audioContext.createBuffer(2, length, sampleRate);
        const leftChannel = impulse.getChannelData(0);
        const rightChannel = impulse.getChannelData(1);
        
        for (let i = 0; i < length; i++) {
            const n = length - i;
            leftChannel[i] = (Math.random() * 2 - 1) * Math.pow(n / length, decay);
            rightChannel[i] = (Math.random() * 2 - 1) * Math.pow(n / length, decay);
        }
        
        return impulse;
    }

    reverbConvolver.buffer = createReverbImpulse(2, 2, audioContext.sampleRate);
}

// Individual pad gain nodes for volume control
const padGains = new Map();

// Current preset
let currentPreset = 'default';

// Sound presets - different synthesis parameters with more distinct characteristics
const soundPresets = {
    default: {
        name: 'Default',
        volumeBoost: 1.8,
        kick: { bodyFreq: 98, bodyEnd: 35, clickFreq: 2900, subFreq: 60, attack: 0.18 },
        snare: { bodyFreq: 185, bodyEnd: 125, noiseFreq: 8500, snapFreq: 12500 },
        hihat: { noiseFreq: 10500, oscFreq: 8500 },
        crash: { frequencies: [480, 750, 1120, 1650, 2450, 3600, 4950], duration: 3.4 },
        tom1: { freq: 200, endFreq: 90 },
        tom2: { freq: 140, endFreq: 70 },
        tom3: { freq: 110, endFreq: 55 },
        ride: { fundFreq: 1350, harm2Freq: 2700, harm3Freq: 4050 },
        openhat: { noiseFreq: 7200, osc1Freq: 7800, osc2Freq: 10200 }
    },
    electronic: {
        name: 'Electronic',
        volumeBoost: 2.8,
        kick: { bodyFreq: 50, bodyEnd: 16, clickFreq: 6500, subFreq: 26, attack: 0.04 },
        snare: { bodyFreq: 250, bodyEnd: 200, noiseFreq: 15000, snapFreq: 21500 },
        hihat: { noiseFreq: 16500, oscFreq: 14500 },
        crash: { frequencies: [980, 1420, 2100, 3000, 4100, 5500, 7350], duration: 1.1 },
        tom1: { freq: 280, endFreq: 135 },
        tom2: { freq: 195, endFreq: 110 },
        tom3: { freq: 155, endFreq: 90 },
        ride: { fundFreq: 2200, harm2Freq: 4400, harm3Freq: 6600 },
        openhat: { noiseFreq: 12000, osc1Freq: 12000, osc2Freq: 15200 }
    },
    acoustic: {
        name: 'Dead',
        volumeBoost: 1.5,
        kick: { bodyFreq: 45, bodyEnd: 38, clickFreq: 1050, subFreq: 30, attack: 0.28 },
        snare: { bodyFreq: 142, bodyEnd: 98, noiseFreq: 4500, snapFreq: 6500 },
        hihat: { noiseFreq: 5800, oscFreq: 4000 },
        crash: { frequencies: [300, 480, 720, 1080, 1580, 2250, 3150], duration: 6.2 },
        tom1: { freq: 138, endFreq: 58 },
        tom2: { freq: 92, endFreq: 42 },
        tom3: { freq: 68, endFreq: 34 },
        ride: { fundFreq: 800, harm2Freq: 1600, harm3Freq: 2400 },
        openhat: { noiseFreq: 4600, osc1Freq: 5000, osc2Freq: 7400 }
    },
    retro: {
        name: 'Retro',
        volumeBoost: 1.9,
        kick: { bodyFreq: 115, bodyEnd: 45, clickFreq: 3600, subFreq: 68, attack: 0.12 },
        snare: { bodyFreq: 208, bodyEnd: 145, noiseFreq: 7800, snapFreq: 13200 },
        hihat: { noiseFreq: 9800, oscFreq: 7800 },
        crash: { frequencies: [520, 810, 1220, 1780, 2420, 3320, 4680], duration: 3.6 },
        tom1: { freq: 215, endFreq: 105 },
        tom2: { freq: 148, endFreq: 78 },
        tom3: { freq: 118, endFreq: 62 },
        ride: { fundFreq: 1420, harm2Freq: 2840, harm3Freq: 4260 },
        openhat: { noiseFreq: 7800, osc1Freq: 8400, osc2Freq: 11000 }
    },
    hard: {
        name: 'Hard',
        volumeBoost: 2.6,
        kick: { bodyFreq: 68, bodyEnd: 15, clickFreq: 4500, subFreq: 44, attack: 0.05 },
        snare: { bodyFreq: 242, bodyEnd: 170, noiseFreq: 13800, snapFreq: 20800 },
        hihat: { noiseFreq: 15800, oscFreq: 13800 },
        crash: { frequencies: [660, 1020, 1520, 2150, 2980, 4120, 5850], duration: 1.7 },
        tom1: { freq: 245, endFreq: 112 },
        tom2: { freq: 172, endFreq: 85 },
        tom3: { freq: 138, endFreq: 75 },
        ride: { fundFreq: 1620, harm2Freq: 3240, harm3Freq: 4860 },
        openhat: { noiseFreq: 9800, osc1Freq: 10200, osc2Freq: 13200 }
    },
    jazz: {
        name: 'Jazz',
        volumeBoost: 1.2,
        kick: { bodyFreq: 52, bodyEnd: 50, clickFreq: 1200, subFreq: 38, attack: 0.5 },
        snare: { bodyFreq: 138, bodyEnd: 100, noiseFreq: 4200, snapFreq: 7800 },
        hihat: { noiseFreq: 6200, oscFreq: 4200 },
        crash: { frequencies: [280, 460, 700, 1050, 1520, 2220, 3180], duration: 6.5 },
        tom1: { freq: 138, endFreq: 58 },
        tom2: { freq: 92, endFreq: 42 },
        tom3: { freq: 68, endFreq: 34 },
        ride: { fundFreq: 850, harm2Freq: 1700, harm3Freq: 2550 },
        openhat: { noiseFreq: 4500, osc1Freq: 5000, osc2Freq: 7600 }
    },
    rock: {
        name: 'Rock',
        volumeBoost: 2.2,
        kick: { bodyFreq: 98, bodyEnd: 42, clickFreq: 2850, subFreq: 58, attack: 0.16 },
        snare: { bodyFreq: 192, bodyEnd: 128, noiseFreq: 8800, snapFreq: 13800 },
        hihat: { noiseFreq: 11200, oscFreq: 8500 },
        crash: { frequencies: [460, 720, 1080, 1600, 2350, 3380, 4850], duration: 3.8 },
        tom1: { freq: 205, endFreq: 92 },
        tom2: { freq: 138, endFreq: 68 },
        tom3: { freq: 108, endFreq: 55 },
        ride: { fundFreq: 1280, harm2Freq: 2560, harm3Freq: 3840 },
        openhat: { noiseFreq: 7200, osc1Freq: 7800, osc2Freq: 10200 }
    },
    hiphop: {
        name: 'Hip-Hop',
        volumeBoost: 3.0,
        kick: { bodyFreq: 40, bodyEnd: 16, clickFreq: 5400, subFreq: 28, attack: 0.035 },
        snare: { bodyFreq: 250, bodyEnd: 200, noiseFreq: 15500, snapFreq: 22800 },
        hihat: { noiseFreq: 17200, oscFreq: 15200 },
        crash: { frequencies: [820, 1280, 1850, 2620, 3620, 4920, 6680], duration: 1.3 },
        tom1: { freq: 260, endFreq: 135 },
        tom2: { freq: 182, endFreq: 98 },
        tom3: { freq: 148, endFreq: 85 },
        ride: { fundFreq: 2100, harm2Freq: 4200, harm3Freq: 6300 },
        openhat: { noiseFreq: 11800, osc1Freq: 11800, osc2Freq: 15000 }
    },
    trap: {
        name: 'Trap',
        volumeBoost: 2.8,
        kick: { bodyFreq: 36, bodyEnd: 12, clickFreq: 6400, subFreq: 26, attack: 0.02 },
        snare: { bodyFreq: 265, bodyEnd: 215, noiseFreq: 16200, snapFreq: 23200 },
        hihat: { noiseFreq: 18200, oscFreq: 16200 },
        crash: { frequencies: [950, 1450, 2080, 2920, 4020, 5480, 7420], duration: 1.0 },
        tom1: { freq: 280, endFreq: 148 },
        tom2: { freq: 200, endFreq: 115 },
        tom3: { freq: 162, endFreq: 98 },
        ride: { fundFreq: 2150, harm2Freq: 4300, harm3Freq: 6450 },
        openhat: { noiseFreq: 13200, osc1Freq: 13200, osc2Freq: 16200 }
    },
    metal: {
        name: 'Metal',
        volumeBoost: 2.9,
        kick: { bodyFreq: 68, bodyEnd: 14, clickFreq: 4400, subFreq: 42, attack: 0.035 },
        snare: { bodyFreq: 258, bodyEnd: 185, noiseFreq: 14500, snapFreq: 21800 },
        hihat: { noiseFreq: 15500, oscFreq: 13500 },
        crash: { frequencies: [640, 990, 1480, 2080, 2880, 3980, 5520], duration: 1.9 },
        tom1: { freq: 265, endFreq: 122 },
        tom2: { freq: 188, endFreq: 92 },
        tom3: { freq: 150, endFreq: 78 },
        ride: { fundFreq: 1750, harm2Freq: 3500, harm3Freq: 5250 },
        openhat: { noiseFreq: 9900, osc1Freq: 10500, osc2Freq: 13800 }
    },
    funk: {
        name: 'Funk',
        volumeBoost: 2.1,
        kick: { bodyFreq: 108, bodyEnd: 36, clickFreq: 2950, subFreq: 64, attack: 0.14 },
        snare: { bodyFreq: 202, bodyEnd: 135, noiseFreq: 8500, snapFreq: 13500 },
        hihat: { noiseFreq: 10500, oscFreq: 8500 },
        crash: { frequencies: [500, 780, 1160, 1680, 2420, 3380, 4780], duration: 3.4 },
        tom1: { freq: 222, endFreq: 102 },
        tom2: { freq: 152, endFreq: 75 },
        tom3: { freq: 118, endFreq: 60 },
        ride: { fundFreq: 1380, harm2Freq: 2760, harm3Freq: 4140 },
        openhat: { noiseFreq: 7800, osc1Freq: 8400, osc2Freq: 11000 }
    },
    ambient: {
        name: 'Ambient',
        volumeBoost: 1.15,
        kick: { bodyFreq: 50, bodyEnd: 45, clickFreq: 1050, subFreq: 36, attack: 0.52 },
        snare: { bodyFreq: 135, bodyEnd: 85, noiseFreq: 4200, snapFreq: 7200 },
        hihat: { noiseFreq: 5800, oscFreq: 4200 },
        crash: { frequencies: [240, 430, 650, 980, 1450, 2150, 3050], duration: 7.5 },
        tom1: { freq: 135, endFreq: 55 },
        tom2: { freq: 88, endFreq: 40 },
        tom3: { freq: 65, endFreq: 33 },
        ride: { fundFreq: 800, harm2Freq: 1600, harm3Freq: 2400 },
        openhat: { noiseFreq: 4100, osc1Freq: 4500, osc2Freq: 6900 }
    },
    vintage: {
        name: 'Vintage',
        volumeBoost: 1.7,
        kick: { bodyFreq: 82, bodyEnd: 30, clickFreq: 2450, subFreq: 50, attack: 0.24 },
        snare: { bodyFreq: 170, bodyEnd: 112, noiseFreq: 7000, snapFreq: 11500 },
        hihat: { noiseFreq: 8600, oscFreq: 6600 },
        crash: { frequencies: [380, 620, 920, 1380, 2020, 2900, 4200], duration: 4.5 },
        tom1: { freq: 180, endFreq: 78 },
        tom2: { freq: 120, endFreq: 58 },
        tom3: { freq: 92, endFreq: 46 },
        ride: { fundFreq: 1150, harm2Freq: 2300, harm3Freq: 3450 },
        openhat: { noiseFreq: 6400, osc1Freq: 6900, osc2Freq: 9400 }
    },
    workshop: {
        name: 'Workshop',
        volumeBoost: 1.6,
        kick: { bodyFreq: 56, bodyEnd: 40, clickFreq: 1450, subFreq: 33, attack: 0.38 },
        snare: { bodyFreq: 148, bodyEnd: 95, noiseFreq: 5200, snapFreq: 8800 },
        hihat: { noiseFreq: 6000, oscFreq: 4000 },
        crash: { frequencies: [310, 500, 750, 1080, 1580, 2280, 3280], duration: 5.8 },
        tom1: { freq: 120, endFreq: 48 },
        tom2: { freq: 85, endFreq: 36 },
        tom3: { freq: 62, endFreq: 30 },
        ride: { fundFreq: 800, harm2Freq: 1600, harm3Freq: 2400 },
        openhat: { noiseFreq: 4600, osc1Freq: 5000, osc2Freq: 7400 }
    }
};

// Settings
const settings = {
    masterVolume: 75,
    sensitivity: 50,
    reverb: 0,
    minVelocity: 0.3,
    maxVelocity: 1.0,
    padVolumes: {},
    preset: 'default'
};

// Recording state
const recording = {
    isRecording: false,
    isPlaying: false,
    events: [],
    startTime: null,
    playbackTimeout: null,
    timerInterval: null,
    elapsedTime: 0,
    savedRecordings: [],
    playbackSpeed: 1.0,
    isLooping: false,
    playbackTimeouts: [],
    mediaRecorder: null,
    audioChunks: [],
    audioBlob: null
};

// Metronome state
const metronome = {
    isActive: false,
    tempo: 120,
    intervalId: null,
    beat: 0
};

// Pad trigger state management (prevent double triggers)
const padStates = new Map();
const TRIGGER_COOLDOWN = 50; // milliseconds

// Drum pad configuration
const drumPads = [
    { name: 'Kick', sound: 'kick', key: '1', color: 'kick' },
    { name: 'Snare', sound: 'snare', key: '2', color: 'snare' },
    { name: 'Hi-Hat', sound: 'hihat', key: '3', color: 'hihat' },
    { name: 'Crash', sound: 'crash', key: '4', color: 'crash' },
    { name: 'Tom 1', sound: 'tom1', key: '5', color: 'tom1' },
    { name: 'Tom 2', sound: 'tom2', key: '6', color: 'tom2' },
    { name: 'Triplet Hi-Hat', sound: 'ride', key: '7', color: 'hihat' },
    { name: 'Open Hat', sound: 'openhat', key: '8', color: 'openhat' },
    { name: 'Tom 3', sound: 'tom3', key: '9', color: 'tom3' }
];

// Calculate velocity based on sensitivity
function calculateVelocity(pressure = 1.0) {
    const sensitivityFactor = settings.sensitivity / 100;
    const velocityRange = settings.maxVelocity - settings.minVelocity;
    const velocity = settings.minVelocity + (velocityRange * sensitivityFactor * pressure);
    return Math.min(Math.max(velocity, 0), 1);
}

// Check if pad can be triggered (prevent double triggers)
function canTriggerPad(soundType) {
    const now = Date.now();
    const lastTrigger = padStates.get(soundType) || 0;
    
    if (now - lastTrigger < TRIGGER_COOLDOWN) {
        return false;
    }
    
    padStates.set(soundType, now);
    return true;
}

// Create white noise buffer
function createWhiteNoise(duration, sampleRate) {
    if (!audioContext) return null;
    const buffer = audioContext.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    return buffer;
}

// Create filtered noise (for hi-hats, cymbals)
function createFilteredNoise(frequency, q, type, duration, sampleRate) {
    if (!audioContext) return { noise: null, gain: null, filter: null };
    const noise = audioContext.createBufferSource();
    const noiseBuffer = createWhiteNoise(duration, sampleRate);
    if (!noiseBuffer) return { noise: null, gain: null, filter: null };
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    
    noise.buffer = noiseBuffer;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    
    noise.connect(filter);
    filter.connect(gain);
    
    return { noise, gain, filter };
}

// Get or create pad gain node
function getPadGain(soundType) {
    if (!audioContext) return null;
    if (!padGains.has(soundType)) {
        const gain = audioContext.createGain();
        gain.gain.value = settings.padVolumes[soundType] !== undefined ? settings.padVolumes[soundType] / 100 : 1.0;
        padGains.set(soundType, gain);
    }
    return padGains.get(soundType);
}

// Play sound function with completely new sound synthesis
function playSound(soundType, velocity = 1.0) {
    // Check if audio context is available
    if (!audioContext || audioContext.state === 'closed') {
        console.error('Audio context not available');
        return;
    }
    
    // Prevent double triggers
    if (!canTriggerPad(soundType)) {
        return;
    }
    
    if (!audioContext) return;
    
    const now = audioContext.currentTime;
    const gainMultiplier = calculateVelocity(velocity);
    const padGain = getPadGain(soundType);
    if (!padGain) return;
    const preset = soundPresets[currentPreset] || soundPresets.default;
    const volumeBoost = preset.volumeBoost;
    
    // Record event
    if (recording.isRecording) {
        const time = Date.now() - recording.startTime;
        recording.events.push({ soundType, time, velocity });
    }
    
    if (soundType === 'kick') {
        // Kick: Different synthesis based on preset
        const k = preset.kick;
        const isJazzDrum = currentPreset === 'acoustic';
        
        if (isJazzDrum) {
            // Realistic bass drum: deep, powerful, punchy
            const osc1 = audioContext.createOscillator();
            const gain1 = audioContext.createGain();
            osc1.type = 'sine'; // Clean low end
            osc1.frequency.setValueAtTime(k.bodyFreq, now);
            osc1.frequency.exponentialRampToValueAtTime(k.bodyEnd, now + 0.4);
            gain1.gain.setValueAtTime(2.2 * gainMultiplier * volumeBoost, now);
            gain1.gain.linearRampToValueAtTime(1.5 * gainMultiplier * volumeBoost, now + 0.05);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            
            const osc2 = audioContext.createOscillator();
            const gain2 = audioContext.createGain();
            osc2.type = 'sine'; // Attack click
            osc2.frequency.setValueAtTime(k.clickFreq, now);
            osc2.frequency.exponentialRampToValueAtTime(k.clickFreq * 0.3, now + 0.02);
            gain2.gain.setValueAtTime(0.35 * gainMultiplier * volumeBoost, now);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
            
            const osc3 = audioContext.createOscillator();
            const gain3 = audioContext.createGain();
            osc3.type = 'sine'; // Deep sub
            osc3.frequency.setValueAtTime(k.subFreq, now);
            osc3.frequency.exponentialRampToValueAtTime(k.subFreq * 0.75, now + 0.45);
            gain3.gain.setValueAtTime(1.8 * gainMultiplier * volumeBoost, now);
            gain3.gain.linearRampToValueAtTime(1.2 * gainMultiplier * volumeBoost, now + 0.12);
            gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
            
            // Attack noise for punch
            const { noise, gain: noiseGain } = createFilteredNoise(k.clickFreq, 6, 'bandpass', 0.04, audioContext.sampleRate);
            if (noiseGain) {
                noiseGain.gain.setValueAtTime(0.2 * gainMultiplier * volumeBoost, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
            }
            
            osc1.connect(gain1);
            osc2.connect(gain2);
            osc3.connect(gain3);
            
            gain1.connect(padGain);
            gain2.connect(padGain);
            gain3.connect(padGain);
            if (noiseGain) noiseGain.connect(padGain);
            padGain.connect(masterGain);
            
            osc1.start(now);
            osc1.stop(now + 0.8);
            osc2.start(now);
            osc2.stop(now + 0.025);
            osc3.start(now);
            osc3.stop(now + 0.75);
            if (noise) {
                noise.start(now);
                noise.stop(now + 0.04);
            }
        } else {
            // Standard kick synthesis
            const osc1 = audioContext.createOscillator();
            const gain1 = audioContext.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(k.bodyFreq, now);
            osc1.frequency.exponentialRampToValueAtTime(k.bodyEnd, now + k.attack);
            gain1.gain.setValueAtTime(2.0 * gainMultiplier * volumeBoost, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
            
            const osc2 = audioContext.createOscillator();
            const gain2 = audioContext.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(k.clickFreq, now);
            osc2.frequency.exponentialRampToValueAtTime(70, now + 0.01);
            gain2.gain.setValueAtTime(0.6 * gainMultiplier * volumeBoost, now);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
            
            const osc3 = audioContext.createOscillator();
            const gain3 = audioContext.createGain();
            osc3.type = 'sine';
            osc3.frequency.setValueAtTime(k.subFreq, now);
            osc3.frequency.exponentialRampToValueAtTime(25, now + 0.25);
            gain3.gain.setValueAtTime(1.2 * gainMultiplier * volumeBoost, now);
            gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
            
            const { noise, gain: noiseGain } = createFilteredNoise(k.clickFreq, 10, 'bandpass', 0.03, audioContext.sampleRate);
            if (noiseGain) {
                noiseGain.gain.setValueAtTime(0.35 * gainMultiplier * volumeBoost, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
            }
            
            osc1.connect(gain1);
            osc2.connect(gain2);
            osc3.connect(gain3);
            
            gain1.connect(padGain);
            gain2.connect(padGain);
            gain3.connect(padGain);
            if (noiseGain) noiseGain.connect(padGain);
            padGain.connect(masterGain);
            
            osc1.start(now);
            osc1.stop(now + 0.5);
            osc2.start(now);
            osc2.stop(now + 0.015);
            osc3.start(now);
            osc3.stop(now + 0.42);
            if (noise) {
                noise.start(now);
                noise.stop(now + 0.03);
            }
        }
        
    } else if (soundType === 'snare') {
        // Snare: Different synthesis based on preset
        const s = preset.snare;
        const isJazzDrum = currentPreset === 'acoustic';
        
        if (isJazzDrum) {
            // Indie rock/Dream pop snare: relaxed, full-bodied, less aggressive
            const bodyOsc = audioContext.createOscillator();
            const bodyGain = audioContext.createGain();
            bodyOsc.type = 'sine'; // Smooth and round
            bodyOsc.frequency.setValueAtTime(s.bodyFreq, now);
            bodyOsc.frequency.linearRampToValueAtTime(s.bodyFreq * 0.93, now + 0.06);
            bodyOsc.frequency.exponentialRampToValueAtTime(s.bodyEnd, now + 0.25);
            bodyGain.gain.setValueAtTime(0.75 * gainMultiplier * volumeBoost, now);
            bodyGain.gain.linearRampToValueAtTime(0.6 * gainMultiplier * volumeBoost, now + 0.08);
            bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            
            const { noise: snareNoise, gain: snareGain } = createFilteredNoise(s.noiseFreq, 2.5, 'highpass', 0.35, audioContext.sampleRate);
            if (snareGain) {
                snareGain.gain.setValueAtTime(0.4 * gainMultiplier * volumeBoost, now);
                snareGain.gain.linearRampToValueAtTime(0.3 * gainMultiplier * volumeBoost, now + 0.06);
                snareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            }
            
            const { noise: snapNoise, gain: snapGain } = createFilteredNoise(s.snapFreq, 3, 'bandpass', 0.08, audioContext.sampleRate);
            if (snapGain) {
                snapGain.gain.setValueAtTime(0.18 * gainMultiplier * volumeBoost, now);
                snapGain.gain.linearRampToValueAtTime(0.001, now + 0.08);
            }
            
            bodyOsc.connect(bodyGain);
            bodyGain.connect(padGain);
            if (snareGain) snareGain.connect(padGain);
            if (snapGain) snapGain.connect(padGain);
            padGain.connect(masterGain);
            
            bodyOsc.start(now);
            bodyOsc.stop(now + 0.22);
            if (snareNoise) {
                snareNoise.start(now);
                snareNoise.stop(now + 0.3);
            }
            if (snapNoise) {
                snapNoise.start(now);
                snapNoise.stop(now + 0.06);
            }
        } else {
            // Standard snare synthesis
            const bodyOsc = audioContext.createOscillator();
            const bodyGain = audioContext.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(s.bodyFreq, now);
            bodyOsc.frequency.exponentialRampToValueAtTime(s.bodyEnd, now + 0.15);
            bodyGain.gain.setValueAtTime(0.7 * gainMultiplier * volumeBoost, now);
            bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            
            const { noise: snareNoise, gain: snareGain } = createFilteredNoise(s.noiseFreq, 4, 'highpass', 0.25, audioContext.sampleRate);
            if (snareGain) {
                snareGain.gain.setValueAtTime(0.45 * gainMultiplier * volumeBoost, now);
                snareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            }
            
            const { noise: snapNoise, gain: snapGain } = createFilteredNoise(s.snapFreq, 6, 'bandpass', 0.05, audioContext.sampleRate);
            if (snapGain) {
                snapGain.gain.setValueAtTime(0.28 * gainMultiplier * volumeBoost, now);
                snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            }
            
            bodyOsc.connect(bodyGain);
            bodyGain.connect(padGain);
            if (snareGain) snareGain.connect(padGain);
            if (snapGain) snapGain.connect(padGain);
            padGain.connect(masterGain);
            
            bodyOsc.start(now);
            bodyOsc.stop(now + 0.18);
            if (snareNoise) {
                snareNoise.start(now);
                snareNoise.stop(now + 0.25);
            }
            if (snapNoise) {
                snapNoise.start(now);
                snapNoise.stop(now + 0.05);
            }
        }
        
    } else if (soundType === 'hihat') {
        // Hi-Hat: Different synthesis based on preset
        const h = preset.hihat;
        const isJazzDrum = currentPreset === 'acoustic';
        
        if (isJazzDrum) {
            // Indie rock/Dream pop hi-hat: open, airy, with space
            const { noise, gain: noiseGain } = createFilteredNoise(h.noiseFreq, 6, 'highpass', 0.15, audioContext.sampleRate);
            if (noiseGain) {
                noiseGain.gain.setValueAtTime(0.65 * gainMultiplier * volumeBoost, now);
                noiseGain.gain.linearRampToValueAtTime(0.4 * gainMultiplier * volumeBoost, now + 0.04);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            }
            
            const osc = audioContext.createOscillator();
            const oscGain = audioContext.createGain();
            osc.type = 'sine'; // Smooth
            osc.frequency.setValueAtTime(h.oscFreq, now);
            osc.frequency.linearRampToValueAtTime(h.oscFreq * 0.88, now + 0.06);
            oscGain.gain.setValueAtTime(0.3 * gainMultiplier * volumeBoost, now);
            oscGain.gain.linearRampToValueAtTime(0.001, now + 0.18);
            
            osc.connect(oscGain);
            oscGain.connect(padGain);
            if (noiseGain) noiseGain.connect(padGain);
            padGain.connect(masterGain);
            
            osc.start(now);
            osc.stop(now + 0.18);
            if (noise) {
                noise.start(now);
                noise.stop(now + 0.18);
            }
        } else {
            // Standard hi-hat synthesis
            const { noise, gain: noiseGain } = createFilteredNoise(h.noiseFreq, 5, 'highpass', 0.06, audioContext.sampleRate);
            if (noiseGain) {
                noiseGain.gain.setValueAtTime(0.72 * gainMultiplier * volumeBoost, now);
                noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
            }
            
            const osc = audioContext.createOscillator();
            const oscGain = audioContext.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(h.oscFreq, now);
            osc.frequency.exponentialRampToValueAtTime(h.oscFreq * 0.75, now + 0.03);
            oscGain.gain.setValueAtTime(0.22 * gainMultiplier * volumeBoost, now);
            oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
            
            osc.connect(oscGain);
            oscGain.connect(padGain);
            if (noiseGain) noiseGain.connect(padGain);
            padGain.connect(masterGain);
            
            osc.start(now);
            osc.stop(now + 0.04);
            if (noise) {
                noise.start(now);
                noise.stop(now + 0.06);
            }
        }
        
    } else if (soundType === 'crash') {
        // Realistic crash cymbal: bright, metallic, natural decay
        const c = preset.crash;
        const frequencies = c.frequencies;
        const masterGainNode = audioContext.createGain();
        const highpass = audioContext.createBiquadFilter();
        const lowpass = audioContext.createBiquadFilter();
        const resonance = audioContext.createBiquadFilter();
        
        highpass.type = 'highpass';
        highpass.frequency.value = 600;
        highpass.Q.value = 1.0;
        
        resonance.type = 'peaking';
        resonance.frequency.value = 2500;
        resonance.Q.value = 2.0;
        resonance.gain.value = 3;
        
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 18000;
        lowpass.Q.value = 0.7;
        
        frequencies.forEach((freq, index) => {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.type = 'sawtooth';
            const variation = (Math.random() - 0.5) * 0.08;
            const startFreq = freq * (1 + variation);
            const endFreq = startFreq * 0.55;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(endFreq, now + c.duration * 0.3);
            const initialGain = (0.22 / Math.sqrt(index + 1)) * gainMultiplier * volumeBoost;
            gain.gain.setValueAtTime(initialGain, now);
            gain.gain.linearRampToValueAtTime(initialGain * 0.8, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + c.duration);
            
            osc.connect(gain);
            gain.connect(masterGainNode);
            
            osc.start(now);
            osc.stop(now + c.duration);
        });
        
        // Bright high-frequency noise for shimmer and sparkle
        const { noise: brightNoise, gain: brightGain } = createFilteredNoise(8000, 5, 'highpass', 0.25, audioContext.sampleRate);
        if (brightGain) {
            brightGain.gain.setValueAtTime(0.5 * gainMultiplier * volumeBoost, now);
            brightGain.gain.linearRampToValueAtTime(0.3 * gainMultiplier * volumeBoost, now + 0.08);
            brightGain.gain.exponentialRampToValueAtTime(0.001, now + c.duration * 0.4);
        }
        
        // Mid-frequency noise for body and presence
        const { noise: midNoise, gain: midGain } = createFilteredNoise(4000, 4, 'bandpass', 0.22, audioContext.sampleRate);
        if (midGain) {
            midGain.gain.setValueAtTime(0.45 * gainMultiplier * volumeBoost, now);
            midGain.gain.linearRampToValueAtTime(0.25 * gainMultiplier * volumeBoost, now + 0.1);
            midGain.gain.exponentialRampToValueAtTime(0.001, now + c.duration * 0.5);
        }
        
        // Low-frequency noise for warmth
        const { noise: lowNoise, gain: lowGain } = createFilteredNoise(1500, 3, 'bandpass', 0.3, audioContext.sampleRate);
        if (lowGain) {
            lowGain.gain.setValueAtTime(0.25 * gainMultiplier * volumeBoost, now);
            lowGain.gain.exponentialRampToValueAtTime(0.001, now + c.duration * 0.6);
        }
        
        masterGainNode.gain.setValueAtTime(1.6 * gainMultiplier * volumeBoost, now);
        masterGainNode.gain.linearRampToValueAtTime(1.3 * gainMultiplier * volumeBoost, now + 0.05);
        masterGainNode.gain.exponentialRampToValueAtTime(0.001, now + c.duration);
        
        masterGainNode.connect(highpass);
        highpass.connect(resonance);
        resonance.connect(lowpass);
        lowpass.connect(padGain);
        if (brightGain) brightGain.connect(padGain);
        if (midGain) midGain.connect(padGain);
        if (lowGain) lowGain.connect(padGain);
        padGain.connect(masterGain);
        
        if (brightNoise) {
            brightNoise.start(now);
            brightNoise.stop(now + c.duration * 0.4);
        }
        if (midNoise) {
            midNoise.start(now);
            midNoise.stop(now + c.duration * 0.5);
        }
        if (lowNoise) {
            lowNoise.start(now);
            lowNoise.stop(now + c.duration * 0.6);
        }
        
    } else if (soundType === 'tom1') {
        // Tom 1: Different synthesis based on preset
        const t = preset.tom1;
        const isJazzDrum = currentPreset === 'acoustic';
        const isWorkshop = currentPreset === 'workshop';
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        if (isJazzDrum) {
            // Indie rock/Dream pop tom: warm, full-bodied, gentle
            filter.type = 'lowpass';
            filter.frequency.value = 5500; // Warm and round
            filter.Q.value = 2.0; // Moderate resonance
            osc.type = 'sine'; // Smooth
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.linearRampToValueAtTime(t.freq * 0.96, now + 0.06);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.48);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.linearRampToValueAtTime(0.85 * gainMultiplier * volumeBoost, now + 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        } else if (isWorkshop) {
            // 80s retro tom 1: Classic drum machine sound
            filter.type = 'lowpass';
            filter.frequency.value = 6000; // Bright but controlled
            filter.Q.value = 1.8; // Moderate resonance
            osc.type = 'triangle'; // Cleaner than sawtooth, but still has character
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.4);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        } else {
            filter.type = 'lowpass';
            filter.frequency.value = 5000;
            filter.Q.value = 2;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.35);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        }
        
        osc.connect(gain);
        gain.connect(filter);
        filter.connect(padGain);
        padGain.connect(masterGain);
        
        osc.start(now);
        const stopTime = isJazzDrum ? 0.48 : (isWorkshop ? 0.4 : 0.35);
        osc.stop(now + stopTime);
        
    } else if (soundType === 'tom2') {
        // Tom 2: Different synthesis based on preset
        const t = preset.tom2;
        const isJazzDrum = currentPreset === 'acoustic';
        const isWorkshop = currentPreset === 'workshop';
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        if (isJazzDrum) {
            // Indie rock/Dream pop tom 2
            filter.type = 'lowpass';
            filter.frequency.value = 4800;
            filter.Q.value = 2.0;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.linearRampToValueAtTime(t.freq * 0.95, now + 0.07);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.5);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.linearRampToValueAtTime(0.85 * gainMultiplier * volumeBoost, now + 0.12);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        } else if (isWorkshop) {
            // 80s retro tom 2
            filter.type = 'lowpass';
            filter.frequency.value = 5500;
            filter.Q.value = 1.8;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.42);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        } else {
            filter.type = 'lowpass';
            filter.frequency.value = 4000;
            filter.Q.value = 2;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.38);
            gain.gain.setValueAtTime(1.1 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        }
        
        osc.connect(gain);
        gain.connect(filter);
        filter.connect(padGain);
        padGain.connect(masterGain);
        
        osc.start(now);
        const stopTime = isJazzDrum ? 0.5 : (isWorkshop ? 0.42 : 0.38);
        osc.stop(now + stopTime);
        
    } else if (soundType === 'tom3') {
        // Tom 3: Different synthesis based on preset
        const t = preset.tom3;
        const isJazzDrum = currentPreset === 'acoustic';
        const isWorkshop = currentPreset === 'workshop';
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        if (isJazzDrum) {
            // Indie rock/Dream pop tom 3
            filter.type = 'lowpass';
            filter.frequency.value = 4200;
            filter.Q.value = 2.0;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.linearRampToValueAtTime(t.freq * 0.94, now + 0.09);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.52);
            gain.gain.setValueAtTime(1.15 * gainMultiplier * volumeBoost, now);
            gain.gain.linearRampToValueAtTime(0.9 * gainMultiplier * volumeBoost, now + 0.14);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        } else if (isWorkshop) {
            // 80s retro tom 3: Deepest tom
            filter.type = 'lowpass';
            filter.frequency.value = 5000;
            filter.Q.value = 1.8;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.45);
            gain.gain.setValueAtTime(1.15 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        } else {
            filter.type = 'lowpass';
            filter.frequency.value = 3500;
            filter.Q.value = 2;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(t.freq, now);
            osc.frequency.exponentialRampToValueAtTime(t.endFreq, now + 0.4);
            gain.gain.setValueAtTime(1.2 * gainMultiplier * volumeBoost, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        }
        
        osc.connect(gain);
        gain.connect(filter);
        filter.connect(padGain);
        padGain.connect(masterGain);
        
        osc.start(now);
        const stopTime = isJazzDrum ? 0.52 : (isWorkshop ? 0.45 : 0.4);
        osc.stop(now + stopTime);
        
    } else if (soundType === 'ride') {
        // Triplet Hi-Hat: Three rapid hi-hat hits in quick succession
        const h = preset.hihat;
        const tripletDelay = 0.08; // Delay between triplet hits
        
        // First hit
        const noise1 = createFilteredNoise(h.noiseFreq, 5, 'highpass', 0.05, audioContext.sampleRate);
        if (noise1.gain) {
            noise1.gain.gain.setValueAtTime(0.7 * gainMultiplier * volumeBoost, now);
            noise1.gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        }
        const osc1 = audioContext.createOscillator();
        const oscGain1 = audioContext.createGain();
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(h.oscFreq, now);
        osc1.frequency.exponentialRampToValueAtTime(h.oscFreq * 0.75, now + 0.03);
        oscGain1.gain.setValueAtTime(0.2 * gainMultiplier * volumeBoost, now);
        oscGain1.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        
        // Second hit
        const noise2 = createFilteredNoise(h.noiseFreq, 5, 'highpass', 0.05, audioContext.sampleRate);
        if (noise2.gain) {
            noise2.gain.gain.setValueAtTime(0.65 * gainMultiplier * volumeBoost, now + tripletDelay);
            noise2.gain.gain.exponentialRampToValueAtTime(0.001, now + tripletDelay + 0.05);
        }
        const osc2 = audioContext.createOscillator();
        const oscGain2 = audioContext.createGain();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(h.oscFreq, now + tripletDelay);
        osc2.frequency.exponentialRampToValueAtTime(h.oscFreq * 0.75, now + tripletDelay + 0.03);
        oscGain2.gain.setValueAtTime(0.18 * gainMultiplier * volumeBoost, now + tripletDelay);
        oscGain2.gain.exponentialRampToValueAtTime(0.001, now + tripletDelay + 0.04);
        
        // Third hit
        const noise3 = createFilteredNoise(h.noiseFreq, 5, 'highpass', 0.05, audioContext.sampleRate);
        if (noise3.gain) {
            noise3.gain.gain.setValueAtTime(0.6 * gainMultiplier * volumeBoost, now + tripletDelay * 2);
            noise3.gain.gain.exponentialRampToValueAtTime(0.001, now + tripletDelay * 2 + 0.05);
        }
        const osc3 = audioContext.createOscillator();
        const oscGain3 = audioContext.createGain();
        osc3.type = 'square';
        osc3.frequency.setValueAtTime(h.oscFreq, now + tripletDelay * 2);
        osc3.frequency.exponentialRampToValueAtTime(h.oscFreq * 0.75, now + tripletDelay * 2 + 0.03);
        oscGain3.gain.setValueAtTime(0.16 * gainMultiplier * volumeBoost, now + tripletDelay * 2);
        oscGain3.gain.exponentialRampToValueAtTime(0.001, now + tripletDelay * 2 + 0.04);
        
        // Connect first hit
        osc1.connect(oscGain1);
        oscGain1.connect(padGain);
        if (noise1.gain) noise1.gain.connect(padGain);
        
        // Connect second hit
        osc2.connect(oscGain2);
        oscGain2.connect(padGain);
        if (noise2.gain) noise2.gain.connect(padGain);
        
        // Connect third hit
        osc3.connect(oscGain3);
        oscGain3.connect(padGain);
        if (noise3.gain) noise3.gain.connect(padGain);
        
        padGain.connect(masterGain);
        
        // Start first hit
        osc1.start(now);
        osc1.stop(now + 0.04);
        if (noise1.noise) {
            noise1.noise.start(now);
            noise1.noise.stop(now + 0.05);
        }
        
        // Start second hit
        osc2.start(now + tripletDelay);
        osc2.stop(now + tripletDelay + 0.04);
        if (noise2.noise) {
            noise2.noise.start(now + tripletDelay);
            noise2.noise.stop(now + tripletDelay + 0.05);
        }
        
        // Start third hit
        osc3.start(now + tripletDelay * 2);
        osc3.stop(now + tripletDelay * 2 + 0.04);
        if (noise3.noise) {
            noise3.noise.start(now + tripletDelay * 2);
            noise3.noise.stop(now + tripletDelay * 2 + 0.05);
        }
        
    } else if (soundType === 'openhat') {
        // Open Hat: Open hi-hat with longer decay
        const o = preset.openhat;
        const { noise, gain: noiseGain } = createFilteredNoise(o.noiseFreq, 4, 'highpass', 0.25, audioContext.sampleRate);
        if (noiseGain) {
            noiseGain.gain.setValueAtTime(0.81 * gainMultiplier * volumeBoost, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        }
        
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gain1 = audioContext.createGain();
        const gain2 = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        filter.type = 'highpass';
        filter.frequency.value = 5000;
        filter.Q.value = 2;
        
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(o.osc1Freq, now);
        osc1.frequency.exponentialRampToValueAtTime(o.osc1Freq * 0.8, now + 0.18);
        gain1.gain.setValueAtTime(0.27 * gainMultiplier * volumeBoost, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(o.osc2Freq, now);
        osc2.frequency.exponentialRampToValueAtTime(o.osc2Freq * 0.8, now + 0.15);
        gain2.gain.setValueAtTime(0.18 * gainMultiplier * volumeBoost, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        
        osc1.connect(gain1);
        osc2.connect(gain2);
        gain1.connect(filter);
        gain2.connect(filter);
        filter.connect(padGain);
        if (noiseGain) noiseGain.connect(padGain);
        padGain.connect(masterGain);
        
        osc1.start(now);
        osc1.stop(now + 0.2);
        osc2.start(now);
        osc2.stop(now + 0.18);
        if (noise) {
            noise.start(now);
            noise.stop(now + 0.25);
        }
    }
}

// Activate pad visual effect
function activatePad(pad, velocity = 1.0) {
    pad.classList.add('active', 'playing');
    
    const scale = 0.96 - (0.04 * (1 - velocity));
    pad.style.transform = `scale(${scale}) translateY(0)`;
    
    setTimeout(() => {
        pad.classList.remove('active', 'playing');
        pad.style.transform = '';
    }, 150);
}

// Handle pad interaction (with proper event handling)
function handlePadInteraction(event, pad, velocity = 1.0) {
    event.preventDefault();
    event.stopPropagation();
    
    const soundType = pad.getAttribute('data-sound');
    if (soundType) {
        playSound(soundType, velocity);
        activatePad(pad, velocity);
    }
}

// Create drum pad UI
function createDrumPadUI() {
    const padGrid = document.getElementById('padGrid');
    padGrid.innerHTML = '';
    
    drumPads.forEach((pad, index) => {
        const padElement = document.createElement('div');
        padElement.className = 'drum-pad';
        padElement.setAttribute('data-sound', pad.sound);
        padElement.setAttribute('data-key', pad.key);
        padElement.innerHTML = `
            <div class="pad-label">${pad.name}</div>
            <div class="pad-key">Key: ${pad.key}</div>
        `;
        
        // Use pointer events for better cross-platform support
        let isPressed = false;
        
        // Pointer down (works for both mouse and touch)
        padElement.addEventListener('pointerdown', (e) => {
            if (isPressed) return;
            isPressed = true;
            e.preventDefault();
            const pressure = e.pressure || 1.0;
            handlePadInteraction(e, padElement, Math.min(pressure, 1.0));
        });
        
        // Pointer up
        padElement.addEventListener('pointerup', (e) => {
            isPressed = false;
        });
        
        padElement.addEventListener('pointerleave', (e) => {
            isPressed = false;
        });
        
        // Touch events (for devices that don't support pointer events)
        padElement.addEventListener('touchstart', (e) => {
            if (isPressed) return;
            isPressed = true;
            e.preventDefault();
            const touch = e.touches[0];
            const pressure = touch.force || 1.0;
            handlePadInteraction(e, padElement, Math.min(pressure, 1.0));
        }, { passive: false });
        
        padElement.addEventListener('touchend', (e) => {
            e.preventDefault();
            isPressed = false;
        }, { passive: false });
        
        padElement.addEventListener('touchcancel', (e) => {
            isPressed = false;
        });
        
        // Mouse events (fallback)
        padElement.addEventListener('mousedown', (e) => {
            if (e.pointerType === 'mouse' && !isPressed) {
                isPressed = true;
                e.preventDefault();
                handlePadInteraction(e, padElement, 1.0);
            }
        });
        
        padElement.addEventListener('mouseup', (e) => {
            isPressed = false;
        });
        
        padElement.addEventListener('mouseleave', (e) => {
            isPressed = false;
        });
        
        // Prevent context menu
        padElement.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });
        
        padGrid.appendChild(padElement);
    });
}

// Update master volume
function updateMasterVolume(volume) {
    settings.masterVolume = volume;
    if (masterGain) {
        masterGain.gain.value = volume / 100;
    }
    const volumeValueEl = document.getElementById('masterVolumeValue');
    if (volumeValueEl) {
        volumeValueEl.textContent = volume;
    }
}

// Update sensitivity
function updateSensitivity(sensitivity) {
    settings.sensitivity = sensitivity;
    document.getElementById('sensitivityValue').textContent = sensitivity;
}

// Update reverb
function updateReverb(reverb) {
    settings.reverb = reverb;
    if (reverbGain && dryGain) {
        const reverbAmount = reverb / 100;
        reverbGain.gain.value = reverbAmount * 0.3;
        dryGain.gain.value = 1.0 - (reverbAmount * 0.2);
    }
    const reverbValueEl = document.getElementById('reverbValue');
    if (reverbValueEl) {
        reverbValueEl.textContent = reverb;
    }
}

// Create pad volume controls
function createPadVolumeControls() {
    const controlsContainer = document.getElementById('padVolumeControls');
    controlsContainer.innerHTML = '<h3>Pad Volumes</h3>';
    
    drumPads.forEach(pad => {
        const controlDiv = document.createElement('div');
        controlDiv.className = 'pad-volume-control';
        controlDiv.innerHTML = `
            <label for="padVolume-${pad.sound}">${pad.name}</label>
            <div class="control-wrapper">
                <input type="range" id="padVolume-${pad.sound}" min="0" max="100" value="100" class="slider-small">
                <span id="padVolumeValue-${pad.sound}">100</span>%
            </div>
        `;
        controlsContainer.appendChild(controlDiv);
        
        const slider = document.getElementById(`padVolume-${pad.sound}`);
        slider.addEventListener('input', (e) => {
            const volume = parseInt(e.target.value);
            settings.padVolumes[pad.sound] = volume;
            const padGain = getPadGain(pad.sound);
            padGain.gain.value = volume / 100;
            document.getElementById(`padVolumeValue-${pad.sound}`).textContent = volume;
        });
    });
}

// Recording functions
async function startRecording() {
    recording.isRecording = true;
    recording.startTime = Date.now();
    recording.elapsedTime = 0;
    recording.events = [];
    recording.audioChunks = [];
    
    const statusEl = document.getElementById('recordingStatus');
    const timerEl = document.getElementById('recordingTimer');
    const actionsEl = document.getElementById('recordingActions');
    const recordBtn = document.getElementById('recordBtn');
    const playbackBtn = document.getElementById('playbackBtn');
    
    if (statusEl) statusEl.style.display = 'flex';
    if (timerEl) timerEl.style.display = 'block';
    if (actionsEl) actionsEl.style.display = 'none';
    if (recordBtn) recordBtn.classList.add('active');
    if (playbackBtn) playbackBtn.disabled = false;
    
    // Start audio recording if available
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recording.mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        recording.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                recording.audioChunks.push(event.data);
            }
        };
        
        recording.mediaRecorder.onstop = () => {
            recording.audioBlob = new Blob(recording.audioChunks, { type: 'audio/webm;codecs=opus' });
            stream.getTracks().forEach(track => track.stop());
        };
        
        recording.mediaRecorder.start();
    } catch (err) {
        console.warn('Audio recording not available:', err);
    }
    
    // Start timer
    recording.timerInterval = setInterval(() => {
        recording.elapsedTime = Date.now() - recording.startTime;
        updateRecordingTimer();
    }, 100);
    
    updateRecordingInfo();
}

function stopRecording() {
    recording.isRecording = false;
    if (recording.timerInterval) {
        clearInterval(recording.timerInterval);
        recording.timerInterval = null;
    }
    
    // Stop audio recording
    if (recording.mediaRecorder && recording.mediaRecorder.state !== 'inactive') {
        recording.mediaRecorder.stop();
    }
    
    const statusEl = document.getElementById('recordingStatus');
    const timerEl = document.getElementById('recordingTimer');
    const actionsEl = document.getElementById('recordingActions');
    const recordBtn = document.getElementById('recordBtn');
    
    if (statusEl) statusEl.style.display = 'none';
    if (timerEl) timerEl.style.display = 'none';
    if (recordBtn) recordBtn.classList.remove('active');
    
    if (recording.events.length > 0) {
        const actionsEl = document.getElementById('recordingActions');
        const exportBtn = document.getElementById('exportBtn');
        if (actionsEl) actionsEl.style.display = 'flex';
        if (exportBtn) exportBtn.style.display = 'inline-flex';
    }
    
    updateRecordingInfo();
}

function clearRecording() {
    stopPlayback();
    recording.events = [];
    recording.startTime = null;
    recording.elapsedTime = 0;
    if (recording.timerInterval) {
        clearInterval(recording.timerInterval);
        recording.timerInterval = null;
    }
    
    const playbackBtn = document.getElementById('playbackBtn');
    const actionsEl = document.getElementById('recordingActions');
    const timerEl = document.getElementById('recordingTimer');
    const exportBtn = document.getElementById('exportBtn');
    
    if (playbackBtn) {
        playbackBtn.disabled = true;
        playbackBtn.style.display = 'inline-flex';
    }
    if (actionsEl) actionsEl.style.display = 'none';
    if (timerEl) timerEl.style.display = 'none';
    if (exportBtn) exportBtn.style.display = 'none';
    
    updateRecordingInfo();
    updateRecordingTimer();
}

function updateRecordingTimer() {
    const timerEl = document.getElementById('timerValue');
    if (timerEl) {
        const seconds = Math.floor(recording.elapsedTime / 1000);
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
}

function updateRecordingInfo() {
    const info = document.getElementById('recordingInfo');
    if (!info) return;
    
    if (recording.events.length === 0) {
        info.textContent = 'No recording yet';
    } else {
        const duration = recording.events[recording.events.length - 1].time / 1000;
        info.textContent = `${recording.events.length} events, ${duration.toFixed(1)}s`;
    }
}

function playRecording() {
    if (recording.events.length === 0 || recording.isPlaying) return;
    
    recording.isPlaying = true;
    const playbackBtn = document.getElementById('playbackBtn');
    const stopBtn = document.getElementById('stopBtn');
    const recordBtn = document.getElementById('recordBtn');
    
    if (playbackBtn) {
        playbackBtn.disabled = true;
        playbackBtn.style.display = 'none';
        playbackBtn.classList.add('active');
    }
    if (stopBtn) stopBtn.style.display = 'inline-flex';
    if (recordBtn) recordBtn.disabled = true;
    
    const playEvent = (index) => {
        if (!recording.isPlaying) return;
        
        const event = recording.events[index];
        if (!event) {
            if (recording.isLooping) {
                // Loop: restart playback
                setTimeout(() => {
                    if (recording.isPlaying) playRecording();
                }, 100);
            } else {
                // End of playback
                stopPlayback();
            }
            return;
        }
        
        const prevTime = index === 0 ? 0 : recording.events[index - 1].time;
        const delay = (event.time - prevTime) / recording.playbackSpeed;
        
        const timeoutId = setTimeout(() => {
            if (!recording.isPlaying) return;
            playSound(event.soundType, event.velocity || 1.0);
            const pad = document.querySelector(`[data-sound="${event.soundType}"]`);
            if (pad) {
                activatePad(pad, event.velocity || 1.0);
            }
            playEvent(index + 1);
        }, delay);
        
        recording.playbackTimeouts.push(timeoutId);
    };
    
    playEvent(0);
}

function stopPlayback() {
    recording.isPlaying = false;
    recording.playbackTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    recording.playbackTimeouts = [];
    
    const playbackBtn = document.getElementById('playbackBtn');
    const stopBtn = document.getElementById('stopBtn');
    const recordBtn = document.getElementById('recordBtn');
    
    if (playbackBtn) {
        playbackBtn.disabled = false;
        playbackBtn.style.display = 'inline-flex';
        playbackBtn.classList.remove('active');
    }
    if (stopBtn) stopBtn.style.display = 'none';
    if (recordBtn) recordBtn.disabled = false;
}

async function exportRecording() {
    if (recording.events.length === 0 && !recording.audioBlob) {
        alert('No recording to export');
        return;
    }
    
    // Export audio file if available
    if (recording.audioBlob) {
        const url = URL.createObjectURL(recording.audioBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `drum-recording-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    // Also export JSON data
    if (recording.events.length > 0) {
        const data = {
            events: recording.events,
            duration: recording.events[recording.events.length - 1].time,
            timestamp: new Date().toISOString(),
            preset: currentPreset
        };
        
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `drum-recording-data-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

function importRecording() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json,audio/mpeg,audio/wav,audio/webm,audio/ogg,.mp3,.wav,.webm,.ogg';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const fileType = file.type;
        const fileName = file.name.toLowerCase();
        
        // Check if it's an audio file
        if (fileType.startsWith('audio/') || 
            fileName.endsWith('.mp3') || 
            fileName.endsWith('.wav') || 
            fileName.endsWith('.webm') || 
            fileName.endsWith('.ogg')) {
            
            // Load and play audio file
            const url = URL.createObjectURL(file);
            const audio = new Audio(url);
            
            // Stop current recording playback if playing
            stopPlayback();
            
            // Play the imported audio
            audio.play().then(() => {
                alert(`Playing imported audio: ${file.name}`);
                
                audio.onended = () => {
                    URL.revokeObjectURL(url);
                };
            }).catch(err => {
                alert('Error playing audio: ' + err.message);
                URL.revokeObjectURL(url);
            });
            
            return;
        }
        
        // Handle JSON file
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                if (data.events && Array.isArray(data.events)) {
                    recording.events = data.events;
                    recording.startTime = null;
                    recording.elapsedTime = 0;
                    
                    // Restore preset if available
                    if (data.preset && soundPresets[data.preset]) {
                        changePreset(data.preset);
                    }
                    
                    const playbackBtn = document.getElementById('playbackBtn');
                    const actionsEl = document.getElementById('recordingActions');
                    const exportBtn = document.getElementById('exportBtn');
                    
                    if (playbackBtn) playbackBtn.disabled = false;
                    if (actionsEl) actionsEl.style.display = 'flex';
                    if (exportBtn) exportBtn.style.display = 'inline-flex';
                    
                    updateRecordingInfo();
                    alert(`Recording imported: ${data.events.length} events`);
                } else {
                    alert('Invalid recording file');
                }
            } catch (err) {
                alert('Error importing recording: ' + err.message);
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

// Metronome functions
function createMetronomeClick() {
    if (!audioContext || !masterGain) return;
    const now = audioContext.currentTime;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    
    osc.connect(gain);
    gain.connect(masterGain);
    
    osc.start(now);
    osc.stop(now + 0.05);
}

function startMetronome() {
    if (metronome.isActive) return;
    
    metronome.isActive = true;
    metronome.beat = 0;
    const intervalMs = (60 / metronome.tempo) * 1000;
    
    createMetronomeClick();
    metronome.intervalId = setInterval(() => {
        metronome.beat++;
        createMetronomeClick();
    }, intervalMs);
    
    document.getElementById('metronomeBtn').classList.add('active');
    document.getElementById('metronomeControl').style.display = 'flex';
}

function stopMetronome() {
    if (!metronome.isActive) return;
    
    metronome.isActive = false;
    if (metronome.intervalId) {
        clearInterval(metronome.intervalId);
        metronome.intervalId = null;
    }
    
    document.getElementById('metronomeBtn').classList.remove('active');
    document.getElementById('metronomeControl').style.display = 'none';
}

function updateMetronomeTempo(tempo) {
    metronome.tempo = tempo;
    const tempoValueEl = document.getElementById('metronomeTempoValue');
    if (tempoValueEl) {
        tempoValueEl.textContent = tempo;
    }
    
    if (metronome.isActive) {
        stopMetronome();
        startMetronome();
    }
}

// Change sound preset
function changePreset(presetName) {
    if (soundPresets[presetName]) {
        currentPreset = presetName;
        settings.preset = presetName;
        const preset = soundPresets[presetName];
        console.log(`Preset changed to: ${preset.name} (Volume Boost: ${preset.volumeBoost}x)`);
        
        // Update UI
        const presetSelect = document.getElementById('soundPreset');
        if (presetSelect) {
            presetSelect.value = presetName;
        }
        
        // Clear pad gains to reset with new preset
        padGains.clear();
        
        // Visual feedback
        if (presetSelect) {
            presetSelect.style.transform = 'scale(1.05)';
            setTimeout(() => {
                presetSelect.style.transform = 'scale(1)';
            }, 200);
        }
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // Check if audio context is available
    if (!audioContext) {
        console.error('Web Audio API not supported in this browser');
        const errorMsg = document.createElement('div');
        errorMsg.style.cssText = 'position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(244, 67, 54, 0.9); color: white; padding: 20px; border-radius: 10px; z-index: 10000; text-align: center;';
        errorMsg.textContent = 'Web Audio API not supported. Please use a modern browser.';
        document.body.appendChild(errorMsg);
        return;
    }
    
    // Resume audio context on user interaction
    const resumeAudio = () => {
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume().catch(e => {
                console.error('Failed to resume audio context:', e);
            });
        }
    };
    
    document.body.addEventListener('click', resumeAudio, { once: true });
    document.body.addEventListener('touchstart', resumeAudio, { once: true });
    
    // Create drum pad UI
    createDrumPadUI();
    
    // Create pad volume controls
    createPadVolumeControls();
    
    // Master volume control
    const masterVolumeEl = document.getElementById('masterVolume');
    if (masterVolumeEl) {
        masterVolumeEl.addEventListener('input', (e) => {
            updateMasterVolume(parseInt(e.target.value));
        });
    }
    
    // Sensitivity control
    const sensitivityEl = document.getElementById('sensitivity');
    if (sensitivityEl) {
        sensitivityEl.addEventListener('input', (e) => {
            updateSensitivity(parseInt(e.target.value));
        });
    }
    
    // Reverb control
    const reverbEl = document.getElementById('reverb');
    if (reverbEl) {
        reverbEl.addEventListener('input', (e) => {
            updateReverb(parseInt(e.target.value));
        });
    }
    
    // Recording controls
    const recordBtn = document.getElementById('recordBtn');
    if (recordBtn) {
        recordBtn.addEventListener('click', () => {
            if (recording.isRecording) {
                stopRecording();
            } else {
                startRecording();
            }
        });
    }
    
    const playbackBtn = document.getElementById('playbackBtn');
    if (playbackBtn) {
        playbackBtn.addEventListener('click', () => {
            playRecording();
        });
    }
    
    const clearBtn = document.getElementById('clearBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            clearRecording();
        });
    }
    
    // Stop button
    const stopBtn = document.getElementById('stopBtn');
    if (stopBtn) {
        stopBtn.addEventListener('click', () => {
            stopPlayback();
        });
    }
    
    // Loop button
    const loopBtn = document.getElementById('loopBtn');
    if (loopBtn) {
        loopBtn.addEventListener('click', () => {
            recording.isLooping = !recording.isLooping;
            if (loopBtn) {
                loopBtn.classList.toggle('active', recording.isLooping);
            }
        });
    }
    
    // Playback speed
    const playbackSpeedSelect = document.getElementById('playbackSpeed');
    if (playbackSpeedSelect) {
        playbackSpeedSelect.addEventListener('change', (e) => {
            recording.playbackSpeed = parseFloat(e.target.value);
        });
    }
    
    // Export/Import buttons
    const exportBtn = document.getElementById('exportBtn');
    const exportBtnSide = document.getElementById('exportBtnSide');
    const exportButtons = [exportBtn, exportBtnSide].filter(Boolean);
    exportButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            exportRecording();
        });
    });
    
    const importBtn = document.getElementById('importBtn');
    const importBtnSide = document.getElementById('importBtnSide');
    const importButtons = [importBtn, importBtnSide].filter(Boolean);
    importButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            importRecording();
        });
    });
    
    // Metronome controls
    const metronomeBtn = document.getElementById('metronomeBtn');
    if (metronomeBtn) {
        metronomeBtn.addEventListener('click', () => {
            if (metronome.isActive) {
                stopMetronome();
            } else {
                startMetronome();
            }
        });
    }
    
    const metronomeTempoEl = document.getElementById('metronomeTempo');
    if (metronomeTempoEl) {
        metronomeTempoEl.addEventListener('input', (e) => {
            updateMetronomeTempo(parseInt(e.target.value));
        });
    }
    
    // Preset selection
    const presetSelect = document.getElementById('soundPreset');
    if (presetSelect) {
        presetSelect.addEventListener('change', (e) => {
            changePreset(e.target.value);
        });
    }
    
    // Keyboard support with debouncing
    let keyStates = new Map();
    document.addEventListener('keydown', (e) => {
        if (e.key >= '1' && e.key <= '9') {
            e.preventDefault();
            
            // Prevent key repeat
            if (keyStates.get(e.key)) {
                return;
            }
            keyStates.set(e.key, true);
            
            const pad = document.querySelector(`[data-key="${e.key}"]`);
            if (pad) {
                const soundType = pad.getAttribute('data-sound');
                playSound(soundType, 1.0);
                activatePad(pad, 1.0);
            }
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (e.key >= '1' && e.key <= '9') {
            keyStates.set(e.key, false);
        }
    });
});
