// ============================================
// 3dgraph.js - 3D Rotating Graph with Click Navigation
// ============================================

class ThreeDGraph {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.currentData = null;
        this.rootData = null;
        this.currentPath = [];
        this.folderHistory = [];
        this.nodes = [];
        this.links = [];
        this.nodeMap = new Map();
        this.folderColors = {};
        this.colorIndex = 0;
        
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.raycaster = null;
        this.mouse = null;
        
        this.colorPalette = [
            0x667eea, 0x764ba2, 0xf093fb, 0x4facfe,
            0x43e97b, 0x38f9d7, 0xfa709a, 0xfee140,
            0xff6b6b, 0x4ecdc4, 0x45b7d1, 0x96ceb4,
            0xffeaa7, 0xdda0dd, 0xff9ff3, 0xfeca57
        ];
        
        this.init();
        this.createBreadcrumb();
    }
    
    init() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a1a);
        
        // Camera
        this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
        this.camera.position.set(15, 10, 20);
        this.camera.lookAt(0, 0, 0);
        
        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);
        
        // Raycaster
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        
        // Lights
        this.addLights();
        
        // Controls
        this.addControls();
        
        // Stars
        this.addStars();
        
        // Click handler
        this.addClickHandler();
        
        // Resize
        window.addEventListener('resize', () => this.resize());
        
        // Animate
        this.animate();
    }
    
    addLights() {
        const ambient = new THREE.AmbientLight(0x404060);
        this.scene.add(ambient);
        
        const main = new THREE.DirectionalLight(0xffffff, 1);
        main.position.set(10, 20, 10);
        this.scene.add(main);
        
        const fill = new THREE.DirectionalLight(0x8888ff, 0.5);
        fill.position.set(-10, 0, -10);
        this.scene.add(fill);
        
        const back = new THREE.DirectionalLight(0xff8888, 0.3);
        back.position.set(0, -10, -10);
        this.scene.add(back);
    }
    
    addControls() {
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 1.5;
        this.controls.maxDistance = 50;
        this.controls.minDistance = 5;
        this.controls.target.set(0, 0, 0);
    }
    
    addStars() {
        const geometry = new THREE.BufferGeometry();
        const count = 2000;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count * 3; i++) {
            positions[i] = (Math.random() - 0.5) * 200;
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.2,
            transparent: true,
            opacity: 0.8
        });
        const stars = new THREE.Points(geometry, material);
        this.scene.add(stars);
    }
    
    addClickHandler() {
        // Single click - show info
        this.renderer.domElement.addEventListener('click', (e) => this.onClick(e));
        
        // Double click - ENTER FOLDER
        this.renderer.domElement.addEventListener('dblclick', (e) => {
            const rect = this.renderer.domElement.getBoundingClientRect();
            this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            
            this.raycaster.setFromCamera(this.mouse, this.camera);
            
            const meshes = [];
            this.scene.children.forEach(child => {
                if (child.type === 'Mesh' && child.userData && child.userData.node) {
                    meshes.push(child);
                }
            });
            
            const intersects = this.raycaster.intersectObjects(meshes);
            if (intersects.length > 0) {
                const node = intersects[0].object.userData.node;
                if (node && node.type === 'folder' && node.data && node.data.children && node.data.children.length > 0) {
                    this.enterFolder(node);
                }
            }
        });
    }
    
    createBreadcrumb() {
        const existing = document.querySelector('.three-breadcrumb');
        if (existing) existing.remove();
        
        const container = this.container.parentElement;
        this.breadcrumb = document.createElement('div');
        this.breadcrumb.className = 'three-breadcrumb';
        this.breadcrumb.innerHTML = `
            <span class="breadcrumb-label">📍</span>
            <span class="breadcrumb-path">/</span>
            <button class="breadcrumb-back" title="Back">⬅</button>
            <button class="breadcrumb-home" title="Home">🏠</button>
        `;
        container.insertBefore(this.breadcrumb, this.container);
        
        this.breadcrumb.querySelector('.breadcrumb-home').addEventListener('click', () => this.goToRoot());
        this.breadcrumb.querySelector('.breadcrumb-back').addEventListener('click', () => this.goBack());
    }
    
    updateBreadcrumb() {
        const pathEl = this.breadcrumb.querySelector('.breadcrumb-path');
        if (this.currentPath.length === 0) {
            pathEl.textContent = '/';
        } else {
            pathEl.textContent = '/' + this.currentPath.map(n => n.name).join('/');
        }
    }
    
    updateSpinButton() {
        const btn = document.getElementById('spinToggle');
        if (btn) {
            btn.textContent = this.controls.autoRotate ? '⏸️ Pause Spin' : '▶️ Resume Spin';
        }
    }
    
    onClick(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        
        const meshes = [];
        this.scene.children.forEach(child => {
            if (child.type === 'Mesh' && child.userData && child.userData.node) {
                meshes.push(child);
            }
        });
        
        const intersects = this.raycaster.intersectObjects(meshes);
        if (intersects.length > 0) {
            const node = intersects[0].object.userData.node;
            if (node) this.onNodeClick(node);
        }
    }
    
    onNodeClick(node) {
        // Highlight
        if (node.mesh) {
            node.mesh.scale.set(1.8, 1.8, 1.8);
            setTimeout(() => {
                node.mesh.scale.set(1, 1, 1);
            }, 300);
        }
        
        if (node.type === 'file') {
            this.showFileInfo(node);
        }
        // Note: Folder entry is now on double-click only
    }
    
    enterFolder(node) {
        console.log('📁 Entering folder:', node.name);
        
        this.folderHistory.push({
            data: this.currentData,
            path: [...this.currentPath]
        });
        
        this.currentPath.push(node);
        this.currentData = node.data;
        this.colorIndex = 0;
        this.folderColors = {};
        
        this.clearScene();
        this.buildGraph(this.currentData);
        this.createVisualization();
        this.updateBreadcrumb();
        this.updateStats();
        
        // Notify stats update
        this.notifyStatsUpdate();
    }
    
    notifyStatsUpdate() {
        if (window.updateStatsFromGraph && this.currentData) {
            window.updateStatsFromGraph(this.currentData);
        }
    }
    
    goBack() {
        if (this.folderHistory.length === 0) return;
        const prev = this.folderHistory.pop();
        this.currentData = prev.data;
        this.currentPath = prev.path;
        this.colorIndex = 0;
        this.folderColors = {};
        
        this.clearScene();
        this.buildGraph(this.currentData);
        this.createVisualization();
        this.updateBreadcrumb();
        this.updateStats();
        
        this.notifyStatsUpdate();
    }
    
    goToRoot() {
        if (!this.rootData) return;
        this.folderHistory = [];
        this.currentPath = [];
        this.currentData = this.rootData;
        this.colorIndex = 0;
        this.folderColors = {};
        
        this.clearScene();
        this.buildGraph(this.currentData);
        this.createVisualization();
        this.updateBreadcrumb();
        this.updateStats();
        
        this.notifyStatsUpdate();
    }
    
    showFileInfo(node) {
        alert(`📄 File: ${node.name}\n📏 Size: ${this.formatSize(node.size)}\n🔖 Extension: ${node.extension || 'None'}`);
    }
    
    update(data) {
        this.rootData = data;
        this.currentData = data;
        this.currentPath = [];
        this.folderHistory = [];
        this.colorIndex = 0;
        this.folderColors = {};
        
        this.clearScene();
        this.buildGraph(data);
        this.createVisualization();
        this.updateBreadcrumb();
        this.updateStats();
        
        this.notifyStatsUpdate();
    }
    
    buildGraph(node, parentId = null, level = 0) {
        if (!node) return;
        const nodeId = node.path || node.name || 'root_' + Math.random();
        if (this.nodeMap.has(nodeId)) return;
        
        const color = this.getColor(node, level);
        
        const nodeObj = {
            id: nodeId,
            name: node.name || nodeId,
            type: node.type || 'file',
            size: node.size || 0,
            extension: node.extension || '',
            level: level,
            color: color,
            data: node
        };
        
        this.nodeMap.set(nodeId, nodeObj);
        this.nodes.push(nodeObj);
        
        if (parentId && this.nodeMap.has(parentId)) {
            this.links.push({ source: parentId, target: nodeId });
        }
        
        if (node.children && node.children.length > 0) {
            node.children.forEach(child => {
                this.buildGraph(child, nodeId, level + 1);
            });
        }
    }
    
    getColor(node, level) {
        if (node.type === 'folder') {
            const key = `${node.path || node.name}_${level}`;
            if (!this.folderColors[key]) {
                this.folderColors[key] = this.colorPalette[this.colorIndex % this.colorPalette.length];
                this.colorIndex++;
            }
            return this.folderColors[key];
        } else {
            const ext = node.extension ? node.extension.toLowerCase() : '';
            const colors = {
                'pdf': 0xff6b6b, 'txt': 0x4ecdc4, 'doc': 0x45b7d1, 'docx': 0x45b7d1,
                'xls': 0x96ceb4, 'xlsx': 0x96ceb4, 'ppt': 0xffeaa7, 'pptx': 0xffeaa7,
                'jpg': 0xdda0dd, 'jpeg': 0xdda0dd, 'png': 0xdda0dd, 'gif': 0xdda0dd,
                'py': 0x54a0ff, 'js': 0xf7dc6f, 'html': 0xf8c291, 'css': 0x82ccdd,
                'json': 0xb8a9c9, 'exe': 0xff6b6b, 'zip': 0xfeca57
            };
            return colors[ext] || 0x888888;
        }
    }
    
    createVisualization() {
        if (this.nodes.length === 0) {
            this.showEmptyMessage();
            return;
        }
        
        this.calculatePositions();
        
        this.nodes.forEach((node) => {
            const pos = node.position;
            const isFolder = node.type === 'folder';
            const size = isFolder ? 0.6 : 0.35;
            const color = node.color;
            
            const geometry = new THREE.SphereGeometry(size, 20, 20);
            const material = new THREE.MeshPhongMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: isFolder ? 0.3 : 0.1,
                shininess: isFolder ? 150 : 80,
                transparent: true,
                opacity: 0.95
            });
            const sphere = new THREE.Mesh(geometry, material);
            sphere.position.set(pos.x, pos.y, pos.z);
            sphere.userData = { node: node };
            
            // Glow for folders
            if (isFolder) {
                const glowGeom = new THREE.SphereGeometry(size * 1.4, 16, 16);
                const glowMat = new THREE.MeshBasicMaterial({
                    color: color,
                    transparent: true,
                    opacity: 0.15
                });
                const glow = new THREE.Mesh(glowGeom, glowMat);
                sphere.add(glow);
            }
            
            // Label
            const label = this.createLabel(node, isFolder);
            label.position.set(0, size + 0.4, 0);
            sphere.add(label);
            
            // Ring for folders
            if (isFolder) {
                const ringGeom = new THREE.RingGeometry(size * 0.7, size * 0.9, 32);
                const ringMat = new THREE.MeshBasicMaterial({
                    color: color,
                    transparent: true,
                    opacity: 0.3,
                    side: THREE.DoubleSide
                });
                const ring = new THREE.Mesh(ringGeom, ringMat);
                ring.rotation.x = Math.PI / 2;
                ring.position.y = -size * 0.5;
                sphere.add(ring);
            }
            
            this.scene.add(sphere);
            node.mesh = sphere;
        });
        
        // Links
        this.links.forEach(link => {
            const source = this.nodeMap.get(link.source);
            const target = this.nodeMap.get(link.target);
            if (source && target && source.position && target.position) {
                const points = [
                    new THREE.Vector3(source.position.x, source.position.y, source.position.z),
                    new THREE.Vector3(target.position.x, target.position.y, target.position.z)
                ];
                const geometry = new THREE.BufferGeometry().setFromPoints(points);
                const material = new THREE.LineBasicMaterial({
                    color: 0x444488,
                    transparent: true,
                    opacity: 0.4
                });
                const line = new THREE.Line(geometry, material);
                this.scene.add(line);
            }
        });
        
        setTimeout(() => this.centerCamera(), 100);
    }
    
    calculatePositions() {
        const count = this.nodes.length;
        const radius = Math.max(5, count * 0.15);
        
        this.nodes.forEach((node, index) => {
            const phi = Math.acos(1 - 2 * (index + 0.5) / count);
            const theta = Math.PI * (1 + Math.sqrt(5)) * index;
            const r = radius * (0.7 + Math.random() * 0.3);
            
            node.position = {
                x: r * Math.sin(phi) * Math.cos(theta),
                y: r * Math.sin(phi) * Math.sin(theta) * 0.8,
                z: r * Math.cos(phi)
            };
        });
        
        // Force layout
        for (let iter = 0; iter < 30; iter++) {
            for (let i = 0; i < this.nodes.length; i++) {
                for (let j = i + 1; j < this.nodes.length; j++) {
                    const a = this.nodes[i];
                    const b = this.nodes[j];
                    const dx = a.position.x - b.position.x;
                    const dy = a.position.y - b.position.y;
                    const dz = a.position.z - b.position.z;
                    const dist = Math.sqrt(dx*dx + dy*dy + dz*dz) + 0.1;
                    const force = 0.005 / (dist * dist);
                    a.position.x += (dx / dist) * force;
                    a.position.y += (dy / dist) * force;
                    a.position.z += (dz / dist) * force;
                    b.position.x -= (dx / dist) * force;
                    b.position.y -= (dy / dist) * force;
                    b.position.z -= (dz / dist) * force;
                }
            }
            this.nodes.forEach(node => {
                node.position.x *= 0.9995;
                node.position.y *= 0.9995;
                node.position.z *= 0.9995;
            });
        }
    }
    
    createLabel(node, isFolder) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 256;
        canvas.height = 64;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        let label = node.name;
        if (label.length > 12) label = label.slice(0, 10) + '...';
        
        ctx.font = 'Bold 22px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#ffffff';
        ctx.fillText((isFolder ? '📁 ' : '📄 ') + label, canvas.width/2, canvas.height/2);
        
        if (isFolder) {
            ctx.shadowColor = `#${node.color.toString(16).padStart(6, '0')}`;
            ctx.shadowBlur = 20;
            ctx.strokeStyle = `#${node.color.toString(16).padStart(6, '0')}`;
            ctx.lineWidth = 2;
            ctx.strokeRect(20, 10, canvas.width - 40, canvas.height - 20);
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false
        });
        const sprite = new THREE.Sprite(material);
        sprite.scale.set(3, 0.8, 1);
        return sprite;
    }
    
    clearScene() {
        const toRemove = [];
        this.scene.children.forEach(child => {
            if (child.type === 'Mesh' || child.type === 'Line' || child.type === 'Group' || child.type === 'Sprite') {
                toRemove.push(child);
            }
        });
        toRemove.forEach(child => {
            this.scene.remove(child);
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
        this.nodes = [];
        this.links = [];
        this.nodeMap = new Map();
    }
    
    centerCamera() {
        if (this.nodes.length === 0) return;
        let cx = 0, cy = 0, cz = 0;
        this.nodes.forEach(node => {
            cx += node.position.x;
            cy += node.position.y;
            cz += node.position.z;
        });
        cx /= this.nodes.length;
        cy /= this.nodes.length;
        cz /= this.nodes.length;
        
        this.controls.target.set(cx, cy, cz);
        let maxDist = 0;
        this.nodes.forEach(node => {
            const dx = node.position.x - cx;
            const dy = node.position.y - cy;
            const dz = node.position.z - cz;
            const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);
            if (dist > maxDist) maxDist = dist;
        });
        const distance = Math.max(15, maxDist * 1.8);
        this.camera.position.set(cx + distance, cy + distance * 0.6, cz + distance);
        this.controls.update();
    }
    
    showEmptyMessage() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 512;
        canvas.height = 128;
        ctx.fillStyle = 'rgba(0,0,0,0)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = 'Bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#666';
        ctx.fillText('📂 No items found', canvas.width/2, canvas.height/2);
        
        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false
        });
        const sprite = new THREE.Sprite(material);
        sprite.scale.set(6, 1.5, 1);
        this.scene.add(sprite);
    }
    
    updateStats() {
        let files = 0, folders = 0, size = 0;
        this.nodes.forEach(node => {
            if (node.type === 'folder') folders++;
            else { files++; size += node.size || 0; }
        });
        
        const statsEl = document.getElementById('stats');
        if (statsEl) {
            statsEl.innerHTML = `
                <span>📊 ${files} Files</span>
                <span>📁 ${folders} Folders</span>
                <span>📏 ${this.formatSize(size)}</span>
                <span>📍 ${this.currentPath.length > 0 ? this.currentPath[this.currentPath.length-1].name : 'Root'}</span>
            `;
            statsEl.classList.remove('hidden');
        }
    }
    
    formatSize(bytes) {
        if (!bytes) return '0 B';
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
    
    resize() {
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.width, this.height);
    }
}

// ============================================
// Initialize
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('three-container');
    if (container) {
        window.threeGraph = new ThreeDGraph('three-container');
    }
});