from flask import Flask, render_template, request, jsonify, send_file
import json
import os
import base64
import uuid
from datetime import datetime
from docx import Document
from docx.shared import Inches
import re

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(BASE_DIR, 'database.json')
EVIDENCIAS_DIR = os.path.join(BASE_DIR, 'evidencias')

if not os.path.exists(EVIDENCIAS_DIR):
    os.makedirs(EVIDENCIAS_DIR)

def load_db():
    if not os.path.exists(DB_FILE): return {}
    try:
        with open(DB_FILE, 'r', encoding='utf-8') as f: return json.load(f)
    except: return {}

def save_db(data):
    with open(DB_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=4, ensure_ascii=False)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/get_db', methods=['GET'])
def get_db():
    return jsonify(load_db())

@app.route('/save_prueba', methods=['POST'])
def save_prueba():
    data = request.json
    cu = data.get('cu')
    hu = data.get('hu')
    p_id = data.get('p_id')
    contenido = data.get('contenido')
    criticidad = data.get('criticidad', "")
    url = data.get('url', "")
    # print(f"Guardando prueba: CU={cu}, HU={hu}, ID={p_id}, Criticidad={criticidad}, URL={url}")
    db = load_db()
    if cu not in db: db[cu] = {}
    if hu not in db[cu]: db[cu][hu] = {}
    
    db[cu][hu][p_id] = contenido
    save_db(db)
    return jsonify({"status": "success"})

@app.route('/upload_image', methods=['POST'])
def upload_image():
    data = request.json
    image_data = data['image'].split(",")[1]
    filename = f"evidencia_{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.png"
    filepath = os.path.join(EVIDENCIAS_DIR, filename)
    with open(filepath, "wb") as fh:
        fh.write(base64.b64decode(image_data))
    return jsonify({"filename": filename})

@app.route('/generate_word/<string:cu_name>', methods=['GET'])
def generate_word(cu_name):
    db = load_db()
    doc = Document()
    doc.add_heading('REPORTE DE TESTING', 0)
    for hu_name, pruebas in db.get(cu_name, {}).items():
        hu_added = False
        for p_id, p_data in pruebas.items():
            # Ignoramos pruebas sin estado (que el JS ya validó que son las vacías)
            estado = p_data.get('estado', "").strip()
            if not estado:
                continue

            
            if not hu_added:
                doc.add_heading(hu_name, level=2)
                hu_added = True

            doc.add_heading(p_id, level=3)
            for label, key in [("Descripción", 'desc'), ("Datos", 'datos'), ("Esperado", 'res_esp'), ("Obtenido", 'res_obt'), ("URL", 'url'), ("Criticidad", 'criticidad')]:
                valor = p_data.get(key, "").strip()
                if valor:
                    p = doc.add_paragraph()
                    p.add_run(f"{label}: ").bold = True
                    
                    # Manejo de imágenes
                    parts = re.split(r'(⟦IMG-.*?\.png⟧)', valor)
                    for part in parts:
                        img_match = re.match(r'⟦IMG-(.*?\.png)⟧', part)
                        if img_match:
                            img_path = os.path.join(EVIDENCIAS_DIR, img_match.group(1))
                            if os.path.exists(img_path):
                                doc.add_picture(img_path, width=Inches(5))
                        else:
                            p.add_run(part)
            
            res_p = doc.add_paragraph()
            res_p.add_run(f"ESTADO: {estado}").bold = True

    temp_name = f"Reporte_{uuid.uuid4().hex[:8]}.docx"
    temp_path = os.path.join(BASE_DIR, temp_name)
    doc.save(temp_path)
    return send_file(temp_path, as_attachment=True)

@app.route('/deleteHU', methods=['POST'])
def delete_hu():
    data = request.json
    cu = data.get('cu')
    hu = data.get('hu')
    
    db = load_db()
    if cu in db and hu in db[cu]:
        del db[cu][hu]
        save_db(db)
    
    return jsonify({"status": "success"})
@app.route('/deleteCU', methods=['POST'])
def delete_cu():
    data = request.json
    cu = data.get('cu')
    
    db = load_db()
    if cu in db:
        del db[cu]
        save_db(db)
    
    return jsonify({"status": "success"})
if __name__ == '__main__':
    app.run(debug=True, port=5000) 