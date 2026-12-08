import { loginSchema, registerSchema } from '../schemas';

const validRegister = {
  firstName: '  Ania ',
  email: '  Ania@Example.COM ',
  password: 'password1',
  passwordRepeat: 'password1',
};

function issues(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]));
}

describe('registerSchema', () => {
  it('accepts valid input and normalises it', () => {
    const result = registerSchema.parse(validRegister);
    expect(result.firstName).toBe('Ania');
    expect(result.email).toBe('ania@example.com');
    expect(result.password).toBe('password1');
  });

  it('requires a first name (whitespace only is empty)', () => {
    expect(issues(registerSchema.safeParse({ ...validRegister, firstName: '   ' }))).toEqual({
      firstName: 'auth.validation.required',
    });
  });

  it('limits the first name to 50 characters', () => {
    expect(registerSchema.safeParse({ ...validRegister, firstName: 'a'.repeat(50) }).success).toBe(true);
    expect(issues(registerSchema.safeParse({ ...validRegister, firstName: 'a'.repeat(51) }))).toEqual({
      firstName: 'auth.validation.firstNameTooLong',
    });
  });

  it('validates the email format', () => {
    expect(issues(registerSchema.safeParse({ ...validRegister, email: 'not-an-email' }))).toEqual({
      email: 'auth.validation.emailInvalid',
    });
    expect(issues(registerSchema.safeParse({ ...validRegister, email: '' }))).toEqual({
      email: 'auth.validation.required',
    });
  });

  it('requires at least 8 password characters and no other rules', () => {
    expect(
      issues(registerSchema.safeParse({ ...validRegister, password: '1234567', passwordRepeat: '1234567' })),
    ).toEqual({ password: 'auth.validation.passwordTooShort' });
    expect(
      registerSchema.safeParse({ ...validRegister, password: 'aaaaaaaa', passwordRepeat: 'aaaaaaaa' }).success,
    ).toBe(true);
  });

  it('requires matching passwords', () => {
    expect(issues(registerSchema.safeParse({ ...validRegister, passwordRepeat: 'password2' }))).toEqual({
      passwordRepeat: 'auth.validation.passwordMismatch',
    });
  });
});

describe('loginSchema', () => {
  it('accepts valid input and normalises the email', () => {
    expect(loginSchema.parse({ email: ' A@B.PL ', password: 'x' })).toEqual({ email: 'a@b.pl', password: 'x' });
  });

  it('requires both fields', () => {
    expect(issues(loginSchema.safeParse({ email: '', password: '' }))).toEqual({
      email: 'auth.validation.required',
      password: 'auth.validation.required',
    });
  });

  it('rejects an invalid email', () => {
    expect(issues(loginSchema.safeParse({ email: 'foo@', password: 'secret123' }))).toEqual({
      email: 'auth.validation.emailInvalid',
    });
  });
});
