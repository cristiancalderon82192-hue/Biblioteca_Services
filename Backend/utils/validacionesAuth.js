const REGEX_SOLO_ALFANUMERICO = /^[A-Za-z0-9]+$/;
const REGEX_TIENE_LETRA = /[A-Za-z]/;
const REGEX_TIENE_NUMERO = /\d/;

/**
 * Valida que una contraseña de administrador sea estrictamente alfanumérica (solo letras y números),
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

module.exports = {
    validarPasswordAlfanumerica
};
