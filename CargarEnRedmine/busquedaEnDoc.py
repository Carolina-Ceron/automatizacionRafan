import os
import re

from docx import Document


def extraer_con_log(docx_path, df_fallas, log_name="debug_proceso.txt"):

    doc = Document(docx_path)

    os.makedirs('evidencias_pruebas', exist_ok=True)
    

    with open(log_name, "w", encoding="utf-8") as log:

        log.write(f"Iniciando extracción con deduplicación\n")

        parrafos = doc.paragraphs
        

        for _, fila in df_fallas.iterrows():

            hu_nombre = str(fila.iloc[3]).strip()

            prueba_nombre = str(fila.iloc[4]).strip()

            log.write(f"BUSCANDO: {hu_nombre} | {prueba_nombre}\n")
            

            patron_prueba = re.compile(rf"^\s*{prueba_nombre}\b", re.IGNORECASE)
            

            # --- SET PARA EVITAR DUPLICADOS EN ESTA PRUEBA ---

            ids_procesados_en_esta_prueba = set()

            img_count = 0


            for i, p in enumerate(parrafos):

                if hu_nombre in p.text:

                    for j in range(i + 1, len(parrafos)):

                        if "HU " in parrafos[j].text[:5] and hu_nombre not in parrafos[j].text:

                            break
                        

                        texto_j = parrafos[j].text.strip()

                        if patron_prueba.match(texto_j) and len(texto_j) < 50:
                            

                            for k in range(j, len(parrafos)):

                                texto_k = parrafos[k].text.strip()

                                if k > j and (re.match(r"^\s*PRUEBA\s*\d+", texto_k, re.I) or "HU " in texto_k[:5]):

                                    break
                                

                                # Buscamos imágenes en el párrafo k

                                for run in parrafos[k].runs:

                                    if 'drawing' in run.element.xml:

                                        for shape in parrafos[k]._element.xpath('.//pic:pic'):

                                            embed_id = shape.xpath('.//a:blip/@r:embed')[0]
                                            

                                            # --- FILTRO DE DEDUPLICACIÓN ---

                                            if embed_id not in ids_procesados_en_esta_prueba:

                                                ids_procesados_en_esta_prueba.add(embed_id)
                                                

                                                image_part = doc.part.related_parts[embed_id]

                                                img_count += 1
                                                

                                                nombre_img = f"{hu_nombre}_{prueba_nombre}_{img_count}".replace(" ", "_")

                                                filename = f"evidencias_pruebas/{nombre_img}.png"
                                                

                                                with open(filename, 'wb') as f_img:

                                                    f_img.write(image_part.blob)
                                                

                                                log.write(f"   [OK] Imagen nueva guardada (ID: {embed_id})\n")

                                            else:

                                                log.write(f"   [SKIP] Imagen duplicada ignorada (ID: {embed_id})\n")

                            break

                    break


            log.write(f"   [FIN] Total imágenes reales: {img_count}\n")

            log.write("-" * 30 + "\n")