/**
 * ŞileKampüs: Enerji Avcısı
 * Three.js 3B Kampüs Dünyası, Öğrenci Karakteri, Fizik, AABB Çarpışma,
 * Enerji Küreleri, Görev Işını (Beacon) ve Canlı Canvas Mini Harita.
 */

import * as THREE from 'three';
import {
    CAMPUS_BUILDINGS,
    ORB_SPAWN_POINTS,
    PLAYER_CONFIG,
    PLAYER_SPAWN,
    WORLD_BOUNDS,
    getBuildingBeaconPos
} from './config.js';

export class CampusGame3D {
    constructor({
        canvas,
        minimapCanvas,
        initialOutfitColor = '#38BDF8',
        onOrbCollected,
        onJump,
        onEnterBuildingBeacon,
        onNearbyBuildingChange,
        onFrameUpdate
    }) {
        this.canvas = canvas;
        this.minimapCanvas = minimapCanvas;
        this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
        this.outfitColor = initialOutfitColor;

        this.callbacks = {
            onOrbCollected,
            onJump,
            onEnterBuildingBeacon,
            onNearbyBuildingChange,
            onFrameUpdate
        };

        this.isActive = false;
        this.clock = new THREE.Clock();
        this.elapsed = 0;

        // Oyuncu durumu
        this.playerPos = new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
        this.playerVelY = 0;
        this.isGrounded = true;
        this.playerYaw = PLAYER_SPAWN.rotationY;
        this.walkCycle = 0;
        this.idleTime = 0;
        this.lastNearbyLabel = '';
        this.lastBeaconCheckTime = 0;

        // Girdi durumu
        this.keys = new Set();
        this.virtualKeys = new Set();

        // Kamera (3. şahıs orbit)
        this.camYaw = Math.PI; // Kuzeye bakan başlangıç
        this.camPitch = 0.42;
        this.camDistance = 13.5;
        this.isDragging = false;
        this.lastPointer = { x: 0, y: 0 };
        this.camTarget = new THREE.Vector3(PLAYER_SPAWN.x, 2.2, PLAYER_SPAWN.z);
        this.desiredCamPos = new THREE.Vector3();

        // Dünya koleksiyonları
        this.buildingEntries = new Map(); // id -> { data, group, box, wallMat, windowMat, lamps, glowLight, lit }
        this.streetLamps = [];
        this.orbs = [];
        this.particles = [];
        this.sprintTimer = 0;
        this.beaconTarget = null; // { x, z, color, label }

        this.initScene();
        this.buildEnvironment();
        this.buildBuildings();
        this.buildProps();
        this.buildPlayer();
        this.buildOrbs();
        this.buildBeacon();
        this.bindEvents();
        this.handleResize();

        this.animate = this.animate.bind(this);
        this.rafId = requestAnimationFrame(this.animate);
    }

    initScene() {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0f1f);
        this.scene.fog = new THREE.FogExp2(0x0a0f1f, 0.006);

        this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 260);
        this.camera.position.set(0, 8, 36);

        // Gökyüzü yıldızları
        this.buildSkyStars();

        // Temel ışıklar
        this.ambientLight = new THREE.HemisphereLight(0x6488c4, 0x16241f, 0.68);
        this.scene.add(this.ambientLight);

        this.moonLight = new THREE.DirectionalLight(0xcce4ff, 1.15);
        this.moonLight.position.set(36, 58, 28);
        this.moonLight.castShadow = true;
        this.moonLight.shadow.mapSize.set(2048, 2048);
        this.moonLight.shadow.camera.near = 10;
        this.moonLight.shadow.camera.far = 160;
        const d = 64;
        this.moonLight.shadow.camera.left = -d;
        this.moonLight.shadow.camera.right = d;
        this.moonLight.shadow.camera.top = d;
        this.moonLight.shadow.camera.bottom = -d;
        this.moonLight.shadow.bias = -0.0006;
        this.scene.add(this.moonLight);

        // Hafif güney kenar ışığı (karakter okunabilirliği)
        const fillLight = new THREE.DirectionalLight(0x00f5d4, 0.24);
        fillLight.position.set(-28, 20, -35);
        this.scene.add(fillLight);
    }

    buildSkyStars() {
        const count = 240;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI * 0.42;
            const r = 125 + Math.random() * 25;
            positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
            positions[i * 3 + 1] = Math.cos(phi) * r + 14;
            positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: 0xe2e8f0,
            size: 0.75,
            transparent: true,
            opacity: 0.75,
            fog: false
        });
        this.scene.add(new THREE.Points(geo, mat));
    }

    createGrassTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1E3A2F';
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 1600; i += 1) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const shade = Math.random();
            ctx.fillStyle = shade > 0.55 ? 'rgba(42, 82, 63, 0.45)' : 'rgba(18, 38, 31, 0.5)';
            ctx.fillRect(x, y, 2, 4);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(16, 16);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    createAsphaltTexture(baseColor = '#283142', stripeColor = 'rgba(255,255,255,0.12)') {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 420; i += 1) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
            ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
        }
        ctx.strokeStyle = stripeColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 64);
        ctx.lineTo(128, 64);
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    buildEnvironment() {
        // Ana çim zemin
        const grassMat = new THREE.MeshStandardMaterial({
            map: this.createGrassTexture(),
            roughness: 0.94,
            metalness: 0.02
        });
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(WORLD_BOUNDS.groundSize, WORLD_BOUNDS.groundSize),
            grassMat
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Kampüs yolları (gri asfalt + kırmızı yürüyüş yolları)
        const asphaltMat = new THREE.MeshStandardMaterial({
            map: this.createAsphaltTexture('#2a3444', 'rgba(226, 232, 240, 0.09)'),
            roughness: 0.88,
            metalness: 0.05
        });
        const redWalkMat = new THREE.MeshStandardMaterial({
            color: 0x6b2f38,
            roughness: 0.86,
            metalness: 0.04
        });
        const curbMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            roughness: 0.9
        });

        const addRoad = (x, z, w, d, y = 0.03, mat = asphaltMat) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat);
            mesh.position.set(x, y, z);
            mesh.receiveShadow = true;
            this.scene.add(mesh);
        };

        // Ana merkez bulvarlar (Kuzey-Güney ve Doğu-Batı)
        addRoad(0, 4, 8, 86, 0.02, asphaltMat);
        addRoad(0, -1, 88, 7, 0.02, asphaltMat);
        // Görev yolu bağlantıları (kırmızı yürüyüş yolları / kaldırımlar)
        addRoad(-12, 22, 22, 4.2, 0.035, redWalkMat); // Yemekhane bağlantısı
        addRoad(-22, -4, 4.4, 24, 0.035, redWalkMat); // LMF güney bağlantısı
        addRoad(20, -5, 4.4, 22, 0.035, redWalkMat); // AMF güney bağlantısı
        addRoad(13, 16, 22, 4.2, 0.035, redWalkMat); // DK batı bağlantısı
        addRoad(-22, -26, 26, 3.6, 0.035, redWalkMat); // LMF-SFL bağlantısı
        addRoad(20, -26, 24, 3.6, 0.035, redWalkMat); // AMF-SFL bağlantısı
        addRoad(-14, 36, 36, 3.2, 0.03, redWalkMat); // Güney yürüyüş yolu

        // Merkez Kampüs Meydanı (yuvarlak kaldırım & şık Işık amblemi)
        const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.1, 36), curbMat);
        plaza.position.set(0, 0.04, 0);
        plaza.receiveShadow = true;
        this.scene.add(plaza);

        const innerPlaza = new THREE.Mesh(
            new THREE.CylinderGeometry(8.5, 8.5, 0.12, 36),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.12 })
        );
        innerPlaza.position.set(0, 0.05, 0);
        innerPlaza.receiveShadow = true;
        this.scene.add(innerPlaza);

        // Meydan ortası dekoratif neon halka
        this.plazaRingMat = new THREE.MeshBasicMaterial({
            color: 0x00f5d4,
            transparent: true,
            opacity: 0.35
        });
        const plazaRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.65, 48), this.plazaRingMat);
        plazaRing.rotation.x = -Math.PI / 2;
        plazaRing.position.set(0, 0.12, 0);
        this.scene.add(plazaRing);

        // Çevre çit/duvar sınırları (oyuncu dışarı düşemesin)
        this.buildPerimeterFence();
    }

    buildPerimeterFence() {
        const b = WORLD_BOUNDS.halfSize + 1.4;
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.15 });
        const railMat = new THREE.MeshStandardMaterial({
            color: 0x00f5d4,
            emissive: 0x00f5d4,
            emissiveIntensity: 0.22,
            roughness: 0.4
        });

        const sides = [
            { x: 0, z: -b, w: b * 2 + 1.5, d: 1.2 },
            { x: 0, z: b, w: b * 2 + 1.5, d: 1.2 },
            { x: -b, z: 0, w: 1.2, d: b * 2 + 1.5 },
            { x: b, z: 0, w: 1.2, d: b * 2 + 1.5 }
        ];

        sides.forEach((s) => {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(s.w, 1.5, s.d), wallMat);
            wall.position.set(s.x, 0.75, s.z);
            wall.castShadow = true;
            wall.receiveShadow = true;
            this.scene.add(wall);

            const rail = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.14, s.d * 0.42), railMat);
            rail.position.set(s.x, 1.58, s.z);
            this.scene.add(rail);
        });
    }

    /**
     * Bina için pencere ızgaralı CanvasTexture (albedo + emissive haritası)
     */
    createBuildingWindowTextures(bData) {
        const w = 256;
        const h = 256;

        const baseCanvas = document.createElement('canvas');
        baseCanvas.width = w;
        baseCanvas.height = h;
        const bctx = baseCanvas.getContext('2d');

        const emCanvas = document.createElement('canvas');
        emCanvas.width = w;
        emCanvas.height = h;
        const ectx = emCanvas.getContext('2d');

        // Duvar ana rengi
        bctx.fillStyle = bData.color;
        bctx.fillRect(0, 0, w, h);

        // Yatay kat çizgileri
        bctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let r = 1; r < 4; r += 1) {
            bctx.fillRect(0, r * 64 - 2, w, 4);
        }

        // Emissive arka plan siyah
        ectx.fillStyle = '#000000';
        ectx.fillRect(0, 0, w, h);

        const cols = 4;
        const rows = 3;
        const padX = 16;
        const padY = 18;
        const cellW = w / cols;
        const cellH = (h - 24) / rows;

        for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < cols; col += 1) {
                const wx = col * cellW + padX;
                const wy = row * cellH + padY;
                const ww = cellW - padX * 2;
                const wh = cellH - padY * 1.4;

                // Pencere çerçevesi
                bctx.fillStyle = '#0d1526';
                bctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
                // Cam yüzeyi (başlangıçta loş mavi/gri)
                bctx.fillStyle = '#1b2c4a';
                bctx.fillRect(wx, wy, ww, wh);

                // Emissive harita (yanınca sıcak sarı/camgöbeği parlayacak)
                ectx.fillStyle = bData.windowColor;
                ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
            }
        }

        const map = new THREE.CanvasTexture(baseCanvas);
        map.colorSpace = THREE.SRGBColorSpace;

        const emissiveMap = new THREE.CanvasTexture(emCanvas);
        emissiveMap.colorSpace = THREE.SRGBColorSpace;

        return { map, emissiveMap };
    }

    /**
     * Bina üstü isim tabelası sprite'ı
     */
    createNameplateSprite(title, shortName, accentColor) {
        const c = document.createElement('canvas');
        c.width = 384;
        c.height = 96;
        const ctx = c.getContext('2d');

        // Glass pill arka plan
        ctx.fillStyle = 'rgba(10, 15, 31, 0.86)';
        ctx.strokeStyle = accentColor || '#00F5D4';
        ctx.lineWidth = 4;
        this.roundRect(ctx, 10, 12, 364, 72, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 30px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${shortName} • ${title.replace(' Binası', '').replace(' Laboratuvar', '')}`, 192, 49);

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(9.5, 2.35, 1);
        return sprite;
    }

    roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    buildBuildings() {
        const parapetMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
        const doorMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0x1e293b,
            emissiveIntensity: 0.3,
            roughness: 0.4,
            metalness: 0.5
        });

        CAMPUS_BUILDINGS.forEach((bData) => {
            const { w, h, d } = bData.size3D;
            const group = new THREE.Group();
            group.position.set(bData.pos3D.x, 0, bData.pos3D.z);

            const { map, emissiveMap } = this.createBuildingWindowTextures(bData);
            const wallMat = new THREE.MeshStandardMaterial({
                map,
                emissiveMap,
                emissive: new THREE.Color(bData.windowColor),
                emissiveIntensity: 0.14, // Başlangıçta loş/kesintili
                roughness: 0.75,
                metalness: 0.12
            });

            const roofMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(bData.roofColor),
                roughness: 0.85,
                metalness: 0.18
            });

            const body = new THREE.Mesh(
                new THREE.BoxGeometry(w, h, d),
                [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]
            );
            body.position.y = h / 2;
            body.castShadow = true;
            body.receiveShadow = true;
            group.add(body);

            // Çatı parapet kenarlığı
            const parapetH = 0.65;
            const parapetT = 0.45;
            const pNorth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, parapetH, parapetT), parapetMat);
            pNorth.position.set(0, h + parapetH / 2, -d / 2);
            const pSouth = pNorth.clone();
            pSouth.position.z = d / 2;
            const pEast = new THREE.Mesh(new THREE.BoxGeometry(parapetT, parapetH, d), parapetMat);
            pEast.position.set(w / 2, h + parapetH / 2, 0);
            const pWest = pEast.clone();
            pWest.position.x = -w / 2;
            group.add(pNorth, pSouth, pEast, pWest);

            // Çatı üstü klima / teknik birim detayı
            const unit = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 1.0, d * 0.22), parapetMat);
            unit.position.set(w * 0.18, h + 0.5, -d * 0.16);
            unit.castShadow = true;
            group.add(unit);

            // Giriş kapısı ve saçağı
            const doorGroup = new THREE.Group();
            const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.35), doorMat);
            door.position.y = 1.6;
            const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 1.9), parapetMat);
            awning.position.set(0, 3.45, 0.85);
            awning.castShadow = true;
            doorGroup.add(door, awning);

            if (bData.doorSide === 'south') {
                doorGroup.position.set(0, 0, d / 2 + 0.08);
            } else if (bData.doorSide === 'east') {
                doorGroup.position.set(w / 2 + 0.08, 0, 0);
                doorGroup.rotation.y = Math.PI / 2;
            } else if (bData.doorSide === 'west') {
                doorGroup.position.set(-w / 2 - 0.08, 0, 0);
                doorGroup.rotation.y = -Math.PI / 2;
            }
            group.add(doorGroup);

            // Bina isim tabelası
            const sprite = this.createNameplateSprite(bData.name, bData.shortName, bData.mapColor);
            sprite.position.set(0, h + 3.1, 0);
            group.add(sprite);

            // Bina ışığı (görev tamamlandığında parlar)
            const beaconPos = getBuildingBeaconPos(bData);
            const glowLight = new THREE.PointLight(new THREE.Color(bData.windowColor), 0.35, 32, 1.5);
            glowLight.position.set(beaconPos.x, 7.5, beaconPos.z);
            this.scene.add(glowLight);

            // Bina yanına bir adet sokak lambası
            const lamp = this.createStreetLamp(
                beaconPos.x + (bData.doorSide === 'south' ? 4.2 : 0),
                beaconPos.z + (bData.doorSide !== 'south' ? 4.2 : 0),
                bData.windowColor
            );
            this.streetLamps.push(lamp);

            this.scene.add(group);

            // AABB Çarpışma kutusu
            const box = new THREE.Box3(
                new THREE.Vector3(bData.pos3D.x - w / 2, 0, bData.pos3D.z - d / 2),
                new THREE.Vector3(bData.pos3D.x + w / 2, h, bData.pos3D.z + d / 2)
            );

            this.buildingEntries.set(bData.id, {
                data: bData,
                group,
                box,
                wallMat,
                glowLight,
                lamp,
                beaconPos,
                lit: false
            });
        });
    }

    createStreetLamp(x, z, bulbColor = '#FEE440') {
        const group = new THREE.Group();
        group.position.set(x, 0, z);

        const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.7 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 4.8, 8), poleMat);
        pole.position.y = 2.4;
        pole.castShadow = true;
        group.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.9), poleMat);
        arm.position.set(0, 4.75, 0.35);
        group.add(arm);

        const bulbMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(bulbColor),
            emissive: new THREE.Color(bulbColor),
            emissiveIntensity: 0.25,
            roughness: 0.2
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), bulbMat);
        bulb.position.set(0, 4.65, 0.72);
        group.add(bulb);

        const light = new THREE.PointLight(new THREE.Color(bulbColor), 0.18, 16, 1.8);
        light.position.set(0, 4.4, 0.72);
        group.add(light);

        this.scene.add(group);
        return { group, bulbMat, light };
    }

    isClearForProp(x, z, margin = 3.2) {
        // Binalardan uzaklık
        for (const b of CAMPUS_BUILDINGS) {
            const hw = b.size3D.w / 2 + margin;
            const hd = b.size3D.d / 2 + margin;
            if (Math.abs(x - b.pos3D.x) < hw && Math.abs(z - b.pos3D.z) < hd) {
                return false;
            }
        }
        // Ana yollardan ve meydandan uzaklık
        if (Math.abs(x) < 6.5 && z > -40 && z < 44) return false;
        if (Math.abs(z + 1) < 5.8 && x > -46 && x < 46) return false;
        if (Math.hypot(x, z) < 13.5) return false;
        // Beacon ve küre noktalarından uzaklık
        for (const b of CAMPUS_BUILDINGS) {
            const bp = getBuildingBeaconPos(b);
            if (Math.hypot(x - bp.x, z - bp.z) < 4.5) return false;
        }
        for (const o of ORB_SPAWN_POINTS) {
            if (Math.hypot(x - o.x, z - o.z) < 3.4) return false;
        }
        return true;
    }

    buildProps() {
        // En az 40 adet low-poly çam ağacı (farklı yüksekliklerde)
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.95 });
        const leafPalette = [0x154d38, 0x1b5e43, 0x123f2e, 0x216b4d];

        const addPineTree = (x, z, scale = 1) => {
            const tree = new THREE.Group();
            tree.position.set(x, 0, z);

            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.34 * scale, 1.8 * scale, 6), trunkMat);
            trunk.position.y = 0.9 * scale;
            trunk.castShadow = true;
            tree.add(trunk);

            const leafColor = leafPalette[Math.floor(Math.random() * leafPalette.length)];
            const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.88, flatShading: true });

            const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.85 * scale, 3.0 * scale, 7), leafMat);
            tier1.position.y = 2.6 * scale;
            tier1.castShadow = true;
            const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 2.5 * scale, 7), leafMat);
            tier2.position.y = 4.15 * scale;
            tier2.castShadow = true;
            const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.88 * scale, 1.9 * scale, 7), leafMat);
            tier3.position.y = 5.45 * scale;
            tier3.castShadow = true;
            tree.add(tier1, tier2, tier3);

            this.scene.add(tree);
        };

        // Çevre ve kampüs içi deterministik + yarı rastgele ağaç yerleşimi (48 ağaç hedef)
        let placed = 0;
        let seed = 42;
        const rand = () => {
            seed = (seed * 1664525 + 1013904223) % 4294967296;
            return seed / 4294967296;
        };

        // Dış çit kenarı çam ormanı kuşağı
        for (let i = -50; i <= 50; i += 10) {
            addPineTree(i, -51 + (rand() - 0.5) * 2.5, 0.95 + rand() * 0.55);
            addPineTree(i, 51 + (rand() - 0.5) * 2.5, 0.9 + rand() * 0.5);
            placed += 2;
        }

        // Kampüs içi yeşil alan ağaçları
        let attempts = 0;
        while (placed < 52 && attempts < 260) {
            attempts += 1;
            const x = (rand() - 0.5) * 100;
            const z = (rand() - 0.5) * 96;
            if (Math.abs(x) < 5 && Math.abs(z - PLAYER_SPAWN.z) < 6) continue;
            if (this.isClearForProp(x, z, 3.8)) {
                addPineTree(x, z, 0.8 + rand() * 0.65);
                placed += 1;
            }
        }

        // Kampüs bankları (meydan çevresi)
        const benchWood = new THREE.MeshStandardMaterial({ color: 0x7c4d2d, roughness: 0.85 });
        const benchIron = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.6 });
        const benchCoords = [
            { x: -6.8, z: 6.8, rot: -Math.PI * 0.75 },
            { x: 6.8, z: 6.8, rot: Math.PI * 0.75 },
            { x: -6.8, z: -6.8, rot: -Math.PI * 0.25 },
            { x: 6.8, z: -6.8, rot: Math.PI * 0.25 },
            { x: -15, z: 29, rot: 0 },
            { x: 14, z: 27, rot: Math.PI }
        ];
        benchCoords.forEach((bc) => {
            const bench = new THREE.Group();
            bench.position.set(bc.x, 0, bc.z);
            bench.rotation.y = bc.rot;

            const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.7), benchWood);
            seat.position.y = 0.58;
            seat.castShadow = true;
            const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.12), benchWood);
            back.position.set(0, 0.96, -0.3);
            back.rotation.x = -0.18;
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.62), benchIron);
            legL.position.set(-0.95, 0.29, 0);
            const legR = legL.clone();
            legR.position.x = 0.95;
            bench.add(seat, back, legL, legR);
            this.scene.add(bench);
        });

        // Yol kenarı sokak lambaları
        const extraLampCoords = [
            { x: -4.8, z: 14 },
            { x: 4.8, z: 14 },
            { x: -4.8, z: -12 },
            { x: 4.8, z: -12 },
            { x: -18, z: 3.2 },
            { x: 18, z: 3.2 }
        ];
        extraLampCoords.forEach((lc) => {
            this.streetLamps.push(this.createStreetLamp(lc.x, lc.z, '#FEE440'));
        });
    }

    /**
     * Articulated low-poly 3. şahıs öğrenci karakteri
     */
    buildPlayer() {
        this.playerGroup = new THREE.Group();
        this.playerGroup.position.copy(this.playerPos);
        this.playerGroup.rotation.y = this.playerYaw;

        this.playerBodyRig = new THREE.Group();
        this.playerGroup.add(this.playerBodyRig);

        const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.75 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
        const beanieMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
        const bagMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });

        this.torsoMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(this.outfitColor),
            emissive: new THREE.Color(this.outfitColor),
            emissiveIntensity: 0.14,
            roughness: 0.55
        });

        // Gövde (hoodie / sweatshirt)
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.12, 0.52), this.torsoMat);
        torso.position.y = 1.56;
        torso.castShadow = true;
        this.playerBodyRig.add(torso);

        // Sırt çantası
        const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.34), bagMat);
        backpack.position.set(0, 1.58, -0.4);
        backpack.castShadow = true;
        const bagAccent = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.1, 0.06),
            new THREE.MeshBasicMaterial({ color: 0xfee440 })
        );
        bagAccent.position.set(0, 1.82, -0.58);
        this.playerBodyRig.add(backpack, bagAccent);

        // Baş + bere/saç
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 0.64), skinMat);
        head.position.y = 2.48;
        head.castShadow = true;
        const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.3, 0.68), beanieMat);
        beanie.position.y = 2.74;
        beanie.castShadow = true;
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.72), this.torsoMat);
        brim.position.y = 2.63;
        // Gözler (yön belli olsun)
        const eyeGeo = new THREE.BoxGeometry(0.1, 0.1, 0.06);
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(-0.14, 2.46, 0.33);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.14;
        this.playerBodyRig.add(head, beanie, brim, eyeL, eyeR);

        // Eklem pivotlu kollar
        this.leftArmPivot = new THREE.Group();
        this.leftArmPivot.position.set(-0.62, 2.02, 0);
        const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.28), this.torsoMat);
        leftArm.position.y = -0.38;
        leftArm.castShadow = true;
        const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), skinMat);
        leftHand.position.y = -0.88;
        this.leftArmPivot.add(leftArm, leftHand);
        this.playerBodyRig.add(this.leftArmPivot);

        this.rightArmPivot = new THREE.Group();
        this.rightArmPivot.position.set(0.62, 2.02, 0);
        const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.28), this.torsoMat);
        rightArm.position.y = -0.38;
        rightArm.castShadow = true;
        const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), skinMat);
        rightHand.position.y = -0.88;
        this.rightArmPivot.add(rightArm, rightHand);
        this.playerBodyRig.add(this.rightArmPivot);

        // Eklem pivotlu bacaklar
        this.leftLegPivot = new THREE.Group();
        this.leftLegPivot.position.set(-0.24, 1.0, 0);
        const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.86, 0.32), darkMat);
        leftLeg.position.y = -0.43;
        leftLeg.castShadow = true;
        const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.44), shoeMat);
        leftShoe.position.set(0, -0.9, 0.06);
        this.leftLegPivot.add(leftLeg, leftShoe);
        this.playerBodyRig.add(this.leftLegPivot);

        this.rightLegPivot = new THREE.Group();
        this.rightLegPivot.position.set(0.24, 1.0, 0);
        const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.86, 0.32), darkMat);
        rightLeg.position.y = -0.43;
        rightLeg.castShadow = true;
        const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.44), shoeMat);
        rightShoe.position.set(0, -0.9, 0.06);
        this.rightLegPivot.add(rightLeg, rightShoe);
        this.playerBodyRig.add(this.rightLegPivot);

        // Karakterin altındaki hafif neon yön halkası
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.75, 0.92, 28),
            new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        this.playerGroup.add(ring);

        this.scene.add(this.playerGroup);
    }

    buildOrbs() {
        const coreGeo = new THREE.OctahedronGeometry(0.56, 0);
        const ringGeo = new THREE.TorusGeometry(0.84, 0.055, 8, 28);

        ORB_SPAWN_POINTS.forEach((pt, idx) => {
            const group = new THREE.Group();
            group.position.set(pt.x, 1.45, pt.z);

            const coreMat = new THREE.MeshStandardMaterial({
                color: idx % 2 === 0 ? 0x00f5d4 : 0xfee440,
                emissive: idx % 2 === 0 ? 0x00f5d4 : 0xfee440,
                emissiveIntensity: 1.0,
                roughness: 0.15,
                metalness: 0.2
            });
            const core = new THREE.Mesh(coreGeo, coreMat);
            core.castShadow = true;
            group.add(core);

            const ringMat = new THREE.MeshBasicMaterial({
                color: idx % 2 === 0 ? 0xfee440 : 0x00f5d4,
                transparent: true,
                opacity: 0.85
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = Math.PI * 0.35;
            group.add(ring);

            const light = new THREE.PointLight(idx % 2 === 0 ? 0x00f5d4 : 0xfee440, 0.9, 8.5, 1.8);
            group.add(light);

            this.scene.add(group);
            this.orbs.push({
                index: idx,
                basePos: new THREE.Vector3(pt.x, 1.45, pt.z),
                group,
                core,
                ring,
                collected: false,
                phase: idx * 0.65
            });
        });
    }

    buildBeacon() {
        this.beaconGroup = new THREE.Group();
        this.beaconGroup.visible = false;

        this.beaconBeamMat = new THREE.MeshBasicMaterial({
            color: 0xfee440,
            transparent: true,
            opacity: 0.26,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.85, 36, 16, 1, true), this.beaconBeamMat);
        beam.position.y = 18;
        this.beaconGroup.add(beam);

        this.beaconCoreMat = new THREE.MeshBasicMaterial({
            color: 0x00f5d4,
            transparent: true,
            opacity: 0.48,
            depthWrite: false
        });
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.65, 36, 12, 1, true), this.beaconCoreMat);
        core.position.y = 18;
        this.beaconGroup.add(core);

        this.beaconRingMat = new THREE.MeshBasicMaterial({
            color: 0xfee440,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide
        });
        this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.55, 36), this.beaconRingMat);
        this.beaconRing.rotation.x = -Math.PI / 2;
        this.beaconRing.position.y = 0.14;
        this.beaconGroup.add(this.beaconRing);

        this.beaconLight = new THREE.PointLight(0xfee440, 2.0, 18, 1.6);
        this.beaconLight.position.y = 2.4;
        this.beaconGroup.add(this.beaconLight);

        this.scene.add(this.beaconGroup);
    }

    spawnBurstParticles(pos, colorHex = 0x00f5d4, count = 16) {
        const geo = new THREE.OctahedronGeometry(0.16, 0);
        for (let i = 0; i < count; i += 1) {
            const mat = new THREE.MeshBasicMaterial({
                color: colorHex,
                transparent: true,
                opacity: 1
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(pos);
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.5 + Math.random() * 5.2;
            const vel = new THREE.Vector3(
                Math.cos(angle) * speed,
                2.2 + Math.random() * 4.5,
                Math.sin(angle) * speed
            );
            this.scene.add(mesh);
            this.particles.push({ mesh, vel, life: 0.65 + Math.random() * 0.35, maxLife: 0.9 });
        }
    }

    spawnSprintDust() {
        const geo = new THREE.SphereGeometry(0.16, 6, 6);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x00f5d4,
            transparent: true,
            opacity: 0.68
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(
            this.playerPos.x + (Math.random() - 0.5) * 0.55,
            0.25 + Math.random() * 0.3,
            this.playerPos.z + (Math.random() - 0.5) * 0.55
        );
        const vel = new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8);
        this.scene.add(mesh);
        this.particles.push({ mesh, vel, life: 0.38, maxLife: 0.38 });
    }

    bindEvents() {
        const isGameInView = () => {
            const section = document.getElementById('game-section');
            if (!section) return false;
            const rect = section.getBoundingClientRect();
            return rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
        };

        window.addEventListener('keydown', (e) => {
            const gameFocused = this.isActive || document.activeElement === this.canvas;
            if (
                ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
                (gameFocused && isGameInView())
            ) {
                e.preventDefault();
            }

            if (e.code === 'Space' && !e.repeat && this.isActive && this.isGrounded) {
                this.playerVelY = PLAYER_CONFIG.jumpForce;
                this.isGrounded = false;
                this.callbacks.onJump?.();
            }
            this.keys.add(e.code);
        });

        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.code);
        });

        window.addEventListener('blur', () => {
            this.keys.clear();
            this.virtualKeys.clear();
        });

        // Kamera fare ile sürükleme (pointer drag) & tekerlek zoom
        this.canvas.addEventListener('pointerdown', (e) => {
            this.isDragging = true;
            this.lastPointer.x = e.clientX;
            this.lastPointer.y = e.clientY;
            this.canvas.setPointerCapture?.(e.pointerId);
        });

        window.addEventListener('pointermove', (e) => {
            if (!this.isDragging) return;
            const dx = e.clientX - this.lastPointer.x;
            const dy = e.clientY - this.lastPointer.y;
            this.lastPointer.x = e.clientX;
            this.lastPointer.y = e.clientY;

            this.camYaw -= dx * 0.0065;
            this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.16, 1.05);
        });

        const endDrag = () => {
            this.isDragging = false;
        };
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);

        this.canvas.addEventListener(
            'wheel',
            (e) => {
                if (!this.isActive && document.activeElement !== this.canvas) return;
                e.preventDefault();
                this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.012, 7.5, 24);
            },
            { passive: false }
        );
    }

    setVirtualKey(code, pressed) {
        if (pressed) {
            if (code === 'Space' && this.isActive && this.isGrounded) {
                this.playerVelY = PLAYER_CONFIG.jumpForce;
                this.isGrounded = false;
                this.callbacks.onJump?.();
            }
            this.virtualKeys.add(code);
        } else {
            this.virtualKeys.delete(code);
        }
    }

    isPressed(code) {
        return this.keys.has(code) || this.virtualKeys.has(code);
    }

    setActive(active) {
        this.isActive = active;
    }

    setOutfitColor(hex) {
        this.outfitColor = hex;
        if (this.torsoMat) {
            this.torsoMat.color.set(hex);
            this.torsoMat.emissive.set(hex);
        }
    }

    setBuildingLit(buildingId, lit = true) {
        const entry = this.buildingEntries.get(buildingId);
        if (!entry) return;
        entry.lit = lit;
        entry.wallMat.emissiveIntensity = lit ? 1.15 : 0.14;
        entry.glowLight.intensity = lit ? 2.4 : 0.35;
        if (entry.lamp) {
            entry.lamp.bulbMat.emissiveIntensity = lit ? 1.8 : 0.25;
            entry.lamp.light.intensity = lit ? 1.9 : 0.18;
        }
        if (lit) {
            this.spawnBurstParticles(
                new THREE.Vector3(entry.beaconPos.x, 2.2, entry.beaconPos.z),
                new THREE.Color(entry.data.windowColor).getHex(),
                22
            );
        }
    }

    lightAllBuildings() {
        this.buildingEntries.forEach((_, id) => this.setBuildingLit(id, true));
        this.streetLamps.forEach((lamp) => {
            lamp.bulbMat.emissiveIntensity = 1.9;
            lamp.light.intensity = 1.75;
        });
        if (this.plazaRingMat) {
            this.plazaRingMat.opacity = 0.85;
            this.plazaRingMat.color.set(0xfee440);
        }
        this.ambientLight.intensity = 0.92;
    }

    setBeaconTarget(target) {
        this.beaconTarget = target;
        if (!target) {
            this.beaconGroup.visible = false;
            return;
        }
        this.beaconGroup.visible = true;
        this.beaconGroup.position.set(target.x, 0, target.z);
        const col = new THREE.Color(target.color || '#FEE440');
        this.beaconBeamMat.color.copy(col);
        this.beaconRingMat.color.copy(col);
        this.beaconLight.color.copy(col);
    }

    getNearestUncollectedOrbPos() {
        let best = null;
        let bestDist = Infinity;
        for (const orb of this.orbs) {
            if (orb.collected) continue;
            const d = Math.hypot(orb.basePos.x - this.playerPos.x, orb.basePos.z - this.playerPos.z);
            if (d < bestDist) {
                bestDist = d;
                best = { x: orb.basePos.x, z: orb.basePos.z };
            }
        }
        return best;
    }

    resetWorld() {
        // Oyuncu sıfırla
        this.playerPos.set(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
        this.playerVelY = 0;
        this.isGrounded = true;
        this.playerYaw = PLAYER_SPAWN.rotationY;
        this.camYaw = Math.PI;
        this.camPitch = 0.42;
        this.playerGroup.position.copy(this.playerPos);
        this.playerGroup.rotation.y = this.playerYaw;
        this.keys.clear();
        this.virtualKeys.clear();

        // Küreleri geri getir
        this.orbs.forEach((orb) => {
            orb.collected = false;
            orb.group.visible = true;
        });

        // Binaları & lambaları başlangıç loş haline al
        this.buildingEntries.forEach((_, id) => this.setBuildingLit(id, false));
        this.streetLamps.forEach((lamp) => {
            lamp.bulbMat.emissiveIntensity = 0.25;
            lamp.light.intensity = 0.18;
        });
        if (this.plazaRingMat) {
            this.plazaRingMat.opacity = 0.35;
            this.plazaRingMat.color.set(0x00f5d4);
        }
        this.ambientLight.intensity = 0.68;

        // Kalan partikülleri temizle
        this.particles.forEach((p) => this.scene.remove(p.mesh));
        this.particles = [];
    }

    /**
     * AABB Çarpışma Kontrolü (X ve Z ayrı eksenlerde duvar boyunca kayma sağlar)
     */
    collidesWithBuildings(x, z, radius = PLAYER_CONFIG.radius) {
        for (const entry of this.buildingEntries.values()) {
            const { box } = entry;
            if (
                x + radius > box.min.x &&
                x - radius < box.max.x &&
                z + radius > box.min.z &&
                z - radius < box.max.z
            ) {
                return true;
            }
        }
        return false;
    }

    updatePlayer(dt) {
        if (!this.isActive) {
            // Bekleme ekranında hafif nefes alma animasyonu
            this.idleTime += dt;
            this.playerBodyRig.position.y = Math.sin(this.idleTime * 2.2) * 0.035;
            this.leftArmPivot.rotation.x = 0;
            this.rightArmPivot.rotation.x = 0;
            this.leftLegPivot.rotation.x = 0;
            this.rightLegPivot.rotation.x = 0;
            return;
        }

        // Girdi yönü
        let moveForward = 0;
        let moveRight = 0;
        if (this.isPressed('KeyW') || this.isPressed('ArrowUp')) moveForward += 1;
        if (this.isPressed('KeyS') || this.isPressed('ArrowDown')) moveForward -= 1;
        if (this.isPressed('KeyD') || this.isPressed('ArrowRight')) moveRight += 1;
        if (this.isPressed('KeyA') || this.isPressed('ArrowLeft')) moveRight -= 1;

        const isMoving = moveForward !== 0 || moveRight !== 0;
        const isSprinting = isMoving && (this.isPressed('ShiftLeft') || this.isPressed('ShiftRight'));
        const speed = isSprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;

        if (isMoving) {
            // Kamera bakış açısına göre 360° hareket vektörü
            const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
            const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

            const dir = new THREE.Vector3()
                .addScaledVector(forward, moveForward)
                .addScaledVector(right, moveRight)
                .normalize();

            const stepX = dir.x * speed * dt;
            const stepZ = dir.z * speed * dt;

            // X ekseni çarpışma testi
            const nextX = THREE.MathUtils.clamp(
                this.playerPos.x + stepX,
                -WORLD_BOUNDS.halfSize + 1.0,
                WORLD_BOUNDS.halfSize - 1.0
            );
            if (!this.collidesWithBuildings(nextX, this.playerPos.z)) {
                this.playerPos.x = nextX;
            }

            // Z ekseni çarpışma testi
            const nextZ = THREE.MathUtils.clamp(
                this.playerPos.z + stepZ,
                -WORLD_BOUNDS.halfSize + 1.0,
                WORLD_BOUNDS.halfSize - 1.0
            );
            if (!this.collidesWithBuildings(this.playerPos.x, nextZ)) {
                this.playerPos.z = nextZ;
            }

            // Karakterin hareket yönüne yumuşak dönüşü
            const targetYaw = Math.atan2(dir.x, dir.z);
            let diff = targetYaw - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.playerYaw += diff * Math.min(1, PLAYER_CONFIG.turnSpeed * dt);

            // Kol/bacak sallanma animasyonu
            this.walkCycle += dt * (isSprinting ? 14 : 9.2);
            const swing = Math.sin(this.walkCycle) * (isSprinting ? 0.85 : 0.58);
            this.leftLegPivot.rotation.x = swing;
            this.rightLegPivot.rotation.x = -swing;
            this.leftArmPivot.rotation.x = -swing * 0.9;
            this.rightArmPivot.rotation.x = swing * 0.9;
            this.playerBodyRig.position.y = Math.abs(Math.sin(this.walkCycle)) * 0.08;

            // Koşarken arkada camgöbeği hız/toz partikülleri
            if (isSprinting && this.isGrounded) {
                this.sprintTimer += dt;
                if (this.sprintTimer > 0.055) {
                    this.sprintTimer = 0;
                    this.spawnSprintDust();
                }
            }
        } else {
            this.idleTime += dt;
            this.playerBodyRig.position.y = Math.sin(this.idleTime * 2.5) * 0.032;
            this.leftLegPivot.rotation.x *= 0.82;
            this.rightLegPivot.rotation.x *= 0.82;
            this.leftArmPivot.rotation.x *= 0.82;
            this.rightArmPivot.rotation.x *= 0.82;
        }

        // Yerçekimi ve zıplama
        if (!this.isGrounded || this.playerVelY > 0) {
            this.playerVelY -= PLAYER_CONFIG.gravity * dt;
            this.playerPos.y += this.playerVelY * dt;
            // Zıplarken kollar hafif açılsın
            this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, 0.45, dt * 10);
            this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, -0.45, dt * 10);

            if (this.playerPos.y <= 0) {
                this.playerPos.y = 0;
                this.playerVelY = 0;
                this.isGrounded = true;
            }
        } else {
            this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, 0, dt * 12);
            this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, 0, dt * 12);
        }

        this.playerGroup.position.copy(this.playerPos);
        this.playerGroup.rotation.y = this.playerYaw;

        // Küre toplama ve bina beacon kontrolü
        this.checkPickupsAndBeacons();
    }

    checkPickupsAndBeacons() {
        // Enerji küreleri
        let collectedCount = 0;
        for (const orb of this.orbs) {
            if (orb.collected) {
                collectedCount += 1;
                continue;
            }
            const dist = Math.hypot(
                this.playerPos.x - orb.basePos.x,
                this.playerPos.z - orb.basePos.z
            );
            if (dist <= PLAYER_CONFIG.pickupRadius) {
                orb.collected = true;
                orb.group.visible = false;
                collectedCount += 1;
                this.spawnBurstParticles(orb.group.position, 0x00f5d4, 18);
                this.callbacks.onOrbCollected?.(orb.index, collectedCount);
            }
        }

        // Yakın bina etiketi & görev noktası tetikleme
        let nearestLabel = 'Kampüs Meydanı';
        let nearestDist = Infinity;

        this.buildingEntries.forEach((entry, id) => {
            const distCenter = Math.hypot(
                this.playerPos.x - entry.data.pos3D.x,
                this.playerPos.z - entry.data.pos3D.z
            );
            const approxEdge = Math.max(entry.data.size3D.w, entry.data.size3D.d) * 0.5 + PLAYER_CONFIG.buildingProximityRadius;
            if (distCenter < approxEdge && distCenter < nearestDist) {
                nearestDist = distCenter;
                nearestLabel = entry.data.name;
            }

            // Beacon etkileşim alanı
            const distBeacon = Math.hypot(
                this.playerPos.x - entry.beaconPos.x,
                this.playerPos.z - entry.beaconPos.z
            );
            if (distBeacon <= PLAYER_CONFIG.beaconRadius) {
                this.callbacks.onEnterBuildingBeacon?.(id);
            }
        });

        if (nearestLabel !== this.lastNearbyLabel) {
            this.lastNearbyLabel = nearestLabel;
            this.callbacks.onNearbyBuildingChange?.(nearestLabel);
        }
    }

    updateCamera(dt) {
        this.camTarget.set(this.playerPos.x, this.playerPos.y + 2.25, this.playerPos.z);

        const horiz = Math.cos(this.camPitch) * this.camDistance;
        const vert = Math.sin(this.camPitch) * this.camDistance + 1.8;

        this.desiredCamPos.set(
            this.playerPos.x + Math.sin(this.camYaw) * horiz,
            this.playerPos.y + vert,
            this.playerPos.z + Math.cos(this.camYaw) * horiz
        );

        const smooth = 1 - Math.exp(-7.5 * dt);
        this.camera.position.lerp(this.desiredCamPos, smooth);
        this.camera.lookAt(this.camTarget);
    }

    updateOrbsAndBeacon(dt) {
        this.elapsed += dt;
        this.orbs.forEach((orb) => {
            if (orb.collected) return;
            orb.core.rotation.y += dt * 1.9;
            orb.core.rotation.x += dt * 0.9;
            orb.ring.rotation.z -= dt * 2.2;
            orb.group.position.y = orb.basePos.y + Math.sin(this.elapsed * 2.8 + orb.phase) * 0.28;
        });

        if (this.beaconGroup.visible) {
            this.beaconGroup.rotation.y += dt * 1.1;
            const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.5);
            this.beaconBeamMat.opacity = 0.16 + pulse * 0.16;
            this.beaconCoreMat.opacity = 0.3 + pulse * 0.28;
            const scale = 0.92 + pulse * 0.22;
            this.beaconRing.scale.set(scale, scale, 1);
            this.beaconLight.intensity = 1.4 + pulse * 1.2;
        }
    }

    updateParticles(dt) {
        for (let i = this.particles.length - 1; i >= 0; i -= 1) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                this.particles.splice(i, 1);
                continue;
            }
            p.vel.y -= 9.8 * dt * 0.35;
            p.mesh.position.addScaledVector(p.vel, dt);
            p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
            p.mesh.scale.setScalar(0.5 + 0.5 * (p.life / p.maxLife));
        }
    }

    /**
     * Sol alt 160x160 yuvarlak HTML5 Canvas mini harita çizimi
     */
    renderMinimap() {
        const ctx = this.minimapCtx;
        if (!ctx || !this.minimapCanvas) return;

        const size = this.minimapCanvas.width;
        const half = size / 2;
        const worldRange = WORLD_BOUNDS.halfSize * 1.05;
        const scale = (half - 10) / worldRange;

        const toMapX = (wx) => half + wx * scale;
        const toMapY = (wz) => half + wz * scale;

        ctx.clearRect(0, 0, size, size);

        // Dairesel kırpma
        ctx.save();
        ctx.beginPath();
        ctx.arc(half, half, half - 1, 0, Math.PI * 2);
        ctx.clip();

        // Koyu radar arka planı
        ctx.fillStyle = 'rgba(8, 14, 29, 0.92)';
        ctx.fillRect(0, 0, size, size);

        // İnce radar halkaları
        ctx.strokeStyle = 'rgba(0, 245, 212, 0.14)';
        ctx.lineWidth = 1;
        [0.35, 0.68].forEach((r) => {
            ctx.beginPath();
            ctx.arc(half, half, half * r, 0, Math.PI * 2);
            ctx.stroke();
        });

        // Binalar
        this.buildingEntries.forEach((entry) => {
            const { data, lit } = entry;
            const bx = toMapX(data.pos3D.x - data.size3D.w / 2);
            const by = toMapY(data.pos3D.z - data.size3D.d / 2);
            const bw = data.size3D.w * scale;
            const bh = data.size3D.d * scale;

            ctx.fillStyle = lit ? 'rgba(0, 245, 212, 0.48)' : 'rgba(100, 116, 139, 0.58)';
            ctx.strokeStyle = lit ? '#00F5D4' : 'rgba(148, 163, 184, 0.65)';
            ctx.lineWidth = 1;
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeRect(bx, by, bw, bh);

            ctx.fillStyle = '#E2E8F0';
            ctx.font = '700 8px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(data.shortName, bx + bw / 2, by + bh / 2);
        });

        // Kalan enerji küreleri (yeşil noktalar)
        ctx.fillStyle = '#00F5D4';
        this.orbs.forEach((orb) => {
            if (orb.collected) return;
            ctx.beginPath();
            ctx.arc(toMapX(orb.basePos.x), toMapY(orb.basePos.z), 2.4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Aktif görev hedefi (yanıp sönen sarı nokta)
        if (this.beaconTarget) {
            const tx = toMapX(this.beaconTarget.x);
            const ty = toMapY(this.beaconTarget.z);
            const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 6.5);
            ctx.strokeStyle = `rgba(254, 228, 64, ${0.4 + pulse * 0.55})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tx, ty, 4 + pulse * 5.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#FEE440';
            ctx.beginPath();
            ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
            ctx.fill();
        }

        // Oyuncu (yönünü gösteren camgöbeği ok)
        const px = toMapX(this.playerPos.x);
        const py = toMapY(this.playerPos.z);
        ctx.save();
        ctx.translate(px, py);
        // playerYaw: 0 -> +Z (haritada aşağı), PI -> -Z (yukarı)
        ctx.rotate(-this.playerYaw + Math.PI);
        ctx.fillStyle = '#00F5D4';
        ctx.strokeStyle = '#05121d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(4.6, 4.8);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4.6, 4.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }

    handleResize() {
        const parent = this.canvas.parentElement;
        if (!parent) return;
        const w = parent.clientWidth || window.innerWidth;
        const h = parent.clientHeight || window.innerHeight;
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }

    animate() {
        this.rafId = requestAnimationFrame(this.animate);
        const dt = Math.min(this.clock.getDelta(), 0.05);

        this.updatePlayer(dt);
        this.updateOrbsAndBeacon(dt);
        this.updateParticles(dt);
        this.updateCamera(dt);

        if (this.isActive) {
            this.callbacks.onFrameUpdate?.(dt);
        }

        this.renderer.render(this.scene, this.camera);
        this.renderMinimap();
    }
}
