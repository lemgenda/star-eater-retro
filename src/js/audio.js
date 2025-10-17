// js/audio.js

import { Howl, Howler } from 'howler';

// 🔊 Background Music
export const bgMusic = new Howl({
    src: ['assets/sounds/bg-synthwave.mp3'],
    loop: true,
    volume: 0.5
});

// 🔫 Sound Effects
export const sfx = {
    collectStar: new Howl({ src: ['assets/sounds/collect-star.wav'], volume: 0.7 }),
    shieldActivate: new Howl({ src: ['assets/sounds/shield-on.wav'], volume: 0.8 }),
    ionPulse: new Howl({ src: ['assets/sounds/ion-pulse.wav'], volume: 0.9 }),
    enemyHit: new Howl({ src: ['assets/sounds/enemy-hit.wav'], volume: 0.6 }),
    bossRoar: new Howl({ src: ['assets/sounds/boss-roar.wav'], volume: 1.0 }),
    gameOver: new Howl({ src: ['assets/sounds/game-over.wav'], volume: 0.8 })
};

// 🧩 Playback Controls
export function playMusic() {
    if (!bgMusic.playing()) bgMusic.play();
}

export function stopMusic() {
    bgMusic.stop();
}

export function toggleMute() {
    Howler.mute(!Howler._muted);
}

export function playSFX(name) {
    if (sfx[name]) sfx[name].play();
}