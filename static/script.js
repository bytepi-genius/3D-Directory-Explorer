// ============================================
// script.js - Complete with Interactive Stats
// ============================================

const API_URL = "/api/scan";

const pathInput = document.getElementById("pathInput");
const scanBtn = document.getElementById("scanBtn");
const errorBox = document.getElementById("errorBox");
const progressBox = document.getElementById("progressBox");
const progressText = document.getElementById("progressText");
const progressFill = document.getElementById("progressFill");
const statsEl = document.getElementById("stats");

let currentData = null;
let allItems = [];
let filteredItems = [];
let chartInstances = {};
let currentFilters = {
    search: '',
    type: 'all',
    size: 'all',
    age: 'all'
};

// ============================================
// TAB NAVIGATION
// ============================================
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        
        const tab = this.dataset.tab;
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.getElementById(`tab-${tab}`).classList.add('active');
        
        if (tab === 'stats' && currentData) {
            setTimeout(() => {
                collectAllItems(currentData);
                updateCharts(currentData);
                updateSummary(currentData);
                applyFilters();
            }, 100);
        }
    });
});

// ============================================
// SCAN
// ============================================
scanBtn.addEventListener("click", startScan);
pathInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") startScan();
});

async function startScan() {
    const path = pathInput.value.trim();
    if (!path) {
        showError("Please enter a folder path.");
        return;
    }

    clearError();
    showProgress("Scanning...", 0);

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                path: path, 
                detect_duplicates: false 
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || "Scan failed");
        }

        const data = await response.json();
        currentData = data;
        hideProgress();

        if (window.threeGraph) {
            window.threeGraph.update(data);
            statsEl.classList.remove("hidden");
        }

        collectAllItems(data);
        updateCharts(data);
        updateSummary(data);
        applyFilters();

    } catch (error) {
        hideProgress();
        showError(error.message);
    }
}

function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
}

function clearError() {
    errorBox.classList.add("hidden");
    errorBox.textContent = "";
}

function showProgress(text, percent) {
    progressBox.classList.remove("hidden");
    progressText.textContent = text;
    progressFill.style.width = percent + "%";
}

function hideProgress() {
    progressBox.classList.add("hidden");
    progressFill.style.width = "0%";
}

// ============================================
// COLLECT ALL ITEMS (Flatten tree)
// ============================================
function collectAllItems(node, path = '') {
    allItems = [];
    
    function walk(n, currentPath) {
        const itemPath = currentPath ? currentPath + '/' + n.name : n.name;
        
        allItems.push({
            name: n.name,
            type: n.type,
            size: n.size || 0,
            extension: n.extension || '',
            path: itemPath,
            fullPath: n.path || itemPath,
            classification: n.classification || {},
            children: n.children || [],
            hasChildren: n.has_children || false,
            data: n
        });
        
        if (n.children) {
            n.children.forEach(child => walk(child, itemPath));
        }
    }
    
    walk(node, '');
    return allItems;
}

// ============================================
// FILTERS
// ============================================
function applyFilters() {
    const search = document.getElementById('fileSearchInput').value.toLowerCase();
    const type = document.getElementById('typeFilter').value;
    const size = document.getElementById('sizeFilter').value;
    const age = document.getElementById('ageFilter').value;
    
    currentFilters = { search, type, size, age };
    
    filteredItems = allItems.filter(item => {
        // Search filter
        if (search && !item.name.toLowerCase().includes(search)) {
            return false;
        }
        
        // Type filter
        if (type !== 'all') {
            if (type === 'folder' && item.type !== 'folder') return false;
            if (type === 'file' && item.type !== 'file') return false;
            if (type !== 'folder' && type !== 'file') {
                const fileType = item.classification?.file_type || 'other';
                if (fileType !== type) return false;
            }
        }
        
        // Size filter
        if (size !== 'all') {
            const sizeBucket = item.classification?.size_bucket || 'small';
            if (sizeBucket !== size) return false;
        }
        
        // Age filter
        if (age !== 'all') {
            const ageBucket = item.classification?.age || 'recent';
            if (ageBucket !== age) return false;
        }
        
        return true;
    });
    
    updateResultsTable();
    updateFilteredCount();
}

// ============================================
// UPDATE FILTERED COUNT
// ============================================
function updateFilteredCount() {
    const countEl = document.getElementById('filteredCount');
    if (countEl) {
        countEl.textContent = `📊 Showing ${filteredItems.length} of ${allItems.length} items`;
    }
}

// ============================================
// UPDATE RESULTS TABLE
// ============================================
function updateResultsTable() {
    const tbody = document.getElementById('resultsBody');
    const countEl = document.getElementById('resultCount');
    
    if (countEl) {
        countEl.textContent = `(${filteredItems.length} items)`;
    }
    
    if (filteredItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="no-results">No items found matching filters</td></tr>';
        return;
    }
    
    tbody.innerHTML = filteredItems.map(item => {
        const isFolder = item.type === 'folder';
        const sizeStr = isFolder ? '-' : formatSize(item.size);
        const typeClass = isFolder ? 'folder' : (item.classification?.file_type || 'other');
        const rowClass = isFolder ? 'folder-row' : 'file-row';
        
        return `
            <tr class="${rowClass}" data-path="${item.fullPath}" onclick="showItemDetail('${item.fullPath}')">
                <td>${item.name}</td>
                <td><span class="file-type-badge ${typeClass}">${isFolder ? '📁 Folder' : typeClass}</span></td>
                <td>${sizeStr}</td>
                <td>${item.extension || '-'}</td>
                <td title="${item.fullPath}">${item.fullPath.length > 30 ? '...' + item.fullPath.slice(-27) : item.fullPath}</td>
            </tr>
        `;
    }).join('');
}

// ============================================
// SHOW ITEM DETAIL
// ============================================
function showItemDetail(path) {
    const item = allItems.find(i => i.fullPath === path);
    if (!item) return;
    
    const modal = document.getElementById('detailModal');
    const title = document.getElementById('modalTitle');
    const body = document.getElementById('modalBody');
    
    title.textContent = item.type === 'folder' ? '📁 ' + item.name : '📄 ' + item.name;
    
    let html = `
        <div class="detail-row">
            <span class="detail-label">Name:</span>
            <span class="detail-value">${item.name}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Type:</span>
            <span class="detail-value">${item.type}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Size:</span>
            <span class="detail-value">${item.type === 'folder' ? '-' : formatSize(item.size)}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Extension:</span>
            <span class="detail-value">${item.extension || 'None'}</span>
        </div>
        <div class="detail-row">
            <span class="detail-label">Path:</span>
            <span class="detail-value" style="font-size:12px;">${item.fullPath}</span>
        </div>
    `;
    
    if (item.classification) {
        html += `
            <div class="detail-row">
                <span class="detail-label">File Type:</span>
                <span class="detail-value">${item.classification.file_type || 'other'}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Size Bucket:</span>
                <span class="detail-value">${item.classification.size_bucket || 'small'}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Age:</span>
                <span class="detail-value">${item.classification.age || 'recent'}</span>
            </div>
        `;
    }
    
    if (item.type === 'folder' && item.children && item.children.length > 0) {
        html += `
            <div class="detail-row">
                <span class="detail-label">Contents:</span>
                <span class="detail-value">${item.children.length} items</span>
            </div>
            <div class="detail-list">
                ${item.children.map(child => `
                    <div class="detail-list-item" onclick="showItemDetail('${child.path || child.name}')">
                        ${child.type === 'folder' ? '📁' : '📄'} ${child.name}
                        ${child.type === 'file' ? ' (' + formatSize(child.size) + ')' : ''}
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    body.innerHTML = html;
    modal.style.display = 'block';
}

// ============================================
// MODAL CLOSE
// ============================================
document.querySelector('.modal-close').addEventListener('click', () => {
    document.getElementById('detailModal').style.display = 'none';
});

window.addEventListener('click', (e) => {
    const modal = document.getElementById('detailModal');
    if (e.target === modal) {
        modal.style.display = 'none';
    }
});

// ============================================
// SUMMARY CARDS - Click to Filter
// ============================================
document.querySelectorAll('.summary-card.clickable').forEach(card => {
    card.addEventListener('click', function() {
        const type = this.dataset.type;
        
        // Remove active from all cards
        document.querySelectorAll('.summary-card.clickable').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
        
        if (type === 'all') {
            document.getElementById('typeFilter').value = 'all';
        } else if (type === 'folder') {
            document.getElementById('typeFilter').value = 'folder';
        } else if (type === 'size') {
            // Show size distribution
            document.getElementById('sizeFilter').value = 'all';
        } else if (type === 'location') {
            // Go to current location in 3D
            if (window.threeGraph) {
                window.threeGraph.goToRoot();
            }
            return;
        }
        
        applyFilters();
    });
});

// ============================================
// FILTER EVENT LISTENERS
// ============================================
document.getElementById('fileSearchInput').addEventListener('input', applyFilters);
document.getElementById('typeFilter').addEventListener('change', applyFilters);
document.getElementById('sizeFilter').addEventListener('change', applyFilters);
document.getElementById('ageFilter').addEventListener('change', applyFilters);

document.getElementById('clearFilters').addEventListener('click', () => {
    document.getElementById('fileSearchInput').value = '';
    document.getElementById('typeFilter').value = 'all';
    document.getElementById('sizeFilter').value = 'all';
    document.getElementById('ageFilter').value = 'all';
    document.querySelectorAll('.summary-card.clickable').forEach(c => c.classList.remove('active'));
    applyFilters();
});

// ============================================
// UPDATE SUMMARY
// ============================================
function updateSummary(data) {
    const stats = collectStats(data);
    
    document.getElementById('totalFiles').textContent = stats.files;
    document.getElementById('totalFolders').textContent = stats.folders;
    document.getElementById('totalSize').textContent = formatSize(stats.size);
    document.getElementById('currentLocation').textContent = data.name || 'Root';
}

// ============================================
// COLLECT STATS
// ============================================
function collectStats(node) {
    const stats = {
        files: 0,
        folders: 0,
        size: 0,
        types: {},
        sizes: { small: 0, medium: 0, large: 0, huge: 0 },
        ages: { recent: 0, moderate: 0, old: 0 },
        extensions: {}
    };

    function walk(n) {
        if (n.type === 'folder') {
            stats.folders++;
            if (n.children) {
                n.children.forEach(walk);
            }
        } else {
            stats.files++;
            stats.size += n.size || 0;
            
            const type = (n.classification && n.classification.file_type) || 'other';
            stats.types[type] = (stats.types[type] || 0) + 1;
            
            const bucket = (n.classification && n.classification.size_bucket) || 'small';
            stats.sizes[bucket] = (stats.sizes[bucket] || 0) + 1;
            
            const age = (n.classification && n.classification.age) || 'recent';
            stats.ages[age] = (stats.ages[age] || 0) + 1;
            
            const ext = n.extension || 'unknown';
            stats.extensions[ext] = (stats.extensions[ext] || 0) + 1;
        }
    }

    walk(node);
    return stats;
}

// ============================================
// UPDATE CHARTS
// ============================================
function updateCharts(data) {
    const stats = collectStats(data);
    
    // Destroy existing charts
    Object.values(chartInstances).forEach(chart => {
        if (chart) chart.destroy();
    });
    chartInstances = {};

    // 1. File Types Bar Chart
    const typeCtx = document.getElementById('typeChart').getContext('2d');
    const typeLabels = Object.keys(stats.types);
    const typeData = Object.values(stats.types);
    const typeColors = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a', '#fee140', '#ff6b6b'];
    
    chartInstances.typeChart = new Chart(typeCtx, {
        type: 'bar',
        data: {
            labels: typeLabels,
            datasets: [{
                label: 'Files by Type',
                data: typeData,
                backgroundColor: typeColors.slice(0, typeLabels.length),
                borderColor: '#fff',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.parsed.y + ' files';
                        }
                    }
                }
            },
            onClick: function(e, elements) {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const label = typeLabels[index];
                    document.getElementById('typeFilter').value = label;
                    applyFilters();
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#888' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                x: {
                    ticks: { color: '#888' },
                    grid: { display: false }
                }
            }
        }
    });

    // 2. Size Distribution Bar Chart
    const sizeCtx = document.getElementById('sizeChart').getContext('2d');
    const sizeLabels = ['Small', 'Medium', 'Large', 'Huge'];
    const sizeData = [stats.sizes.small, stats.sizes.medium, stats.sizes.large, stats.sizes.huge];
    const sizeColors = ['#4ecdc4', '#ff9f43', '#ff6b6b', '#c0392b'];
    
    chartInstances.sizeChart = new Chart(sizeCtx, {
        type: 'bar',
        data: {
            labels: sizeLabels,
            datasets: [{
                label: 'Files by Size',
                data: sizeData,
                backgroundColor: sizeColors,
                borderColor: '#fff',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.parsed.y + ' files';
                        }
                    }
                }
            },
            onClick: function(e, elements) {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const label = sizeLabels[index].toLowerCase();
                    document.getElementById('sizeFilter').value = label;
                    applyFilters();
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#888' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                x: {
                    ticks: { color: '#888' },
                    grid: { display: false }
                }
            }
        }
    });

    // 3. Pie Chart - Files vs Folders
    const pieCtx = document.getElementById('pieChart').getContext('2d');
    chartInstances.pieChart = new Chart(pieCtx, {
        type: 'pie',
        data: {
            labels: ['Files', 'Folders'],
            datasets: [{
                data: [stats.files, stats.folders],
                backgroundColor: ['#667eea', '#764ba2'],
                borderColor: '#fff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#ccc', padding: 20 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.label + ': ' + context.parsed + ' items';
                        }
                    }
                }
            },
            onClick: function(e, elements) {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const label = index === 0 ? 'file' : 'folder';
                    document.getElementById('typeFilter').value = label;
                    applyFilters();
                }
            }
        }
    });

    // 4. Age Distribution Chart
    const ageCtx = document.getElementById('ageChart').getContext('2d');
    const ageLabels = ['Recent (< 7 days)', 'Moderate (7-30 days)', 'Old (> 30 days)'];
    const ageData = [stats.ages.recent, stats.ages.moderate, stats.ages.old];
    const ageColors = ['#43e97b', '#fee140', '#ff6b6b'];
    
    chartInstances.ageChart = new Chart(ageCtx, {
        type: 'doughnut',
        data: {
            labels: ageLabels,
            datasets: [{
                data: ageData,
                backgroundColor: ageColors,
                borderColor: '#fff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#ccc', padding: 20 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.label + ': ' + context.parsed + ' files';
                        }
                    }
                }
            },
            onClick: function(e, elements) {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const label = ageLabels[index].toLowerCase().includes('recent') ? 'recent' :
                                 ageLabels[index].toLowerCase().includes('moderate') ? 'moderate' : 'old';
                    document.getElementById('ageFilter').value = label;
                    applyFilters();
                }
            }
        }
    });
}

// ============================================
// FORMAT SIZE
// ============================================
function formatSize(bytes) {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

// ============================================
// EXPORT FUNCTIONS
// ============================================
function prepareExportData(data) {
    const rows = [];
    const headers = ['Name', 'Type', 'Size (bytes)', 'Size (human)', 'Extension', 'File Type', 'Size Bucket', 'Age', 'Path'];
    rows.push(headers);

    function walk(node, path = '') {
        const currentPath = path ? path + '/' + node.name : node.name;
        
        if (node.type === 'folder') {
            rows.push([
                node.name,
                'Folder',
                '',
                '',
                '',
                '',
                '',
                '',
                currentPath
            ]);
            if (node.children) {
                node.children.forEach(child => walk(child, currentPath));
            }
        } else {
            rows.push([
                node.name,
                'File',
                node.size || 0,
                formatSize(node.size),
                node.extension || '',
                (node.classification && node.classification.file_type) || 'other',
                (node.classification && node.classification.size_bucket) || 'small',
                (node.classification && node.classification.age) || 'recent',
                currentPath
            ]);
        }
    }

    walk(data);
    return rows;
}

function downloadExcel() {
    if (!currentData) {
        showToast('⚠️ Please scan a folder first!');
        return;
    }
    const rows = prepareExportData(currentData);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
        { wch: 30 }, { wch: 12 }, { wch: 15 }, { wch: 15 },
        { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 50 }
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Files');
    XLSX.writeFile(wb, `folder_export_${new Date().toISOString().slice(0,10)}.xlsx`);
    showToast('✅ Excel file downloaded!');
}

function downloadCSV() {
    if (!currentData) {
        showToast('⚠️ Please scan a folder first!');
        return;
    }
    const rows = prepareExportData(currentData);
    let csv = rows.map(row => row.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `folder_export_${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('✅ CSV file downloaded!');
}

document.getElementById('exportExcel').addEventListener('click', downloadExcel);
document.getElementById('exportCSV').addEventListener('click', downloadCSV);

// ============================================
// TOAST NOTIFICATION
// ============================================
function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0,0,0,0.8);
        color: white;
        padding: 15px 30px;
        border-radius: 10px;
        font-size: 16px;
        z-index: 9999;
        animation: fadeInUp 0.5s ease;
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'fadeOutDown 0.5s ease';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

// ============================================
// 3D GRAPH CONTROLS
// ============================================
document.getElementById("spinToggle")?.addEventListener("click", function() {
    if (window.threeGraph) {
        window.threeGraph.controls.autoRotate = !window.threeGraph.controls.autoRotate;
        this.textContent = window.threeGraph.controls.autoRotate ? "⏸️ Pause Spin" : "▶️ Resume Spin";
    }
});

document.getElementById("resetView")?.addEventListener("click", function() {
    if (window.threeGraph) {
        window.threeGraph.centerCamera();
    }
});

document.getElementById("goHome")?.addEventListener("click", function() {
    if (window.threeGraph) {
        window.threeGraph.goToRoot();
        if (currentData) {
            setTimeout(() => {
                collectAllItems(currentData);
                updateCharts(currentData);
                updateSummary(currentData);
                applyFilters();
            }, 200);
        }
    }
});

// ============================================
// GLOBAL FUNCTIONS FOR HTML
// ============================================
window.showItemDetail = showItemDetail;
window.formatSize = formatSize;

// ============================================
// INIT
// ============================================
console.log('✅ Script loaded successfully');