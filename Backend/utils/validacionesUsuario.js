const REGEX_DOCUMENTO_ALFANUMERICO = /^[A-Za-z0-9]{7,20}$/;
const REGEX_CELULAR_DIGITOS = /^\d{8,20}$/;

/**
 * Valida y normaliza los campos de creación/actualización de un usuario lector.
 * Reglas:
 * - documento_identidad, nombre, apellido y email son obligatorios.
 * - documento_identidad: mínimo 7 y máximo 20 caracteres alfanuméricos.
 * - telefono (celular): opcional cuando viene vacío; si se ingresa, mínimo 8 y máximo 20 dígitos numéricos.
 */
function validarDatosUsuario({ documento_identidad, nombre, apellido, email, telefono }) {
    const docLimpio = typeof documento_identidad === 'string' ? documento_identidad.trim() : '';
    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const apellidoLimpio = typeof apellido === 'string' ? apellido.trim() : '';
    const emailLimpio = typeof email === 'string' ? email.trim() : '';
    const telefonoLimpio = typeof telefono === 'string' && telefono.trim() !== '' ? telefono.trim() : null;

    if (!docLimpio || !nombreLimpio || !apellidoLimpio || !emailLimpio) {
        return {
            valido: false,
            error: 'Documento, nombre, apellido y correo electrónico son requeridos.'
        };
    }

    if (!REGEX_DOCUMENTO_ALFANUMERICO.test(docLimpio)) {
        return {
            valido: false,
            error: 'El documento de identidad debe ser alfanumérico y tener mínimo 7 caracteres (máximo 20).'
        };
    }

    if (telefonoLimpio !== null && !REGEX_CELULAR_DIGITOS.test(telefonoLimpio)) {
        return {
            valido: false,
            error: 'El número de celular debe contener solo números y tener mínimo 8 dígitos (máximo 20).'
        };
    }

    return {
        valido: true,
        datos: {
            documento_identidad: docLimpio,
            nombre: nombreLimpio,
            apellido: apellidoLimpio,
            email: emailLimpio,
            telefono: telefonoLimpio
        }
    };
}

module.exports = {
    REGEX_DOCUMENTO_ALFANUMERICO,
    REGEX_CELULAR_DIGITOS,
    validarDatosUsuario
};
