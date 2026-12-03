/**
 * Suite Automatizada de Pruebas (Unitarias y Validación de Reglas de Negocio)
 * Proyecto: Academic Library - Sistema de Gestión de Biblioteca Institucional
 * Asignatura: Pruebas y gestión de la configuración
 *
 * Ejecución: node tests/run_tests.js
 */

const assert = require('node:assert/strict');
const { validarDatosUsuario } = require('../utils/validacionesUsuario');
const { clasificarCumplimientoUsuario, construirReporteVencidos } = require('../utils/reporteVencidos');
const { validarAutorizacionPrestamo, calcularRenovacionPrestamo } = require('../utils/reglasPrestamos');
const { validarPasswordAlfanumerica, validarRegistroAuth } = require('../utils/validacionesAuth');

const TARIFA_MULTA_POR_DIA = 1000;

// --- FUNCIONES DE REGLAS DE NEGOCIO BAJO PRUEBA (Extraídas de los controladores) ---

// 1. Cálculo de días de retraso y multa (prestamos.controller.js)
function calcularMultaDevolucion(fechaEsperadaStr, fechaRealStr) {
    const fechaEsperada = new Date(fechaEsperadaStr);
    const fechaDevolucion = new Date(fechaRealStr);
    const diffMs = fechaDevolucion.setHours(0, 0, 0, 0) - fechaEsperada.setHours(0, 0, 0, 0);
    const diasRetraso = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const montoMulta = diasRetraso * TARIFA_MULTA_POR_DIA;
    return { diasRetraso, montoMulta };
}

// 2. Normalización y ajuste consistente de copias (libros.controller.js - Fix DEF-003)
function ajustarCopiasLibro(copiasTotalesInput, copiasDisponiblesInput, actualTotales = 1, actualDisponibles = 1) {
    const totalCopias = copiasTotalesInput !== undefined ? parseInt(copiasTotalesInput, 10) : actualTotales;
    let disponibles = copiasDisponiblesInput !== undefined ? parseInt(copiasDisponiblesInput, 10) : actualDisponibles;
    if (disponibles > totalCopias) disponibles = totalCopias;
    return { totalCopias, disponibles };
}

// 3. Validación de estado de multa permitido (prestamos.controller.js - CP-003)
function validarEstadoMulta(nuevoEstado) {
    return ['Pagada', 'Condonada', 'Pendiente'].includes(nuevoEstado);
}

// 5. Protección contra eliminación del último administrador (admins.controller.js - RF-03 / CP-010)
function puedeEliminarAdmin(totalAdminsActuales) {
    return totalAdminsActuales > 1;
}

// --- EJECUCIÓN DE CASOS DE PRUEBA AUTOMATIZADOS ---

const casos = [
    {
        id: 'UT-001 (CP-008)',
        descripcion: 'Devolución a tiempo o anticipada genera 0 días de retraso y $0 de multa',
        fn: () => {
            const res = calcularMultaDevolucion('2026-11-25', '2026-11-22');
            assert.equal(res.diasRetraso, 0);
            assert.equal(res.montoMulta, 0);
        }
    },
    {
        id: 'UT-002 (CP-013)',
        descripcion: 'Devolución con 5 días de retraso calcula exactamente $5,000 COP de multa',
        fn: () => {
            const res = calcularMultaDevolucion('2026-11-10', '2026-11-15');
            assert.equal(res.diasRetraso, 5);
            assert.equal(res.montoMulta, 5000);
        }
    },
    {
        id: 'UT-003 (CP-004 / DEF-003)',
        descripcion: 'Al reducir copias_totales por debajo de copias_disponibles, disponibles se ajusta al nuevo tope',
        fn: () => {
            const res = ajustarCopiasLibro(3, undefined, 5, 5);
            assert.equal(res.totalCopias, 3);
            assert.equal(res.disponibles, 3);
        }
    },
    {
        id: 'UT-004 (CP-008)',
        descripcion: 'Préstamo válido con usuario Activo, sin multas y stock > 0 autoriza y descuenta 1 copia',
        fn: () => {
            const res = validarAutorizacionPrestamo({
                estadoUsuario: 'Activo',
                tieneMultasPendientes: false,
                copiasDisponibles: 5
            });
            assert.equal(res.autorizado, true);
            assert.equal(res.copiasRestantes, 4);
        }
    },
    {
        id: 'UT-005 (CP-004)',
        descripcion: 'Préstamo sobre libro agotado (copiasDisponibles = 0) es rechazado con código 400',
        fn: () => {
            const res = validarAutorizacionPrestamo({
                estadoUsuario: 'Activo',
                tieneMultasPendientes: false,
                copiasDisponibles: 0
            });
            assert.equal(res.autorizado, false);
            assert.equal(res.codigo, 400);
        }
    },
    {
        id: 'UT-006 (CP-013)',
        descripcion: 'Préstamo de usuario con multa Pendiente o estado Suspendido es rechazado con código 400',
        fn: () => {
            const moroso = validarAutorizacionPrestamo({
                estadoUsuario: 'Activo',
                tieneMultasPendientes: true,
                copiasDisponibles: 4
            });
            const suspendido = validarAutorizacionPrestamo({
                estadoUsuario: 'Suspendido',
                tieneMultasPendientes: false,
                copiasDisponibles: 4
            });
            assert.equal(moroso.autorizado, false);
            assert.equal(suspendido.autorizado, false);
        }
    },
    {
        id: 'UT-007 (CP-003)',
        descripcion: 'Validación de estados de multa acepta solo Pagada, Condonada o Pendiente',
        fn: () => {
            assert.equal(validarEstadoMulta('Pagada'), true);
            assert.equal(validarEstadoMulta('Condonada'), true);
            assert.equal(validarEstadoMulta('Anulada_Invalida'), false);
        }
    },
    {
        id: 'UT-008 (CP-010)',
        descripcion: 'Regla de seguridad impide eliminar al último administrador del sistema (count <= 1)',
        fn: () => {
            assert.equal(puedeEliminarAdmin(1), false);
            assert.equal(puedeEliminarAdmin(2), true);
        }
    },
    {
        id: 'UT-009 (RF-08 / DEF-005)',
        descripcion: 'Rechaza documento de identidad con 1 solo dígito o menos de 7 caracteres',
        fn: () => {
            const unDigito = validarDatosUsuario({
                documento_identidad: '1',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234567'
            });
            const seisChars = validarDatosUsuario({
                documento_identidad: 'ABC123',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234567'
            });
            assert.equal(unDigito.valido, false);
            assert.equal(seisChars.valido, false);
        }
    },
    {
        id: 'UT-010 (RF-08 / DEF-005)',
        descripcion: 'Rechaza documento de identidad con símbolos o espacios (solo alfanumérico)',
        fn: () => {
            const conGuion = validarDatosUsuario({
                documento_identidad: '1020-3040',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234567'
            });
            const conEspacio = validarDatosUsuario({
                documento_identidad: 'AB 12345',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234567'
            });
            assert.equal(conGuion.valido, false);
            assert.equal(conEspacio.valido, false);
        }
    },
    {
        id: 'UT-011 (RF-08 / DEF-005)',
        descripcion: 'Acepta documento de identidad alfanumérico con mínimo 7 caracteres',
        fn: () => {
            const sieteNumerico = validarDatosUsuario({
                documento_identidad: '1020304',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '30012345'
            });
            const sieteAlfanum = validarDatosUsuario({
                documento_identidad: 'AB12345',
                nombre: 'María',
                apellido: 'Fernández',
                email: 'maria@universidad.edu',
                telefono: '3109876543'
            });
            assert.equal(sieteNumerico.valido, true);
            assert.equal(sieteAlfanum.valido, true);
        }
    },
    {
        id: 'UT-012 (RF-08 / DEF-005)',
        descripcion: 'Rechaza número de celular con menos de 8 dígitos o caracteres no numéricos',
        fn: () => {
            const sieteDigitos = validarDatosUsuario({
                documento_identidad: '10203040',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234'
            });
            const conLetras = validarDatosUsuario({
                documento_identidad: '10203040',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '3001234A'
            });
            assert.equal(sieteDigitos.valido, false);
            assert.equal(conLetras.valido, false);
        }
    },
    {
        id: 'UT-013 (RF-08 / DEF-005)',
        descripcion: 'Acepta número de celular con mínimo 8 dígitos o vacío cuando es opcional',
        fn: () => {
            const ochoDigitos = validarDatosUsuario({
                documento_identidad: '10203040',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: '30012345'
            });
            const sinTelefono = validarDatosUsuario({
                documento_identidad: 'CC10203040',
                nombre: 'Carlos',
                apellido: 'Gómez',
                email: 'carlos@universidad.edu',
                telefono: ''
            });
            assert.equal(ochoDigitos.valido, true);
            assert.equal(ochoDigitos.datos.telefono, '30012345');
            assert.equal(sinTelefono.valido, true);
            assert.equal(sinTelefono.datos.telefono, null);
        }
    },
    {
        id: 'UT-014 (RF-14 / Reporte Vencidos)',
        descripcion: 'Clasifica correctamente puntualidad por persona (En mora activa vs Puntual vs Se tarda con frecuencia)',
        fn: () => {
            const puntual = clasificarCumplimientoUsuario({
                id_usuario: 1,
                total_prestamos: 3,
                devueltos_a_tiempo: 3,
                prestamos_con_mora: 0,
                vencidos_activos: 0,
                total_dias_mora: 0,
                multa_pendiente_total: 0
            });
            const enMora = clasificarCumplimientoUsuario({
                id_usuario: 2,
                total_prestamos: 2,
                devueltos_a_tiempo: 1,
                prestamos_con_mora: 1,
                vencidos_activos: 1,
                total_dias_mora: 4,
                multa_pendiente_total: 4000
            });
            const frecuente = clasificarCumplimientoUsuario({
                id_usuario: 3,
                total_prestamos: 2,
                devueltos_a_tiempo: 0,
                prestamos_con_mora: 2,
                vencidos_activos: 0,
                total_dias_mora: 7,
                multa_pendiente_total: 0
            });
            assert.equal(puntual.puntualidad_pct, 100);
            assert.equal(puntual.nivel_riesgo, 'bajo');
            assert.equal(enMora.clasificacion, 'En mora activa');
            assert.equal(enMora.nivel_riesgo, 'alto');
            assert.equal(frecuente.clasificacion, 'Se tarda con frecuencia');
            assert.equal(frecuente.puntualidad_pct, 0);
        }
    },
    {
        id: 'UT-015 (RF-14 / Reporte Vencidos)',
        descripcion: 'Construye reporte agrupando libros en mora por persona y totales del resumen',
        fn: () => {
            const reporte = construirReporteVencidos(
                [
                    {
                        id_prestamo: 10,
                        id_usuario: 2,
                        id_libro: 1,
                        libro_titulo: 'Clean Code',
                        libro_isbn: '978-0132350884',
                        estado: 'Vencido',
                        dias_mora: 3,
                        monto_multa: 3000,
                        multa_estado: 'Pendiente'
                    }
                ],
                [
                    {
                        id_usuario: 2,
                        usuario_nombre: 'María Fernández',
                        total_prestamos: 1,
                        devueltos_a_tiempo: 0,
                        prestamos_con_mora: 1,
                        vencidos_activos: 1,
                        total_dias_mora: 3,
                        multa_pendiente_total: 3000
                    }
                ]
            );
            assert.equal(reporte.resumen.personasEnMoraActiva, 1);
            assert.equal(reporte.resumen.totalMultasPendientes, 3000);
            assert.equal(reporte.personas[0].libros_en_mora.length, 1);
            assert.equal(reporte.personas[0].libros_en_mora[0].libro_titulo, 'Clean Code');
        }
    },
    {
        id: 'UT-016 (RF-12 / Tope Préstamos)',
        descripcion: 'Rechaza nuevo préstamo cuando el lector ya tiene 3 préstamos simultáneos activos',
        fn: () => {
            const bloqueado = validarAutorizacionPrestamo({
                estadoUsuario: 'Activo',
                tieneMultasPendientes: false,
                copiasDisponibles: 4,
                prestamosActivosUsuario: 3
            });
            const permitido = validarAutorizacionPrestamo({
                estadoUsuario: 'Activo',
                tieneMultasPendientes: false,
                copiasDisponibles: 4,
                prestamosActivosUsuario: 2
            });
            assert.equal(bloqueado.autorizado, false);
            assert.equal(bloqueado.codigo, 400);
            assert.equal(permitido.autorizado, true);
        }
    },
    {
        id: 'UT-017 (RF-11 / Renovaciones)',
        descripcion: 'Renueva préstamo activo (+7 días) hasta máx. 2 veces y rechaza préstamos vencidos',
        fn: () => {
            const ok = calcularRenovacionPrestamo({
                estadoPrestamo: 'Activo',
                fechaDevolucionEsperada: '2026-12-10',
                renovacionesActuales: 0,
                diasExtension: 7,
                fechaReferencia: '2026-12-03'
            });
            const maxAlcanzado = calcularRenovacionPrestamo({
                estadoPrestamo: 'Activo',
                fechaDevolucionEsperada: '2026-12-10',
                renovacionesActuales: 2,
                diasExtension: 7,
                fechaReferencia: '2026-12-03'
            });
            const vencido = calcularRenovacionPrestamo({
                estadoPrestamo: 'Activo',
                fechaDevolucionEsperada: '2026-12-01',
                renovacionesActuales: 0,
                diasExtension: 7,
                fechaReferencia: '2026-12-03'
            });
            assert.equal(ok.permitido, true);
            assert.equal(ok.nuevaFechaDevolucion, '2026-12-17');
            assert.equal(ok.nuevasRenovaciones, 1);
            assert.equal(maxAlcanzado.permitido, false);
            assert.equal(vencido.permitido, false);
        }
    },
    {
        id: 'UT-018 (RF-01 / Registro Auth)',
        descripcion: 'Rechaza contraseñas solo numéricas, solo letras, cortas o con símbolos/espacios',
        fn: () => {
            assert.equal(validarPasswordAlfanumerica('123456').valido, false);
            assert.equal(validarPasswordAlfanumerica('abcdef').valido, false);
            assert.equal(validarPasswordAlfanumerica('a1b2c').valido, false);
            assert.equal(validarPasswordAlfanumerica('abc@123').valido, false);
            assert.equal(validarPasswordAlfanumerica('abc 123').valido, false);
        }
    },
    {
        id: 'UT-019 (RF-01 / Registro Auth)',
        descripcion: 'Acepta contraseñas alfanuméricas válidas con letras y números (mín. 6 caracteres)',
        fn: () => {
            assert.equal(validarPasswordAlfanumerica('admin123').valido, true);
            assert.equal(validarPasswordAlfanumerica('Biblio2026').valido, true);
        }
    },
    {
        id: 'UT-020 (RF-01 / Registro Auth)',
        descripcion: 'Valida registro completo de cuenta rechazando correo inválido y aceptando registro válido',
        fn: () => {
            const invalido = validarRegistroAuth({
                nombre: 'Laura',
                apellido: 'Gómez',
                email: 'correo-sin-arroba',
                password: 'Biblio2026'
            });
            const valido = validarRegistroAuth({
                nombre: 'Laura',
                apellido: 'Gómez',
                email: 'Laura.Gomez@universidad.edu',
                password: 'Biblio2026'
            });
            assert.equal(invalido.valido, false);
            assert.equal(valido.valido, true);
            assert.equal(valido.datos.email, 'laura.gomez@universidad.edu');
        }
    }
];

console.log('======================================================================');
console.log(' EJECUCIÓN DE PRUEBAS AUTOMATIZADAS - ACADEMIC LIBRARY (v2.0.0)');
console.log('======================================================================\n');

let aprobados = 0;
let fallidos = 0;

for (const caso of casos) {
    try {
        caso.fn();
        console.log(`✅ [APROBADO] ${caso.id}: ${caso.descripcion}`);
        aprobados++;
    } catch (err) {
        console.error(`❌ [FALLIDO]  ${caso.id}: ${caso.descripcion}`);
        console.error(`   Detalle: ${err.message}`);
        fallidos++;
    }
}

console.log('\n----------------------------------------------------------------------');
console.log(`RESUMEN DE EJECUCIÓN: ${aprobados}/${casos.length} casos aprobados (${((aprobados / casos.length) * 100).toFixed(1)}%)`);
console.log('----------------------------------------------------------------------');

if (fallidos > 0) {
    process.exit(1);
}
