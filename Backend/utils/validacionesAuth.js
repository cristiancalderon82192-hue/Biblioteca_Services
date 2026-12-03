const REGEX_SOLO_ALFANUMERICO = /^[A-Za-z0-9]+$/;
const REGEX_TIENE_LETRA = /[A-Za-z]/;
const REGEX_TIENE_NUMERO = /\d/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Valida que una contraseña sea estrictamente alfanumérica (solo letras y números),
 * contenga al menos una letra y al menos un número, y tenga entre 6 y 50 caracteres.
 */
function validarPasswordAlfanumerica(password) {
    if (typeof password !== 'string' || password.length === 0) {
        return { valido: false, error: 'La contraseña es obligatoria.' };
    }

    if (password.length < 6 || password.length > 50) {
        return {
            valido: false,
            error: 'La contraseña debe tener entre 6 y 50 caracteres alfanuméricos.'
        };
    }

    if (!REGEX_SOLO_ALFANUMERICO.test(password)) {
        return {
            valido: false,
            error: 'La contraseña debe ser alfanumérica (solo letras y números, sin espacios ni símbolos).'
        };
    }

    if (!REGEX_TIENE_LETRA.test(password) || !REGEX_TIENE_NUMERO.test(password)) {
        return {
            valido: false,
            error: 'La contraseña alfanumérica debe incluir al menos una letra y al menos un número.'
        };
    }

    return { valido: true };
}

/**
 * Valida los datos completos de registro desde el portal de Log In.
 */
function validarRegistroAuth({ nombre, apellido, email, password }) {
    const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
    const apellidoLimpio = typeof apellido === 'string' ? apellido.trim() : '';
    const emailLimpio = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!nombreLimpio || !apellidoLimpio || !emailLimpio || !password) {
        return {
            valido: false,
            error: 'Nombres, apellidos, correo electrónico y contraseña son obligatorios.'
        };
    }

    if (!REGEX_EMAIL.test(emailLimpio)) {
        return {
            valido: false,
            error: 'El formato del correo electrónico no es válido.'
        };
    }

    const validacionPass = validarPasswordAlfanumerica(password);
    if (!validacionPass.valido) {
        return validacionPass;
    }

    return {
        valido: true,
        datos: {
            nombre: nombreLimpio,
            apellido: apellidoLimpio,
            email: emailLimpio,
            password
        }
    };
}

module.exports = {
    validarPasswordAlfanumerica,
    validarRegistroAuth
};
