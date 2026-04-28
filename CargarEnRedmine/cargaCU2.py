import pandas as pd
import busquedaEnDoc as busqueda


def extraer_bugs(ruta_archivo):

    # 1. Leer el archivo completo sin procesar nada (todo como texto/objetos)

    raw_df = pd.read_excel(ruta_archivo, header=None)


    # 2. Localizar las coordenadas de la celda "Módulo"

    # Usamos stack para convertir el DF en una serie de coordenadas

    mask = raw_df.map(lambda x: str(x).strip().lower() == "módulo")

    posiciones = mask.stack()
    

    if posiciones.any():

        # Obtener los índices de la primera coincidencia

        fila_idx, col_idx = posiciones.idxmax()
        

        # 3. Recortar el DataFrame desde esa posición hacia abajo y a la derecha

        df_recortado = raw_df.iloc[fila_idx:, col_idx:].copy()
        

        # 4. Establecer la primera fila del recorte como los nombres de las columnas

        df_recortado.columns = df_recortado.iloc[0]

        df_recortado = df_recortado[1:].reset_index(drop=True)
        

        # 5. Determinar el final de la tabla

        # Buscamos la fila que dice "RESUMEN" en la primera columna del recorte

        # o la primera fila que esté completamente vacía.

        if "RESUMEN" in df_recortado.iloc[:, 0].astype(str).values:

            corte = df_recortado[df_recortado.iloc[:, 0].astype(str).str.contains("RESUMEN", case=False)].index[0]

            df_recortado = df_recortado.iloc[:corte]


        # --- NUEVA LIMPIEZA PARA ELIMINAR FILAS VACÍAS ---


        # A. Convertimos strings vacíos o con espacios en valores Nulos (NaN)

        df_recortado = df_recortado.replace(r'^\s*$', float('nan'), regex=True)


        # B. Eliminamos filas donde la columna principal (Módulo) sea Nula

        # Esto quita las filas que solo tienen formato pero no datos

        df_recortado = df_recortado.dropna(subset=[df_recortado.columns[0]])


        # C. Opcional: Eliminar filas que sean completamente nulas en todas sus celdas

        df_recortado = df_recortado.dropna(how='all')

        df_recortado = df_recortado[df_recortado.iloc[:, 6] != "CUMPLE"]
        return df_recortado

    else:

        return "No se encontró la celda de inicio 'Módulo'."


# Uso

mi_tabla = extraer_bugs('CargarEnRedmine/archivo.xlsx')

# print(mi_tabla)
busqueda.extraer_con_log('CargarEnRedmine/doc.docx', mi_tabla)

def cargar_bugs_en_redmine(df):

    # Aquí iría el código para interactuar con Redmine usando Selenium

    # Por ejemplo, podrías iterar sobre las filas del DataFrame y crear tickets en Redmine

    for index, row in df.iterrows():

        modulo = row['Módulo']

        descripcion = row['Descripción']

        prioridad = row['Prioridad']

        # Código para abrir Redmine, navegar a la sección de creación de tickets,

        # llenar los campos con los datos del DataFrame y guardar el ticket.

        print(f"Creando ticket para módulo: {modulo}, descripción: {descripcion}, prioridad: {prioridad}")