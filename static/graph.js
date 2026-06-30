// ============================================
// static/graph.js - Beautiful File Graph Visualization
// ============================================

class FileGraph {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.svg = null;
        this.simulation = null;
        this.nodes = [];
        this.links = [];
        this.nodeMap = new Map();
        this.rootNode = null;
        this.currentData = null;
        this.layout = 'force'; // 'force', 'left-right', 'top-down'
        
        // Color scheme by file extension
        this.colors = {
            'pdf': '#FF6B6B',
            'txt': '#4ECDC4',
            'doc': '#45B7D1',
            'docx': '#45B7D1',
            'xls': '#96CEB4',
            'xlsx': '#96CEB4',
            'ppt': '#FFEAA7',
            'pptx': '#FFEAA7',
            'jpg': '#DDA0DD',
            'jpeg': '#DDA0DD',
            'png': '#DDA0DD',
            'gif': '#DDA0DD',
            'svg': '#DDA0DD',
            'mp4': '#FF9FF3',
            'avi': '#FF9FF3',
            'mov': '#FF9FF3',
            'mp3': '#FF9FF3',
            'wav': '#FF9FF3',
            'zip': '#FECA57',
            'rar': '#FECA57',
            '7z': '#FECA57',
            'exe': '#FF6B6B',
            'msi': '#FF6B6B',
            'py': '#54A0FF',
            'js': '#F7DC6F',
            'html': '#F8C291',
            'css': '#82CCDD',
            'json': '#B8A9C9',
            'xml': '#B8A9C9',
            'default': '#A8A8A8',
            'folder': '#FFD93D'
        };

        this.init();
    }

    init() {
        // Create SVG
        this.svg = d3.select(`#${this.container.id}`)
            .append('svg')
            .attr('width', this.width)
            .attr('height', this.height)
            .style('background', '#f8f9fa')
            .style('border-radius', '12px');

        // Add zoom behavior
        const zoom = d3.zoom()
            .scaleExtent([0.1, 4])
            .on('zoom', (event) => {
                this.svg.selectAll('g.graph-group')
                    .attr('transform', event.transform);
            });

        this.svg.call(zoom);

        // Create main group
        this.mainGroup = this.svg.append('g')
            .attr('class', 'graph-group');

        // Create defs for markers
        this.defs = this.svg.append('defs');

        // Add glow filter
        this.defs.append('filter')
            .attr('id', 'glow')
            .append('feDropShadow')
            .attr('stdDeviation', 3)
            .attr('flood-opacity', 0.3);
    }

    setLayout(layout) {
        this.layout = layout;
        if (this.currentData) {
            this.update(this.currentData);
        }
    }

    update(data) {
        this.currentData = data;
        this.nodes = [];
        this.links = [];
        this.nodeMap = new Map();

        // Convert tree data to graph
        this.buildGraph(data);

        if (this.layout === 'force') {
            this.createForceLayout();
        } else if (this.layout === 'left-right' || this.layout === 'top-down') {
            this.createTreeLayout();
        }

        // Render
        this.render();
    }

    buildGraph(node, parentId = null, level = 0) {
        // Create unique ID for this node
        const nodeId = node.path || node.name || 'root';
        
        // Check if node already exists in map
        let existingNode = this.nodeMap.get(nodeId);
        if (existingNode) {
            return existingNode;
        }

        // Determine color
        let color = this.colors.default;
        if (node.type === 'folder') {
            color = this.colors.folder;
        } else if (node.extension) {
            const ext = node.extension.toLowerCase();
            color = this.colors[ext] || this.colors.default;
        }

        // Determine size based on file size or node importance
        let nodeSize = 20;
        if (node.type === 'folder') {
            nodeSize = 30;
        } else if (node.size) {
            if (node.size > 1024 * 1024) nodeSize = 35;
            else if (node.size > 1024 * 10) nodeSize = 25;
            else nodeSize = 15;
        }

        // Create node object
        const nodeObj = {
            id: nodeId,
            name: node.name || nodeId,
            type: node.type || 'file',
            size: node.size || 0,
            extension: node.extension || '',
            sizeBucket: node.sizeBucket || 'small',
            age: node.age || 'recent',
            level: level,
            color: color,
            nodeSize: nodeSize,
            path: node.path || nodeId,
            children: node.children || [],
            hasChildren: node.has_children || false
        };

        // Store in map
        this.nodeMap.set(nodeId, nodeObj);
        this.nodes.push(nodeObj);

        // Create link to parent
        if (parentId && this.nodeMap.has(parentId)) {
            this.links.push({
                source: parentId,
                target: nodeId
            });
        }

        // Process children recursively
        if (node.children && node.children.length > 0) {
            node.children.forEach(child => {
                this.buildGraph(child, nodeId, level + 1);
            });
        }

        return nodeObj;
    }

    createForceLayout() {
        // Create force simulation
        this.simulation = d3.forceSimulation(this.nodes)
            .force('link', d3.forceLink(this.links)
                .id(d => d.id)
                .distance(80)
                .strength(0.5))
            .force('charge', d3.forceManyBody()
                .strength(-200))
            .force('center', d3.forceCenter(
                this.width / 2,
                this.height / 2
            ))
            .force('collision', d3.forceCollide(30));
    }

    createTreeLayout() {
        // Stop any existing simulation
        if (this.simulation) {
            this.simulation.stop();
            this.simulation = null;
        }

        // Create hierarchy
        const root = this.nodeMap.get(this.currentData.path || this.currentData.name);
        if (!root) return;

        // Build tree structure
        const hierarchy = d3.hierarchy(root, d => {
            // Find children nodes
            const children = this.nodes.filter(n => {
                const link = this.links.find(l => l.target === n.id && l.source === d.id);
                return link !== undefined;
            });
            return children;
        });

        // Tree layout
        let treeLayout;
        if (this.layout === 'left-right') {
            treeLayout = d3.tree()
                .size([this.height - 100, this.width - 200])
                .separation((a, b) => 1.5);
        } else { // top-down
            treeLayout = d3.tree()
                .size([this.width - 100, this.height - 200])
                .separation((a, b) => 1.5);
        }

        const treeData = treeLayout(hierarchy);
        
        // Update node positions
        const nodeMap = new Map();
        treeData.descendants().forEach(d => {
            nodeMap.set(d.data.id, d);
        });

        this.nodes.forEach(node => {
            const treeNode = nodeMap.get(node.id);
            if (treeNode) {
                if (this.layout === 'left-right') {
                    node.x = treeNode.y + 100;
                    node.y = treeNode.x + 50;
                } else { // top-down
                    node.x = treeNode.x + 50;
                    node.y = treeNode.y + 50;
                }
            }
        });
    }

    render() {
        // Clear previous render
        this.mainGroup.selectAll('*').remove();

        // Save reference to this for use in event handlers
        const self = this;

        // Create links
        const link = this.mainGroup
            .selectAll('.link')
            .data(this.links)
            .enter()
            .append('line')
            .attr('class', 'link')
            .style('stroke', '#d1d8e0')
            .style('stroke-width', 2)
            .style('stroke-opacity', 0.6);

        // Create nodes
        const node = this.mainGroup
            .selectAll('.node')
            .data(this.nodes)
            .enter()
            .append('g')
            .attr('class', 'node')
            .call(d3.drag()
                .on('start', function(event, d) {
                    if (!event.active && self.simulation) self.simulation.alphaTarget(0.3).restart();
                    d.fx = d.x;
                    d.fy = d.y;
                })
                .on('drag', function(event, d) {
                    d.fx = event.x;
                    d.fy = event.y;
                })
                .on('end', function(event, d) {
                    if (!event.active && self.simulation) self.simulation.alphaTarget(0);
                    d.fx = null;
                    d.fy = null;
                })
            );

        // Add glow effect on hover
        node.on('mouseenter', function() {
            d3.select(this)
                .select('circle')
                .transition()
                .duration(200)
                .attr('r', d => d.nodeSize + 8)
                .style('filter', 'url(#glow)');
        })
        .on('mouseleave', function() {
            d3.select(this)
                .select('circle')
                .transition()
                .duration(200)
                .attr('r', d => d.nodeSize)
                .style('filter', null);
        })
        .on('click', function(event, d) {
            self.showNodeInfo(d);
        });

        // Draw circles
        node.append('circle')
            .attr('r', d => d.nodeSize)
            .style('fill', d => d.color)
            .style('stroke', '#fff')
            .style('stroke-width', 3)
            .style('cursor', 'pointer')
            .style('transition', 'all 0.3s ease');

        // Add file/folder icon
        node.append('text')
            .text(d => {
                if (d.type === 'folder') return '📁';
                const ext = d.extension.toLowerCase();
                const icons = {
                    'pdf': '📄',
                    'doc': '📝',
                    'docx': '📝',
                    'xls': '📊',
                    'xlsx': '📊',
                    'ppt': '📽️',
                    'pptx': '📽️',
                    'jpg': '🖼️',
                    'jpeg': '🖼️',
                    'png': '🖼️',
                    'gif': '🖼️',
                    'mp4': '🎬',
                    'mp3': '🎵',
                    'wav': '🎵',
                    'zip': '📦',
                    'rar': '📦',
                    '7z': '📦',
                    'exe': '⚙️',
                    'py': '🐍',
                    'js': '🟨',
                    'html': '🌐',
                    'css': '🎨',
                    'json': '📋'
                };
                return icons[ext] || '📄';
            })
            .attr('text-anchor', 'middle')
            .attr('dy', 5)
            .style('font-size', '16px')
            .style('pointer-events', 'none');

        // Add labels
        node.append('text')
            .text(d => {
                let label = d.name;
                if (label.length > 15) label = label.slice(0, 12) + '...';
                return label;
            })
            .attr('text-anchor', 'middle')
            .attr('dy', d => -(d.nodeSize + 18))
            .style('font-size', '11px')
            .style('font-family', 'Arial, sans-serif')
            .style('fill', '#2d3436')
            .style('font-weight', '500')
            .style('text-shadow', '0 1px 2px rgba(255,255,255,0.8)')
            .style('pointer-events', 'none');

        // Add tooltip on hover
        node.append('title')
            .text(d => {
                return `Name: ${d.name}\nType: ${d.type}\nSize: ${self.formatSize(d.size)}\nExtension: ${d.extension || 'None'}`;
            });

        // Update simulation if force layout
        if (this.layout === 'force' && this.simulation) {
            this.simulation.on('tick', () => {
                link
                    .attr('x1', d => d.source.x)
                    .attr('y1', d => d.source.y)
                    .attr('x2', d => d.target.x)
                    .attr('y2', d => d.target.y);

                node.attr('transform', d => `translate(${d.x},${d.y})`);
            });
        } else {
            // Tree layout - static positions
            link
                .attr('x1', d => {
                    const source = this.nodeMap.get(d.source.id || d.source);
                    return source ? source.x : 0;
                })
                .attr('y1', d => {
                    const source = this.nodeMap.get(d.source.id || d.source);
                    return source ? source.y : 0;
                })
                .attr('x2', d => {
                    const target = this.nodeMap.get(d.target.id || d.target);
                    return target ? target.x : 0;
                })
                .attr('y2', d => {
                    const target = this.nodeMap.get(d.target.id || d.target);
                    return target ? target.y : 0;
                });

            node.attr('transform', d => `translate(${d.x},${d.y})`);
        }

        // Add legend
        this.addLegend();
    }

    addLegend() {
        const legend = this.mainGroup.append('g')
            .attr('class', 'legend')
            .attr('transform', 'translate(10, 10)');

        // Legend background
        legend.append('rect')
            .attr('width', 180)
            .attr('height', 130)
            .style('fill', 'white')
            .style('fill-opacity', 0.9)
            .style('stroke', '#ddd')
            .style('stroke-width', 1)
            .style('rx', 8);

        // Title
        legend.append('text')
            .text('📊 Legend')
            .attr('x', 15)
            .attr('y', 25)
            .style('font-size', '13px')
            .style('font-weight', 'bold')
            .style('fill', '#2d3436');

        // Legend items
        const items = [
            { color: this.colors.folder, label: 'Folder' },
            { color: '#FF6B6B', label: 'Documents' },
            { color: '#4ECDC4', label: 'Text Files' },
            { color: '#DDA0DD', label: 'Media Files' },
            { color: '#54A0FF', label: 'Code Files' },
            { color: '#FECA57', label: 'Archives' }
        ];

        items.forEach((item, i) => {
            const y = 45 + i * 16;
            
            legend.append('circle')
                .attr('cx', 20)
                .attr('cy', y)
                .attr('r', 5)
                .style('fill', item.color);

            legend.append('text')
                .text(item.label)
                .attr('x', 35)
                .attr('y', y + 4)
                .style('font-size', '11px')
                .style('fill', '#555');
        });
    }

    showNodeInfo(d) {
        const info = `📁 File/Folder: ${d.name}
📂 Type: ${d.type}
📏 Size: ${this.formatSize(d.size)}
🔖 Extension: ${d.extension || 'None'}
🏷️ Size Bucket: ${d.sizeBucket}
📅 Age: ${d.age}
📍 Path: ${d.path}`;
        
        alert(info);
    }

    formatSize(bytes) {
        if (!bytes) return '0 B';
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
    }

    resize() {
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.svg.attr('width', this.width).attr('height', this.height);
        if (this.simulation) {
            this.simulation.force('center', d3.forceCenter(this.width / 2, this.height / 2));
            this.simulation.restart();
        }
    }

    filterByType(type) {
        const filtered = this.nodes.filter(d => d.type === type);
        return filtered;
    }

    filterByExtension(ext) {
        const filtered = this.nodes.filter(d => d.extension === ext);
        return filtered;
    }
}

// ============================================
// Initialize graph when DOM is ready
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('graph-container');
    if (container) {
        window.graph = new FileGraph('graph-container');
        
        window.addEventListener('resize', () => {
            if (window.graph) {
                window.graph.resize();
            }
        });
    }
});