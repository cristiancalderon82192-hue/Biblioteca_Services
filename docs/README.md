# Documentación Académica y Plan Integral de Pruebas – Academic Library

**Asignatura:** Pruebas y gestión de la configuración  
**Docente:** MSc. Dulfran Antonio Montaño Montaño  
**Proyecto:** Sistema de Gestión de Biblioteca Institucional (**Academic Library**)  
**Repositorio GitHub:** [https://github.com/cristiancalderon82192-hue/Biblioteca_Services](https://github.com/cristiancalderon82192-hue/Biblioteca_Services)

---

## Índice de Entregables (Sección 13 de la Guía Académica)

Esta carpeta contiene el desarrollo completo de los **8 entregables oficiales** exigidos en el documento *"Desarrollo de un sistema informático y ejecución de un plan integral de pruebas"*:

| # | Entregable Oficial del PDF | Documento en el Proyecto | Estado |
| :---: | :--- | :--- | :---: |
| **1** | **Propuesta del proyecto libre y aprobación del alcance** (Nombre, problema, justificación, actores, objetivos, alcance, tecnologías, riesgos y cronograma) | [`01_Propuesta_y_Alcance.md`](./01_Propuesta_y_Alcance.md) | Completado |
| **2** | **Documento de requisitos funcionales y no funcionales** (15 Requisitos Funcionales `RF-01..RF-15` y 7 Requisitos No Funcionales `RNF-01..RNF-07`) | [`02_Requisitos_Sistema.md`](./02_Requisitos_Sistema.md) | Completado |
| **3** | **Diagramas y diseño técnico pertinentes al sistema** (Arquitectura 3 capas Cloud, Modelo Entidad-Relación de 5 tablas, Diagrama de Secuencia transaccional y catálogo de endpoints) | [`03_Diseno_Tecnico_y_Diagramas.md`](./03_Diseno_Tecnico_y_Diagramas.md) | Completado |
| **4** | **Repositorio con historial de cambios** (Estructura del proyecto y trazabilidad de commits en GitHub) | [`04_05_Repositorio_y_Despliegue.md`](./04_05_Repositorio_y_Despliegue.md) | Completado |
| **5** | **Sistema ejecutable o desplegado** (Despliegue en Vercel + Render + Aiven MySQL, semillas y guía de ejecución local) | [`04_05_Repositorio_y_Despliegue.md`](./04_05_Repositorio_y_Despliegue.md) | Completado |
| **6** | **Plan de pruebas y matriz de trazabilidad requisito–caso** (7 tipos de pruebas, ambiente, métricas y trazabilidad del 100% de RF y RNF) | [`06_Plan_de_Pruebas_y_Matriz_Trazabilidad.md`](./06_Plan_de_Pruebas_y_Matriz_Trazabilidad.md) | Completado |
| **7** | **Casos de prueba documentados, evidencia de ejecución y gestión de defectos** (16 casos `CP-001..CP-016` con los 11 campos oficiales + 4 defectos `DEF-001..DEF-004` documentados y cerrados) | [`07_Casos_de_Prueba_y_Gestion_Defectos.md`](./07_Casos_de_Prueba_y_Gestion_Defectos.md) | Completado |
| **8** | **Informe final, manual de usuario y sustentación** (Indicadores de calidad, verificación de criterios de aceptación, manual paso a paso y guion de sustentación) | [`08_Informe_Final_y_Manual_Usuario.md`](./08_Informe_Final_y_Manual_Usuario.md) | Completado |

---

## Ejecución de la Suite de Pruebas Automatizadas (Sección 8 del PDF)

El proyecto incluye una suite de pruebas automatizadas en [`Backend/tests/run_tests.js`](../Backend/tests/run_tests.js) que verifica las reglas de negocio críticas (cálculo de multas a \$1,000 COP/día, bloqueo de préstamos por falta de stock/mora/suspensión, ajuste de copias disponibles y protección del último administrador).

Para ejecutarla y obtener la salida reproducible en consola:

```bash
node Backend/tests/run_tests.js
```
