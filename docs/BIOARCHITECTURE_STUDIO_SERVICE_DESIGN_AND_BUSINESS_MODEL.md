# SpoonGym — Generative Spoon Generator & Mach3 CNC Studio
## Ecosistema de Diseño Bio-Arquitectónico: Modelo Open Source & Desarrollos Premium

**Document Version:** 4.0.0-SPOONGYM  
**Application:** **SpoonGym** (Generative spoon generator & Mach3 CNC Studio)  
**Service Classification:** Computational Organic CAD/CAM, Open Source Utensil Engineering & Bespoke Studio Commissions  
**Primary Admin/Contact:** `bioarchitecturestudio@gmail.com`  
**License:** MIT License (Free & Open Source Core)  

---

### Table of Contents
1. [Visión Estratégica & Filosofía del Ecosistema](#1-visión-estratégica--filosofía-del-ecosistema)
2. [Pipeline Unificado 01–06](#2-pipeline-unificado-0106)
3. [Service Design Management (SDM) Framework](#3-service-design-management-sdm-framework)
4. [Especificación Técnica del Motor Actual](#4-especificación-técnica-del-motor-actual)
5. [Modelo de Negocio: Desarrollos Premium a Medida](#5-modelo-de-negocio-desarrollos-premium-a-medida)
6. [Consola Administrativa & Gestión de Solicitudes](#6-consola-administrativa--gestión-de-solicitudes)
7. [Hoja de Ruta](#7-hoja-de-ruta)

---

## 1. Visión Estratégica & Filosofía del Ecosistema

**SpoonGym** concibe el diseño como una simbiosis orgánica entre matemáticas computacionales, ingeniería estructural en madera y fabricación CNC real en taller.

### El Mandato de Código Abierto (Open Source)
La aplicación **SpoonGym** es **100% libre, gratuita, local-first y de código abierto bajo licencia MIT**. No existen muros de pago, suscripciones obligatorias ni claves API requeridas para utilizar el pipeline completo de sujeción de material, diseño 2D/3D, simulación estructural, validación Mach3 CAM y exportación industrial.

### Convención de Idiomas
- **Etiquetas técnicas, controles CAM y código G-code:** Inglés (`ENG`).
- **Guías de taller, listas de verificación y hojas operativas:** Español de México (`ESP-MX`).

---

## 2. Pipeline Unificado 01–06

| Etapa | Módulo | Función Principal |
| :---: | :--- | :--- |
| **`01`** | **Stock y Prensas L** | Control de bloques rectangulares o secciones cilíndricas de **rama con corteza** (diámetros raíz, medio y punta + pasada `auto-skim`). Prensas de **triplay 12 mm / 18 mm** en forma de L en las 4 esquinas con coordenadas exactas de tornillos. |
| **`02`** | **Vector 2D (1:1)** | Edición de curvas Bézier **Superior (Top)** y **Frontal (Front)**, cotas automáticas, perforaciones y grabado. Muestreadas a `32 pts/segmento` para coincidencia directa con `03 3D Sculpt`. |
| **`03`** | **Escultura 3D Quad** | Malla cerrada basada siempre en **subdivisión quad Catmull-Clark sin polos** (`maxValence: 4`), planos divisores, filete/chaflán y **texturas únicamente de líneas** (`Parallel Lines`, `Contour Iso`, `Hybrid Lines`, `Off`). *(El patrón de crecimiento diferencial fue retirado para priorizar precisión CNC y claridad geométrica.)* |
| **`04`** | **Simulación y Optimización** | Análisis Euler-Bernoulli, ángulo de veta Hankinson (`-45°..+45°`), deflexión elástica y optimización de masa/rigidez sobre 8 especies USDA *Wood Handbook*. |
| **`05`** | **Mach3 CAM y Seguridad** | Cálculo de chipload, trayectorias de desbaste/acabado, detección de colisiones entre cuenco/trayectorias y zonas de tornillos de prensas L (resaltado en **rojo brillante** en 3D) y comentarios de advertencia directos en `.tap`. |
| **`06`** | **Paquete de Exportación** | Descarga individual o `.zip` organizado por proceso (`01_Stock_And_Fixtures/`, `02_Vector_Diagrams/` con ambos diagramas SVG + DXF, `03_3D_Mesh_STL/` con `.stl` binario Z-up + `.obj` + `.3mf`, `04_GCode/` con Seq A y B `.tap`, `05_Documentation/` con PDF operativo + JSON + README). |

---

## 3. Service Design Management (SDM) Framework

```
[ FRONTSTAGE: Experiencia de Usuario 100% Libre ]
  • Pipeline 01 Stock → 02 Vector → 03 Sculpt → 04 Sim → 05 CAM → 06 Export
  • Sujeción real: ramas con corteza + prensas L en triplay 12/18 mm
  • Malla Catmull-Clark quad sin polos sincronizada 1:1 con 2D Top/Front
  • Texturas de líneas paralelas e iso-contorno (semilla determinística)
  • Exportación libre: .STL, .OBJ, .3MF, 2 diagramas SVG/DXF, .TAP Mach3, PDF y .ZIP
--------------------------------------------------------------------- [ Línea de Visibilidad ]
[ CUESTIONARIO INTERACTIVO & CONTACTO ]
  • Alcance, especies, escala, presupuesto y folio oficial (BIO-REQ-XXXXX)
--------------------------------------------------------------------- [ Backstage ]
[ BACKSTAGE: Ingeniería & Procesos ]
  • Consola administrativa (AdminOperationsModal)
  • Validación geométrica, simulación FEA/Hankinson y auditoría G-code
  • Contacto directo: bioarchitecturestudio@gmail.com
--------------------------------------------------------------------- [ Soporte ]
[ RED DE TALLERES & FABRICACIÓN ]
  • Ebanistería fina y fresado CNC 3/5-ejes con maderas certificadas FSC
```

---

## 4. Especificación Técnica del Motor Actual

### 4.1 Geometría Quad Sin Polos (`src/geometry/quadSubdivEngine.ts`)
- Control cage cerrado compuesto exclusivamente por cuadriláteros con tapas redondeadas libres de polos singulares (`openEdges: 0`, `nonManifoldEdges: 0`, `minValence: 3`, `maxValence: 4`, Euler `V - E + F = 2`).
- Refinamiento mediante **Catmull-Clark quad subdivision** con compensación de cuerda (`1 / cos(π / baseR)`) para preservar fielmente el ancho del perfil 2D.

### 4.2 Sincronización 02 Vector 2D ↔ 03 3D Sculpt
- `topGeometry` y `frontGeometry` comparten muestreo uniforme de `32 pts/segmento`.
- Cambios en la vista **Frontal** (elevación de punta, profundidad del cuenco, cuello y espesor del mango) se propagan directamente al volumen 3D.

### 4.3 Texturizado Exclusivo de Líneas (`src/geometry/surfacePatternEngine.ts`)
- **Modos activos:** `parallel`, `contour_iso`, `hybrid` (líneas paralelas + contornos iso exteriores/medios) y `none`.
- **Capas DXF R12 (6 capas):** `STOCK_BLOCK`, `REG_PINS`, `SEQ_A_CUT`, `SEQ_A_PARALLEL`, `SEQ_A_CONTOUR_ISO`, `SEQ_B_CUT`.

### 4.4 Paquete de Exportación Completo (`06 Export`)
- **3D Mesh:** `.stl` binario IEEE-754 (mm, Z-up), `.obj` y `.3mf`.
- **2 Diagramas:** `01_design_drawings.svg` (plano acotado) y `02_double_sequence_cnc.svg` (doble secuencia Seq A/B + pines + líneas), más DXF R12 por capas.
- **Códigos Mach3:** `seqA_mach3.tap` y `seqB_mach3.tap` con advertencias de holgura contra tornillos de prensas L.
- **Documentación:** `mach3_shop_sheet.pdf` (tamaño Carta, ENG/ESP-MX), `design_state.json`, `metadata.json`, `fixture_metadata.json` y `README_MANUFACTURING.txt`.

---

## 5. Modelo de Negocio: Desarrollos Premium a Medida

1. **Colecciones Exclusivas de Vajilla & Cubiertos de Autor** para alta gastronomía y hospitalidad.
2. **Desarrollo de Software CAD y Algoritmos Paramétricos** (motores web, plugins Rhino/Grasshopper, post-procesadores CNC).
3. **Fabricación Digital Llave en Mano** (CNC multi-eje, pulido manual y curado con aceites botánicos grado alimentario).
4. **Consultoría Bio-Arquitectónica** en morfología estructural y optimización material.

---

## 6. Consola Administrativa & Gestión de Solicitudes

`AdminOperationsModal` centraliza el seguimiento de solicitudes (`PENDING_REVIEW`, `CONTACTED`, `PROPOSAL_SENT`, `IN_PROGRESS`, `COMPLETED`, `ARCHIVED`) con enlace directo a `bioarchitecturestudio@gmail.com`.

---

## 7. Hoja de Ruta

1. Librerías comunitarias de especies de madera importables por JSON.
2. Post-procesadores adicionales configurables por máquina (Mach3, GRBL, LinuxCNC, MASSO).
3. Perfiles extendidos para ramas irregulares escaneadas y guías bilingües descargables por lote.
