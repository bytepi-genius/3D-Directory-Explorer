from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from scanner import scan_single_level
import os

app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app)

@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")

@app.route("/api/scan", methods=["POST"])
def scan():
    data = request.get_json()
    path = data.get("path", "").strip()
    detect_duplicates = data.get("detect_duplicates", False)

    if not path:
        return jsonify({"error": "Path is required"}), 400

    if not os.path.exists(path):
        return jsonify({"error": f"Path does not exist: {path}"}), 404

    if not os.path.isdir(path):
        return jsonify({"error": f"Path is not a directory: {path}"}), 400

    try:
        result = scan_single_level(path, detect_duplicates=detect_duplicates)
        return jsonify(result)
    except PermissionError:
        return jsonify({"error": f"Permission denied: {path}"}), 403
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})

if __name__ == "__main__":
    app.run(debug=True, port=5000, load_dotenv=False)