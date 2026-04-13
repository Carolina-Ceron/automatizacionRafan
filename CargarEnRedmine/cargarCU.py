import selenium.webdriver as webdriver

from selenium.webdriver.common.by import By
import pandas as pd

def cargarExcel(ruta):

    df = pd.read_excel(ruta)
    # posiciones = df[df == "Módulo"].dropna(how='all', axis=0).dropna(how='all', axis=1)
    start_row = df[df.iloc[:, 1] == "Módulo"].index[0]
    # df = df.iloc[start_row:10]
    df = pd.read_excel(ruta, skiprows=start_row,usecols="B:H")
    return df


def imprimirExcel(ruta):
    df = cargarExcel(ruta)
    for index, row in df.iterrows():
        print(row)
imprimirExcel('CargarEnRedmine/archivo.xlsx')