/**
 * ŞileKampüs: Enerji Avcısı
 * Ana kontrolcü: preloader, navigasyon, localStorage state yönetimi ve modül köprüsü.
 */

import {
    GAME_CONFIG,
    OUTFIT_COLORS,
    DEFAULT_MATCH_HISTORY
} from './config.js';
import { initScrollIntro } from './scrollIntro.js';
import { CampusGame3D } from './game3d.js';
import { MissionManager, SoundSynth } from './missions.js';
import { CampusMap } from './campusMap.js';
import { StatsChartManager } from './statsChart.js';

/**
 * Global uygulama ve oyun durumu
 */
export const gameState = {
    score: 0,
    orbsCollected: 0,
    timeLeft: GAME_CONFIG.initialTime,
    elapsedTime: 0,
    currentMissionIndex: 0,
    batteryPicked: false,
    amfActive: false,
    dkActive: false,
    isPlaying: false,
    isEnded: false,
    outfitColor: OUTFIT_COLORS[0].hex,
    soundEnabled: true,
    matchHistory: []
};

/**
 * localStorage üzerinden önceki skorları yükler.
 * Kayıt yoksa başlangıç örnek kampüs verilerini döndürür.
 */
export function loadMatchHistory() {
    try {
        const raw = localStorage.getItem(GAME_CONFIG.storageKey);
        if (!raw) {
            return DEFAULT_MATCH_HISTORY.map((entry) => ({ ...entry }));
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.length === 0) {
            return DEFAULT_MATCH_HISTORY.map((entry) => ({ ...entry }));
        }
        return parsed;
    } catch {
        return DEFAULT_MATCH_HISTORY.map((entry) => ({ ...entry }));
    }
}

/**
 * Yeni oturum skorunu localStorage geçmişine ekler.
 */
export function saveMatchScore(entry) {
    const history = loadMatchHistory();
    const record = {
        id: `run-${Date.now()}`,
        label: entry.label || `Sen (#${history.filter((h) => !h.isSample).length + 1})`,
        score: Math.round(entry.score),
        orbs: entry.orbs,
        timeUsed: Math.max(1, Math.round(entry.timeUsed)),
        victory: Boolean(entry.victory),
        isSample: Boolean(entry.isSample),
        date: new Date().toISOString().slice(0, 10)
    };
    const updated = [...history, record].slice(-GAME_CONFIG.maxHistoryEntries);
    gameState.matchHistory = updated;
    try {
        localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(updated));
    } catch {
        // Gizli mod / kota hatalarında sessizce devam et
    }
    return updated;
}

/**
 * Preloader animasyonu ve yumuşak fade-out
 */
function runPreloader(onComplete) {
    const preloader = document.getElementById('preloader');
    const fill = document.getElementById('preloader-fill');
    const text = document.getElementById('preloader-text');
    const bar = preloader?.querySelector('.preloader-bar');

    if (!preloader) {
        onComplete?.();
        return;
    }

    const stages = [
        { pct: 32, msg: 'Kampüs dokuları hazırlanıyor...' },
        { pct: 68, msg: '3B binalar ve enerji küreleri kuruluyor...' },
        { pct: 100, msg: 'Şile Kampüsü hazır!' }
    ];

    let idx = 0;
    const step = () => {
        const current = stages[idx];
        if (!current) {
            preloader.classList.add('hidden');
            setTimeout(() => onComplete?.(), 250);
            return;
        }
        if (fill) fill.style.width = `${current.pct}%`;
        if (text) text.textContent = current.msg;
        if (bar) bar.setAttribute('aria-valuenow', String(current.pct));
        idx += 1;
        setTimeout(step, idx === stages.length ? 260 : 210);
    };

    requestAnimationFrame(() => setTimeout(step, 80));
}

/**
 * Navbar, aktif bölüm vurgulama (IntersectionObserver) ve mobil menü
 */
function initNavigation({ onJumpToGame, onToggleSound, onSectionVisible }) {
    const navbar = document.getElementById('navbar');
    const toggle = document.getElementById('nav-toggle');
    const linksWrap = document.getElementById('nav-links');
    const navLinks = Array.from(document.querySelectorAll('.nav-link'));
    const jumpBtn = document.getElementById('btn-jump-game');
    const soundBtn = document.getElementById('btn-sound-toggle');
    const iconOn = document.getElementById('icon-sound-on');
    const iconOff = document.getElementById('icon-sound-off');

    const closeMobileMenu = () => {
        linksWrap?.classList.remove('open');
        toggle?.classList.remove('open');
        toggle?.setAttribute('aria-expanded', 'false');
    };

    toggle?.addEventListener('click', () => {
        const isOpen = linksWrap.classList.toggle('open');
        toggle.classList.toggle('open', isOpen);
        toggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.forEach((link) => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (href && href.startsWith('#')) {
                e.preventDefault();
                const target = document.querySelector(href);
                target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            closeMobileMenu();
        });
    });

    jumpBtn?.addEventListener('click', () => {
        closeMobileMenu();
        document.getElementById('game-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => onJumpToGame?.(), 420);
    });

    soundBtn?.addEventListener('click', () => {
        const enabled = onToggleSound();
        soundBtn.classList.toggle('muted', !enabled);
        soundBtn.setAttribute('aria-label', enabled ? 'Sesi Kapat' : 'Sesi Aç');
        if (iconOn) iconOn.style.display = enabled ? 'block' : 'none';
        if (iconOff) iconOff.style.display = enabled ? 'none' : 'block';
    });

    // Navbar scroll stili
    const handleScroll = () => {
        navbar?.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    // IntersectionObserver ile aktif menü vurgusu
    const sections = ['story', 'game-section', 'map-section', 'stats-section']
        .map((id) => document.getElementById(id))
        .filter(Boolean);

    const observer = new IntersectionObserver(
        (entries) => {
            const visible = entries
                .filter((en) => en.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

            if (visible.length === 0) return;
            const id = visible[0].target.id;
            navLinks.forEach((link) => {
                link.classList.toggle('active', link.getAttribute('data-section') === id);
            });
            onSectionVisible?.(id);
        },
        {
            threshold: [0.22, 0.45, 0.7],
            rootMargin: '-64px 0px -20% 0px'
        }
    );

    sections.forEach((sec) => observer.observe(sec));
}

/**
 * Kıyafet rengi seçici butonlarını oluşturur
 */
function initOutfitPicker(onColorChange) {
    const container = document.getElementById('outfit-buttons');
    if (!container) return;

    OUTFIT_COLORS.forEach((color, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `outfit-btn${idx === 0 ? ' active' : ''}`;
        btn.style.background = color.hex;
        btn.title = `${color.name} Kıyafet`;
        btn.setAttribute('aria-label', `${color.name} Kıyafet`);
        btn.addEventListener('click', () => {
            container.querySelectorAll('.outfit-btn').forEach((el) => el.classList.remove('active'));
            btn.classList.add('active');
            gameState.outfitColor = color.hex;
            onColorChange(color.hex);
        });
        container.appendChild(btn);
    });
}

/**
 * Uygulama başlatma
 */
function bootstrap() {
    gameState.matchHistory = loadMatchHistory();

    // Web Audio API Synth
    const sound = new SoundSynth(() => gameState.soundEnabled);

    // Chart.js Analitiği
    const statsChart = new StatsChartManager(gameState.matchHistory);

    // Leaflet Haritası
    const campusMap = new CampusMap();

    // 3B Oyun ve Görev Motoru referansları
    let game3d = null;
    let missionManager = null;

    missionManager = new MissionManager({
        state: gameState,
        sound,
        onLightBuilding: (buildingId) => {
            game3d?.setBuildingLit(buildingId, true);
        },
        onLightAllBuildings: () => {
            game3d?.lightAllBuildings();
        },
        onSetBeacon: (target) => {
            game3d?.setBeaconTarget(target);
        },
        onGameEnd: ({ victory, score, orbs, timeUsed }) => {
            const updatedHistory = saveMatchScore({
                score,
                orbs,
                timeUsed,
                victory
            });
            statsChart.updateData(updatedHistory);
        },
        onGetNearestOrb: () => {
            return game3d?.getNearestUncollectedOrbPos() || null;
        }
    });

    game3d = new CampusGame3D({
        canvas: document.getElementById('game-canvas'),
        minimapCanvas: document.getElementById('minimap-canvas'),
        initialOutfitColor: gameState.outfitColor,
        onOrbCollected: (orbIndex, totalCollected) => {
            missionManager.handleOrbCollected(orbIndex, totalCollected);
        },
        onJump: () => {
            sound.playJump();
        },
        onEnterBuildingBeacon: (buildingId) => {
            missionManager.handleBuildingReached(buildingId);
        },
        onNearbyBuildingChange: (label) => {
            const el = document.getElementById('nearby-building');
            if (el) el.textContent = label;
        },
        onFrameUpdate: (dt) => {
            missionManager.update(dt);
        }
    });

    // Kıyafet rengi butonları
    initOutfitPicker((hex) => {
        game3d.setOutfitColor(hex);
    });

    // Oyunu başlat / sıfırla yardımcıları
    const startOverlay = document.getElementById('game-overlay');
    const startBtn = document.getElementById('btn-start-game');
    const playAgainBtn = document.getElementById('btn-play-again');
    const viewStatsBtn = document.getElementById('btn-view-stats');

    const startGameSession = () => {
        sound.unlock();
        startOverlay?.classList.add('hidden');
        document.getElementById('result-modal')?.classList.remove('open');
        document.body.classList.remove('modal-open');

        if (!gameState.isPlaying || gameState.isEnded) {
            game3d.resetWorld();
            missionManager.resetAndStart();
            game3d.setActive(true);
        }
        document.getElementById('game-canvas')?.focus({ preventScroll: true });
    };

    const restartGameSession = () => {
        sound.unlock();
        document.getElementById('result-modal')?.classList.remove('open');
        document.body.classList.remove('modal-open');
        startOverlay?.classList.add('hidden');
        game3d.resetWorld();
        missionManager.resetAndStart();
        game3d.setActive(true);
        document.getElementById('game-canvas')?.focus({ preventScroll: true });
    };

    startBtn?.addEventListener('click', startGameSession);
    playAgainBtn?.addEventListener('click', restartGameSession);
    viewStatsBtn?.addEventListener('click', () => {
        document.getElementById('result-modal')?.classList.remove('open');
        document.body.classList.remove('modal-open');
        document.getElementById('stats-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // İlk HUD durumu ve ilk beacon
    missionManager.syncUI();
    missionManager.refreshBeacon();

    // GSAP Giriş Hikâyesi
    initScrollIntro({
        onStartGame: startGameSession
    });

    // Navigasyon ve ses butonu
    initNavigation({
        onJumpToGame: () => {
            if (!gameState.isPlaying && !gameState.isEnded) {
                startGameSession();
            }
        },
        onToggleSound: () => {
            gameState.soundEnabled = !gameState.soundEnabled;
            if (gameState.soundEnabled) sound.unlock();
            return gameState.soundEnabled;
        },
        onSectionVisible: (sectionId) => {
            if (sectionId === 'map-section') {
                campusMap.invalidate();
            } else if (sectionId === 'stats-section') {
                statsChart.resize();
            }
        }
    });

    // Pencere boyutu değiştiğinde tüm görsel modülleri güncelle
    window.addEventListener('resize', () => {
        game3d.handleResize();
        campusMap.invalidate();
        statsChart.resize();
    });

    // Mobil dokunmatik yön tuşlarını game3d'ye bağla
    document.querySelectorAll('.touch-btn[data-key]').forEach((btn) => {
        const code = btn.getAttribute('data-key');
        const press = (e) => {
            e.preventDefault();
            game3d.setVirtualKey(code, true);
        };
        const release = (e) => {
            e.preventDefault();
            game3d.setVirtualKey(code, false);
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointerleave', release);
        btn.addEventListener('pointercancel', release);
    });

    // Preloader kapat
    runPreloader(() => {
        campusMap.invalidate();
        game3d.handleResize();
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
} else {
    bootstrap();
}
