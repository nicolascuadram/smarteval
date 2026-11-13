import { describe, it, expect } from 'vitest';
import { validatePasswordStrength } from '../core/utils/password-validator';

describe('password-validator - Estandarización de Políticas de Seguridad', () => {
    it('debe rechazar contraseña vacía o falsy evaluando 0 reglas cumplidas', () => {
        const result = validatePasswordStrength('');
        expect(result.isValid).toBe(false);
        expect(result.passedCount).toBe(0);
        expect(result.totalCount).toBe(5);
        expect(result.rules.every((r) => !r.valid)).toBe(true);
    });

    it('debe validar la regla de longitud mínima de 12 caracteres', () => {
        const result11 = validatePasswordStrength('Abc1234567!');
        const lengthRule11 = result11.rules.find((r) => r.id === 'length');
        expect(lengthRule11?.valid).toBe(false);

        const result12 = validatePasswordStrength('Abc12345678!');
        const lengthRule12 = result12.rules.find((r) => r.id === 'length');
        expect(lengthRule12?.valid).toBe(true);
    });

    it('debe validar la regla de al menos una letra mayúscula (A-Z)', () => {
        const resultNoUpper = validatePasswordStrength('abcdefghijk1!');
        const upperRule = resultNoUpper.rules.find((r) => r.id === 'uppercase');
        expect(upperRule?.valid).toBe(false);

        const resultWithUpper = validatePasswordStrength('Abcdefghijk1!');
        const upperRuleValid = resultWithUpper.rules.find((r) => r.id === 'uppercase');
        expect(upperRuleValid?.valid).toBe(true);
    });

    it('debe validar la regla de al menos una letra minúscula (a-z)', () => {
        const resultNoLower = validatePasswordStrength('ABCDEFGHIJK1!');
        const lowerRule = resultNoLower.rules.find((r) => r.id === 'lowercase');
        expect(lowerRule?.valid).toBe(false);

        const resultWithLower = validatePasswordStrength('ABCDEFGHIJk1!');
        const lowerRuleValid = resultWithLower.rules.find((r) => r.id === 'lowercase');
        expect(lowerRuleValid?.valid).toBe(true);
    });

    it('debe validar la regla de al menos un dígito numérico (0-9)', () => {
        const resultNoNumber = validatePasswordStrength('Abcdefghijkl!');
        const numberRule = resultNoNumber.rules.find((r) => r.id === 'number');
        expect(numberRule?.valid).toBe(false);

        const resultWithNumber = validatePasswordStrength('Abcdefghijkl1!');
        const numberRuleValid = resultWithNumber.rules.find((r) => r.id === 'number');
        expect(numberRuleValid?.valid).toBe(true);
    });

    it('debe validar la regla de al menos un carácter especial', () => {
        const resultNoSpecial = validatePasswordStrength('Abcdefghijkl12');
        const specialRule = resultNoSpecial.rules.find((r) => r.id === 'special');
        expect(specialRule?.valid).toBe(false);

        const specialChars = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '-', '=', '[', ']', '{', '}', ';', ':', "'", '"', '\\', '|', ',', '.', '<', '>', '/', '?'];
        for (const char of specialChars) {
            const res = validatePasswordStrength(`Abcdefghijkl1${char}`);
            const rule = res.rules.find((r) => r.id === 'special');
            expect(rule?.valid).toBe(true);
        }
    });

    it('debe certificar como válida (isValid: true, passedCount: 5) una contraseña que cumple todas las reglas', () => {
        const result = validatePasswordStrength('PasswordSegura2026!');
        expect(result.isValid).toBe(true);
        expect(result.passedCount).toBe(5);
        expect(result.totalCount).toBe(5);
        expect(result.rules.every((r) => r.valid)).toBe(true);
    });
});
