/**
 * ŞileKampüs: Enerji Avcısı
 * Görev Durum Makinesi, Kronometre, HUD Senkronizasyonu,
 * Oyun Sonu Modalı ve Web Audio API Synth Ses Efektleri.
 */

import {
    GAME_CONFIG,
    MISSIONS,
    getBuildingById,
    getBuildingBeaconPos
} from './config.js';

/**
 * Harici mp3 gerektirmeyen Web Audio API synth ses efektleri
 */
export class SoundSynth {
    constructor(isEnabledFn) {
        this.isEnabledFn = isEnabledFn;
        this.ctx = null;
    }

    ensureContext() {
        if (!this.isEnabledFn()) return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    unlock() {
        this.ensureContext();
    }

    playOrbPickup() {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
    }

    playJump() {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(185, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
    }

    playMissionComplete() {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 mutlu akor
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const t = now + i * 0.11;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.16, t + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.45);
        });
    }

    playGameEnd(victory) {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const seq = victory
            ? [523.25, 659.25, 783.99, 1046.5]
            : [311.13, 277.18, 220.0];
        seq.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = victory ? 'triangle' : 'sawtooth';
            const t = now + i * 0.14;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(victory ? 0.15 : 0.08, t + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.5);
        });
    }
}

export class MissionManager {
    constructor({
        state,
        sound,
        onLightBuilding,
        onLightAllBuildings,
        onSetBeacon,
        onGameEnd,
        onGetNearestOrb
    }) {
        this.state = state;
        this.sound = sound;
        this.onLightBuilding = onLightBuilding;
        this.onLightAllBuildings = onLightAllBuildings;
        this.onSetBeacon = onSetBeacon;
        this.onGameEnd = onGameEnd;
        this.onGetNearestOrb = onGetNearestOrb;

        this.toastTimer = null;
        this.dkWarningCooldown = 0;

        this.dom = {
            score: document.getElementById('hud-score'),
            orbs: document.getElementById('hud-orbs'),
            timer: document.getElementById('hud-timer'),
            timerBox: document.getElementById('hud-timer-box'),
            stepTag: document.getElementById('mission-step-tag'),
            rewardTag: document.getElementById('mission-reward-tag'),
            title: document.getElementById('mission-title'),
            progressFill: document.getElementById('mission-progress-fill'),
            toast: document.getElementById('mission-toast'),
            toastTitle: document.getElementById('mission-toast-title'),
            toastSub: document.getElementById('mission-toast-sub'),
            modal: document.getElementById('result-modal'),
            modalBadge: document.getElementById('modal-badge'),
            modalTitle: document.getElementById('modal-title'),
            modalSubtitle: document.getElementById('modal-subtitle'),
            modalScore: document.getElementById('modal-score'),
            modalOrbs: document.getElementById('modal-orbs'),
            modalTime: document.getElementById('modal-time')
        };
    }

    resetAndStart() {
        this.state.score = 0;
        this.state.orbsCollected = 0;
        this.state.timeLeft = GAME_CONFIG.initialTime;
        this.state.elapsedTime = 0;
        this.state.currentMissionIndex = 0;
        this.state.batteryPicked = false;
        this.state.amfActive = false;
        this.state.dkActive = false;
        this.state.isPlaying = true;
        this.state.isEnded = false;
        this.dkWarningCooldown = 0;

        this.syncUI();
        this.refreshBeacon();
        this.showToast('GÖREV BAŞLADI', "Yemekhane önündeki ana bataryayı al!", 'normal');
    }

    showToast(title, subtitle, variant = 'normal') {
        if (!this.dom.toast) return;
        this.dom.toastTitle.textContent = title;
        this.dom.toastSub.textContent = subtitle;
        this.dom.toast.classList.toggle('warning', variant === 'warning');
        this.dom.toast.classList.add('show');

        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => {
            this.dom.toast?.classList.remove('show');
        }, 2500);
    }

    formatTime(seconds) {
        const clamped = Math.max(0, seconds);
        const mins = Math.floor(clamped / 60);
        const secs = Math.floor(clamped % 60);
        const tenths = Math.floor((clamped % 1) * 10);
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }

    syncUI() {
        if (this.dom.score) this.dom.score.textContent = String(this.state.score);
        if (this.dom.orbs) this.dom.orbs.textContent = `${this.state.orbsCollected}/${GAME_CONFIG.totalOrbs}`;
        if (this.dom.timer) this.dom.timer.textContent = this.formatTime(this.state.timeLeft);

        if (this.dom.timerBox) {
            const isDanger = this.state.isPlaying && this.state.timeLeft <= GAME_CONFIG.dangerTimeThreshold;
            this.dom.timerBox.classList.toggle('danger', isDanger);
        }

        const idx = this.state.currentMissionIndex;
        const mission = MISSIONS[Math.min(idx, MISSIONS.length - 1)];

        if (idx === 0) {
            if (this.dom.stepTag) this.dom.stepTag.textContent = 'Görev 1 / 3';
            if (this.dom.rewardTag) this.dom.rewardTag.textContent = mission.rewardText;
            if (this.dom.title) {
                this.dom.title.textContent = this.state.batteryPicked
                    ? "Batarya Alındı! LMF binasına götür"
                    : "Yemekhane önündeki ana bataryayı al";
            }
            if (this.dom.progressFill) {
                this.dom.progressFill.style.width = this.state.batteryPicked ? '50%' : '12%';
            }
        } else if (idx === 1) {
            const need = GAME_CONFIG.requiredOrbsForMission;
            const have = Math.min(this.state.orbsCollected, need);
            if (this.dom.stepTag) this.dom.stepTag.textContent = 'Görev 2 / 3';
            if (this.dom.rewardTag) this.dom.rewardTag.textContent = mission.rewardText;
            if (this.dom.title) {
                this.dom.title.textContent = `Enerji kürelerini topla (${have}/${need})`;
            }
            if (this.dom.progressFill) {
                this.dom.progressFill.style.width = `${Math.min(100, (have / need) * 100)}%`;
            }
        } else if (idx === 2) {
            if (this.dom.stepTag) this.dom.stepTag.textContent = 'Görev 3 / 3';
            if (this.dom.rewardTag) this.dom.rewardTag.textContent = mission.rewardText;
            if (this.dom.title) {
                this.dom.title.textContent = !this.state.amfActive
                    ? 'AMF jeneratörünü aktifleştir (1/2)'
                    : 'DK jeneratörünü aktifleştir (2/2)';
            }
            if (this.dom.progressFill) {
                this.dom.progressFill.style.width = this.state.dkActive ? '100%' : this.state.amfActive ? '55%' : '12%';
            }
        } else {
            if (this.dom.stepTag) this.dom.stepTag.textContent = 'Tamamlandı';
            if (this.dom.rewardTag) this.dom.rewardTag.textContent = 'Kampüs Aydınlandı!';
            if (this.dom.title) this.dom.title.textContent = 'Tüm görevler başarıyla tamamlandı!';
            if (this.dom.progressFill) this.dom.progressFill.style.width = '100%';
        }
    }

    refreshBeacon() {
        const idx = this.state.currentMissionIndex;
        if (idx === 0) {
            const targetId = this.state.batteryPicked ? 'lmf' : 'yemekhane';
            const b = getBuildingById(targetId);
            if (b) {
                const pos = getBuildingBeaconPos(b);
                this.onSetBeacon?.({ x: pos.x, z: pos.z, color: this.state.batteryPicked ? '#00F5D4' : '#FEE440' });
            }
        } else if (idx === 1) {
            const orbPos = this.onGetNearestOrb?.();
            if (orbPos) {
                this.onSetBeacon?.({ x: orbPos.x, z: orbPos.z, color: '#00F5D4' });
            } else {
                this.onSetBeacon?.(null);
            }
        } else if (idx === 2) {
            const targetId = !this.state.amfActive ? 'amf' : 'dk';
            const b = getBuildingById(targetId);
            if (b) {
                const pos = getBuildingBeaconPos(b);
                this.onSetBeacon?.({ x: pos.x, z: pos.z, color: '#FEE440' });
            }
        } else {
            this.onSetBeacon?.(null);
        }
    }

    handleOrbCollected(_orbIndex, totalCollected) {
        if (!this.state.isPlaying || this.state.isEnded) return;
        this.state.orbsCollected = totalCollected;
        this.state.score += GAME_CONFIG.orbPoints;
        this.sound.playOrbPickup();

        if (this.state.currentMissionIndex === 1) {
            if (totalCollected >= GAME_CONFIG.requiredOrbsForMission) {
                this.completeMission2();
            } else {
                this.refreshBeacon();
            }
        }

        this.syncUI();
    }

    completeMission2() {
        this.state.score += GAME_CONFIG.mission2Points;
        this.state.currentMissionIndex = 2;
        this.sound.playMissionComplete();
        this.showToast(
            'GÖREV TAMAMLANDI',
            `8 enerji küresi toplandı! +${GAME_CONFIG.mission2Points} Puan — Sıradaki: AMF Jeneratörü`
        );
        this.refreshBeacon();
        this.syncUI();
    }

    handleBuildingReached(buildingId) {
        if (!this.state.isPlaying || this.state.isEnded) return;

        // Görev 1: Yemekhane -> LMF
        if (this.state.currentMissionIndex === 0) {
            if (!this.state.batteryPicked && buildingId === 'yemekhane') {
                this.state.batteryPicked = true;
                this.sound.playOrbPickup();
                this.showToast('BATARYA ALINDI!', "Şimdi LMF Laboratuvar Binası'na ulaştır!", 'warning');
                this.refreshBeacon();
                this.syncUI();
            } else if (this.state.batteryPicked && buildingId === 'lmf') {
                this.state.score += GAME_CONFIG.mission1Points;
                this.state.timeLeft += GAME_CONFIG.mission1TimeBonus;
                this.state.currentMissionIndex = 1;
                this.onLightBuilding?.('yemekhane');
                this.onLightBuilding?.('lmf');
                this.sound.playMissionComplete();
                this.showToast(
                    'GÖREV TAMAMLANDI',
                    `LMF aydınlandı! +${GAME_CONFIG.mission1Points} Puan, +${GAME_CONFIG.mission1TimeBonus} sn bonus`
                );

                // Oyuncu 8+ küreyi önceden topladıysa Görev 2'yi hemen tamamla
                if (this.state.orbsCollected >= GAME_CONFIG.requiredOrbsForMission) {
                    setTimeout(() => {
                        if (this.state.isPlaying && !this.state.isEnded && this.state.currentMissionIndex === 1) {
                            this.completeMission2();
                        }
                    }, 900);
                } else {
                    this.refreshBeacon();
                }
                this.syncUI();
            }
            return;
        }

        // Görev 3: AMF -> DK jeneratörleri
        if (this.state.currentMissionIndex === 2) {
            if (!this.state.amfActive && buildingId === 'amf') {
                this.state.amfActive = true;
                this.state.score += GAME_CONFIG.generatorStepPoints;
                this.onLightBuilding?.('amf');
                this.sound.playMissionComplete();
                this.showToast('AMF JENERATÖRÜ AKTİF!', 'AMF aydınlandı! Son durak: DK Binası (+50 Puan)', 'warning');
                this.refreshBeacon();
                this.syncUI();
            } else if (this.state.amfActive && !this.state.dkActive && buildingId === 'dk') {
                this.state.dkActive = true;
                this.state.score += GAME_CONFIG.mission3Points - GAME_CONFIG.generatorStepPoints;
                this.state.currentMissionIndex = 3;
                this.onLightAllBuildings?.();
                this.refreshBeacon();
                this.syncUI();
                this.finishGame(true);
            } else if (!this.state.amfActive && buildingId === 'dk' && this.dkWarningCooldown <= 0) {
                this.dkWarningCooldown = 3.0;
                this.showToast('SIRAYI TAKİP ET', 'Önce AMF binasının jeneratörünü aktifleştir!', 'warning');
            }
        }
    }

    update(dt) {
        if (!this.state.isPlaying || this.state.isEnded) return;

        if (this.dkWarningCooldown > 0) this.dkWarningCooldown -= dt;

        this.state.timeLeft -= dt;
        this.state.elapsedTime += dt;

        if (this.state.timeLeft <= 0) {
            this.state.timeLeft = 0;
            this.syncUI();
            this.finishGame(false);
            return;
        }

        // Timer DOM'unu her frame güncelle
        if (this.dom.timer) this.dom.timer.textContent = this.formatTime(this.state.timeLeft);
        if (this.dom.timerBox) {
            this.dom.timerBox.classList.toggle('danger', this.state.timeLeft <= GAME_CONFIG.dangerTimeThreshold);
        }
    }

    finishGame(victory) {
        this.state.isPlaying = false;
        this.state.isEnded = true;
        this.sound.playGameEnd(victory);

        let badge = 'Yeniden Dene';
        let title = 'Süre Doldu!';
        let subtitle = 'Enerji şebekesini tamamen açmak için tekrar dene.';

        if (victory) {
            if (this.state.score >= 600 || this.state.orbsCollected >= 10) {
                badge = 'Kampüs Kahramanı';
            } else {
                badge = 'Enerji Ustası';
            }
            title = 'Kampüs Aydınlandı!';
            subtitle = 'Şile Kampüsü tüm ışıklarıyla yeniden parlıyor. Skorun kaydedildi!';
        } else if (this.state.score >= 300) {
            badge = 'Enerji Ustası';
            subtitle = 'Harika ilerledin ama süre yetersiz kaldı. Biraz daha hızlı dene!';
        }

        if (this.dom.modalBadge) {
            this.dom.modalBadge.textContent = badge;
            this.dom.modalBadge.classList.toggle('timeout', !victory);
        }
        if (this.dom.modalTitle) this.dom.modalTitle.textContent = title;
        if (this.dom.modalSubtitle) this.dom.modalSubtitle.textContent = subtitle;
        if (this.dom.modalScore) this.dom.modalScore.textContent = String(this.state.score);
        if (this.dom.modalOrbs) this.dom.modalOrbs.textContent = `${this.state.orbsCollected}/${GAME_CONFIG.totalOrbs}`;
        if (this.dom.modalTime) this.dom.modalTime.textContent = `${Math.round(this.state.elapsedTime)} sn`;

        this.dom.modal?.classList.add('open');
        document.body.classList.add('modal-open');

        this.onGameEnd?.({
            victory,
            score: this.state.score,
            orbs: this.state.orbsCollected,
            timeUsed: Math.round(this.state.elapsedTime)
        });
    }
}
