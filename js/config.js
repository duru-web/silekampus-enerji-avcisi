/**
 * ŞileKampüs: Enerji Avcısı
 * Merkezi yapılandırma: binalar, görevler, oyuncu/oyun sabitleri, renkler ve güvenli küre noktaları.
 */

export const WORLD_BOUNDS = {
    halfSize: 56,
    groundSize: 150
};

export const PLAYER_SPAWN = {
    x: 0,
    z: 22,
    rotationY: Math.PI // Kuzeye (-Z) dönük başla
};

export const PLAYER_CONFIG = {
    walkSpeed: 9.5,
    sprintSpeed: 16.5,
    jumpForce: 11.2,
    gravity: 28,
    radius: 0.65,
    turnSpeed: 12,
    pickupRadius: 2.15,
    beaconRadius: 3.8,
    buildingProximityRadius: 11
};

export const GAME_CONFIG = {
    initialTime: 90,
    totalOrbs: 12,
    requiredOrbsForMission: 8,
    orbPoints: 25,
    mission1Points: 100,
    mission1TimeBonus: 20,
    mission2Points: 150,
    mission3Points: 200,
    generatorStepPoints: 50,
    dangerTimeThreshold: 15,
    maxHistoryEntries: 20,
    storageKey: 'silekampus_match_history_v1'
};

export const OUTFIT_COLORS = [
    { id: 'blue', name: 'Mavi', hex: '#38BDF8', darkHex: '#0284C7' },
    { id: 'green', name: 'Yeşil', hex: '#00F5D4', darkHex: '#0D9488' },
    { id: 'orange', name: 'Turuncu', hex: '#FF9F1C', darkHex: '#C2410C' }
];

/**
 * Işık Üniversitesi Şile Kampüsü binaları
 * Koordinat merkezi: 41.1680, 29.5630
 * 3B koordinatlarda Kuzey = -Z, Doğu = +X
 */
export const CAMPUS_BUILDINGS = [
    {
        id: 'yemekhane',
        name: 'Yemekhane',
        shortName: 'YMK',
        description: 'Kampüsün ana enerji bataryasının depolandığı merkez yemekhane binası.',
        missionNote: 'Görev 1 Başlangıcı: Ana Bataryayı Al',
        missionPoints: '+100 Puan / +20 sn',
        lat: 41.1673,
        lng: 29.5618,
        pos3D: { x: -24, y: 0, z: 22 },
        size3D: { w: 16, h: 7, d: 10 },
        color: '#2A3B54',
        roofColor: '#1B2738',
        windowColor: '#FEE440',
        beaconOffset: { x: 11.2, z: 0 },
        doorSide: 'east',
        mapColor: '#FEE440'
    },
    {
        id: 'lmf',
        name: 'LMF Laboratuvar Binası',
        shortName: 'LMF',
        description: 'Mühendislik ve fen bilimleri laboratuvarları. Acil enerji takviyesi bekliyor.',
        missionNote: 'Görev 1 Teslim: Ana Bataryayı Ulaştır',
        missionPoints: '+100 Puan / +20 sn',
        lat: 41.1687,
        lng: 29.5620,
        pos3D: { x: -22, y: 0, z: -18 },
        size3D: { w: 18, h: 12, d: 12 },
        color: '#23354F',
        roofColor: '#162233',
        windowColor: '#00F5D4',
        beaconOffset: { x: 0, z: 9.2 },
        doorSide: 'south',
        mapColor: '#00F5D4'
    },
    {
        id: 'amf',
        name: 'AMF Binası',
        shortName: 'AMF',
        description: 'Büyük amfilerin bulunduğu akademik blok. Birincil yedek jeneratör burada.',
        missionNote: 'Görev 3A: Birincil Jeneratörü Aktifleştir',
        missionPoints: '+50 Puan (Toplam +200)',
        lat: 41.1687,
        lng: 29.5641,
        pos3D: { x: 20, y: 0, z: -18 },
        size3D: { w: 16, h: 10, d: 12 },
        color: '#2C3A52',
        roofColor: '#1B2638',
        windowColor: '#38BDF8',
        beaconOffset: { x: 0, z: 9.2 },
        doorSide: 'south',
        mapColor: '#38BDF8'
    },
    {
        id: 'dk',
        name: 'DK Binası',
        shortName: 'DK',
        description: 'Derslikler kompleksi. Kampüs şebekesinin son anahtarlama jeneratör noktası.',
        missionNote: 'Görev 3B: İkincil Jeneratörü Aktifleştir',
        missionPoints: '+150 Bonus (Kampüs Aydınlanır!)',
        lat: 41.1675,
        lng: 29.5644,
        pos3D: { x: 26, y: 0, z: 16 },
        size3D: { w: 15, h: 9, d: 11 },
        color: '#29374F',
        roofColor: '#1A2436',
        windowColor: '#FEE440',
        beaconOffset: { x: -10.8, z: 0 },
        doorSide: 'west',
        mapColor: '#FF9F1C'
    },
    {
        id: 'sfl',
        name: 'SFL Binası',
        shortName: 'SFL',
        description: 'Yabancı Diller Yüksekokulu. Kuzey yürüyüş aksının önemli noktası.',
        missionNote: 'Keşif Alanı: Enerji küreleri bulunabilir',
        missionPoints: 'Küre başına +25 Puan',
        lat: 41.1693,
        lng: 29.5630,
        pos3D: { x: 0, y: 0, z: -34 },
        size3D: { w: 16, h: 8, d: 10 },
        color: '#26344A',
        roofColor: '#182230',
        windowColor: '#00F5D4',
        beaconOffset: { x: 0, z: 8.2 },
        doorSide: 'south',
        mapColor: '#94A3B8'
    },
    {
        id: 'sosyal',
        name: 'Sosyal Binası',
        shortName: 'SOS',
        description: 'Öğrenci kulüpleri, kafeterya ve sosyal etkinlik merkezi.',
        missionNote: 'Keşif Alanı: Çevresinde küreler var',
        missionPoints: 'Küre başına +25 Puan',
        lat: 41.1680,
        lng: 29.5611,
        pos3D: { x: -38, y: 0, z: 2 },
        size3D: { w: 12, h: 7, d: 12 },
        color: '#2F3D57',
        roofColor: '#1D2738',
        windowColor: '#FEE440',
        beaconOffset: { x: 9, z: 0 },
        doorSide: 'east',
        mapColor: '#94A3B8'
    },
    {
        id: 'yurtlar',
        name: 'Yurtlar',
        shortName: 'YRT',
        description: 'Şile Kampüsü öğrenci yurtları bölgesi. Kesintiden etkilenen doğu yerleşkesi.',
        missionNote: 'Doğu Bölgesi: Jeneratör sonrası aydınlanır',
        missionPoints: 'Küre başına +25 Puan',
        lat: 41.1681,
        lng: 29.5651,
        pos3D: { x: 40, y: 0, z: -2 },
        size3D: { w: 12, h: 14, d: 18 },
        color: '#253147',
        roofColor: '#161F2E',
        windowColor: '#38BDF8',
        beaconOffset: { x: -9.2, z: 0 },
        doorSide: 'west',
        mapColor: '#A78BFA'
    }
];

export const MISSION_ROUTE_IDS = ['yemekhane', 'lmf', 'amf', 'dk'];

export const MISSIONS = [
    {
        id: 'battery',
        index: 0,
        title: 'Ana Bataryayı Taşı',
        shortDesc: "Yemekhane'den ana bataryayı al ve LMF binasına ulaştır.",
        rewardText: '+100 Puan, +20 sn bonus',
        points: GAME_CONFIG.mission1Points,
        timeBonus: GAME_CONFIG.mission1TimeBonus
    },
    {
        id: 'orbs',
        index: 1,
        title: 'Enerji Kürelerini Topla',
        shortDesc: 'Kampüse dağılmış en az 8 enerji küresini topla.',
        rewardText: '+150 Puan',
        points: GAME_CONFIG.mission2Points,
        requiredOrbs: GAME_CONFIG.requiredOrbsForMission
    },
    {
        id: 'generators',
        index: 2,
        title: 'Jeneratörleri Aktifleştir',
        shortDesc: 'AMF ve DK binalarının jeneratörlerini sırayla aktif et.',
        rewardText: '+200 Puan & Tam Aydınlanma',
        points: GAME_CONFIG.mission3Points
    }
];

/**
 * 12 enerji küresi için tüm binaların dışında, kolay ulaşılabilir güvenli koordinatlar.
 */
export const ORB_SPAWN_POINTS = [
    { x: 0, z: 12 },
    { x: -8, z: 4 },
    { x: 8, z: 4 },
    { x: 0, z: -8 },
    { x: 0, z: -22 },
    { x: -24, z: 4 },
    { x: -24, z: -4 },
    { x: 24, z: -2 },
    { x: 10, z: 24 },
    { x: -11, z: -31 },
    { x: 13, z: -31 },
    { x: -14, z: 36 }
];

/**
 * İlk açılışta Chart.js analitiğinde görünecek örnek kampüs oturumları.
 */
export const DEFAULT_MATCH_HISTORY = [
    {
        id: 'sample-1',
        label: 'Deniz K.',
        score: 650,
        orbs: 10,
        timeUsed: 68,
        victory: true,
        isSample: true,
        date: '2026-12-20'
    },
    {
        id: 'sample-2',
        label: 'Ege A.',
        score: 525,
        orbs: 8,
        timeUsed: 79,
        victory: true,
        isSample: true,
        date: '2026-12-21'
    },
    {
        id: 'sample-3',
        label: 'Zeynep T.',
        score: 750,
        orbs: 12,
        timeUsed: 61,
        victory: true,
        isSample: true,
        date: '2026-12-22'
    },
    {
        id: 'sample-4',
        label: 'Mert Y.',
        score: 300,
        orbs: 6,
        timeUsed: 90,
        victory: false,
        isSample: true,
        date: '2026-12-23'
    },
    {
        id: 'sample-5',
        label: 'Selin B.',
        score: 600,
        orbs: 9,
        timeUsed: 72,
        victory: true,
        isSample: true,
        date: '2026-12-24'
    }
];

export function getBuildingById(id) {
    return CAMPUS_BUILDINGS.find((b) => b.id === id) || null;
}

export function getBuildingBeaconPos(building) {
    return {
        x: building.pos3D.x + (building.beaconOffset?.x || 0),
        z: building.pos3D.z + (building.beaconOffset?.z || 0)
    };
}
