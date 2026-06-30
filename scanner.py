import os
import hashlib
from datetime import datetime

FILE_TYPES = {
    'code': ['.py', '.js', '.html', '.css', '.java', '.cpp', '.c', '.go', '.rs', '.ts', '.jsx', '.tsx'],
    'document': ['.pdf', '.doc', '.docx', '.txt', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.rtf'],
    'media': ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.mp4', '.avi', '.mov', '.mkv', '.mp3', '.wav', '.flac'],
    'archive': ['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2'],
    'executable': ['.exe', '.msi', '.app', '.deb', '.rpm', '.sh', '.bat'],
    'data': ['.json', '.xml', '.csv', '.yaml', '.yml', '.sql']
}

def get_file_type(filename):
    ext = os.path.splitext(filename)[1].lower()
    for file_type, extensions in FILE_TYPES.items():
        if ext in extensions:
            return file_type
    return 'other'

def get_size_bucket(size):
    if size < 1024 * 10:
        return 'small'
    elif size < 1024 * 1024:
        return 'medium'
    elif size < 1024 * 1024 * 50:
        return 'large'
    else:
        return 'huge'

def get_age_bucket(mtime):
    if not mtime:
        return 'unknown'
    now = datetime.now()
    modified = datetime.fromtimestamp(mtime)
    age_days = (now - modified).days
    if age_days < 7:
        return 'recent'
    elif age_days < 30:
        return 'moderate'
    else:
        return 'old'

def compute_file_hash(filepath, algorithm='md5'):
    try:
        hash_func = hashlib.new(algorithm)
        with open(filepath, 'rb') as f:
            for chunk in iter(lambda: f.read(4096), b''):
                hash_func.update(chunk)
        return hash_func.hexdigest()
    except Exception:
        return None

def scan_single_level(path, detect_duplicates=False):
    result = {
        'name': os.path.basename(path),
        'path': path,
        'type': 'folder',
        'children': [],
        'has_children': False
    }
    
    try:
        items = os.listdir(path)
        folders = []
        files = []
        
        for item in items:
            item_path = os.path.join(path, item)
            try:
                if os.path.isdir(item_path):
                    folders.append(item)
                else:
                    files.append(item)
            except Exception:
                continue
        
        file_hashes = {}
        file_entries = []
        
        for filename in files:
            filepath = os.path.join(path, filename)
            try:
                stat = os.stat(filepath)
                file_info = {
                    'name': filename,
                    'path': filepath,
                    'type': 'file',
                    'size': stat.st_size,
                    'extension': os.path.splitext(filename)[1].lower(),
                    'mtime': stat.st_mtime,
                    'classification': {
                        'file_type': get_file_type(filename),
                        'size_bucket': get_size_bucket(stat.st_size),
                        'age': get_age_bucket(stat.st_mtime),
                        'is_duplicate': False
                    }
                }
                
                if detect_duplicates:
                    file_hash = compute_file_hash(filepath)
                    if file_hash:
                        file_info['hash'] = file_hash
                        if file_hash in file_hashes:
                            file_info['classification']['is_duplicate'] = True
                            file_hashes[file_hash]['classification']['is_duplicate'] = True
                        else:
                            file_hashes[file_hash] = file_info
                
                file_entries.append(file_info)
            except Exception:
                continue
        
        result['children'].extend(file_entries)
        
        for folder in sorted(folders):
            folder_path = os.path.join(path, folder)
            try:
                has_children = False
                try:
                    contents = os.listdir(folder_path)
                    has_children = len(contents) > 0
                except Exception:
                    has_children = False
                
                folder_info = {
                    'name': folder,
                    'path': folder_path,
                    'type': 'folder',
                    'children': [],
                    'has_children': has_children
                }
                result['children'].append(folder_info)
            except Exception:
                continue
        
        result['children'].sort(key=lambda x: (x['type'] != 'folder', x['name'].lower()))
        result['has_children'] = len(result['children']) > 0
        
        return result
        
    except PermissionError:
        raise PermissionError(f"Permission denied reading {path}")
    except Exception as e:
        raise Exception(f"Error scanning {path}: {str(e)}")