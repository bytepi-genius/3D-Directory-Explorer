// ============================================
// static/bubble.js - Bubble Pack Visualization
// ============================================

class BubbleView {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error('❌ Container not found:', containerId);
            return;
        }
        
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.svg = null;
        this.currentData = null;
        this.currentRoot = null;
        this.zoomLevel = 0;
        this.path = [];
        
        // Color scheme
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
            'folder': '#667eea'
        };

        console.log('✅ BubbleView initialized');
        this.init();
    }

    init() {
        // Clear container
        this.container.innerHTML = '';
        
        // Create SVG
        this.svg = d3.select(`#${this.container.id}`)
            .append('svg')
            .attr('width', this.width)
            .attr('height', this.height)
            .style('background', '#f8f9fa')
            .style('border-radius', '12px')
            .style('cursor', 'pointer');

        // Main group
        this.mainGroup = this.svg.append('g')
            .attr('class', 'bubble-group');

        // Tooltip
        this.createTooltip();

        // Back button
        this.createBackButton();

        console.log('✅ SVG created');
    }

    createTooltip() {
        // Remove existing tooltip if any
        d3.select('.bubble-tooltip').remove();
        
        this.tooltip = d3.select('body')
            .append('div')
            .attr('class', 'bubble-tooltip')
            .style('position', 'absolute')
            .style('background', 'white')
            .style('padding', '12px 16px')
            .style('border-radius', '8px')
            .style('box-shadow', '0 4px 20px rgba(0,0,0,0.15)')
            .style('pointer-events', 'none')
            .style('display', 'none')
            .style('z-index', '1000')
            .style('font-family', 'Arial, sans-serif')
            .style('font-size', '13px')
            .style('max-width', '250px')
            .style('border', '1px solid #e9ecef');
    }

    createBackButton() {
        // Remove existing back button
        d3.select('.bubble-back-btn').remove();
        
        this.backButton = d3.select('body')
            .append('div')
            .attr('class', 'bubble-back-btn')
            .style('position', 'fixed')
            .style('bottom', '30px')
            .style('left', '50%')
            .style('transform', 'translateX(-50%)')
            .style('background', 'linear-gradient(135deg, #667eea, #764ba2)')
            .style('color', 'white')
            .style('padding', '12px 30px')
            .style('border-radius', '30px')
            .style('cursor', 'pointer')
            .style('font-family', 'Arial, sans-serif')
            .style('font-size', '14px')
            .style('font-weight', '600')
            .style('box-shadow', '0 4px 15px rgba(102, 126, 234, 0.4)')
            .style('display', 'none')
            .style('z-index', '999')
            .style('transition', 'all 0.3s ease')
            .style('border', 'none')
            .style('outline', 'none')
            .text('⬅ Back')
            .on('mouseenter', function() {
                d3.select(this).style('transform', 'translateX(-50%) scale(1.05)');
            })
            .on('mouseleave', function() {
                d3.select(this).style('transform', 'translateX(-50%) scale(1)');
            })
            .on('click', () => {
                this.zoomOut();
            });
    }

    update(data) {
        console.log('📊 Updating bubble view with data:', data);
        
        if (!data) {
            console.warn('⚠️ No data provided');
            return;
        }
        
        this.currentData = data;
        this.path = [data];
        this.zoomLevel = 0;
        this.renderBubbles(data);
        this.backButton.style('display', 'none');
        
        // Update title
        this.updateTitle(data.name || 'Root');
    }

    renderBubbles(rootData) {
        // Clear previous
        this.mainGroup.selectAll('*').remove();

        // Prepare data for bubble pack
        const root = this.buildHierarchy(rootData);
        
        if (!root) {
            console.warn('⚠️ Could not build hierarchy');
            return;
        }

        // Create pack layout
        const pack = d3.pack()
            .size([this.width - 20, this.height - 20])
            .padding(3);

        const rootNode = pack(root);
        this.currentRoot = rootNode;

        console.log('📊 Root node:', rootNode);
        console.log('📊 Total nodes:', rootNode.descendants().length);

        // Draw bubbles
        const nodes = this.mainGroup
            .selectAll('.bubble')
            .data(rootNode.descendants())
            .enter()
            .append('g')
            .attr('class', 'bubble')
            .attr('transform', d => `translate(${d.x},${d.y})`)
            .style('cursor', d => d.children ? 'pointer' : 'default');

        // Add glow effect on hover
        const self = this;
        
        nodes.on('mouseenter', function(event, d) {
            if (!d.children) {
                d3.select(this)
                    .select('circle')
                    .transition()
                    .duration(200)
                    .attr('r', d.r + 5)
                    .style('filter', 'url(#glow)');
            }
            
            // Show tooltip
            self.showTooltip(event, d);
        })
        .on('mouseleave', function() {
            d3.select(this)
                .select('circle')
                .transition()
                .duration(200)
                .attr('r', d => d.r)
                .style('filter', null);
            
            self.hideTooltip();
        })
        .on('click', (event, d) => {
            if (d.children && d.children.length > 0) {
                self.zoomIn(d);
            } else {
                // Show file details
                const info = `📄 File: ${d.data.name}
📏 Size: ${self.formatSize(d.data.size)}
🔖 Extension: ${d.data.extension || 'None'}
📂 Type: ${d.data.type}`;
                alert(info);
            }
        });

        // Draw circles
        nodes.append('circle')
            .attr('r', d => Math.max(d.r, 1))
            .style('fill', d => {
                if (d.children) {
                    return self.colors.folder;
                }
                const ext = d.data.extension ? d.data.extension.toLowerCase() : '';
                return self.colors[ext] || self.colors.default;
            })
            .style('stroke', '#fff')
            .style('stroke-width', 2)
            .style('transition', 'all 0.3s ease')
            .style('opacity', d => d.depth === 0 ? 0.9 : 0.8);

        // Add text labels for larger bubbles
        nodes.append('text')
            .text(d => {
                if (d.r < 15) return '';
                let label = d.data.name || '';
                if (label.length > 12) label = label.slice(0, 10) + '...';
                return label;
            })
            .attr('text-anchor', 'middle')
            .attr('dy', '0.3em')
            .style('font-size', d => Math.min(Math.max(d.r / 4, 8), 14))
            .style('font-family', 'Arial, sans-serif')
            .style('fill', 'white')
            .style('font-weight', '600')
            .style('text-shadow', '0 1px 3px rgba(0,0,0,0.3)')
            .style('pointer-events', 'none');

        // Add icons
        nodes.append('text')
            .text(d => {
                if (d.r < 20) return '';
                if (d.children) return '📁';
                const ext = d.data.extension ? d.data.extension.toLowerCase() : '';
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
            .attr('dy', '-1.5em')
            .style('font-size', d => Math.min(Math.max(d.r / 3, 12), 24))
            .style('pointer-events', 'none');

        // Add glow filter
        let defs = this.svg.select('defs');
        if (defs.empty()) {
            defs = this.svg.append('defs');
            defs.append('filter')
                .attr('id', 'glow')
                .append('feDropShadow')
                .attr('stdDeviation', 3)
                .attr('flood-opacity', 0.3);
        }

        // Add stats
        this.addStats(rootNode);
        
        console.log('✅ Bubbles rendered!');
    }

    buildHierarchy(node) {
        if (!node) return null;
        
        const children = [];
        
        if (node.children && node.children.length > 0) {
            node.children.forEach(child => {
                const childNode = this.buildHierarchy(child);
                if (childNode) {
                    children.push(childNode);
                }
            });
        }

        // If no children and it's a file, add it as leaf
        // If no children and it's a folder with has_children, keep it as potential expandable
        
        return {
            name: node.name || 'Unnamed',
            type: node.type || 'folder',
            size: node.size || 0,
            extension: node.extension || '',
            children: children.length > 0 ? children : undefined,
            data: node
        };
    }

    showTooltip(event, d) {
        const name = d.data.name || 'Root';
        const type = d.data.type || 'folder';
        const size = d.data.size || 0;
        const ext = d.data.extension || '';
        
        let html = `<strong>${name}</strong><br/>`;
        html += `📂 Type: ${type}<br/>`;
        if (type === 'file') {
            html += `📏 Size: ${this.formatSize(size)}<br/>`;
            html += `🔖 Extension: ${ext || 'None'}`;
        } else {
            html += `📁 ${d.children ? d.children.length : 0} items`;
        }
        
        this.tooltip
            .style('display', 'block')
            .html(html)
            .style('left', (event.pageX + 15) + 'px')
            .style('top', (event.pageY - 10) + 'px');
    }

    hideTooltip() {
        this.tooltip.style('display', 'none');
    }

    zoomIn(d) {
        this.path.push(d.data);
        this.zoomLevel++;
        
        // Animate zoom in
        this.mainGroup.transition()
            .duration(750)
            .attr('transform', `translate(${this.width/2 - d.x}, ${this.height/2 - d.y}) scale(${Math.min(1.5, 1 + this.zoomLevel * 0.3)})`);

        this.backButton.style('display', 'block');
        this.updateTitle(d.data.name);
    }

    zoomOut() {
        if (this.path.length <= 1) {
            this.backButton.style('display', 'none');
            return;
        }

        this.path.pop();
        this.zoomLevel = Math.max(0, this.zoomLevel - 1);

        // Animate zoom out
        this.mainGroup.transition()
            .duration(750)
            .attr('transform', 'translate(0,0) scale(1)');

        if (this.path.length <= 1) {
            this.backButton.style('display', 'none');
            this.updateTitle(this.currentData?.name || 'Root');
        } else {
            const prevData = this.path[this.path.length - 1];
            this.updateTitle(prevData.name || 'Root');
        }
    }

    updateTitle(name) {
        const titleEl = document.querySelector('.bubble-title');
        if (titleEl) {
            titleEl.textContent = `📂 ${name}`;
        }
    }

    addStats(root) {
        const totalItems = root.descendants().length - 1;
        const files = root.descendants().filter(d => !d.children).length;
        const folders = root.descendants().filter(d => d.children && d.depth > 0).length;

        const stats = this.mainGroup.append('g')
            .attr('class', 'bubble-stats')
            .attr('transform', `translate(10, ${this.height - 45})`);

        stats.append('rect')
            .attr('width', 280)
            .attr('height', 35)
            .style('fill', 'white')
            .style('fill-opacity', 0.9)
            .style('rx', 8);

        stats.append('text')
            .text(`📊 ${files} files  |  📁 ${folders} folders  |  📦 ${totalItems} items`)
            .attr('x', 15)
            .attr('y', 23)
            .style('font-size', '12px')
            .style('fill', '#555')
            .style('font-weight', '500');
    }

    formatSize(bytes) {
        if (!bytes) return '0 B';
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
    }

    resize() {
        this.width = this.container.clientWidth || 800;
        this.height = this.container.clientHeight || 600;
        this.svg.attr('width', this.width).attr('height', this.height);
        if (this.currentData) {
            this.renderBubbles(this.currentData);
        }
    }
}

// ============================================
// Initialize bubble view when DOM is ready
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('📄 DOM loaded, initializing bubble view...');
    
    const container = document.getElementById('bubble-container');
    if (container) {
        console.log('✅ Bubble container found');
        window.bubbleView = new BubbleView('bubble-container');
        
        window.addEventListener('resize', () => {
            if (window.bubbleView) {
                window.bubbleView.resize();
            }
        });
    } else {
        console.warn('⚠️ Bubble container not found');
    }
});