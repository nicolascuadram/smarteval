export type PasswordRuleId = 'length' | 'uppercase' | 'lowercase' | 'number' | 'special';

export interface PasswordRule {
    id: PasswordRuleId;
    label: string;
    valid: boolean;
}

export interface PasswordValidationResult {
    isValid: boolean;
    passedCount: number;
    totalCount: number;
    rules: PasswordRule[];
}

export const PASSWORD_RULES_DEFINITIONS: Array<{
    id: PasswordRuleId;
    label: string;
    test: (password: string) => boolean;
}> = [
    {
        id: 'length',
        label: 'Mínimo 12 caracteres',
        test: (pwd: string) => (pwd || '').length >= 12,
    },
    {
        id: 'uppercase',
        label: 'Al menos una letra mayúscula (A-Z)',
        test: (pwd: string) => /[A-Z]/.test(pwd || ''),
    },
    {
        id: 'lowercase',
        label: 'Al menos una letra minúscula (a-z)',
        test: (pwd: string) => /[a-z]/.test(pwd || ''),
    },
    {
        id: 'number',
        label: 'Al menos un dígito numérico (0-9)',
        test: (pwd: string) => /[0-9]/.test(pwd || ''),
    },
    {
        id: 'special',
        label: 'Al menos un carácter especial (!@#$%^&*...)',
        test: (pwd: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd || ''),
    },
];

export function validatePasswordStrength(password: string): PasswordValidationResult {
    const pwd = password || '';
    const rules: PasswordRule[] = PASSWORD_RULES_DEFINITIONS.map((def) => ({
        id: def.id,
        label: def.label,
        valid: def.test(pwd),
    }));

    const passedCount = rules.filter((r) => r.valid).length;
    const totalCount = rules.length;
    const isValid = passedCount === totalCount;

    return {
        isValid,
        passedCount,
        totalCount,
        rules,
    };
}
