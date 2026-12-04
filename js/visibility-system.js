import * as THREE from 'three';

const TILE_WALL = 5;

export class VisibilitySystem {
    constructor(game) {
        this.game = game;
        this.visibleRadius = 5;
        this.overlayGroup = null;
        this.overlayTexture = null;
        this.lastPlayerGx = -999;
        this.lastPlayerGz = -999;
    }

    init() {
        this.overlayTexture = this.createOverlayTexture();
        this.buildFogOverlays();
        this.update(true);
        this.syncStaticVisibility();
        this.syncDynamicVisibility();
    }

    createOverlayTexture() {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        const gradient = ctx.createRadialGradient(
            size * 0.5,
            size * 0.5,
            size * 0.12,
            size * 0.5,
            size * 0.5,
            size * 0.62
        );
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.72, 'rgba(255,255,255,0.98)');
        gradient.addColorStop(1, 'rgba(255,255,255,0.82)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = 2;
        return texture;
    }

    buildFogOverlays() {
        const levelGen = this.game.levelGenerator;
        const ts = levelGen.tileSize;

        if (this.overlayGroup) {
            this.game.scene.remove(this.overlayGroup);
        }

        this.overlayGroup = new THREE.Group();
        this.overlayGroup.name = 'visibility-fog';

        for (let z = 0; z < levelGen.gridSize; z++) {
            for (let x = 0; x < levelGen.gridSize; x++) {
                const tile = levelGen.grid[z][x];
                tile.explored = false;
                tile.visible = false;

                if (tile.type === TILE_WALL) continue;

                const material = new THREE.SpriteMaterial({
                    map: this.overlayTexture,
                    color: 0x08090b,
                    transparent: true,
                    opacity: 0.98,
                    depthTest: false,
                    depthWrite: false
                });

                const overlay = new THREE.Sprite(material);
                overlay.position.set(
                    x * ts + ts / 2,
                    levelGen.wallHeight * 0.78,
                    z * ts + ts / 2
                );
                overlay.scale.set(ts * 1.62, ts * 1.48, 1);
                overlay.renderOrder = 140;

                tile.fogOverlay = overlay;
                this.overlayGroup.add(overlay);
            }
        }

        this.game.scene.add(this.overlayGroup);
    }

    update(force = false) {
        const player = this.game.playerController;
        if (!player?.playerMesh) return;

        const { gx, gz } = this.game.worldToGrid(player.position.x, player.position.z);
        if (!force && gx === this.lastPlayerGx && gz === this.lastPlayerGz) return;

        this.lastPlayerGx = gx;
        this.lastPlayerGz = gz;

        const levelGen = this.game.levelGenerator;

        for (let z = 0; z < levelGen.gridSize; z++) {
            for (let x = 0; x < levelGen.gridSize; x++) {
                const tile = levelGen.grid[z][x];
                if (tile.type !== TILE_WALL) tile.visible = false;
            }
        }

        const radius = Math.ceil(this.visibleRadius);
        for (let z = Math.max(0, gz - radius); z <= Math.min(levelGen.gridSize - 1, gz + radius); z++) {
            for (let x = Math.max(0, gx - radius); x <= Math.min(levelGen.gridSize - 1, gx + radius); x++) {
                const tile = levelGen.grid[z][x];
                if (tile.type === TILE_WALL) continue;

                const dx = x - gx;
                const dz = z - gz;
                if (Math.sqrt(dx * dx + dz * dz) > this.visibleRadius) continue;

                if (this.hasLineOfSight(gx, gz, x, z)) {
                    tile.visible = true;
                    tile.explored = true;
                }
            }
        }

        this.refreshFogMaterials();
        this.syncStaticVisibility();
    }

    refreshFogMaterials() {
        const levelGen = this.game.levelGenerator;

        for (let z = 0; z < levelGen.gridSize; z++) {
            for (let x = 0; x < levelGen.gridSize; x++) {
                const tile = levelGen.grid[z][x];
                const overlay = tile.fogOverlay;
                if (tile.type === TILE_WALL || !overlay) continue;

                if (tile.visible) {
                    overlay.visible = false;
                    continue;
                }

                overlay.visible = true;

                if (tile.explored) {
                    overlay.material.color.setHex(0x63676f);
                    overlay.material.opacity = 0.78;
                } else {
                    overlay.material.color.setHex(0x08090b);
                    overlay.material.opacity = 0.98;
                }
            }
        }
    }

    hasLineOfSight(startGx, startGz, endGx, endGz) {
        if (startGx === endGx && startGz === endGz) return true;

        const levelGen = this.game.levelGenerator;
        const steps = Math.max(Math.abs(endGx - startGx), Math.abs(endGz - startGz)) * 8;
        let prevGx = startGx;
        let prevGz = startGz;

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const gx = Math.floor(startGx + (endGx - startGx) * t + 0.5);
            const gz = Math.floor(startGz + (endGz - startGz) * t + 0.5);

            if (gx < 0 || gz < 0 || gx >= levelGen.gridSize || gz >= levelGen.gridSize) return false;
            if (levelGen.grid[gz][gx].type === TILE_WALL) return false;

            if (gx !== prevGx || gz !== prevGz) {
                if (!this.canTraverse(prevGx, prevGz, gx, gz)) return false;
                prevGx = gx;
                prevGz = gz;
            }
        }

        return true;
    }

    canTraverse(fromGx, fromGz, toGx, toGz) {
        const levelGen = this.game.levelGenerator;
        const fromTile = levelGen.grid[fromGz]?.[fromGx];
        if (!fromTile || fromTile.type === TILE_WALL) return false;

        const dx = Math.sign(toGx - fromGx);
        const dz = Math.sign(toGz - fromGz);

        if (dx > 0 && fromTile.walls.east) return false;
        if (dx < 0 && fromTile.walls.west) return false;
        if (dz > 0 && fromTile.walls.south) return false;
        if (dz < 0 && fromTile.walls.north) return false;

        return true;
    }

    isWorldVisible(worldPos) {
        const { gx, gz } = this.game.worldToGrid(worldPos.x, worldPos.z);
        return this.isTileVisible(gx, gz);
    }

    isTileVisible(gx, gz) {
        const tile = this.game.levelGenerator.grid[gz]?.[gx];
        return Boolean(tile?.visible);
    }

    syncStaticVisibility() {
        const rendered = this.game.levelGenerator?.rendered || [];
        for (const object of rendered) {
            const tileRef = object.userData?.visibilityTile;
            if (!tileRef) continue;
            object.visible = this.isTileVisible(tileRef.gx, tileRef.gz);
        }
    }

    syncDynamicVisibility() {
        const entities = this.game.entitySystem;
        if (!entities) return;

        if (entities.patroller?.mesh) {
            entities.patroller.mesh.visible = this.isWorldVisible(entities.patroller.mesh.position);
        }

        if (entities.watcher?.mesh) {
            entities.watcher.mesh.visible = this.isWorldVisible(entities.watcher.mesh.position);
        }
    }
}
