// ============================================================
// 后室 Level 0 — 关卡生成器
// 混合方案：70% 程序化不规则网格 + 30% 手工锚点
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Tile 类型
const TILE = {
    CORRIDOR: 0,    // 主走廊
    NARROW: 1,      // 窄走廊
    ROOM: 2,        // 标准房间
    HALL: 3,        // 大厅
    CLOSET: 4,      // 维修间
    WALL: 5,        // 墙块
    DEAD_END: 6,    // 死胡同
    INFINITE: 7,    // 无限走廊段
    HIDDEN: 8,      // 隐藏区域
    SPAWN: 9        // 入口
};

// 颜色常量
const COLORS = {
    wallpaper: 0xC4A747,
    wallpaperDark: 0x9E8332,
    concrete: 0x8A8A82,
    carpet: 0x6B5D4A,
    carpetStain: 0x4A3F32,
    ceiling: 0xE8E0D0,
    fluorescentOn: 0xFFF8E1,
    fluorescentOff: 0xD0D0D0,
    doorFrame: 0x5C4033
};

export class LevelGenerator {
    constructor(game) {
        this.game = game;
        this.tileSize = 4.6; // 4.6m × 4.6m
        this.gridSize = 32;  // 32×32 网格
        this.grid = [];
        this.wallSegments = [];
        this.floorMeshes = [];
        this.ceilingMeshes = [];
        this.lights = [];
        this.interactables = [];
        this.narrativeObjects = [];
        
        // 材质缓存
        this.materials = {};
        this.geometries = {};
    }
    
    generate(seed) {
        this.rng = this.createRNG(seed);
        this.initGrid();
        this.generateWalls(); // 内部会调用 placeHandcraftedAnchors
        this.ensureConnectivity();
        this.markDeadEnds();
        this.placeSpecialRooms();
        this.placeHiddenAreas();
        this.buildMeshes();
        
        return {
            grid: this.grid,
            spawnPoint: this.spawnPoint,
            wallSegments: this.wallSegments,
            interactables: this.interactables,
            narrativeObjects: this.narrativeObjects,
            safeZones: this.safeZones,
            dangerZones: this.dangerZones
        };
    }
    
    // ---- 确定性随机数生成器 ----
    createRNG(seed) {
        let s = seed;
        return {
            next() {
                s = (s * 1664525 + 1013904223) & 0xFFFFFFFF;
                return (s >>> 0) / 0xFFFFFFFF;
            },
            nextInt(min, max) {
                return Math.floor(this.next() * (max - min + 1)) + min;
            },
            nextFloat(min, max) {
                return this.next() * (max - min) + min;
            }
        };
    }
    
    // ---- 初始化网格 ----
    initGrid() {
        this.grid = [];
        for (let z = 0; z < this.gridSize; z++) {
            this.grid[z] = [];
            for (let x = 0; x < this.gridSize; x++) {
                this.grid[z][x] = {
                    type: TILE.CORRIDOR,
                    walls: { north: true, south: true, east: true, west: true },
                    lightState: 'on', // on / flicker / off
                    wallpaperDamage: 0, // 0-1
                    hasCarpetStain: false,
                    isSafe: false,
                    isDanger: false,
                    narrativeId: null,
                    interactableId: null
                };
            }
        }
        this.safeZones = [];
        this.dangerZones = [];
    }
    
    // ---- 手工锚点 ----
    placeHandcraftedAnchors() {
        // 入口走廊 (1×8)
        for (let x = 14; x < 22; x++) {
            this.grid[16][x].type = TILE.SPAWN;
            this.grid[16][x].walls.north = true;
            this.grid[16][x].walls.south = true;
            if (x > 14) this.grid[16][x].walls.west = false;
            if (x < 21) this.grid[16][x].walls.east = false;
        }
        this.spawnPoint = new THREE.Vector3(
            16 * this.tileSize + this.tileSize / 2,
            0,
            16 * this.tileSize + this.tileSize / 2
        );
        
        // 中央大厅 (3×3) — 安全区
        for (let z = 10; z < 13; z++) {
            for (let x = 14; x < 17; x++) {
                this.grid[z][x].type = TILE.HALL;
                this.grid[z][x].isSafe = true;
                // 大厅内部无墙
                this.grid[z][x].walls = { north: z === 10, south: z === 12, east: x === 16, west: x === 14 };
            }
        }
        // 大厅开口
        this.grid[10][15].walls.north = false; // 北入口
        this.grid[12][15].walls.south = false; // 南入口
        this.grid[11][14].walls.west = false;  // 西入口
        this.grid[11][16].walls.east = false;  // 东入口
        this.safeZones.push({ x: 15, z: 11, radius: 2, name: '中央大厅' });
        
        // 叙事房间1 — 墙纸痕迹 (2×2)
        this.placeRoom(20, 8, 2, 2, TILE.ROOM, 'narrative_1');
        
        // 叙事房间2 — 涂鸦 (1×2)
        this.placeRoom(8, 20, 1, 2, TILE.HIDDEN, 'narrative_8');
        
        // 维修间 (1×1)
        this.placeRoom(24, 12, 1, 1, TILE.CLOSET, 'narrative_6');
        
        // 出口线索区 (2×3)
        this.placeRoom(6, 6, 2, 3, TILE.ROOM, 'narrative_9');
        
        // 安全区2 (2×2)
        this.placeRoom(22, 22, 2, 2, TILE.ROOM, 'safe_2');
        this.safeZones.push({ x: 23, z: 23, radius: 1, name: '标准房间' });
        
        // 安全区3 (2×2)
        this.placeRoom(10, 24, 2, 2, TILE.ROOM, 'safe_3');
        this.safeZones.push({ x: 11, z: 25, radius: 1, name: '标准房间' });
    }
    
    placeRoom(startX, startZ, w, h, type, narrativeId) {
        for (let z = startZ; z < startZ + h; z++) {
            for (let x = startX; x < startX + w; x++) {
                if (z >= 0 && z < this.gridSize && x >= 0 && x < this.gridSize) {
                    this.grid[z][x].type = type;
                    this.grid[z][x].narrativeId = narrativeId;
                    // 内部无墙
                    this.grid[z][x].walls = {
                        north: z === startZ,
                        south: z === startZ + h - 1,
                        east: x === startX + w - 1,
                        west: x === startX
                    };
                }
            }
        }
        // 至少2个开口
        this.grid[startZ][startX].walls.west = false;
        this.grid[startZ + h - 1][startX + w - 1].walls.east = false;
    }
    
    // ---- 程序化迷宫生成（递归回溯，步长2） ----
    generateWalls() {
        // 先把所有格子设为墙
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                this.grid[z][x].type = TILE.WALL;
                this.grid[z][x].walls = { north: true, south: true, east: true, west: true };
            }
        }
        
        // 恢复手工锚点
        this.placeHandcraftedAnchors();
        
        // 递归回溯迷宫生成（步长2）
        // 使用偶数坐标作为"节点"，奇数坐标作为"通道"
        const visited = Array.from({ length: this.gridSize }, () =>
            new Array(this.gridSize).fill(false)
        );
        
        // 标记手工锚点为已访问且为走廊
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (this.grid[z][x].type !== TILE.WALL) {
                    visited[z][x] = true;
                }
            }
        }
        
        // 从偶数坐标开始生成迷宫
        const startX = 16, startZ = 16; // 使用偶数坐标
        this.grid[startZ][startX].type = TILE.CORRIDOR;
        visited[startZ][startX] = true;
        
        const stack = [{ x: startX, z: startZ }];
        const directions = [
            { dx: 0, dz: -2, midDx: 0, midDz: -1 },
            { dx: 0, dz: 2, midDx: 0, midDz: 1 },
            { dx: -2, dz: 0, midDx: -1, midDz: 0 },
            { dx: 2, dz: 0, midDx: 1, midDz: 0 }
        ];
        
        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            
            // 找未访问的邻居（步长2，偶数坐标）
            const neighbors = [];
            for (const dir of directions) {
                const nx = current.x + dir.dx;
                const nz = current.z + dir.dz;
                const mx = current.x + dir.midDx;
                const mz = current.z + dir.midDz;
                
                if (nx >= 2 && nx < this.gridSize - 2 && nz >= 2 && nz < this.gridSize - 2) {
                    if (!visited[nz][nx]) {
                        // 中间格子如果是手工锚点，跳过（不覆盖）
                        if (this.grid[mz][mx].type !== TILE.WALL) continue;
                        neighbors.push({ x: nx, z: nz, mx, mz });
                    }
                }
            }
            
            if (neighbors.length > 0) {
                // 随机选一个
                const chosen = neighbors[Math.floor(this.rng.next() * neighbors.length)];
                
                // 打通中间格子（通道）
                this.grid[chosen.mz][chosen.mx].type = TILE.CORRIDOR;
                visited[chosen.mz][chosen.mx] = true;
                
                // 打通目标格子（节点）
                this.grid[chosen.z][chosen.x].type = TILE.CORRIDOR;
                visited[chosen.z][chosen.x] = true;
                
                stack.push({ x: chosen.x, z: chosen.z });
            } else {
                stack.pop();
            }
        }
        
        // 额外打通一些墙，创造环路（后室不应该只有死胡同迷宫）
        let loopCount = Math.floor(this.gridSize * this.gridSize * 0.08);
        let attempts = 0;
        while (loopCount > 0 && attempts < 2000) {
            attempts++;
            const x = this.rng.nextInt(2, this.gridSize - 3);
            const z = this.rng.nextInt(2, this.gridSize - 3);
            
            if (this.grid[z][x].type !== TILE.WALL) continue;
            
            // 检查是否两侧都是走廊（打通后形成环路）
            const hCorridor = this.grid[z][x - 1].type !== TILE.WALL && this.grid[z][x + 1].type !== TILE.WALL;
            const vCorridor = this.grid[z - 1][x].type !== TILE.WALL && this.grid[z + 1][x].type !== TILE.WALL;
            
            if (hCorridor || vCorridor) {
                this.grid[z][x].type = TILE.CORRIDOR;
                loopCount--;
            }
        }
        
        // 确保入口走廊连通到迷宫
        // 入口走廊在 z=16, x=14~21，需要确保 (16,16) 附近有走廊
        for (let x = 13; x <= 22; x++) {
            if (x >= 0 && x < this.gridSize && this.grid[16][x].type === TILE.WALL) {
                // 检查旁边是否有走廊
                const left = x > 0 && this.grid[16][x - 1].type !== TILE.WALL;
                const right = x < this.gridSize - 1 && this.grid[16][x + 1].type !== TILE.WALL;
                if (left || right) {
                    this.grid[16][x].type = TILE.CORRIDOR;
                }
            }
        }
    }
    
    // ---- BFS 连通性检查 ----
    isConnected() {
        const visited = Array.from({ length: this.gridSize }, () => 
            new Array(this.gridSize).fill(false)
        );
        
        // 找第一个可通行格子
        let start = null;
        for (let z = 0; z < this.gridSize && !start; z++) {
            for (let x = 0; x < this.gridSize && !start; x++) {
                if (this.grid[z][x].type !== TILE.WALL) {
                    start = { x, z };
                }
            }
        }
        if (!start) return false;
        
        // BFS
        const queue = [start];
        visited[start.z][start.x] = true;
        let count = 1;
        
        while (queue.length > 0) {
            const { x, z } = queue.shift();
            const dirs = [
                { dx: 0, dz: -1, wall: 'north', neighborWall: 'south' },
                { dx: 0, dz: 1, wall: 'south', neighborWall: 'north' },
                { dx: -1, dz: 0, wall: 'west', neighborWall: 'east' },
                { dx: 1, dz: 0, wall: 'east', neighborWall: 'west' }
            ];
            
            for (const d of dirs) {
                const nx = x + d.dx;
                const nz = z + d.dz;
                if (nx < 0 || nx >= this.gridSize || nz < 0 || nz >= this.gridSize) continue;
                if (visited[nz][nx]) continue;
                if (this.grid[nz][nx].type === TILE.WALL) continue;
                if (this.grid[z][x].walls[d.wall]) continue; // 有墙挡着
                
                visited[nz][nx] = true;
                queue.push({ x: nx, z: nz });
                count++;
            }
        }
        
        // 计算可通行格子总数
        let passable = 0;
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (this.grid[z][x].type !== TILE.WALL) passable++;
            }
        }
        
        return count === passable;
    }
    
    // ---- 确保连通性（打通相邻走廊间的墙） ----
    ensureConnectivity() {
        // 为相邻的可通行格子打通墙壁
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (this.grid[z][x].type === TILE.WALL) continue;
                
                // 检查四个方向
                if (x < this.gridSize - 1 && this.grid[z][x + 1].type !== TILE.WALL) {
                    // 叙事房间保留外墙（至少一个开口已由 placeRoom 设置）
                    const isNarrativeRoom = this.grid[z][x].narrativeId || this.grid[z][x + 1].narrativeId;
                    if (!isNarrativeRoom) {
                        this.grid[z][x].walls.east = false;
                        this.grid[z][x + 1].walls.west = false;
                    }
                }
                if (z < this.gridSize - 1 && this.grid[z + 1][x].type !== TILE.WALL) {
                    const isNarrativeRoom = this.grid[z][x].narrativeId || this.grid[z + 1][x].narrativeId;
                    if (!isNarrativeRoom) {
                        this.grid[z][x].walls.south = false;
                        this.grid[z + 1][x].walls.north = false;
                    }
                }
            }
        }
    }
    
    // ---- 标记死胡同 ----
    markDeadEnds() {
        for (let z = 1; z < this.gridSize - 1; z++) {
            for (let x = 1; x < this.gridSize - 1; x++) {
                if (this.grid[z][x].type !== TILE.CORRIDOR) continue;
                
                let openSides = 0;
                if (!this.grid[z][x].walls.north) openSides++;
                if (!this.grid[z][x].walls.south) openSides++;
                if (!this.grid[z][x].walls.east) openSides++;
                if (!this.grid[z][x].walls.west) openSides++;
                
                if (openSides === 1) {
                    this.grid[z][x].type = TILE.DEAD_END;
                }
            }
        }
    }
    
    // ---- 放置特殊房间 ----
    placeSpecialRooms() {
        // 随机放置一些窄走廊
        for (let z = 2; z < this.gridSize - 2; z++) {
            for (let x = 2; x < this.gridSize - 2; x++) {
                if (this.grid[z][x].type === TILE.CORRIDOR && this.rng.next() < 0.05) {
                    this.grid[z][x].type = TILE.NARROW;
                }
            }
        }
        
        // 随机灯光状态
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (this.grid[z][x].type === TILE.WALL) continue;
                const r = this.rng.next();
                if (r < 0.10) this.grid[z][x].lightState = 'off';
                else if (r < 0.30) this.grid[z][x].lightState = 'flicker';
                
                this.grid[z][x].wallpaperDamage = this.rng.nextFloat(0, 0.6);
                this.grid[z][x].hasCarpetStain = this.rng.next() < 0.2;
            }
        }
    }
    
    // ---- 放置隐藏区域 ----
    placeHiddenAreas() {
        // 在特定位置放置隐藏区域入口
        const hiddenSpots = [
            { x: 8, z: 20, type: TILE.HIDDEN }, // 涂鸦房间（已放置）
        ];
        
        for (const spot of hiddenSpots) {
            if (this.grid[spot.z] && this.grid[spot.z][spot.x]) {
                this.grid[spot.z][spot.x].type = spot.type;
            }
        }
    }
    
    // ---- 构建3D网格 ----
    buildMeshes() {
        this.initMaterials();
        this.initGeometries();
        
        // 合并几何体以减少 draw calls
        const wallGeos = [];
        const floorGeos = [];
        const ceilingGeos = [];
        
        const ts = this.tileSize;
        const wallHeight = 2.8;
        const wallThickness = 0.15;
        
        for (let z = 0; z < this.gridSize; z++) {
            for (let x = 0; x < this.gridSize; x++) {
                const tile = this.grid[z][x];
                if (tile.type === TILE.WALL) continue;
                
                const cx = x * ts + ts / 2;
                const cz = z * ts + ts / 2;
                
                // 地板
                const floorGeo = this.geometries.floor.clone();
                floorGeo.translate(cx, 0, cz);
                floorGeos.push(floorGeo);
                
                // 天花板
                const ceilGeo = this.geometries.ceiling.clone();
                ceilGeo.translate(cx, wallHeight, cz);
                ceilingGeos.push(ceilGeo);
                
                // 墙壁
                if (tile.walls.north) {
                    const wallGeo = this.geometries.wallNS.clone();
                    wallGeo.translate(cx, wallHeight / 2, cz - ts / 2 + wallThickness / 2);
                    wallGeos.push(wallGeo);
                }
                if (tile.walls.south) {
                    const wallGeo = this.geometries.wallNS.clone();
                    wallGeo.translate(cx, wallHeight / 2, cz + ts / 2 - wallThickness / 2);
                    wallGeos.push(wallGeo);
                }
                if (tile.walls.west) {
                    const wallGeo = this.geometries.wallEW.clone();
                    wallGeo.translate(cx - ts / 2 + wallThickness / 2, wallHeight / 2, cz);
                    wallGeos.push(wallGeo);
                }
                if (tile.walls.east) {
                    const wallGeo = this.geometries.wallEW.clone();
                    wallGeo.translate(cx + ts / 2 - wallThickness / 2, wallHeight / 2, cz);
                    wallGeos.push(wallGeo);
                }
                
                // 荧光灯
                if (tile.lightState !== 'off' || tile.type === TILE.HALL) {
                    this.createFluorescentLight(cx, wallHeight - 0.05, cz, tile.lightState);
                }
                
                // 地毯污渍
                if (tile.hasCarpetStain) {
                    this.createCarpetStain(cx, cz);
                }
                
                // 叙事物件
                if (tile.narrativeId) {
                    this.createNarrativeObject(tile.narrativeId, cx, cz, tile.type);
                }
            }
        }
        
        // 合并并添加到场景
        if (wallGeos.length > 0) {
            const mergedWalls = mergeGeometries(wallGeos);
            const wallMesh = new THREE.Mesh(mergedWalls, this.materials.wallpaper);
            wallMesh.receiveShadow = true;
            wallMesh.castShadow = true;
            this.game.scene.add(wallMesh);
        }
        
        if (floorGeos.length > 0) {
            const mergedFloors = mergeGeometries(floorGeos);
            const floorMesh = new THREE.Mesh(mergedFloors, this.materials.carpet);
            floorMesh.receiveShadow = true;
            this.game.scene.add(floorMesh);
        }
        
        if (ceilingGeos.length > 0) {
            const mergedCeils = mergeGeometries(ceilingGeos);
            const ceilMesh = new THREE.Mesh(mergedCeils, this.materials.ceiling);
            this.game.scene.add(ceilMesh);
        }
        
        // 环境光
        const ambientLight = new THREE.AmbientLight(0xFFF8E1, 0.4);
        this.game.scene.add(ambientLight);
        
        // 半球光：模拟荧光灯从天花板散射
        const hemiLight = new THREE.HemisphereLight(0xFFF8E1, 0x6B5D4A, 0.3);
        this.game.scene.add(hemiLight);
    }
    
    initMaterials() {
        this.materials.wallpaper = new THREE.MeshStandardMaterial({
            color: COLORS.wallpaper,
            roughness: 0.85,
            metalness: 0.0
        });
        this.materials.carpet = new THREE.MeshStandardMaterial({
            color: COLORS.carpet,
            roughness: 0.95,
            metalness: 0.0
        });
        this.materials.ceiling = new THREE.MeshStandardMaterial({
            color: COLORS.ceiling,
            roughness: 0.7,
            metalness: 0.0
        });
        this.materials.fluorescentOn = new THREE.MeshStandardMaterial({
            color: COLORS.fluorescentOn,
            emissive: COLORS.fluorescentOn,
            emissiveIntensity: 2.0,
            roughness: 0.3
        });
        this.materials.fluorescentOff = new THREE.MeshStandardMaterial({
            color: COLORS.fluorescentOff,
            roughness: 0.6
        });
        this.materials.doorFrame = new THREE.MeshStandardMaterial({
            color: COLORS.doorFrame,
            roughness: 0.8
        });
    }
    
    initGeometries() {
        const ts = this.tileSize;
        const wallThickness = 0.15;
        const wallHeight = 2.8;
        
        this.geometries.floor = new THREE.PlaneGeometry(ts, ts);
        this.geometries.floor.rotateX(-Math.PI / 2);
        
        this.geometries.ceiling = new THREE.PlaneGeometry(ts, ts);
        this.geometries.ceiling.rotateX(Math.PI / 2);
        
        this.geometries.wallNS = new THREE.BoxGeometry(ts, wallHeight, wallThickness);
        this.geometries.wallEW = new THREE.BoxGeometry(wallThickness, wallHeight, ts);
    }
    
    createFluorescentLight(x, y, z, state) {
        // 灯管模型
        const tubeGeo = new THREE.BoxGeometry(0.8, 0.05, 0.15);
        const mat = state === 'off' ? this.materials.fluorescentOff : this.materials.fluorescentOn;
        const tube = new THREE.Mesh(tubeGeo, mat);
        tube.position.set(x, y, z);
        this.game.scene.add(tube);
        
        // 点光源
        if (state !== 'off') {
            const light = new THREE.PointLight(COLORS.fluorescentOn, 2.5, 12, 1.5);
            light.position.set(x, y - 0.1, z);
            light.castShadow = state === 'on'; // 只有稳定灯才投射阴影
            if (light.castShadow) {
                light.shadow.mapSize.set(256, 256);
                light.shadow.camera.near = 0.1;
                light.shadow.camera.far = 12;
            }
            this.game.scene.add(light);
            
            this.lights.push({
                light,
                mesh: tube,
                state,
                flickerTimer: Math.random() * 10,
                baseIntensity: 2.5
            });
        }
    }
    
    createCarpetStain(x, z) {
        const geo = new THREE.CircleGeometry(0.3 + Math.random() * 0.4, 8);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshStandardMaterial({
            color: COLORS.carpetStain,
            roughness: 0.95
        });
        const stain = new THREE.Mesh(geo, mat);
        stain.position.set(x + (Math.random() - 0.5) * 2, 0.01, z + (Math.random() - 0.5) * 2);
        this.game.scene.add(stain);
    }
    
    createNarrativeObject(id, x, z, tileType) {
        const obj = { id, x, z, tileType, discovered: false };
        
        switch (id) {
            case 'narrative_1': // 墙纸痕迹
                obj.interactText = 'E - 检查墙纸';
                obj.discoverText = '墙纸大面积剥落，露出混凝土。上面有深深的指甲刮痕，还有模糊的字迹——"HELP"。有人在这里待了很久。';
                break;
            case 'narrative_6': // 维修间
                obj.interactText = 'E - 查看配电箱';
                obj.discoverText = '配电箱内侧贴着泛黄的日志：\n"1963/03/15 — 更换 B-7 区灯管 ×3"\n"2019/11/02 — C-12 区地毯渗水，来源不明"\n"2087/06/30 — 灯又灭了，第 47 次"\n最后一行笔迹不同："不要记录日期。它不喜欢被注意。"';
                break;
            case 'narrative_8': // 涂鸦
                obj.interactText = 'E - 查看涂鸦';
                obj.discoverText = '墙上有几层涂鸦，从旧到新：\n"不要回头"（灰色，几乎看不清）\n"灯灭的时候不要动"（白色）\n"它不看灯"（红色）\n"出口在地毯下"（蓝色，角落最暗处）';
                break;
            case 'narrative_9': // 出口线索
                obj.interactText = 'E - 检查地面';
                obj.discoverText = '地毯颜色在这里微妙地变化，比周围更浅。你蹲下感受——有微弱的气流从下方传来。这里通向更深处。';
                break;
            case 'safe_2':
            case 'safe_3':
                obj.interactText = null; // 安全区无特殊交互
                break;
        }
        
        if (obj.interactText) {
            this.interactables.push(obj);
            this.narrativeObjects.push(obj);
            
            // 可视标记（微妙的地面标记）
            if (id !== 'safe_2' && id !== 'safe_3') {
                const markerGeo = new THREE.RingGeometry(0.3, 0.5, 16);
                markerGeo.rotateX(-Math.PI / 2);
                const markerMat = new THREE.MeshBasicMaterial({
                    color: COLORS.carpetStain,
                    transparent: true,
                    opacity: 0.3
                });
                const marker = new THREE.Mesh(markerGeo, markerMat);
                marker.position.set(x, 0.02, z);
                this.game.scene.add(marker);
            }
        }
    }
}
