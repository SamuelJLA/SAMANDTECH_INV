import os
import xml.etree.ElementTree as ET

# Ruta al archivo SVG de tu proyecto
SVG_PATH = os.path.join('public', 'piso3.svg')

def quitar_plano_fondo():
    if not os.path.exists(SVG_PATH):
        print(f"❌ No se encontró el archivo en: {SVG_PATH}")
        return

    # Registrar namespaces de SVG para no romper el formato de los tags
    ET.register_namespace('', "http://www.w3.org/2000/svg")
    ET.register_namespace('xlink', "http://www.w3.org/1999/xlink")

    tree = ET.parse(SVG_PATH)
    root = tree.getroot()

    imágenes_eliminadas = 0

    # Buscar y remover todas las etiquetas <image> o <g> de fondo
    for parent in root.iter():
        for elem in list(parent):
            # Elimina imágenes incrustadas (JPG/PNG del plano arquitectónico)
            if elem.tag.endswith('image'):
                parent.remove(elem)
                imágenes_eliminadas += 1

    if imágenes_eliminadas > 0:
        tree.write(SVG_PATH, encoding='utf-8', xml_declaration=False)
        print(f"✓ ¡Éxito! Se eliminaron {imágenes_eliminadas} imagen(es) de fondo.")
        print(f"✓ El archivo '{SVG_PATH}' fue actualizado sin el plano arquitectónico.")
    else:
        print("⚠️ No se encontraron elementos de imagen <image> en el archivo SVG.")

if __name__ == '__main__':
    quitar_plano_fondo()