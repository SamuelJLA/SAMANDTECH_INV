import os
import sqlite3
import re
import json
import unicodedata
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog

# RUTA BASE AUTOMÁTICA A LA RAÍZ DEL PROYECTO
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "inventario.db")

MAPA_TIPOS = {
    'PC': ('Desktop', 'PC'),
    'DESKTOP': ('Desktop', 'PC'),
    'COMPUTADORA': ('Desktop', 'PC'),
    'CPU': ('Desktop', 'PC'),
    'LAPTOP': ('Laptop', 'LP'),
    'LAP': ('Laptop', 'LP'),
    'NOTEBOOK': ('Laptop', 'LP'),
    'MONITOR': ('Monitor', 'MN'),
    'PANTALLA': ('Monitor', 'MN'),
    'TECLADO': ('Teclado', 'TC'),
    'KEYBOARD': ('Teclado', 'TC'),
    'MOUSE': ('Mouse', 'MS'),
    'RATON': ('Mouse', 'MS'),
    'RATÓN': ('Mouse', 'MS'),
    'HEADSET': ('Headset', 'HS'),
    'AUDIFONOS': ('Headset', 'HS'),
    'AUDÍFONOS': ('Headset', 'HS'),
    'AURICULARES': ('Headset', 'HS'),
    'BOLSO': ('Bolso', 'BL'),
    'MOCHILA': ('Bolso', 'BL'),
    'IMPRESORA': ('Impresora', 'PR'),
    'PRINTER': ('Impresora', 'PR'),
    'TELEFONO': ('Teléfono', 'TF'),
    'TELÉFONO': ('Teléfono', 'TF'),
    'TLF': ('Teléfono', 'TF'),
    'CELULAR': ('Teléfono', 'TF'),
    'MOVIL': ('Teléfono', 'TF'),
    'MÓVIL': ('Teléfono', 'TF'),
    'LINEA': ('Líneas', 'LN'),
    'LÍNEA': ('Líneas', 'LN'),
    'SIM': ('Líneas', 'LN'),
    'ESIM': ('Líneas', 'LN'),
    'CHIP': ('Líneas', 'LN')
}

DEPTOS_MULTITURNO = [
    'TECNOLOGÍA', 'TECNOLOGIA', 'PAGOS', 'ATC', 'ATENCIÓN AL CLIENTE', 
    'ATENCION AL CLIENTE', 'PRODUCTO', 'VIP', 'FRAUDE', 'MEDIOS DE PAGOS', 
    'MEDIOS DE PAGO', 'TELEMARKETING'
]

HORARIOS_TURNOS = [
    'Diurno (8am-5pm)',
    'Vespertino 1 (11am-8pm)',
    'Vespertino 2 (2pm-8pm)',
    'Nocturno A (8pm-8am)',
    'Nocturno B (8pm-8am)'
]

NOMBRES_PROHIBIDOS = [
    "sin asignar", "puesto desocupado", "desocupado", "n/a", 
    "vacante", "none", "null", "sin usuario", "disponible"
]

def es_usuario_valido(nombre):
    """Valida que la cadena no corresponda a un usuario fantasma o vacío"""
    if not nombre or not str(nombre).strip():
        return False
    nombre_limpio = str(nombre).strip().lower()
    return nombre_limpio not in NOMBRES_PROHIBIDOS

def detectar_tipo_inteligente(raw_tipo, raw_modelo=""):
    """Busca coincidencias en el tipo y modelo para clasificar la entidad"""
    texto_busqueda = f"{raw_tipo} {raw_modelo}".strip().upper()

    for clave, (tipo_norm, prefijo) in MAPA_TIPOS.items():
        if clave in texto_busqueda:
            return tipo_norm, prefijo
            
    if any(k in texto_busqueda for k in ['PORTATIL', 'PORTÁTIL', 'THINKPAD', 'DELL LATITUDE', 'HP PROBOOK']):
        return 'Laptop', 'LP'
    if any(k in texto_busqueda for k in ['DELL P', 'SAMSUNG', 'LG', 'FLATRON', 'MONITOR']):
        return 'Monitor', 'MN'
    if any(k in texto_busqueda for k in ['MOTOROLA', 'XIAOMI', 'SAMSUNG GALAXY', 'IPHONE', 'REDMI']):
        return 'Teléfono', 'TF'
    if any(k in texto_busqueda for k in ['MOVISTAR', 'DIGITEL', 'MOVILNET']):
        return 'Líneas', 'LN'
        
    return 'Desktop', 'PC'

def generar_sam_account(nombre_completo):
    """Genera automáticamente el formato nombre.apellido limpiando acentos y caracteres especiales"""
    if not nombre_completo:
        return "usuario.temp"
    
    nombre_norm = unicodedata.normalize('NFD', nombre_completo)
    nombre_sin_acentos = re.sub(r'[\u0300-\u036f]', '', nombre_norm).lower().strip()
    partes = re.sub(r'[^a-z0-9\s]', '', nombre_sin_acentos).split()
    
    if len(partes) >= 2:
        return f"{partes[0]}.{partes[1]}"
    elif len(partes) == 1:
        return partes[0]
    return "usuario.temp"


class AppImportadorExcel:
    def __init__(self, root):
        self.root = root
        self.root.title("Mesa de Trabajo - Importador Masivo de Activos (Cómputo, Teléfonos y Líneas eSIM/SIM)")
        self.root.geometry("1450x760")
        self.root.configure(bg="#0f172a")

        self.usuarios_db = []
        self.puestos_db = []
        self.departamentos_db = []
        self.cargar_datos_db()

        self.setup_ui()

    def cargar_datos_db(self):
        """Carga usuarios, puestos y departamentos existentes desde la BD"""
        try:
            conn = sqlite3.connect(DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()

            try:
                cursor.execute("""
                    SELECT id, nombre_completo, sam_account_name, COALESCE(turno, 'Diurno (8am-5pm)') as turno, departamento_id 
                    FROM usuarios 
                    WHERE LOWER(nombre_completo) NOT IN ('sin asignar', 'puesto desocupado')
                """)
            except:
                cursor.execute("""
                    SELECT id, nombre_completo, sam_account_name, 'Diurno (8am-5pm)' as turno, departamento_id 
                    FROM usuarios 
                    WHERE LOWER(nombre_completo) NOT IN ('sin asignar', 'puesto desocupado')
                """)
            
            self.usuarios_db = [dict(row) for row in cursor.fetchall()]

            cursor.execute("SELECT id, codigo_puesto, punto_red FROM puestos_croquis")
            self.puestos_db = [dict(row) for row in cursor.fetchall()]

            cursor.execute("SELECT id, nombre, prefijo FROM departamentos")
            self.departamentos_db = [dict(row) for row in cursor.fetchall()]

            conn.close()
        except Exception as e:
            messagebox.showwarning("Advertencia DB", f"No se pudo consultar inventario.db:\n{e}")

    def formatear_hostname(self, raw_hostname):
        if not raw_hostname or str(raw_hostname).strip() in ["N/A", "", "NONE", "NULL"]:
            return "N/A"
        clean = str(raw_hostname).strip().upper()
        if not clean.startswith("CCS-") and not clean in ["N/A"]:
            clean = f"CCS-{clean}"
        return clean

    def validar_puesto(self, codigo_puesto_input):
        if not codigo_puesto_input or codigo_puesto_input == "Sin Puesto":
            return "Sin Puesto"
        
        inp_clean = str(codigo_puesto_input).strip().upper()
        
        for p in self.puestos_db:
            if str(p['codigo_puesto']).strip().upper() == inp_clean or str(p['punto_red'] or '').strip().upper() == inp_clean:
                return f"✅ {p['codigo_puesto']}"
                
        return f"⚠️ {inp_clean} (No existe)"

    def procesar_usuarios_multiturno(self, usuario_raw):
        if not es_usuario_valido(usuario_raw):
            return "Sin Asignar", "Sin Asignar", None

        partes = [u.strip() for u in usuario_raw.split('/') if es_usuario_valido(u)]
        if not partes:
            return "Sin Asignar", "Sin Asignar", None

        matches_encontrados = []
        primary_user_id = None

        for idx, u_nombre_part in enumerate(partes):
            match_str = f"➕ {u_nombre_part} [{HORARIOS_TURNOS[idx] if idx < len(HORARIOS_TURNOS) else 'Diurno (8am-5pm)'}]"
            
            for u in self.usuarios_db:
                u_nombre = u['nombre_completo']
                if u_nombre.lower().strip() in u_nombre_part.lower().strip() or u_nombre_part.lower().strip() in u_nombre.lower().strip():
                    turno_lbl = HORARIOS_TURNOS[idx] if len(partes) > 1 and idx < len(HORARIOS_TURNOS) else u['turno']
                    match_str = f"✅ {u_nombre} [{turno_lbl}]"
                    if not primary_user_id:
                        primary_user_id = u['id']
                    break

            matches_encontrados.append(match_str)

        match_final_str = " / ".join(matches_encontrados) if matches_encontrados else "Sin Asignar"
        return "/".join(partes), match_final_str, primary_user_id

    def setup_ui(self):
        header_frame = tk.Frame(self.root, bg="#020617")
        header_frame.pack(fill="x", padx=10, pady=10)

        title_label = tk.Label(
            header_frame, 
            text="📱 Mesa de Control: Carga Masiva (PCs, Laptops, Teléfonos con IMEI y Líneas SIM/eSIM)", 
            font=("Segoe UI", 12, "bold"), 
            fg="#f8fafc", 
            bg="#020617"
        )
        title_label.pack(side="left", padx=10)

        btn_frame = tk.Frame(header_frame, bg="#020617")
        btn_frame.pack(side="right")

        btn_pegar = tk.Button(
            btn_frame, 
            text="📋 Pegar del Portapapeles (Excel)", 
            font=("Segoe UI", 9, "bold"), 
            bg="#10b981", 
            fg="#020617", 
            activebackground="#34d399", 
            command=self.pegar_del_portapapeles, 
            relief="flat", 
            padx=10, 
            pady=5
        )
        btn_pegar.pack(side="left", padx=5)

        btn_limpiar = tk.Button(
            btn_frame, 
            text="🗑️ Limpiar Tabla", 
            font=("Segoe UI", 9), 
            bg="#334155", 
            fg="#f8fafc", 
            command=self.limpiar_tabla, 
            relief="flat", 
            padx=10, 
            pady=5
        )
        btn_limpiar.pack(side="left", padx=5)

        table_frame = tk.Frame(self.root, bg="#0f172a")
        table_frame.pack(fill="both", expand=True, padx=15, pady=10)

        style = ttk.Style()
        style.theme_use("clam")
        style.configure("Treeview", background="#1e293b", foreground="#f8fafc", fieldbackground="#1e293b", rowheight=28, font=("Segoe UI", 9))
        style.configure("Treeview.Heading", background="#0f172a", foreground="#94a3b8", font=("Segoe UI", 9, "bold"))

        columns = ("usuario_excel", "hostname", "tipo", "marca", "modelo", "serial", "spec1", "spec2", "spec3", "puesto_propuesto", "match_usuario")
        self.tree = ttk.Treeview(table_frame, columns=columns, show="headings")

        self.tree.heading("usuario_excel", text="Usuario(s) Excel")
        self.tree.heading("hostname", text="Hostname / Red")
        self.tree.heading("tipo", text="Tipo Activo")
        self.tree.heading("marca", text="Marca / Operador")
        self.tree.heading("modelo", text="Modelo / Chip")
        self.tree.heading("serial", text="Serial / S/N / Tlf")
        self.tree.heading("spec1", text="Disco / IMEI 1 / Operador")
        self.tree.heading("spec2", text="RAM / IMEI 2 / Tipo Chip")
        self.tree.heading("spec3", text="CPU / Etiqueta / ICCID")
        self.tree.heading("puesto_propuesto", text="Puesto Asignado")
        self.tree.heading("match_usuario", text="Estatus BD & Turnos")

        self.tree.column("usuario_excel", width=140, minwidth=110)
        self.tree.column("hostname", width=95, minwidth=75)
        self.tree.column("tipo", width=80, minwidth=70)
        self.tree.column("marca", width=90, minwidth=70)
        self.tree.column("modelo", width=100, minwidth=80)
        self.tree.column("serial", width=110, minwidth=90)
        self.tree.column("spec1", width=115, minwidth=80)
        self.tree.column("spec2", width=115, minwidth=80)
        self.tree.column("spec3", width=115, minwidth=80)
        self.tree.column("puesto_propuesto", width=110, minwidth=85)
        self.tree.column("match_usuario", width=200, minwidth=150)

        self.tree.bind("<Double-1>", self.al_hacer_doble_clic)

        v_scrollbar = ttk.Scrollbar(table_frame, orient="vertical", command=self.tree.yview)
        h_scrollbar = ttk.Scrollbar(table_frame, orient="horizontal", command=self.tree.xview)
        
        self.tree.configure(yscrollcommand=v_scrollbar.set, xscrollcommand=h_scrollbar.set)

        v_scrollbar.pack(side="right", fill="y")
        h_scrollbar.pack(side="bottom", fill="x")
        self.tree.pack(fill="both", expand=True)

        footer_frame = tk.Frame(self.root, bg="#0f172a")
        footer_frame.pack(fill="x", padx=15, pady=10)

        btn_repl_hostname = tk.Button(
            footer_frame,
            text="🏷️ Replicar Hostname al mismo Usuario",
            font=("Segoe UI", 8, "bold"),
            bg="#38bdf8",
            fg="#020617",
            activebackground="#7dd3fc",
            command=self.replicar_hostname_por_usuario,
            relief="flat",
            padx=8,
            pady=4
        )
        btn_repl_hostname.pack(side="left", padx=3)

        btn_repl_puesto = tk.Button(
            footer_frame,
            text="🪄 Replicar Puesto al Hostname",
            font=("Segoe UI", 8, "bold"),
            bg="#f59e0b",
            fg="#020617",
            activebackground="#fbbf24",
            command=self.replicar_puesto_por_hostname,
            relief="flat",
            padx=8,
            pady=4
        )
        btn_repl_puesto.pack(side="left", padx=3)

        self.lbl_stats = tk.Label(footer_frame, text="0 registros listos.", font=("Segoe UI", 9, "italic"), fg="#94a3b8", bg="#0f172a")
        self.lbl_stats.pack(side="left", padx=10)

        btn_guardar = tk.Button(
            footer_frame, 
            text="🚀 Guardar Todo en SQLite", 
            font=("Segoe UI", 10, "bold"), 
            bg="#10b981", 
            fg="#020617", 
            activebackground="#34d399", 
            command=self.guardar_en_sqlite, 
            relief="flat", 
            padx=15, 
            pady=6
        )
        btn_guardar.pack(side="right")

    def pegar_del_portapapeles(self):
        try:
            texto = self.root.clipboard_get()
        except:
            messagebox.showerror("Error", "El portapapeles está vacío o no contiene texto.")
            return

        import csv
        import io

        f = io.StringIO(texto.strip())
        reader = csv.reader(f, delimiter='\t')
        
        registros_agregados = 0

        for columnas in reader:
            if not columnas or len(columnas) < 2:
                continue

            columnas = [col.strip() for col in columnas]
            col_0 = columnas[0] if len(columnas) > 0 else ""

            if not col_0 or col_0.upper().startswith("CCS-") or not es_usuario_valido(col_0):
                usuario_raw = "Sin Asignar"
                hostname_raw = col_0 if col_0.upper().startswith("CCS-") else (columnas[1] if len(columnas) > 1 else "N/A")
                idx_offset = 1 if not col_0.upper().startswith("CCS-") else 0
            else:
                usuario_raw = col_0
                hostname_raw = columnas[1] if len(columnas) > 1 else "N/A"
                idx_offset = 1

            tipo_raw = columnas[idx_offset + 1] if len(columnas) > (idx_offset + 1) and columnas[idx_offset + 1] != "" else "Desktop"
            marca_raw = columnas[idx_offset + 2] if len(columnas) > (idx_offset + 2) and columnas[idx_offset + 2] != "" else "N/A"
            modelo_raw = columnas[idx_offset + 3] if len(columnas) > (idx_offset + 3) and columnas[idx_offset + 3] != "" else "N/A"
            serial_raw = columnas[idx_offset + 4] if len(columnas) > (idx_offset + 4) and columnas[idx_offset + 4] != "" else "N/A"

            # PARAMETROS DINÁMICOS SEGÚN TIPO (CÓMPUTO vs TELÉFONOS vs LÍNEAS)
            spec1_raw = columnas[idx_offset + 5] if len(columnas) > (idx_offset + 5) and columnas[idx_offset + 5] != "" else "N/A"
            spec2_raw = columnas[idx_offset + 6] if len(columnas) > (idx_offset + 6) and columnas[idx_offset + 6] != "" else "N/A"
            spec3_raw = columnas[idx_offset + 7] if len(columnas) > (idx_offset + 7) and columnas[idx_offset + 7] != "" else "N/A"

            tipo_norm, _ = detectar_tipo_inteligente(tipo_raw, modelo_raw)
            hostname_formatted = self.formatear_hostname(hostname_raw) if tipo_norm not in ['Teléfono', 'Líneas'] else "N/A"

            marcas = [m.strip() for m in marca_raw.split('/') if m.strip()] or ["N/A"]
            modelos = [m.strip() for m in modelo_raw.split('/') if m.strip()] or ["N/A"]
            seriales = [s.strip() for s in serial_raw.split('/') if s.strip()] or ["N/A"]

            max_elementos = max(len(marcas), len(modelos), len(seriales))

            if not es_usuario_valido(usuario_raw):
                puesto_deducido_raw = "Sin Puesto"
                if tipo_norm not in ['Teléfono', 'Líneas']:
                    match_puesto = re.search(r'(IT-\d+|ATC-\d+|VIP-\d+|P-\d+|TEC-\d+|PAG-\d+|PRO-\d+)', hostname_formatted.upper())
                    if match_puesto:
                        puesto_deducido_raw = match_puesto.group(1)

                puesto_validado = self.validar_puesto(puesto_deducido_raw)
                usr_display, match_status = "Sin Asignar", "Sin Asignar"
            else:
                puesto_deducido_raw = "Sin Puesto"
                if tipo_norm not in ['Teléfono', 'Líneas']:
                    for p in self.puestos_db:
                        codigo_p = p['codigo_puesto']
                        if codigo_p.lower() in hostname_formatted.lower() or hostname_formatted.lower() in codigo_p.lower():
                            puesto_deducido_raw = codigo_p
                            break

                    if puesto_deducido_raw == "Sin Puesto":
                        match_puesto = re.search(r'(IT-\d+|ATC-\d+|VIP-\d+|P-\d+|TEC-\d+|PAG-\d+|PRO-\d+)', hostname_formatted.upper())
                        if match_puesto:
                            puesto_deducido_raw = match_puesto.group(1)

                puesto_validado = self.validar_puesto(puesto_deducido_raw)
                usr_display, match_status, _ = self.procesar_usuarios_multiturno(usuario_raw)

            for i in range(max_elementos):
                marca_item = marcas[i] if i < len(marcas) else marcas[0]
                modelo_item = modelos[i] if i < len(modelos) else modelos[0]
                serial_item = seriales[i] if i < len(seriales) else (seriales[0] if seriales else "N/A")

                # ADAPTACIÓN DE MOSTRADO SEGÚN TIPO
                if tipo_norm == 'Teléfono':
                    spec1_disp = f"IMEI1: {spec1_raw}" if spec1_raw != 'N/A' else 'N/A'
                    spec2_disp = f"IMEI2: {spec2_raw}" if spec2_raw != 'N/A' else 'N/A'
                    spec3_disp = f"Etiq: {spec3_raw}" if spec3_raw != 'N/A' else 'N/A'
                elif tipo_norm == 'Líneas':
                    spec1_disp = f"Op: {marca_item}"
                    spec2_disp = f"Tipo: {modelo_item}"
                    spec3_disp = f"ICCID: {spec1_raw}" if spec1_raw != 'N/A' else 'N/A'
                else:
                    spec1_disp = spec1_raw
                    spec2_disp = spec2_raw
                    spec3_disp = spec3_raw

                self.tree.insert("", "end", values=(
                    usr_display,
                    hostname_formatted,
                    tipo_norm,
                    marca_item,
                    modelo_item,
                    serial_item,
                    spec1_disp,
                    spec2_disp,
                    spec3_disp,
                    puesto_validado if tipo_norm not in ['Teléfono', 'Líneas'] else "Sin Puesto",
                    match_status
                ))
                registros_agregados += 1

        self.lbl_stats.config(text=f"{len(self.tree.get_children())} registros en mesa de trabajo.")

    def editar_turno_manual(self, item_id, valores):
        usuario_str = valores[0]
        partes_usuarios = [u.strip() for u in usuario_str.split('/') if es_usuario_valido(u)]

        if not partes_usuarios:
            return

        dialogo = tk.Toplevel(self.root)
        dialogo.title("Editar Turnos Laborales")
        dialogo.geometry("460x" + str(140 + (len(partes_usuarios) * 60)))
        dialogo.configure(bg="#0f172a")
        dialogo.grab_set()

        tk.Label(
            dialogo, 
            text=f"Asignación de Turnos Individuales ({len(partes_usuarios)} Colaboradores):", 
            font=("Segoe UI", 10, "bold"), 
            fg="#f8fafc", 
            bg="#0f172a"
        ).pack(pady=10)

        combos_turnos = []

        for idx, u_nombre in enumerate(partes_usuarios):
            frame_u = tk.Frame(dialogo, bg="#0f172a")
            frame_u.pack(fill="x", padx=20, pady=5)

            lbl_u = tk.Label(
                frame_u, 
                text=f"👤 {u_nombre}:", 
                font=("Segoe UI", 9, "bold"), 
                fg="#38bdf8", 
                bg="#0f172a", 
                width=20, 
                anchor="w"
            )
            lbl_u.pack(side="left")

            combo_t = ttk.Combobox(
                frame_u, 
                values=HORARIOS_TURNOS, 
                state="readonly", 
                font=("Segoe UI", 9), 
                width=24
            )
            default_index = idx if idx < len(HORARIOS_TURNOS) else 0
            combo_t.set(HORARIOS_TURNOS[default_index])
            combo_t.pack(side="right", fill="x", expand=True)

            combos_turnos.append((u_nombre, combo_t))

        def aplicar_cambio_individual():
            nuevos_matches = []

            for u_nom, cb in combos_turnos:
                turno_sel = cb.get()
                
                u_id_found = None
                for u in self.usuarios_db:
                    if u['nombre_completo'].lower().strip() in u_nom.lower().strip() or u_nom.lower().strip() in u['nombre_completo'].lower().strip():
                        u_id_found = u['id']
                        break

                if u_id_found:
                    nuevos_matches.append(f"✅ {u_nom} [{turno_sel}]")
                else:
                    nuevos_matches.append(f"✏️ {u_nom} [{turno_sel}]")

            match_actualizado = " / ".join(nuevos_matches)
            valores[10] = match_actualizado
            self.tree.item(item_id, values=valores)
            dialogo.destroy()

        btn_guardar = tk.Button(
            dialogo, 
            text="✅ Guardar Turnos Individuales", 
            font=("Segoe UI", 9, "bold"), 
            bg="#10b981", 
            fg="#020617", 
            command=aplicar_cambio_individual, 
            relief="flat", 
            padx=12, 
            pady=6
        )
        btn_guardar.pack(pady=15)

    def al_hacer_doble_clic(self, event):
        region = self.tree.identify_region(event.x, event.y)
        if region != "cell":
            return

        column_id = self.tree.identify_column(event.x)
        selected_item = self.tree.selection()
        if not selected_item:
            return

        item_id = selected_item[0]
        valores = list(self.tree.item(item_id, "values"))

        if column_id == "#2":
            curr_host = valores[1]
            nuevo_host = simpledialog.askstring("Editar Hostname", "Nuevo Hostname (Ej. TEC-01 o CCS-TEC-01):", initialvalue=curr_host)
            if nuevo_host is not None:
                valores[1] = self.formatear_hostname(nuevo_host)
                self.tree.item(item_id, values=valores)

        elif column_id == "#10":
            puesto_actual = valores[9].replace("✅ ", "").replace("⚠️ ", "").split(" (")[0]
            nuevo_puesto_raw = simpledialog.askstring("Asignar Puesto", f"Código de Puesto para {valores[1]}:", initialvalue=puesto_actual if puesto_actual != "Sin Puesto" else "")
            if nuevo_puesto_raw is not None:
                valores[9] = self.validar_puesto(nuevo_puesto_raw)
                self.tree.item(item_id, values=valores)

        elif column_id == "#11":
            self.editar_turno_manual(item_id, valores)

    def replicar_hostname_por_usuario(self):
        selected_item = self.tree.selection()
        if not selected_item:
            messagebox.showinfo("Replicar Hostname", "Selecciona una fila con el Hostname corregido.")
            return

        item_id = selected_item[0]
        vals_base = self.tree.item(item_id, "values")
        usuario_base, hostname_base = vals_base[0], vals_base[1]

        if not usuario_base or not hostname_base:
            return

        replicados = 0
        for child in self.tree.get_children():
            row_vals = list(self.tree.item(child, "values"))
            if row_vals[0] == usuario_base and child != item_id:
                row_vals[1] = hostname_base
                self.tree.item(child, values=row_vals)
                replicados += 1

        messagebox.showinfo("Replicación Exitosa", f"Se actualizó el Hostname a '{hostname_base}' en {replicados} activos de '{usuario_base}'.")

    def replicar_puesto_por_hostname(self):
        selected_item = self.tree.selection()
        if not selected_item:
            messagebox.showinfo("Replicar Puesto", "Selecciona una fila con el puesto asignado.")
            return

        item_id = selected_item[0]
        vals_base = self.tree.item(item_id, "values")
        hostname_base, puesto_base = vals_base[1], vals_base[9]

        if not hostname_base or puesto_base == "Sin Puesto":
            messagebox.showwarning("Atención", "La fila seleccionada no tiene un Hostname o Puesto válido.")
            return

        replicados = 0
        for child in self.tree.get_children():
            row_vals = list(self.tree.item(child, "values"))
            if row_vals[1] == hostname_base and child != item_id:
                row_vals[9] = puesto_base
                self.tree.item(child, values=row_vals)
                replicados += 1

        messagebox.showinfo("Replicación Exitosa", f"Se aplicó el puesto '{puesto_base}' a {replicados} componentes del Hostname '{hostname_base}'.")

    def limpiar_tabla(self):
        for item in self.tree.get_children():
            self.tree.delete(item)
        self.lbl_stats.config(text="0 registros listos.")

    def procesar_registro_usuario(self, cursor, nombre_raw, depto_id, es_multiturno, idx_turno, turno_custom=None):
        if not es_usuario_valido(nombre_raw):
            return None

        nombre_clean = nombre_raw.strip()
        turno_asignado = turno_custom if turno_custom else (HORARIOS_TURNOS[idx_turno] if (es_multiturno and idx_turno < len(HORARIOS_TURNOS)) else 'Diurno (8am-5pm)')

        cursor.execute("SELECT id, departamento_id FROM usuarios WHERE UPPER(nombre_completo) = ?", (nombre_clean.upper(),))
        usr = cursor.fetchone()

        if usr:
            usuario_id = usr['id']
            cursor.execute("""
                UPDATE usuarios 
                SET departamento_id = COALESCE(?, departamento_id),
                    turno = ?
                WHERE id = ?
            """, (depto_id, turno_asignado, usuario_id))
            return usuario_id
        else:
            sam_acc = generar_sam_account(nombre_clean)

            cursor.execute("""
                INSERT INTO usuarios (sam_account_name, nombre_completo, departamento_id, turno)
                VALUES (?, ?, ?, ?)
            """, (sam_acc, nombre_clean.title(), depto_id, turno_asignado))
            return cursor.lastrowid

    def guardar_en_sqlite(self):
        items = self.tree.get_children()
        if not items:
            messagebox.showwarning("Atención", "No hay registros en la tabla para guardar.")
            return

        try:
            conn = sqlite3.connect(DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()

            insertados = 0
            for item in items:
                vals = self.tree.item(item, "values")
                u_excel, hostname, tipo, marca, modelo, serial, spec1, spec2, spec3, puesto_str, match_str = vals

                puesto_clean = puesto_str.replace("✅ ", "").replace("⚠️ ", "").split(" (")[0]

                p_id = None
                depto_id = None
                depto_nombre = ""

                if puesto_clean != "Sin Puesto" and tipo not in ['Teléfono', 'Líneas']:
                    cursor.execute("""
                        SELECT p.id as puesto_id, d.id as depto_id, UPPER(d.nombre) as depto_nombre 
                        FROM puestos_croquis p
                        LEFT JOIN departamentos d ON (
                            p.codigo_puesto LIKE d.prefijo || '%' OR p.piso_area = d.nombre
                        )
                        WHERE p.codigo_puesto = ?
                    """, (puesto_clean,))
                    row_p = cursor.fetchone()
                    if row_p:
                        p_id = row_p['puesto_id']
                        depto_id = row_p['depto_id']
                        depto_nombre = row_p['depto_nombre'] or ""

                es_multiturno = any(dm in depto_nombre for dm in DEPTOS_MULTITURNO)

                lista_nombres = [u.strip() for u in str(u_excel).split('/') if es_usuario_valido(u)]
                uids_asignados = []

                turnos_editados = re.findall(r'\[(.*?)\]', match_str)

                for idx, u_nom in enumerate(lista_nombres):
                    t_cust = turnos_editados[idx] if idx < len(turnos_editados) else None
                    uid = self.procesar_registro_usuario(cursor, u_nom, depto_id, es_multiturno, idx, turno_custom=t_cust)
                    if uid:
                        uids_asignados.append((uid, t_cust if t_cust else (HORARIOS_TURNOS[idx] if (es_multiturno and idx < len(HORARIOS_TURNOS)) else 'Diurno (8am-5pm)')))

                main_u_id = uids_asignados[0][0] if uids_asignados else None

                prefijo = MAPA_TIPOS.get(tipo.upper(), (tipo, "EQ"))[1]
                cursor.execute("SELECT COUNT(*) FROM activos_hardware WHERE tipo = ?", (tipo,))
                count = cursor.fetchone()[0] + 1
                estado = "Asignado" if main_u_id or (puesto_clean != "Sin Puesto" and tipo not in ['Teléfono', 'Líneas']) else "En Stock"
                tag = f"{'INV' if main_u_id else 'ST'}-{prefijo}-{str(count).zfill(4)}"

                # NORMALIZAR ESPECIFICACIONES JSON SEGÚN TIPO DE ACTIVO
                especificaciones_json = None
                mac_address_val = None
                serial_clean = serial.strip() if serial and str(serial).strip() not in ['', 'N/A'] else ''

                if tipo == 'Teléfono':
                    imei1_val = spec1.replace('IMEI1: ', '').strip() if 'IMEI1:' in spec1 else (spec1 if spec1 != 'N/A' else '')
                    imei2_val = spec2.replace('IMEI2: ', '').strip() if 'IMEI2:' in spec2 else (spec2 if spec2 != 'N/A' else '')
                    etiqueta_val = spec3.replace('Etiq: ', '').strip() if 'Etiq:' in spec3 else (spec3 if spec3 != 'N/A' else serial_clean)

                    if etiqueta_val:
                        serial_clean = etiqueta_val

                    mac_address_val = f"{imei1_val}, {imei2_val}".strip(', ') if imei2_val else imei1_val
                    especificaciones_json = json.dumps({
                        "imei1": imei1_val,
                        "imei2": imei2_val,
                        "linea1_id": None,
                        "linea2_id": None
                    })

                elif tipo == 'Líneas':
                    iccid_val = spec3.replace('ICCID: ', '').strip() if 'ICCID:' in spec3 else (spec3 if spec3 != 'N/A' else '')
                    tipo_chip_val = modelo if modelo in ['SIM', 'eSIM'] else ('eSIM' if 'ESIM' in modelo.upper() else 'SIM')

                    especificaciones_json = json.dumps({
                        "numero_linea": serial_clean,
                        "operador": marca,
                        "tipo_chip": tipo_chip_val,
                        "iccid": iccid_val
                    })

                elif tipo in ['Desktop', 'Laptop']:
                    cpu_val = spec3.strip() if spec3 and spec3 != 'N/A' else ''
                    ram_val = spec2.strip() if spec2 and spec2 != 'N/A' else ''
                    disco_val = spec1.strip() if spec1 and spec1 != 'N/A' else ''

                    especificaciones_json = json.dumps({
                        "cpu": cpu_val,
                        "ram": ram_val,
                        "discos": [disco_val] if disco_val else []
                    })

                # NORMALIZAR SERIAL SI ES GENÉRICO
                es_serial_generico = serial_clean.upper() in ['', 'GENERICO', 'GENÉRICO', 'N/A', 'S/N', 'SIN SERIAL']
                if es_serial_generico:
                    serial_clean = f"SN-TEMP-{tag}"

                # GUARDAR EN ACTIVOS_HARDWARE
                if es_serial_generico:
                    cursor.execute("""
                        INSERT INTO activos_hardware (
                            codigo_activo, tipo, marca, modelo, serial, mac_address, hostname, especificaciones, estado, usuario_id, puesto_id
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (tag, tipo, marca, modelo, serial_clean, mac_address_val, hostname if tipo not in ['Teléfono', 'Líneas'] else None, especificaciones_json, estado, main_u_id, p_id))
                    hardware_id = cursor.lastrowid
                else:
                    cursor.execute("""
                        INSERT INTO activos_hardware (
                            codigo_activo, tipo, marca, modelo, serial, mac_address, hostname, especificaciones, estado, usuario_id, puesto_id
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(serial) DO UPDATE SET
                            tipo = EXCLUDED.tipo,
                            marca = EXCLUDED.marca,
                            modelo = EXCLUDED.modelo,
                            mac_address = COALESCE(EXCLUDED.mac_address, activos_hardware.mac_address),
                            hostname = EXCLUDED.hostname,
                            especificaciones = COALESCE(EXCLUDED.especificaciones, activos_hardware.especificaciones),
                            estado = EXCLUDED.estado,
                            usuario_id = EXCLUDED.usuario_id,
                            puesto_id = EXCLUDED.puesto_id
                    """, (tag, tipo, marca, modelo, serial_clean, mac_address_val, hostname if tipo not in ['Teléfono', 'Líneas'] else None, especificaciones_json, estado, main_u_id, p_id))

                    cursor.execute("SELECT id FROM activos_hardware WHERE serial = ?", (serial_clean,))
                    row_hw = cursor.fetchone()
                    hardware_id = row_hw['id'] if row_hw else cursor.lastrowid

                for uid, turno_lbl in uids_asignados:
                    cursor.execute("""
                        INSERT OR REPLACE INTO hardware_usuarios (hardware_id, usuario_id, turno_asignado)
                        VALUES (?, ?, ?)
                    """, (hardware_id, uid, turno_lbl))

                insertados += 1

            conn.commit()
            conn.close()

            self.cargar_datos_db()

            messagebox.showinfo("Éxito", f"¡Se procesaron e insertaron/actualizaron correctamente {insertados} activos (incluyendo Teléfonos y eSIMs) en la base de datos!")
            self.limpiar_tabla()

        except Exception as e:
            messagebox.showerror("Error al guardar", f"Ocurrió un error al guardar en la base de datos:\n{e}")

if __name__ == "__main__":
    root = tk.Tk()
    app = AppImportadorExcel(root)
    root.mainloop()